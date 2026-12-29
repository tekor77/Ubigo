import React, { useState, useEffect, useRef } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { MemberUser, OrderRecord, BroadcastNotification, OrderStatus } from "../types";
import {
  isAdminAuthenticated,
  setAdminAuthenticated,
  getStoredOrders,
  saveOrders,
  getStoredPendingOrders,
  savePendingOrders,
  saveMembers,
  saveNotifications,
  playChimeSound,
  getWibDateKey,
  getCashierPaymentCode,
  regenerateCashierPaymentCode,
} from "../services/store";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface AdminPortalProps {
  onExitAdmin: () => void;
  orders: OrderRecord[];
  setOrders: React.Dispatch<React.SetStateAction<OrderRecord[]>>;
  members: MemberUser[];
  setMembers: React.Dispatch<React.SetStateAction<MemberUser[]>>;
  notifications: BroadcastNotification[];
  setNotifications: React.Dispatch<React.SetStateAction<BroadcastNotification[]>>;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  onExitAdmin,
  orders,
  setOrders,
  members,
  setMembers,
  notifications,
  setNotifications,
}) => {
  const [isLoggedIn, setIsLoggedIn] = useState(isAdminAuthenticated());
  const [adminUser, setAdminUser] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [loginError, setLoginError] = useState("");

  // Navigation tab in Admin Dashboard
  const [activeTab, setActiveTab] = useState<"orders" | "crm" | "broadcast" | "analytics">("orders");

  // Dropdown menu on "Pesanan Masuk" (hanya 4 menu: Semua Pesanan, Pesanan Masuk, Diproses, Selesai)
  const [isOrdersDropdownOpen, setIsOrdersDropdownOpen] = useState(false);
  const [orderMenuFilter, setOrderMenuFilter] = useState<
    "all" | "incoming" | "Diproses" | "completed"
  >("all");
  const ordersDropdownRef = useRef<HTMLDivElement>(null);

  // Kunci tanggal WIB (reset tampilan harian otomatis setiap pukul 00.00 WIB)
  const [wibTodayKey, setWibTodayKey] = useState<string>(() => getWibDateKey(Date.now()));
  const [cashierCode, setCashierCode] = useState<string>(() => getCashierPaymentCode());
  const [isCodeRotatedNotice, setIsCodeRotatedNotice] = useState(false);

  // Filter data pesanan berdasarkan waktu (default "today" agar tampilan harian reset tiap 00.00 WIB)
  const [orderTimeFilter, setOrderTimeFilter] = useState<
    "today" | "1d" | "1w" | "1m" | "3m" | "6m" | "1y" | "all_time"
  >("today");
  const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);
  const timeDropdownRef = useRef<HTMLDivElement>(null);

  const orderTimeOptions: ReadonlyArray<{
    key: "today" | "1d" | "1w" | "1m" | "3m" | "6m" | "1y" | "all_time";
    label: string;
  }> = [
    { key: "today", label: "Hari Ini (Reset 00.00 WIB)" },
    { key: "1d", label: "1 Hari" },
    { key: "1w", label: "1 Minggu" },
    { key: "1m", label: "1 Bulan" },
    { key: "3m", label: "3 Bulan" },
    { key: "6m", label: "6 Bulan" },
    { key: "1y", label: "1 Tahun" },
    { key: "all_time", label: "Sepanjang Waktu" },
  ];

  // Broadcast form state
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastType, setBroadcastType] = useState<"promo" | "system" | "order">("promo");
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);

  // Analytics filter
  const [analyticsTimeframe, setAnalyticsTimeframe] = useState<"harian" | "mingguan" | "bulanan">("mingguan");

  // Tutup dropdown Pesanan Masuk & Filter Waktu saat klik di luar area dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        ordersDropdownRef.current &&
        !ordersDropdownRef.current.contains(event.target as Node)
      ) {
        setIsOrdersDropdownOpen(false);
      }
      if (
        timeDropdownRef.current &&
        !timeDropdownRef.current.contains(event.target as Node)
      ) {
        setIsTimeDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Sinkronisasi lintas tab saat pembeli klik "Konfirmasi Pembayaran" (Lunas Tunai) & kode kasir
  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === "ubigo_orders_db") {
        setOrders(getStoredOrders());
      } else if (e.key === "ubigo_cashier_code_db") {
        setCashierCode(getCashierPaymentCode());
      }
    };
    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, [setOrders]);

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminUser === "admin" && adminPass === "ubigoadmin2026") {
      setAdminAuthenticated(true);
      setIsLoggedIn(true);
      setLoginError("");
    } else {
      setLoginError("Username atau password admin salah! (Default: admin / ubigoadmin2026)");
    }
  };

  const handleAdminLogout = () => {
    setAdminAuthenticated(false);
    setIsLoggedIn(false);
  };

  // Pantau pergantian hari 00.00 WIB untuk reset tampilan harian & kode acak harian otomatis
  useEffect(() => {
    const checkMidnightWib = () => {
      const latestKey = getWibDateKey(Date.now());
      setWibTodayKey((prev) => {
        if (prev !== latestKey) {
          setCashierCode(getCashierPaymentCode());
          return latestKey;
        }
        return prev;
      });
    };
    const timer = setInterval(checkMidnightWib, 15000);
    return () => clearInterval(timer);
  }, []);

  // Sinkronisasi Real-Time Webhook Midtrans ke Dashboard Kasir
  useEffect(() => {
    let active = true;
    const syncMidtransStatuses = async () => {
      try {
        const resp = await fetch("/api/midtrans/all-statuses");
        if (!resp.ok) return;
        const txList: Array<{ orderId: string; status: string }> = await resp.json();
        if (!Array.isArray(txList) || txList.length === 0 || !active) return;

        // 1. Cek pending orders yang baru saja lunas via Midtrans webhook/simulator
        const currentPending = getStoredPendingOrders();
        const settledFromPending: OrderRecord[] = [];
        const remainingPending = currentPending.filter((p) => {
          const match = txList.find((t) => t.orderId === p.orderId);
          if (match && match.status === "settlement") {
            settledFromPending.push({
              ...p,
              midtransStatus: "settlement",
              status: "Menunggu Proses",
              paymentConfirmedAt: Date.now(),
              expiresAt: undefined,
            });
            return false;
          }
          return true;
        });

        let hasChange = false;
        let nextOrders = [...orders];

        if (settledFromPending.length > 0) {
          hasChange = true;
          savePendingOrders(remainingPending);

          const existingIds = new Set(nextOrders.map((o) => o.orderId));
          const newlyAdded = settledFromPending.filter((s) => !existingIds.has(s.orderId));
          if (newlyAdded.length > 0) {
            nextOrders = [...newlyAdded, ...nextOrders];
            playChimeSound();

            // Kurangi poin member jika redeem 12 poin dipakai pada pesanan yang baru lunas
            let updatedMembers = members;
            let memberChanged = false;
            newlyAdded.forEach((ord) => {
              if (ord.isMember && ord.memberId && ord.pointsRedeemed > 0) {
                memberChanged = true;
                updatedMembers = updatedMembers.map((m) =>
                  m.id === ord.memberId
                    ? { ...m, points: Math.max(0, m.points - ord.pointsRedeemed) }
                    : m
                );
              }
            });
            if (memberChanged) {
              setMembers(updatedMembers);
              saveMembers(updatedMembers);
            }
          }
        }

        // 2. Sinkronisasi order yang sudah ada jika status midtrans berubah
        nextOrders = nextOrders.map((ord) => {
          const match = txList.find((t) => t.orderId === ord.orderId);
          if (
            match &&
            match.status === "settlement" &&
            (ord.midtransStatus !== "settlement" || ord.status === "Menunggu Konfirmasi" || ord.status === "Menunggu Pembayaran")
          ) {
            hasChange = true;
            playChimeSound();
            return {
              ...ord,
              midtransStatus: "settlement" as const,
              status: ord.status === "Diproses" || ord.status === "Selesai" ? ord.status : ("Menunggu Proses" as const),
              paymentConfirmedAt: ord.paymentConfirmedAt ?? Date.now(),
            };
          }
          return ord;
        });

        if (hasChange && active) {
          setOrders(nextOrders);
          saveOrders(nextOrders);
        }
      } catch {
        // failover silent
      }
    };

    const intervalId = setInterval(syncMidtransStatuses, 3000);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [orders, setOrders, members, setMembers]);

  // Update order status with auto loyalty points & notifications
  const handleUpdateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    const updatedOrders = orders.map((ord) => {
      if (ord.orderId === orderId) {
        return { ...ord, status: newStatus };
      }
      return ord;
    });

    setOrders(updatedOrders);
    saveOrders(updatedOrders);

    const targetOrder = orders.find((o) => o.orderId === orderId);
    if (!targetOrder) return;

    // Bunyikan Lonceng Notifikasi saat Kasir mengubah status
    playChimeSound();

    // 1. Status DIPROSES (Tahap 2 & 3: Barista / Dapur meracik pesanan)
    if (newStatus === "Diproses" && targetOrder.isMember && targetOrder.memberId) {
      const procNotif: BroadcastNotification = {
        id: `notif-${Date.now()}`,
        title: `☕ Pesanan #${targetOrder.orderId} Sedang Diproses!`,
        message: `Pesanan Anda #${targetOrder.orderId} (${targetOrder.totalCups} cup) sedang diracik oleh Barista UBIGO. Mohon ditunggu sebentar ya!`,
        target: targetOrder.memberId,
        type: "order",
        timestamp: Date.now(),
        dateStr: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        isReadBy: [],
      };

      const nextNotifs = [procNotif, ...notifications];
      setNotifications(nextNotifs);
      saveNotifications(nextNotifs);
    }

    // 2. Status SELESAI (Tahap 4: Serah terima & Otomatisasi Loyalty Reward)
    if (newStatus === "Selesai" && targetOrder.status !== "Selesai" && targetOrder.isMember && targetOrder.memberId) {
      const pointsToAward = targetOrder.pointsEarned || targetOrder.totalCups;

      // Update Member points: 1 cup = 1 poin
      const updatedMembers = members.map((m) => {
        if (m.id === targetOrder.memberId) {
          return {
            ...m,
            points: m.points + pointsToAward,
            totalCupsBought: m.totalCupsBought + targetOrder.totalCups,
            totalSpent: m.totalSpent + targetOrder.totalAmount,
          };
        }
        return m;
      });
      setMembers(updatedMembers);
      saveMembers(updatedMembers);

      // Create Member Notification: "Pesanan #UBG-xxxx telah selesai. +X Poin berhasil ditambahkan!"
      const newNotif: BroadcastNotification = {
        id: `notif-${Date.now()}`,
        title: `🎉 Pesanan #${targetOrder.orderId} Selesai!`,
        message: `Pesanan #${targetOrder.orderId} telah selesai. +${pointsToAward} Poin berhasil ditambahkan!`,
        target: targetOrder.memberId,
        type: "order",
        timestamp: Date.now(),
        dateStr: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        isReadBy: [],
      };

      const nextNotifs = [newNotif, ...notifications];
      setNotifications(nextNotifs);
      saveNotifications(nextNotifs);
    }
  };

  // Send mass broadcast
  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;

    const newNotif: BroadcastNotification = {
      id: `notif-${Date.now()}`,
      title: broadcastTitle.trim(),
      message: broadcastMessage.trim(),
      target: "all",
      type: broadcastType,
      timestamp: Date.now(),
      dateStr: new Date().toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      isReadBy: [],
    };

    const nextNotifs = [newNotif, ...notifications];
    setNotifications(nextNotifs);
    saveNotifications(nextNotifs);

    setBroadcastSuccess(true);
    setBroadcastTitle("");
    setBroadcastMessage("");
    setTimeout(() => setBroadcastSuccess(false), 3000);
  };

  const formatRupiah = (num: number): string => {
    return "Rp" + Number(num).toLocaleString("id-ID");
  };

  const isOrderPaid = (o: OrderRecord): boolean => {
    if (o.paymentMethod === "Tunai") {
      return o.cashPaymentStatus === "paid";
    }
    return o.midtransStatus === "settlement";
  };

  // Helper filter waktu pesanan
  const matchesTimeFilter = (o: OrderRecord): boolean => {
    const refTs = typeof o.paymentConfirmedAt === "number" ? o.paymentConfirmedAt : o.timestamp;
    if (orderTimeFilter === "today") {
      return getWibDateKey(refTs) === wibTodayKey;
    }
    if (orderTimeFilter === "all_time") return true;
    const now = Date.now();
    const orderTs = typeof refTs === "number" ? refTs : now;
    const dayMs = 24 * 60 * 60 * 1000;
    const rangeMap: Record<Exclude<typeof orderTimeFilter, "all_time" | "today">, number> = {
      "1d": 1 * dayMs,
      "1w": 7 * dayMs,
      "1m": 30 * dayMs,
      "3m": 90 * dayMs,
      "6m": 180 * dayMs,
      "1y": 365 * dayMs,
    };
    return now - orderTs <= rangeMap[orderTimeFilter];
  };

  // Hanya pesanan yang sudah valid/lunas yang tampil di Dashboard Admin
  const isValidAdminOrder = (o: OrderRecord): boolean =>
    isOrderPaid(o) && o.status !== "Dibatalkan" && o.status !== "Menunggu Pembayaran";

  // Pesanan valid hari ini (direset otomatis setiap 00.00 WIB) untuk badge tab Pesanan Masuk
  const todayIncomingCount = orders.filter((o) => {
    if (!isValidAdminOrder(o)) return false;
    const refTs = typeof o.paymentConfirmedAt === "number" ? o.paymentConfirmedAt : o.timestamp;
    return (
      getWibDateKey(refTs) === wibTodayKey &&
      (o.status === "Menunggu Proses" || o.status === "Menunggu Konfirmasi")
    );
  }).length;

  // Pesanan valid sesuai Filter Waktu aktif (default: Hari Ini reset 00.00 WIB)
  const timeScopedValidOrders = orders.filter(
    (o) => isValidAdminOrder(o) && matchesTimeFilter(o)
  );

  const allValidOrdersCount = timeScopedValidOrders.length;

  const incomingOrdersCount = timeScopedValidOrders.filter(
    (o) => o.status === "Menunggu Proses" || o.status === "Menunggu Konfirmasi"
  ).length;

  const processingOrdersCount = timeScopedValidOrders.filter(
    (o) => o.status === "Diproses"
  ).length;

  const completedOrdersCount = timeScopedValidOrders.filter(
    (o) => o.status === "Selesai"
  ).length;

  // Filtered orders berdasarkan 4 menu dropdown "Pesanan Masuk" + filter waktu
  const filteredOrders = timeScopedValidOrders.filter((o) => {
    if (orderMenuFilter === "all") {
      return true;
    }
    if (orderMenuFilter === "incoming") {
      return o.status === "Menunggu Proses" || o.status === "Menunggu Konfirmasi";
    }
    if (orderMenuFilter === "Diproses") {
      return o.status === "Diproses";
    }
    if (orderMenuFilter === "completed") {
      return o.status === "Selesai";
    }
    return true;
  });

  // Calculate Metrics for Analytics
  const totalRevenue = orders
    .filter((o) => o.status !== "Dibatalkan")
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const totalCupsSold = orders
    .filter((o) => o.status !== "Dibatalkan")
    .reduce((sum, o) => sum + o.totalCups, 0);

  const totalPointsRedeemed = orders.reduce((sum, o) => sum + o.pointsRedeemed, 0);

  // Count product breakdown
  let originalCups = 0;
  let cheeseCups = 0;
  let chocoCups = 0;

  orders
    .filter((o) => o.status !== "Dibatalkan")
    .forEach((ord) => {
      ord.items.forEach((item) => {
        if (item.menuName.includes("Original")) originalCups += item.quantity;
        else if (item.menuName.includes("Cheese")) cheeseCups += item.quantity;
        else if (item.menuName.includes("Choco")) chocoCups += item.quantity;
      });
    });

  // Chart data
  const revenueChartData = {
    labels:
      analyticsTimeframe === "harian"
        ? ["08:00", "10:00", "12:00", "13:00", "14:00", "15:00"]
        : analyticsTimeframe === "mingguan"
        ? ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
        : ["Minggu 1", "Minggu 2", "Minggu 3", "Minggu 4"],
    datasets: [
      {
        label: "Pendapatan (Rp)",
        data:
          analyticsTimeframe === "harian"
            ? [24000, 48000, 95000, 60000, 40000, 15000]
            : analyticsTimeframe === "mingguan"
            ? [120000, 185000, 160000, 240000, 290000, 410000, 380000]
            : [850000, 1200000, 950000, 1400000],
        borderColor: "#6f2dbd",
        backgroundColor: "rgba(111, 45, 189, 0.15)",
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const productChartData = {
    labels: ["UBIGO Original", "UBIGO Cheese (Favorit)", "UBIGO Choco"],
    datasets: [
      {
        label: "Cup Terjual",
        data: [Math.max(1, originalCups), Math.max(1, cheeseCups), Math.max(1, chocoCups)],
        backgroundColor: ["#9b5de5", "#ffd166", "#6f2dbd"],
        borderRadius: 8,
      },
    ],
  };

  const customerTypeData = {
    labels: ["Member Terdaftar", "Guest (Non-Login)"],
    datasets: [
      {
        data: [
          orders.filter((o) => o.isMember).length,
          orders.filter((o) => !o.isMember).length,
        ],
        backgroundColor: ["#6f2dbd", "#ffd166"],
        borderWidth: 2,
      },
    ],
  };

  // LOGIN SCREEN FOR ADMIN
  if (!isLoggedIn) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "radial-gradient(circle at center, #f3e7ff 0%, #fff 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px",
          fontFamily: "'Poppins', sans-serif",
        }}
      >
        <div
          style={{
            width: "min(440px, 100%)",
            background: "#fff",
            padding: "32px",
            borderRadius: "24px",
            boxShadow: "0 20px 60px rgba(75, 31, 130, 0.15)",
            border: "1px solid rgba(111, 45, 189, 0.1)",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <div
              style={{
                fontFamily: "'Baloo 2', sans-serif",
                fontSize: "36px",
                fontWeight: 800,
                color: "#6f2dbd",
              }}
            >
              UBI<span style={{ color: "#f4b400" }}>GO</span>
            </div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#4b1f82", letterSpacing: "1px" }}>
              PORTAL ADMINISTRATOR
            </div>
            <p style={{ fontSize: "11px", color: "#746b80", margin: "6px 0 0" }}>
              Halaman internal manajemen pesanan & membership
            </p>
          </div>

          {loginError && (
            <div
              style={{
                background: "#fee2e2",
                border: "1px solid #f87171",
                color: "#991b1b",
                borderRadius: "10px",
                padding: "10px 14px",
                fontSize: "11px",
                fontWeight: 600,
                marginBottom: "16px",
              }}
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin}>
            <div className="form-group">
              <label>Username Admin</label>
              <input
                type="text"
                placeholder="Username admin"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Password Admin</label>
              <input
                type="password"
                placeholder="Password admin"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                required
              />
            </div>

            <div
              style={{
                background: "#fbf5ff",
                border: "1px solid #ede5f5",
                padding: "10px 12px",
                borderRadius: "10px",
                fontSize: "11px",
                color: "#4b1f82",
                marginBottom: "18px",
              }}
            >
              <i className="fa-solid fa-key" style={{ marginRight: "6px" }}></i>
              <strong>Kredensial Default:</strong> admin / <code>ubigoadmin2026</code>
            </div>

            <button
              type="submit"
              className="submit-order"
              style={{
                background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                marginBottom: "12px",
              }}
            >
              <i className="fa-solid fa-lock-open" style={{ marginRight: "8px" }}></i>
              Masuk Portal Admin
            </button>

            <button
              type="button"
              onClick={onExitAdmin}
              style={{
                width: "100%",
                padding: "11px",
                background: "transparent",
                border: "1px solid #dcd1e6",
                borderRadius: "12px",
                fontSize: "12px",
                fontWeight: 700,
                color: "#746b80",
                cursor: "pointer",
              }}
            >
              ← Home
            </button>
          </form>
        </div>
      </div>
    );
  }

  // MAIN ADMIN DASHBOARD
  return (
    <div
      className="admin-portal-root"
      style={{
        minHeight: "100vh",
        width: "100%",
        maxWidth: "100vw",
        overflowX: "hidden",
        background: "#f9f6fc",
        fontFamily: "'Poppins', sans-serif",
        color: "#2d2140",
        boxSizing: "border-box",
      }}
    >
      <style>{`
        .admin-portal-root, .admin-portal-root * {
          box-sizing: border-box;
        }
        .admin-portal-header {
          background: #4b1f82;
          color: #fff;
          padding: 12px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.1);
          position: sticky;
          top: 0;
          z-index: 120;
          width: 100%;
        }
        .admin-portal-tabs-bar {
          background: #fff;
          border-bottom: 1px solid #ede5f5;
          padding: 0 24px;
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          position: relative;
          z-index: 110;
          width: 100%;
        }
        .admin-portal-tab-btn {
          padding: 14px 16px;
          border: none;
          background: none;
          font-weight: 800;
          font-size: 13px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          white-space: nowrap;
        }
        .admin-portal-content {
          padding: 24px;
          max-width: 1280px;
          width: 100%;
          margin: 0 auto;
        }
        .admin-order-card {
          background: #fff;
          padding: 18px;
          border-radius: 16px;
          border: 1px solid #ede5f5;
          box-shadow: 0 4px 16px rgba(75, 31, 130, 0.04);
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 16px;
          width: 100%;
          max-width: 100%;
          overflow: hidden;
        }
        .admin-order-left {
          flex: 1 1 260px;
          min-width: 0;
          width: 100%;
          overflow-wrap: anywhere;
          word-break: break-word;
        }
        .admin-order-right {
          flex: 0 1 240px;
          min-width: 0;
          text-align: right;
        }
        .admin-order-actions {
          display: flex;
          gap: 6px;
          justify-content: flex-end;
          flex-wrap: wrap;
        }
        .admin-midtrans-col {
          display: inline-flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }
        .admin-crm-scroll-hint {
          display: none;
          font-size: 11px;
          color: #6f2dbd;
          margin-bottom: 8px;
          font-weight: 600;
        }
        @media (max-width: 680px) {
          .admin-portal-header {
            padding: 10px 14px;
          }
          .admin-portal-brand {
            font-size: 20px !important;
          }
          .admin-portal-exit-btn {
            padding: 6px 11px !important;
            font-size: 11px !important;
          }
          .admin-portal-tabs-bar {
            padding: 4px 10px;
            gap: 2px;
          }
          .admin-portal-tab-btn {
            padding: 10px 10px;
            font-size: 11.5px;
          }
          .admin-portal-content {
            padding: 14px 12px;
          }
          .admin-portal-content h2 {
            font-size: 17px !important;
            line-height: 1.3;
          }
          .admin-order-card {
            padding: 14px;
            gap: 12px;
          }
          .admin-order-right {
            flex: 1 1 100%;
            width: 100%;
            text-align: left !important;
            border-top: 1px dashed #ede5f5;
            padding-top: 12px;
          }
          .admin-order-actions {
            justify-content: flex-start !important;
          }
          .admin-midtrans-col {
            align-items: flex-start !important;
          }
          .admin-crm-scroll-hint {
            display: block;
          }
        }
      `}</style>

      {/* Top Admin Header Bar */}
      <header className="admin-portal-header">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          <div
            className="admin-portal-brand"
            style={{
              fontFamily: "'Baloo 2', sans-serif",
              fontSize: "24px",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "6px",
            }}
          >
            <span>
              UBI<span style={{ color: "#ffd166" }}>GO</span>
            </span>
            <span
              style={{
                fontSize: "10px",
                fontWeight: 700,
                background: "#ffd166",
                color: "#4b1f82",
                padding: "3px 8px",
                borderRadius: "6px",
                letterSpacing: "0.5px",
              }}
            >
              ADMIN
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="admin-portal-exit-btn"
            onClick={onExitAdmin}
            style={{
              background: "rgba(255,255,255,0.15)",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.3)",
              borderRadius: "50px",
              padding: "7px 14px",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              whiteSpace: "nowrap",
            }}
          >
            <i className="fa-solid fa-arrow-left"></i>
            Home
          </button>

          <button
            type="button"
            onClick={handleAdminLogout}
            title="Logout Admin"
            style={{
              background: "#ef4444",
              color: "#fff",
              border: "none",
              borderRadius: "50px",
              padding: "7px 12px",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <i className="fa-solid fa-power-off"></i>
          </button>
        </div>
      </header>

      {/* Main Navigation Tabs */}
      <div className="admin-portal-tabs-bar">
        {/* Menu Pesanan Masuk dengan Dropdown */}
        <div ref={ordersDropdownRef} style={{ position: "relative" }}>
          <button
            type="button"
            className="admin-portal-tab-btn"
            onClick={() => {
              setActiveTab("orders");
              setIsOrdersDropdownOpen((prev) => !prev);
            }}
            style={{
              borderBottom: activeTab === "orders" ? "3px solid #6f2dbd" : "3px solid transparent",
              color: activeTab === "orders" ? "#6f2dbd" : "#746b80",
            }}
          >
            <i className="fa-solid fa-receipt"></i>
            <span>Pesanan Masuk ({todayIncomingCount})</span>
            <i
              className={`fa-solid ${isOrdersDropdownOpen ? "fa-chevron-up" : "fa-chevron-down"}`}
              style={{ fontSize: "10px", marginLeft: "2px" }}
            ></i>
          </button>

          {isOrdersDropdownOpen && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 4px)",
                left: 0,
                minWidth: "260px",
                maxWidth: "calc(100vw - 24px)",
                maxHeight: "70vh",
                overflowY: "auto",
                background: "#fff",
                borderRadius: "14px",
                border: "1px solid #e5d8f3",
                boxShadow: "0 14px 36px rgba(75, 31, 130, 0.18)",
                padding: "6px",
                zIndex: 250,
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {(
                [
                  {
                    key: "all",
                    label: "Semua Pesanan",
                    icon: "fa-layer-group",
                    count: allValidOrdersCount,
                    badgeBg: "#f1f5f9",
                    badgeColor: "#334155",
                  },
                  {
                    key: "incoming",
                    label: "Pesanan Masuk",
                    icon: "fa-inbox",
                    count: incomingOrdersCount,
                    badgeBg: "#f3e8ff",
                    badgeColor: "#6f2dbd",
                  },
                  {
                    key: "Diproses",
                    label: "Diproses",
                    icon: "fa-mug-hot",
                    count: processingOrdersCount,
                    badgeBg: "#dbeafe",
                    badgeColor: "#1e40af",
                  },
                  {
                    key: "completed",
                    label: "Selesai",
                    icon: "fa-flag-checkered",
                    count: completedOrdersCount,
                    badgeBg: "#dcfce7",
                    badgeColor: "#166534",
                  },
                ] as const
              ).map((item) => {
                const isSelected = activeTab === "orders" && orderMenuFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveTab("orders");
                      setOrderMenuFilter(item.key);
                      setIsOrdersDropdownOpen(false);
                    }}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: "none",
                      background: isSelected ? "#f5eeff" : "transparent",
                      color: isSelected ? "#4b1f82" : "#334155",
                      fontWeight: isSelected ? 800 : 600,
                      fontSize: "12.5px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <i className={`fa-solid ${item.icon}`} style={{ width: "14px", color: "#6f2dbd" }}></i>
                      <span>{item.label}</span>
                    </span>
                    <span
                      style={{
                        background: item.badgeBg,
                        color: item.badgeColor,
                        padding: "2px 8px",
                        borderRadius: "8px",
                        fontSize: "11px",
                        fontWeight: 800,
                      }}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          className="admin-portal-tab-btn"
          onClick={() => {
            setActiveTab("crm");
            setIsOrdersDropdownOpen(false);
          }}
          style={{
            borderBottom: activeTab === "crm" ? "3px solid #6f2dbd" : "3px solid transparent",
            color: activeTab === "crm" ? "#6f2dbd" : "#746b80",
          }}
        >
          <i className="fa-solid fa-users"></i>
          Data Member ({members.length})
        </button>

        <button
          type="button"
          className="admin-portal-tab-btn"
          onClick={() => {
            setActiveTab("broadcast");
            setIsOrdersDropdownOpen(false);
          }}
          style={{
            borderBottom: activeTab === "broadcast" ? "3px solid #6f2dbd" : "3px solid transparent",
            color: activeTab === "broadcast" ? "#6f2dbd" : "#746b80",
          }}
        >
          <i className="fa-solid fa-bullhorn"></i>
          Broadcast Promo
        </button>

        <button
          type="button"
          className="admin-portal-tab-btn"
          onClick={() => {
            setActiveTab("analytics");
            setIsOrdersDropdownOpen(false);
          }}
          style={{
            borderBottom: activeTab === "analytics" ? "3px solid #6f2dbd" : "3px solid transparent",
            color: activeTab === "analytics" ? "#6f2dbd" : "#746b80",
          }}
        >
          <i className="fa-solid fa-chart-line"></i>
          Analitik & Rekap
        </button>
      </div>

      {/* Content Area */}
      <div className="admin-portal-content">
        {/* ============================================================== */}
        {/* TAB 1: ORDER MANAGEMENT                                        */}
        {/* ============================================================== */}
        {activeTab === "orders" && (
          <div>
            {/* Filter Data Pesanan Berdasarkan Waktu (Dropdown) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "18px",
                  flexWrap: "wrap",
                  maxWidth: "100%",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#4b1f82",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <i className="fa-regular fa-calendar"></i>
                    Filter Waktu:
                  </span>

                  <div ref={timeDropdownRef} style={{ position: "relative" }}>
                    <button
                      type="button"
                      onClick={() => setIsTimeDropdownOpen((prev) => !prev)}
                      style={{
                        minWidth: "200px",
                        maxWidth: "calc(100vw - 24px)",
                        padding: "8px 14px",
                        borderRadius: "10px",
                        border: "1px solid #d8c6ee",
                        background: "#fff",
                        color: "#4b1f82",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        boxShadow: "0 2px 8px rgba(75, 31, 130, 0.06)",
                      }}
                    >
                      <span>
                        {orderTimeOptions.find((o) => o.key === orderTimeFilter)?.label || "Hari Ini (Reset 00.00 WIB)"}
                      </span>
                      <i
                        className={`fa-solid ${isTimeDropdownOpen ? "fa-chevron-up" : "fa-chevron-down"}`}
                        style={{ fontSize: "10px", color: "#6f2dbd" }}
                      ></i>
                    </button>

                    {isTimeDropdownOpen && (
                      <div
                        style={{
                          position: "absolute",
                          top: "calc(100% + 6px)",
                          left: 0,
                          minWidth: "220px",
                          maxWidth: "calc(100vw - 24px)",
                          background: "#fff",
                          borderRadius: "12px",
                          border: "1px solid #e5d8f3",
                          boxShadow: "0 12px 30px rgba(75, 31, 130, 0.15)",
                          padding: "6px",
                          zIndex: 200,
                          display: "flex",
                          flexDirection: "column",
                          gap: "3px",
                        }}
                      >
                        {orderTimeOptions.map((tf) => {
                          const isActive = orderTimeFilter === tf.key;
                          return (
                            <button
                              key={tf.key}
                              type="button"
                              onClick={() => {
                                setOrderTimeFilter(tf.key);
                                setIsTimeDropdownOpen(false);
                              }}
                              style={{
                                width: "100%",
                                padding: "9px 12px",
                                borderRadius: "8px",
                                border: "none",
                                background: isActive ? "#f5eeff" : "transparent",
                                color: isActive ? "#4b1f82" : "#334155",
                                fontWeight: isActive ? 800 : 600,
                                fontSize: "12.5px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "8px",
                                textAlign: "left",
                              }}
                            >
                              <span>{tf.label}</span>
                              {isActive && (
                                <i className="fa-solid fa-check" style={{ fontSize: "11px", color: "#6f2dbd" }}></i>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Info Kode Pembayaran Tunai untuk Kasir (4 Digit Acak Harian + Acak Ulang) */}
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    color: "#92400e",
                    borderRadius: "10px",
                    padding: "6px 10px",
                    fontSize: "11.5px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  <i className="fa-solid fa-key"></i>
                  <span>Kode Pembayaran Tunai Kasir:</span>
                  <code
                    style={{
                      background: "#fef3c7",
                      color: "#78350f",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      fontWeight: 900,
                      fontSize: "13px",
                      letterSpacing: "2px",
                    }}
                  >
                    {cashierCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      const nextCode = regenerateCashierPaymentCode();
                      setCashierCode(nextCode);
                      setIsCodeRotatedNotice(true);
                      setTimeout(() => setIsCodeRotatedNotice(false), 2000);
                    }}
                    title="Acak Ulang Kode 4 Digit"
                    style={{
                      background: "#f59e0b",
                      color: "#fff",
                      border: "none",
                      borderRadius: "6px",
                      padding: "4px 9px",
                      fontSize: "11px",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <i className="fa-solid fa-arrows-rotate"></i>
                    <span>{isCodeRotatedNotice ? "Diperbarui!" : "Acak Ulang"}</span>
                  </button>
                </div>
              </div>

            {/* Orders Grid / Cards */}
            <div style={{ display: "grid", gap: "14px", width: "100%" }}>
              {filteredOrders.length === 0 ? (
                <div
                  style={{
                    background: "#fff",
                    padding: "32px 16px",
                    borderRadius: "16px",
                    textAlign: "center",
                    color: "#746b80",
                    fontSize: "13px",
                  }}
                >
                  Tidak ada pesanan dengan filter ini.
                </div>
              ) : (
                filteredOrders.map((ord) => (
                  <div key={ord.orderId} className="admin-order-card">
                    <div className="admin-order-left">
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          marginBottom: "6px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ fontSize: "15px", fontWeight: 900, color: "#6f2dbd" }}>
                          #{ord.orderId}
                        </span>
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: "6px",
                            fontSize: "10px",
                            fontWeight: 800,
                            background: ord.isMember ? "#f3e8ff" : "#f1f5f9",
                            color: ord.isMember ? "#6f2dbd" : "#475569",
                            maxWidth: "100%",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {ord.isMember ? `👑 Member (${ord.customerName})` : `👤 Guest (${ord.customerName})`}
                        </span>
                        <span style={{ fontSize: "11px", color: "#746b80" }}>• {ord.date}</span>
                      </div>

                      <div
                        style={{
                          fontSize: "12px",
                          color: "#475569",
                          marginBottom: "8px",
                          lineHeight: "1.45",
                          overflowWrap: "anywhere",
                        }}
                      >
                        <i className="fa-brands fa-whatsapp" style={{ color: "#25d366", marginRight: "6px" }}></i>
                        {ord.customerPhone} • {ord.orderType === "pickup" ? "🏬 Ambil di Outlet" : `🛵 Delivery (${ord.deliveryAddress})`}
                      </div>

                      {/* Items */}
                      <div
                        style={{
                          background: "#faf7fd",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          fontSize: "11px",
                          lineHeight: "1.45",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {ord.items.map((it, idx) => (
                          <div key={idx} style={{ marginBottom: "4px" }}>
                            <strong>{it.quantity}x {it.menuName}</strong> ({it.sizeLabel}) - Gula {it.sugarLevel}, Es {it.iceLevel}
                            {it.toppings.length > 0 && ` + ${it.toppings.join(", ")}`}
                          </div>
                        ))}

                        {/* Catatan untuk Barista */}
                        {(ord.baristaNote || ord.note) && (
                          <div style={{ color: "#7c2d12", background: "#fef3c7", padding: "6px 8px", borderRadius: "6px", marginTop: "6px" }}>
                            <strong>☕ Catatan Barista:</strong> "{ord.baristaNote || ord.note}"
                          </div>
                        )}

                        {/* Rincian Delivery */}
                        {ord.orderType === "delivery" && (
                          <div style={{ color: "#1e3a8a", background: "#eff6ff", padding: "6px 8px", borderRadius: "6px", marginTop: "6px" }}>
                            <strong>🛵 Antar ke Alamat:</strong> Jarak {ord.deliveryDistanceKm || 0} km • Ongkir {formatRupiah(ord.deliveryFee || 0)}
                            <br />
                            <em>{ord.deliveryAddress} {ord.deliveryBenchmark ? `(Patokan: ${ord.deliveryBenchmark})` : ""}</em>
                          </div>
                        )}

                        {/* Loyalitas Member */}
                        {ord.isMember && ord.status !== "Selesai" && (
                          <div style={{ color: "#16a34a", marginTop: "6px", fontWeight: 700 }}>
                            ⭐ +{ord.pointsEarned || ord.totalCups} Poin Loyalitas akan otomatis masuk ke akun Member saat status Selesai!
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="admin-order-right">
                      <div style={{ fontSize: "11px", color: "#746b80" }}>
                        Metode Bayar:{" "}
                        <strong style={{ color: ord.paymentMethod === "Tunai" ? "#4b1f82" : "#16a34a" }}>
                          {ord.paymentMethod === "QRIS"
                            ? "🟢 QRIS Resmi"
                            : ord.paymentMethod === "Virtual Account"
                            ? `🏦 VA ${ord.selectedVaBank || "Bank"}`
                            : "💵 Tunai di Tempat"}
                        </strong>
                      </div>

                      {/* Status Pembayaran Tunai (Lunas Tunai vs Menunggu Pembayaran di Kasir) */}
                      {ord.paymentMethod === "Tunai" && (
                        <div style={{ marginTop: "4px" }}>
                          {ord.cashPaymentStatus === "paid" ? (
                            <span
                              style={{
                                display: "inline-block",
                                fontSize: "11px",
                                fontWeight: 800,
                                color: "#166534",
                                background: "#dcfce7",
                                border: "1px solid #86efac",
                                padding: "3px 8px",
                                borderRadius: "6px",
                              }}
                            >
                              🟢 Lunas Tunai
                            </span>
                          ) : (
                            <span
                              style={{
                                display: "inline-block",
                                fontSize: "11px",
                                fontWeight: 800,
                                color: "#854d0e",
                                background: "#fef9c3",
                                border: "1px solid #fde047",
                                padding: "3px 8px",
                                borderRadius: "6px",
                              }}
                            >
                              ⏳ Menunggu Pembayaran di Kasir
                            </span>
                          )}
                        </div>
                      )}

                      {/* Status Label Midtrans (Langkah 4) */}
                      {(ord.paymentMethod === "QRIS" || ord.paymentMethod === "Virtual Account") && (
                        <div style={{ marginTop: "4px" }}>
                          {ord.midtransStatus === "settlement" ? (
                            <span
                              style={{
                                display: "inline-block",
                                fontSize: "11px",
                                fontWeight: 800,
                                color: "#166534",
                                background: "#dcfce7",
                                border: "1px solid #86efac",
                                padding: "3px 8px",
                                borderRadius: "6px",
                              }}
                            >
                              🟢 Lunas Midtrans
                            </span>
                          ) : (
                            <div className="admin-midtrans-col">
                              <span
                                style={{
                                  display: "inline-block",
                                  fontSize: "11px",
                                  fontWeight: 800,
                                  color: "#854d0e",
                                  background: "#fef9c3",
                                  border: "1px solid #fde047",
                                  padding: "3px 8px",
                                  borderRadius: "6px",
                                }}
                              >
                                ⏳ Menunggu Pembayaran Midtrans
                              </span>
                              <button
                                type="button"
                                title="Klik untuk simulasi webhook masuk (Sandbox)"
                                onClick={async () => {
                                  try {
                                    await fetch("/api/midtrans/simulate-webhook", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ orderId: ord.orderId, transaction_status: "settlement" }),
                                    });
                                    handleUpdateOrderStatus(ord.orderId, "Diproses");
                                    const updated = orders.map((o) =>
                                      o.orderId === ord.orderId
                                        ? { ...o, midtransStatus: "settlement" as const, status: "Diproses" as const }
                                        : o
                                    );
                                    setOrders(updated);
                                    saveOrders(updated);
                                    playChimeSound();
                                  } catch (e) {
                                    console.error(e);
                                  }
                                }}
                                style={{
                                  fontSize: "10px",
                                  padding: "2px 7px",
                                  borderRadius: "4px",
                                  background: "#6f2dbd",
                                  color: "#fff",
                                  border: "none",
                                  cursor: "pointer",
                                  fontWeight: 700,
                                }}
                              >
                                ⚡ Simulasi Webhook Lunas
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      <div style={{ fontSize: "18px", fontWeight: 900, color: "#4b1f82", margin: "4px 0" }}>
                        {formatRupiah(ord.totalAmount)}
                      </div>

                      <div style={{ marginBottom: "10px" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "4px 10px",
                            borderRadius: "8px",
                            fontSize: "11px",
                            fontWeight: 800,
                            background:
                              ord.status === "Selesai"
                                ? "#dcfce7"
                                : ord.status === "Diproses"
                                ? "#fef9c3"
                                : ord.status === "Dibatalkan"
                                ? "#fee2e2"
                                : "#ede9fe",
                            color:
                              ord.status === "Selesai"
                                ? "#15803d"
                                : ord.status === "Diproses"
                                ? "#854d0e"
                                : ord.status === "Dibatalkan"
                                ? "#991b1b"
                                : "#6f2dbd",
                          }}
                        >
                          {ord.status}
                        </span>
                      </div>

                      {/* Status Action Buttons */}
                      <div className="admin-order-actions">
                        {(ord.status === "Menunggu Proses" || ord.status === "Menunggu Konfirmasi") && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(ord.orderId, "Diproses")}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "8px",
                              border: "none",
                              background: "#fef08a",
                              color: "#854d0e",
                              fontSize: "11px",
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            Siap Diproses
                          </button>
                        )}

                        {ord.status !== "Selesai" && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(ord.orderId, "Selesai")}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "8px",
                              border: "none",
                              background: "#22c55e",
                              color: "#fff",
                              fontSize: "11px",
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            ✓ Selesai
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: CRM & MEMBER DATABASE                                   */}
        {/* ============================================================== */}
        {activeTab === "crm" && (
          <div>
            <div style={{ marginBottom: "18px" }}>
              <h2 style={{ fontSize: "20px", fontWeight: 800, margin: 0 }}>
                Data Member & Customer Relationship Management (CRM)
              </h2>
              <p style={{ fontSize: "12px", color: "#746b80", margin: "4px 0 0" }}>
                Total {members.length} member terdaftar dalam ekosistem loyalitas UBIGO
              </p>
            </div>

            <div className="admin-crm-scroll-hint">
              ← Geser tabel ke samping untuk melihat seluruh data member →
            </div>

            <div
              style={{
                background: "#fff",
                borderRadius: "16px",
                border: "1px solid #ede5f5",
                overflowX: "auto",
                WebkitOverflowScrolling: "touch",
                maxWidth: "100%",
                boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
              }}
            >
              <table style={{ width: "100%", minWidth: "600px", borderCollapse: "collapse", fontSize: "12px" }}>
                <thead>
                  <tr style={{ background: "#f8f5fc", borderBottom: "1px solid #ede5f5", textAlign: "left" }}>
                    <th style={{ padding: "12px 14px", fontWeight: 800, color: "#4b1f82" }}>MEMBER</th>
                    <th style={{ padding: "12px 14px", fontWeight: 800, color: "#4b1f82" }}>EMAIL</th>
                    <th style={{ padding: "12px 14px", fontWeight: 800, color: "#4b1f82" }}>TANGGAL GABUNG</th>
                    <th style={{ padding: "12px 14px", fontWeight: 800, color: "#4b1f82" }}>POIN AKTIF</th>
                    <th style={{ padding: "12px 14px", fontWeight: 800, color: "#4b1f82" }}>TOTAL BELANJA</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} style={{ borderBottom: "1px solid #f3e8ff" }}>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <img
                            src={m.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${m.username}`}
                            alt={m.username}
                            style={{ width: "34px", height: "34px", borderRadius: "50%", background: "#f3e7ff", flexShrink: 0 }}
                          />
                          <div>
                            <strong>{m.username}</strong>
                            <div style={{ fontSize: "10px", color: "#746b80" }}>ID: {m.id}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "12px 14px", color: "#554a63", wordBreak: "break-word" }}>{m.email}</td>
                      <td style={{ padding: "12px 14px", color: "#746b80", whiteSpace: "nowrap" }}>{m.joinedAt}</td>
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            background: "#ffd166",
                            color: "#4b1f82",
                            padding: "4px 10px",
                            borderRadius: "10px",
                            fontWeight: 900,
                            fontSize: "12px",
                          }}
                        >
                          ⭐ {m.points} Poin
                        </span>
                      </td>
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <strong>{formatRupiah(m.totalSpent)}</strong>
                        <div style={{ fontSize: "10px", color: "#746b80" }}>{m.totalCupsBought} cup dibeli</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: BROADCAST PROMO MASSAL                                  */}
        {/* ============================================================== */}
        {activeTab === "broadcast" && (
          <div style={{ maxWidth: "680px" }}>
            <div style={{ marginBottom: "20px" }}>
              <h2 style={{ fontSize: "20px", fontWeight: 800, margin: 0 }}>
                Kirim Broadcast Promo & Pengumuman Member
              </h2>
              <p style={{ fontSize: "12px", color: "#746b80", margin: "4px 0 0" }}>
                Pesan yang dikirim di sini akan langsung muncul di 🔔 Lonceng Notifikasi seluruh member terdaftar.
              </p>
            </div>

            {broadcastSuccess && (
              <div
                style={{
                  background: "#dcfce7",
                  border: "1px solid #86efac",
                  color: "#166534",
                  padding: "12px 16px",
                  borderRadius: "12px",
                  fontWeight: 700,
                  fontSize: "12px",
                  marginBottom: "16px",
                }}
              >
                ✓ Broadcast berhasil dikirim ke seluruh {members.length} member UBIGO!
              </div>
            )}

            <div
              style={{
                background: "#fff",
                padding: "18px",
                borderRadius: "18px",
                border: "1px solid #ede5f5",
                boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
                width: "100%",
                maxWidth: "100%",
              }}
            >
              <form onSubmit={handleSendBroadcast}>
                <div className="form-group">
                  <label>Tipe Notifikasi</label>
                  <select
                    value={broadcastType}
                    onChange={(e) => setBroadcastType(e.target.value as "promo" | "system" | "order")}
                    style={{ width: "100%", maxWidth: "100%" }}
                  >
                    <option value="promo">📣 Promo Diskon / Cashback</option>
                    <option value="system">ℹ️ Informasi / Pengumuman Outlet</option>
                    <option value="order">🥤 Pengingat Menu / Menu Baru</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Judul Pesan Broadcast</label>
                  <input
                    type="text"
                    placeholder="Contoh: 🎉 PROMO SPESIAL TUKAR POIN HARI INI!"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    style={{ width: "100%", maxWidth: "100%" }}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Isi Pesan Lengkap</label>
                  <textarea
                    rows={4}
                    placeholder="Tuliskan detail promo atau pengumuman yang ingin disampaikan ke member..."
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    style={{ width: "100%", maxWidth: "100%" }}
                    required
                  ></textarea>
                </div>

                <button
                  type="submit"
                  className="submit-order"
                  style={{
                    background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    whiteSpace: "normal",
                    lineHeight: "1.35",
                    textAlign: "center",
                  }}
                >
                  <i className="fa-solid fa-paper-plane"></i>
                  Kirim Broadcast ke Seluruh Member Sekarang
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: ANALYTICS & REKAP PENJUALAN (CHART.JS)                   */}
        {/* ============================================================== */}
        {activeTab === "analytics" && (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "18px",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                <h2 style={{ fontSize: "20px", fontWeight: 800, margin: 0 }}>
                  Dashboard Analitik & Rekap Penjualan
                </h2>
                <p style={{ fontSize: "12px", color: "#746b80", margin: "4px 0 0" }}>
                  Ringkasan metrik penjualan, tren omset, dan utilisasi poin loyalitas
                </p>
              </div>

              {/* Timeframe Filter */}
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(["harian", "mingguan", "bulanan"] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setAnalyticsTimeframe(tf)}
                    style={{
                      padding: "6px 14px",
                      borderRadius: "8px",
                      border: "none",
                      fontSize: "11px",
                      fontWeight: 800,
                      cursor: "pointer",
                      textTransform: "capitalize",
                      background: analyticsTimeframe === tf ? "#4b1f82" : "#fff",
                      color: analyticsTimeframe === tf ? "#fff" : "#4b1f82",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
                    }}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Metric Cards */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))",
                gap: "12px",
                marginBottom: "20px",
                width: "100%",
              }}
            >
              <div style={{ background: "#fff", padding: "14px", borderRadius: "16px", border: "1px solid #ede5f5", minWidth: 0 }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#746b80", textTransform: "uppercase" }}>
                  Total Pendapatan
                </div>
                <div style={{ fontSize: "18px", fontWeight: 900, color: "#6f2dbd", margin: "4px 0", wordBreak: "break-word" }}>
                  {formatRupiah(totalRevenue)}
                </div>
                <div style={{ fontSize: "10px", color: "#16a34a", fontWeight: 700 }}>
                  ↑ +18.4% dari periode lalu
                </div>
              </div>

              <div style={{ background: "#fff", padding: "14px", borderRadius: "16px", border: "1px solid #ede5f5", minWidth: 0 }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#746b80", textTransform: "uppercase" }}>
                  Total Cup Terjual
                </div>
                <div style={{ fontSize: "18px", fontWeight: 900, color: "#4b1f82", margin: "4px 0" }}>
                  {totalCupsSold} Cup
                </div>
                <div style={{ fontSize: "10px", color: "#16a34a", fontWeight: 700 }}>
                  ↑ Tingkat repeat order tinggi
                </div>
              </div>

              <div style={{ background: "#fff", padding: "14px", borderRadius: "16px", border: "1px solid #ede5f5", minWidth: 0 }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#746b80", textTransform: "uppercase" }}>
                  Member Terdaftar
                </div>
                <div style={{ fontSize: "18px", fontWeight: 900, color: "#f4b400", margin: "4px 0" }}>
                  {members.length} Member
                </div>
                <div style={{ fontSize: "10px", color: "#746b80" }}>
                  Loyalitas & retensi pelanggan
                </div>
              </div>

              <div style={{ background: "#fff", padding: "14px", borderRadius: "16px", border: "1px solid #ede5f5", minWidth: 0 }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#746b80", textTransform: "uppercase" }}>
                  Poin Ditukarkan
                </div>
                <div style={{ fontSize: "18px", fontWeight: 900, color: "#dc2626", margin: "4px 0" }}>
                  {totalPointsRedeemed} Poin
                </div>
                <div style={{ fontSize: "10px", color: "#746b80" }}>
                  Program 12 Poin = Gratis 1 Cup
                </div>
              </div>
            </div>

            {/* Charts Row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
                gap: "16px",
                width: "100%",
              }}
            >
              {/* Line Chart */}
              <div
                style={{
                  background: "#fff",
                  padding: "16px",
                  borderRadius: "18px",
                  border: "1px solid #ede5f5",
                  minWidth: 0,
                  overflow: "hidden",
                }}
              >
                <h3 style={{ fontSize: "13.5px", fontWeight: 800, margin: "0 0 14px" }}>
                  Tren Penjualan & Pendapatan ({analyticsTimeframe})
                </h3>
                <div style={{ height: "220px", position: "relative", width: "100%" }}>
                  <Line
                    data={revenueChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </div>

              {/* Bar Chart */}
              <div
                style={{
                  background: "#fff",
                  padding: "16px",
                  borderRadius: "18px",
                  border: "1px solid #ede5f5",
                  minWidth: 0,
                  overflow: "hidden",
                }}
              >
                <h3 style={{ fontSize: "13.5px", fontWeight: 800, margin: "0 0 14px" }}>
                  Penjualan per Varian Produk
                </h3>
                <div style={{ height: "220px", position: "relative", width: "100%" }}>
                  <Bar
                    data={productChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </div>

              {/* Doughnut Chart */}
              <div
                style={{
                  background: "#fff",
                  padding: "16px",
                  borderRadius: "18px",
                  border: "1px solid #ede5f5",
                  minWidth: 0,
                  overflow: "hidden",
                }}
              >
                <h3 style={{ fontSize: "13.5px", fontWeight: 800, margin: "0 0 14px" }}>
                  Proporsi Transaksi: Member vs Guest
                </h3>
                <div style={{ height: "220px", display: "flex", justifyContent: "center", position: "relative", width: "100%" }}>
                  <Doughnut
                    data={customerTypeData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
