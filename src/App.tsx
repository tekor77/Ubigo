import React, { useState, useEffect, useRef } from "react";
import { MenuItem, CartItem, MemberUser, OrderRecord, BroadcastNotification } from "./types";
import {
  getStoredMembers,
  saveMembers,
  getStoredOrders,
  saveOrders,
  getStoredPendingOrders,
  savePendingOrders,
  PENDING_ORDER_TTL_MS,
  getCashierPaymentCode,
  getStoredNotifications,
  saveNotifications,
  getActiveMember,
  setActiveMember,
  calculateGojekDeliveryFee,
  calculateDeliveryFee,
  calculateHaversineDistance,
  UBIGO_OUTLET_COORDS,
  playChimeSound,
} from "./services/store";
import { AuthModal } from "./components/AuthModal";
import { MemberProfileModal } from "./components/MemberProfileModal";
import { NotificationModal } from "./components/NotificationModal";
import { AdminPortal } from "./components/AdminPortal";

const MENU_ITEMS: MenuItem[] = [
  {
    id: "ubigo-original",
    name: "UBIGO Original",
    badge: "ORIGINAL",
    sizeBadge: { type: "small", label: "CUP KECIL", oz: "14 OZ" },
    image: "/assets/images/ubigo-original.png",
    description: "Perpaduan ubi ungu lembut dengan rasa creamy dan menyegarkan.",
  },
  {
    id: "ubigo-cheese",
    name: "UBIGO Cheese",
    badge: "CHEESE",
    isPopular: true,
    sizeBadge: { type: "big", label: "CUP BESAR", oz: "18 OZ" },
    image: "/assets/images/ubigo-cheese.png",
    description: "UBIGO creamy dengan tambahan topping keju yang gurih dan nikmat.",
  },
  {
    id: "ubigo-choco",
    name: "UBIGO Choco",
    badge: "CHOCO",
    sizeBadge: { type: "big", label: "CUP BESAR", oz: "18 OZ" },
    image: "/assets/images/ubigo-choco.png",
    description: "Perpaduan ubi ungu creamy dengan sentuhan rasa cokelat yang nikmat.",
  },
];

const TOPPING_OPTIONS = [
  { id: "keju", name: "Extra Keju Parut", price: 2000 },
  { id: "boba", name: "Boba Brown Sugar", price: 2000 },
  { id: "jelly", name: "Grass Jelly Segar", price: 2000 },
];

export default function App() {
  // Navigation & Scroll State
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");

  // Admin Portal State (Route / Hash trigger)
  const [isAdminPortal, setIsAdminPortal] = useState(false);

  useEffect(() => {
    const checkAdminRoute = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const isParamAdmin = searchParams.get("page") === "admin-portal" || searchParams.get("admin") === "true";
      const isHashAdmin = window.location.hash === "#admin-ubigo" || window.location.hash === "#admin-portal";
      setIsAdminPortal(isParamAdmin || isHashAdmin);
    };

    // If lingering #admin-ubigo or #admin-portal exists from previous session on initial load, clean URL so main website opens first
    if (window.location.hash === "#admin-ubigo" || window.location.hash === "#admin-portal") {
      window.history.replaceState(null, "", window.location.pathname);
      setIsAdminPortal(false);
    } else {
      checkAdminRoute();
    }

    window.addEventListener("popstate", checkAdminRoute);
    window.addEventListener("hashchange", checkAdminRoute);
    return () => {
      window.removeEventListener("popstate", checkAdminRoute);
      window.removeEventListener("hashchange", checkAdminRoute);
    };
  }, []);

  // Membership & Storage State
  const [currentMember, setCurrentMember] = useState<MemberUser | null>(getActiveMember());
  const [members, setMembers] = useState<MemberUser[]>(getStoredMembers());
  const [orders, setOrders] = useState<OrderRecord[]>(getStoredOrders());
  const [pendingOrders, setPendingOrders] = useState<OrderRecord[]>(getStoredPendingOrders());
  const [notifications, setNotifications] = useState<BroadcastNotification[]>(getStoredNotifications());

  // Modals for Member Features
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

  // Store Operating Hours (WIB = UTC+7)
  const [isStoreOpen, setIsStoreOpen] = useState(true);
  const [currentWibTime, setCurrentWibTime] = useState("");

  useEffect(() => {
    const checkOperatingHours = () => {
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const wibDate = new Date(utc + 3600000 * 7);
      const hours = wibDate.getHours();
      const minutes = wibDate.getMinutes();

      const timeString = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} WIB`;
      setCurrentWibTime(timeString);

      if (hours >= 8 && hours < 15) {
        setIsStoreOpen(true);
      } else {
        setIsStoreOpen(false);
      }
    };

    checkOperatingHours();
    const interval = setInterval(checkOperatingHours, 60000);
    return () => clearInterval(interval);
  }, []);

  // Multi-Item Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState<"customize" | "cart">("customize");

  // Single Item Builder (Configurator)
  const [builderMenu, setBuilderMenu] = useState<string>("UBIGO Original");
  const [builderSize, setBuilderSize] = useState<"small" | "large">("small");
  const [builderSugar, setBuilderSugar] = useState<string>("Normal (100%)");
  const [builderIce, setBuilderIce] = useState<string>("Normal");
  const [builderToppings, setBuilderToppings] = useState<string[]>([]);
  const [builderQuantity, setBuilderQuantity] = useState<number>(1);

  // Checkout Info
  const [customerName, setCustomerName] = useState(currentMember ? currentMember.username : "");
  const [customerPhone, setCustomerPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const [orderType, setOrderType] = useState<"pickup" | "delivery">("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryBenchmark, setDeliveryBenchmark] = useState("");
  const [deliveryDistanceKm, setDeliveryDistanceKm] = useState<number>(2); // Default 2 km
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [geoErrorMsg, setGeoErrorMsg] = useState<string | null>(null);
  const [isPromoChecked, setIsPromoChecked] = useState(false);
  const [isRedeemPointsChecked, setIsRedeemPointsChecked] = useState(false); // 12 Points = Free 1 Cup
  const [paymentMethod, setPaymentMethod] = useState<"QRIS" | "Virtual Account" | "Tunai">("QRIS");
  const [selectedVaBank, setSelectedVaBank] = useState<"BCA" | "Mandiri" | "BNI" | "BRI">("BCA");
  const [isMidtransPaying, setIsMidtransPaying] = useState(false);
  const [isCheckingMidtransStatus, setIsCheckingMidtransStatus] = useState(false);
  const [midtransActiveToken, setMidtransActiveToken] = useState<{
    token?: string;
    qrCodeUrl?: string;
    qrString?: string;
    redirectUrl?: string;
    expiryTime?: string | null;
    isProduction?: boolean;
    order: OrderRecord;
  } | null>(null);
  const [pendingMidtransMeta, setPendingMidtransMeta] = useState<
    Record<string, { token?: string; qrCodeUrl?: string; qrString?: string; redirectUrl?: string; expiryTime?: string | null; isProduction?: boolean }>
  >({});
  const midtransPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [orderNote, setOrderNote] = useState(""); // Catatan untuk Barista
  const [isQrisPaymentModalOpen, setIsQrisPaymentModalOpen] = useState(false);
  const [qrisSuccessOrder, setQrisSuccessOrder] = useState<OrderRecord | null>(null);
  const [cashPendingOrder, setCashPendingOrder] = useState<{
    order: OrderRecord;
    whatsappURL: string;
    isConfirmed: boolean;
  } | null>(null);
  const [showCashCodeForm, setShowCashCodeForm] = useState(false);
  const [cashCodeInput, setCashCodeInput] = useState("");
  const [cashCodeError, setCashCodeError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const modalOverlayRef = useRef<HTMLDivElement>(null);

  // Muat Midtrans Snap SDK secara dinamis sesuai konfigurasi /api/midtrans/config
  useEffect(() => {
    let cancelled = false;
    fetch("/api/midtrans/config")
      .then((r) => r.json())
      .then((cfg: { clientKey?: string; snapJsUrl?: string }) => {
        if (cancelled || !cfg?.snapJsUrl || !cfg?.clientKey) return;
        const existing = document.getElementById("midtrans-snap-script") as HTMLScriptElement | null;
        if (
          existing &&
          existing.src === cfg.snapJsUrl &&
          existing.getAttribute("data-client-key") === cfg.clientKey
        ) {
          return;
        }
        if (existing) existing.remove();
        const script = document.createElement("script");
        script.id = "midtrans-snap-script";
        script.type = "text/javascript";
        script.src = cfg.snapJsUrl;
        script.setAttribute("data-client-key", cfg.clientKey);
        script.async = true;
        document.body.appendChild(script);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (midtransPollRef.current) {
        clearInterval(midtransPollRef.current);
        midtransPollRef.current = null;
      }
    };
  }, []);

  const stopMidtransPolling = () => {
    if (midtransPollRef.current) {
      clearInterval(midtransPollRef.current);
      midtransPollRef.current = null;
    }
  };

  // Pembersihan otomatis pesanan pending yang melewati batas waktu 1 jam & sinkronisasi lintas tab
  useEffect(() => {
    const cleanupExpiredPending = () => {
      const now = Date.now();
      setPendingOrders((prev) => {
        const valid = prev.filter((o) => {
          const deadline = typeof o.expiresAt === "number" ? o.expiresAt : o.timestamp + PENDING_ORDER_TTL_MS;
          return now <= deadline;
        });
        if (valid.length !== prev.length) {
          savePendingOrders(valid);
          setCashPendingOrder((curr) => {
            if (curr && !curr.isConfirmed) {
              const stillValid = valid.some((v) => v.orderId === curr.order.orderId);
              if (!stillValid) {
                showToast("⏰ Batas waktu pembayaran 1 jam habis. Pesanan otomatis dibatalkan & dihapus.");
                return null;
              }
            }
            return curr;
          });
          setMidtransActiveToken((curr) => {
            if (curr) {
              const stillValid = valid.some((v) => v.orderId === curr.order.orderId);
              if (!stillValid) {
                stopMidtransPolling();
                showToast("⏰ Batas waktu pembayaran 1 jam habis. Pesanan otomatis dibatalkan & dihapus.");
                return null;
              }
            }
            return curr;
          });
          return valid;
        }
        return prev;
      });
    };

    cleanupExpiredPending();
    const interval = setInterval(cleanupExpiredPending, 10000);

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === "ubigo_orders_db") {
        setOrders(getStoredOrders());
      } else if (e.key === "ubigo_pending_orders_db") {
        setPendingOrders(getStoredPendingOrders());
      } else if (e.key === "ubigo_members_db") {
        const latestMembers = getStoredMembers();
        setMembers(latestMembers);
        const active = getActiveMember();
        if (active) {
          const refreshed = latestMembers.find((m) => m.id === active.id);
          if (refreshed) {
            setCurrentMember(refreshed);
            setActiveMember(refreshed);
          }
        }
      } else if (e.key === "ubigo_notifications_db") {
        setNotifications(getStoredNotifications());
      }
    };

    window.addEventListener("storage", handleStorageSync);
    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", handleStorageSync);
    };
  }, []);

  const promotePaidOrderToAdmin = (paidOrder: OrderRecord) => {
    // Hapus dari daftar pending sementara
    const remainingPending = getStoredPendingOrders().filter(
      (p) => p.orderId !== paidOrder.orderId
    );
    setPendingOrders(remainingPending);
    savePendingOrders(remainingPending);

    // Masukkan ke daftar pesanan resmi Dashboard Admin (hindari duplikat)
    const currentStored = getStoredOrders();
    const exists = currentStored.some((o) => o.orderId === paidOrder.orderId);
    const nextOrders = exists
      ? currentStored.map((o) => (o.orderId === paidOrder.orderId ? paidOrder : o))
      : [paidOrder, ...currentStored];
    setOrders(nextOrders);
    saveOrders(nextOrders);

    // Potong poin member jika menukarkan 12 poin saat pesanan ini lunas
    if (paidOrder.isMember && paidOrder.pointsRedeemed > 0 && paidOrder.memberId) {
      const latestMembers = getStoredMembers();
      const updatedMembers = latestMembers.map((m) =>
        m.id === paidOrder.memberId
          ? { ...m, points: Math.max(0, m.points - paidOrder.pointsRedeemed) }
          : m
      );
      setMembers(updatedMembers);
      saveMembers(updatedMembers);
      if (currentMember && currentMember.id === paidOrder.memberId) {
        const updatedUser = updatedMembers.find((m) => m.id === currentMember.id) || currentMember;
        setCurrentMember(updatedUser);
        setActiveMember(updatedUser);
      }
    }

    // Kirim notifikasi pesanan masuk (lunas)
    const newOrderNotif: BroadcastNotification = {
      id: `notif-${Date.now()}`,
      title: `🧾 Pesanan Lunas #${paidOrder.orderId}`,
      message: `Pembayaran pesanan #${paidOrder.orderId} (${paidOrder.totalCups} cup) berhasil dikonfirmasi. Status saat ini: Menunggu Proses oleh barista UBIGO.`,
      target: paidOrder.isMember && paidOrder.memberId ? paidOrder.memberId : "all",
      type: "order",
      timestamp: Date.now(),
      dateStr: paidOrder.date,
      isReadBy: [],
    };
    const nextNotifs = [newOrderNotif, ...getStoredNotifications()];
    setNotifications(nextNotifs);
    saveNotifications(nextNotifs);
  };

  const finalizePaidMidtransOrder = (settledOrder: OrderRecord) => {
    stopMidtransPolling();

    const updated: OrderRecord = {
      ...settledOrder,
      midtransStatus: "settlement",
      status: "Menunggu Proses",
      paymentConfirmedAt: Date.now(),
      expiresAt: undefined,
    };

    promotePaidOrderToAdmin(updated);

    // Keranjang belanja baru dikosongkan setelah pembayaran resmi dinyatakan LUNAS
    setCart([]);

    try {
      const snapClient = (window as any).snap;
      if (snapClient && typeof snapClient.hide === "function") {
        snapClient.hide();
      }
    } catch {
      // ignore
    }

    playChimeSound();
    setQrisSuccessOrder(updated);
    setIsCartModalOpen(false);
    setMidtransActiveToken(null);
    setIsQrisPaymentModalOpen(true);
    showToast(`🟢 Pembayaran Lunas! Pesanan #${settledOrder.orderId} berstatus Menunggu Proses.`);
  };

  // Konfirmasi Pembayaran Tunai di Kasir dengan Kode Pembayaran 4 digit -> masuk Admin & status "Menunggu Proses"
  const handleConfirmCashPayment = (orderToConfirm: OrderRecord, submittedCode: string) => {
    const cleanCode = submittedCode.replace(/[^0-9]/g, "");
    const activeCashierCode = getCashierPaymentCode();
    if (cleanCode.length !== 4 || cleanCode !== activeCashierCode) {
      setCashCodeError("Kode Pembayaran tidak valid. Silakan minta Kode Pembayaran 4 digit yang benar dari kasir.");
      return;
    }

    const deadline =
      typeof orderToConfirm.expiresAt === "number"
        ? orderToConfirm.expiresAt
        : orderToConfirm.timestamp + PENDING_ORDER_TTL_MS;
    if (Date.now() > deadline) {
      const remaining = getStoredPendingOrders().filter((p) => p.orderId !== orderToConfirm.orderId);
      setPendingOrders(remaining);
      savePendingOrders(remaining);
      setCashPendingOrder(null);
      setShowCashCodeForm(false);
      setCashCodeInput("");
      setCashCodeError(null);
      showToast("⏰ Batas waktu 1 jam telah habis. Pesanan otomatis dibatalkan & dihapus.");
      return;
    }

    const updatedOrder: OrderRecord = {
      ...orderToConfirm,
      cashPaymentStatus: "paid",
      status: "Menunggu Proses",
      paymentConfirmedAt: Date.now(),
      expiresAt: undefined,
    };

    promotePaidOrderToAdmin(updatedOrder);

    playChimeSound();
    setShowCashCodeForm(false);
    setCashCodeInput("");
    setCashCodeError(null);
    setCashPendingOrder((prev) =>
      prev ? { ...prev, order: updatedOrder, isConfirmed: true } : null
    );
    showToast(`🟢 Kode Valid! Pesanan #${updatedOrder.orderId} berstatus Menunggu Proses & masuk Dashboard Admin.`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Fungsi Deteksi Jarak Otomatis via Web Geolocation API & Haversine Formula ke Outlet Kademangaran
  const detectUserLocation = (silent = false) => {
    if (!navigator.geolocation) {
      setGeoStatus("error");
      setGeoErrorMsg("Peramban Anda tidak mendukung sensor GPS Geolocation.");
      if (!silent) showToast("⚠️ Peramban Anda tidak mendukung GPS Geolocation.");
      return;
    }

    setGeoStatus("loading");
    setGeoErrorMsg(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserCoords({ lat, lng });
        const rawDistance = calculateHaversineDistance(lat, lng);
        // Minimal 1 km untuk estimasi perhitungan tarif (1-2 km)
        const calculatedDistance = Math.max(1, rawDistance);
        setDeliveryDistanceKm(calculatedDistance);
        setGeoStatus("success");
        setGeoErrorMsg(null);

        // Jika alamat masih kosong, coba lookup nama lokasi secara otomatis
        if (!deliveryAddress.trim()) {
          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
            .then((r) => r.json())
            .then((data) => {
              if (data && data.display_name && !deliveryAddress.trim()) {
                setDeliveryAddress(data.display_name);
              }
            })
            .catch(() => {});
        }

        if (!silent) {
          showToast(`📍 GPS Terdeteksi! Jarak ${calculatedDistance} km ke Outlet UBIGO.`);
        }
      },
      (err) => {
        let msg = "Gagal membaca titik GPS perangkat.";
        if (err.code === 1) {
          msg = "Izin lokasi GPS belum diaktifkan di browser. Silakan izinkan akses lokasi.";
        } else if (err.code === 2) {
          msg = "Titik GPS tidak ditemukan. Pastikan sensor lokasi perangkat aktif.";
        } else if (err.code === 3) {
          msg = "Waktu pencarian sinyal GPS habis (timeout).";
        }
        setGeoStatus("error");
        setGeoErrorMsg(msg);
        if (!silent) {
          showToast("⚠️ Izin GPS dibutuhkan untuk hitung jarak otomatis.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  };

  // Keep customer name synced when member logs in/out
  useEffect(() => {
    if (currentMember) {
      setCustomerName(currentMember.username);
    }
  }, [currentMember]);

  // Unread notification count for current member
  const unreadNotifCount =
    currentMember && Array.isArray(notifications)
      ? notifications.filter(
          (n) =>
            (n.target === "all" || n.target === currentMember.id) &&
            Array.isArray(n.isReadBy) &&
            !n.isReadBy.includes(currentMember.id)
        ).length
      : 0;

  // Scroll tracking for Navbar & Active Sections
  useEffect(() => {
    if (isAdminPortal) return;

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);

      const sections = ["home", "menu", "promo", "lokasi"];
      let current = "home";

      for (const sectionId of sections) {
        const el = document.getElementById(sectionId);
        if (el) {
          const top = el.offsetTop - 160;
          const height = el.offsetHeight;
          if (window.scrollY >= top && window.scrollY < top + height) {
            current = sectionId;
          }
        }
      }
      setActiveSection(current);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isAdminPortal]);

  // IntersectionObserver for reveal animations
  useEffect(() => {
    if (isAdminPortal) return;

    const targets = document.querySelectorAll(".reveal");
    targets.forEach((el) => el.classList.add("show"));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("show");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    targets.forEach((el) => observer.observe(el));
    return () => targets.forEach((el) => observer.unobserve(el));
  }, [isAdminPortal]);

  // Lock body scroll when any modal is open
  useEffect(() => {
    const anyModalOpen =
      isCartModalOpen ||
      isAuthModalOpen ||
      isProfileModalOpen ||
      isNotificationModalOpen ||
      isQrisPaymentModalOpen ||
      Boolean(midtransActiveToken) ||
      Boolean(cashPendingOrder);
    if (anyModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsCartModalOpen(false);
        setIsAuthModalOpen(false);
        setIsProfileModalOpen(false);
        setIsNotificationModalOpen(false);
        setIsQrisPaymentModalOpen(false);
        setCashPendingOrder(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    isCartModalOpen,
    isAuthModalOpen,
    isProfileModalOpen,
    isNotificationModalOpen,
    isQrisPaymentModalOpen,
    midtransActiveToken,
    cashPendingOrder,
  ]);

  // Price calculations for Item Builder
  const getBasePrice = (size: "small" | "large") => {
    if (isPromoChecked) {
      return size === "small" ? 4000 : 9000;
    }
    return size === "small" ? 5000 : 10000;
  };

  const builderToppingsCost = builderToppings.reduce((total, toppingName) => {
    const found = TOPPING_OPTIONS.find((t) => t.name === toppingName);
    return total + (found ? found.price : 0);
  }, 0);

  const builderBasePrice = getBasePrice(builderSize);
  const builderUnitPrice = builderBasePrice + builderToppingsCost;
  const builderSubtotal = builderUnitPrice * builderQuantity;

  // Cart total calculations
  const totalCartCups = cart.reduce((sum, item) => sum + item.quantity, 0);
  const rawCartTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);

  // Grand Opening Promo discount: Rp1.000 per cup
  const promoDiscount = isPromoChecked ? totalCartCups * 1000 : 0;

  // Loyalty Redeem Discount (12 Points = Free 1 Cup, max up to Rp10.000)
  const canRedeemPoints = currentMember && currentMember.points >= 12;
  const redeemDiscount = isRedeemPointsChecked && canRedeemPoints && cart.length > 0 ? 10000 : 0;

  // Delivery Fee via GoJek scheme (0-3 km: Rp8.000, >3 km: +Rp2.500/km)
  const deliveryFee = orderType === "delivery" ? calculateGojekDeliveryFee(deliveryDistanceKm) : 0;

  const finalCartTotal = Math.max(0, rawCartTotal - promoDiscount - redeemDiscount) + deliveryFee;

  const formatRupiah = (num: number): string => {
    return "Rp" + Number(num).toLocaleString("id-ID");
  };

  const handleOpenConfigurator = (menuName?: string, size?: "small" | "large", promo?: boolean) => {
    if (menuName) setBuilderMenu(menuName);
    if (size) setBuilderSize(size);
    if (promo !== undefined) setIsPromoChecked(promo);
    setBuilderQuantity(1);
    setBuilderToppings([]);
    setActiveModalTab("customize");
    setIsMobileMenuOpen(false);
    setIsCartModalOpen(true);
  };

  const handleOpenCartDirectly = () => {
    if (cart.length === 0) {
      setActiveModalTab("customize");
    } else {
      setActiveModalTab("cart");
    }
    setIsMobileMenuOpen(false);
    setIsCartModalOpen(true);
  };

  const handleToggleTopping = (toppingName: string) => {
    if (builderToppings.includes(toppingName)) {
      setBuilderToppings(builderToppings.filter((t) => t !== toppingName));
    } else {
      setBuilderToppings([...builderToppings, toppingName]);
    }
  };

  const handleAddToCart = () => {
    const newItem: CartItem = {
      cartId: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      menuName: builderMenu,
      size: builderSize,
      sizeLabel: builderSize === "small" ? "Cup Kecil 14 oz" : "Cup Besar 18 oz",
      sugarLevel: builderSugar,
      iceLevel: builderIce,
      toppings: [...builderToppings],
      unitBasePrice: builderBasePrice,
      toppingsPrice: builderToppingsCost,
      finalUnitPrice: builderUnitPrice,
      quantity: builderQuantity,
      subtotal: builderSubtotal,
    };

    setCart((prev) => [...prev, newItem]);
    showToast(`✅ Ditambahkan ${builderQuantity}x ${builderMenu} ke keranjang!`);
    setActiveModalTab("cart");
  };

  const handleUpdateCartQuantity = (cartId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartId === cartId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            return {
              ...item,
              quantity: newQty,
              subtotal: item.finalUnitPrice * newQty,
            };
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleRemoveCartItem = (cartId: string) => {
    setCart((prev) => prev.filter((item) => item.cartId !== cartId));
    showToast("🗑️ Item dihapus dari keranjang.");
  };

  const handleScrollTo = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Auth Handlers
  const handleAuthSuccess = (user: MemberUser) => {
    setCurrentMember(user);
    setMembers(getStoredMembers());
    setCustomerName(user.username);
    showToast(`🎉 Halo, ${user.username}! Poin aktif: ${user.points} Poin.`);
  };

  const handleLogout = () => {
    setActiveMember(null);
    setCurrentMember(null);
    setIsRedeemPointsChecked(false);
    setCustomerName("");
    showToast("🚪 Berhasil keluar dari akun member.");
  };

  const handleMarkAllNotificationsRead = () => {
    if (!currentMember) return;
    const safeNotifs = Array.isArray(notifications) ? notifications : [];
    const updated = safeNotifs.map((n) => {
      const readList = Array.isArray(n.isReadBy) ? n.isReadBy : [];
      if (!readList.includes(currentMember.id)) {
        return { ...n, isReadBy: [...readList, currentMember.id] };
      }
      return n;
    });
    setNotifications(updated);
    saveNotifications(updated);
    showToast("✓ Semua notifikasi ditandai sudah dibaca.");
  };

  // Redeem 12 points trigger
  const handleRedeemFromProfile = () => {
    if (!currentMember || currentMember.points < 12) return;
    setIsRedeemPointsChecked(true);
    setIsProfileModalOpen(false);
    handleOpenCartDirectly();
    showToast("🎁 Promo Tukar 12 Poin diaktifkan di keranjang belanja!");
  };

  // WhatsApp / Midtrans Order Submission with Dual-Checkout (Guest vs Member)
  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (cart.length === 0) {
      showToast("Keranjang pesanan kamu masih kosong. Silakan pilih menu terlebih dahulu.");
      setActiveModalTab("customize");
      return;
    }

    const cleanName = customerName.trim();
    if (!cleanName || cleanName.length < 2) {
      showToast("Silakan isi nama pemesan dengan benar.");
      return;
    }

    const cleanPhone = customerPhone.replace(/[^0-9]/g, "");
    if (!cleanPhone || cleanPhone.length < 9 || cleanPhone.length > 14) {
      setPhoneError("Nomor WhatsApp wajib diisi (9–14 digit)");
      if (phoneInputRef.current) {
        phoneInputRef.current.focus();
        phoneInputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    setPhoneError(null);

    if (orderType === "delivery") {
      if (!deliveryAddress.trim() || deliveryAddress.trim().length < 5) {
        showToast("Silakan isi alamat pengantaran lengkap untuk pesanan delivery.");
        return;
      }
      if (paymentMethod === "Tunai") {
        showToast("Layanan Delivery khusus untuk pembayaran non-tunai (QRIS & Virtual Account).");
        setPaymentMethod("QRIS");
        return;
      }
    }

    // Generate unique order ID
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const orderId = `UBG-${randomCode}`;
    const dateFormatted = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const isMemberOrder = !!currentMember;
    const pointsDeducted = isRedeemPointsChecked && canRedeemPoints ? 12 : 0;
    const pointsToEarn = totalCartCups; // 1 Poin per cup

    const nowTs = Date.now();

    // Create Order Record as PENDING (belum masuk Dashboard Admin sebelum lunas, batas waktu 1 jam)
    const newOrderRecord: OrderRecord = {
      orderId,
      date: dateFormatted,
      timestamp: nowTs,
      expiresAt: nowTs + PENDING_ORDER_TTL_MS,
      customerName: cleanName,
      customerPhone: customerPhone.trim(),
      isMember: isMemberOrder,
      memberId: currentMember ? currentMember.id : undefined,
      memberUsername: currentMember ? currentMember.username : undefined,
      items: [...cart],
      totalCups: totalCartCups,
      orderType,
      deliveryAddress: orderType === "delivery" ? deliveryAddress.trim() : undefined,
      deliveryBenchmark: orderType === "delivery" ? deliveryBenchmark.trim() : undefined,
      deliveryDistanceKm: orderType === "delivery" ? deliveryDistanceKm : 0,
      deliveryFee: orderType === "delivery" ? deliveryFee : 0,
      paymentMethod,
      selectedVaBank: paymentMethod === "Virtual Account" ? selectedVaBank : undefined,
      midtransStatus: paymentMethod === "Tunai" ? undefined : "pending",
      cashPaymentStatus: paymentMethod === "Tunai" ? "pending" : undefined,
      isPromoApplied: isPromoChecked,
      pointsRedeemed: pointsDeducted,
      pointsEarned: isMemberOrder ? pointsToEarn : 0,
      totalAmount: finalCartTotal,
      rawSubtotal: rawCartTotal,
      discountAmount: promoDiscount,
      redeemDiscountAmount: redeemDiscount,
      note: orderNote.trim() || undefined,
      baristaNote: orderNote.trim() || undefined,
      status: "Menunggu Pembayaran",
    };

    // Simpan sementara di pendingOrders (TIDAK masuk ke orders / Dashboard Admin sebelum pembayaran lunas)
    const nextPending = [newOrderRecord, ...getStoredPendingOrders()];
    setPendingOrders(nextPending);
    savePendingOrders(nextPending);

    // Prepare WhatsApp Message
    let itemsListText = "";
    cart.forEach((item, idx) => {
      const toppingsText = item.toppings.length > 0 ? ` + ${item.toppings.join(", ")}` : "";
      itemsListText += `${idx + 1}. *${item.menuName}* (${item.sizeLabel})\n   - Kustomisasi: Gula ${item.sugarLevel}, Es ${item.iceLevel}${toppingsText}\n   - Jumlah: ${item.quantity} cup x ${formatRupiah(item.finalUnitPrice)} = *${formatRupiah(item.subtotal)}*\n\n`;
    });

    const orderTypeLabel =
      orderType === "pickup"
        ? "🏬 Ambil di Outlet (Depan Masjid Darussalam Kademangaran)"
        : `🛵 Antar ke Alamat (Tarif Delivery Resmi UBIGO):\n   ${deliveryAddress.trim()}${deliveryBenchmark.trim() ? `\n   Patokan: ${deliveryBenchmark.trim()}` : ""}\n   Jarak: ${deliveryDistanceKm} km (Ongkir: ${formatRupiah(deliveryFee)})`;

    const memberStatusLabel = isMemberOrder
      ? `👑 *MEMBER CHECKOUT* (${currentMember?.username})\n⭐ *Poin Didapat:* +${pointsToEarn} Poin (setelah selesai)`
      : `👤 *GUEST CHECKOUT* (Tanpa Login)`;

    let discountsText = "";
    if (isPromoChecked && promoDiscount > 0) {
      discountsText += `\n🎉 *Diskon Grand Opening:* -${formatRupiah(promoDiscount)}`;
    }
    if (pointsDeducted > 0) {
      discountsText += `\n🎁 *Tukar 12 Poin:* Gratis 1 Cup (-${formatRupiah(redeemDiscount)})`;
    }

    let deliveryText = "";
    if (orderType === "delivery" && deliveryFee > 0) {
      deliveryText = `\n🛵 *Ongkos Kirim UBIGO (${deliveryDistanceKm} km):* +${formatRupiah(deliveryFee)}`;
    }

    const statusNotice = !isStoreOpen
      ? `⚠️ Catatan Jam: *PESANAN PRA-BUKA* (Dibuat saat outlet buka kembali jam 08.00 WIB)\n\n`
      : "";

    const paymentDisplayLabel =
      paymentMethod === "QRIS"
        ? "QRIS Resmi (Midtrans)"
        : paymentMethod === "Virtual Account"
        ? `Virtual Account ${selectedVaBank} (Midtrans)`
        : "Tunai di Tempat";

    let message = `Halo Admin UBIGO 👋\nSaya ingin memesan minuman.\n\n` +
      `🧾 *KODE PESANAN:* #${orderId}\n` +
      `📅 *Tanggal:* ${dateFormatted} (${currentWibTime})\n` +
      `${statusNotice}` +
      `${memberStatusLabel}\n` +
      `👤 *Nama:* ${cleanName}\n` +
      `📱 *No. WhatsApp:* ${customerPhone.trim()}\n` +
      `📍 *Metode Pengambilan:*\n${orderTypeLabel}\n\n` +
      `📋 *Rincian Pesanan:*\n${itemsListText}` +
      `🥤 *Total Minuman:* ${totalCartCups} cup` +
      `\n💰 *Subtotal:* ${formatRupiah(rawCartTotal)}` +
      `${discountsText}` +
      `${deliveryText}\n` +
      `💵 *TOTAL PEMBAYARAN:* *${formatRupiah(finalCartTotal)}*\n` +
      `💳 *Metode Pembayaran:* ${paymentDisplayLabel}\n`;

    if (orderNote.trim()) {
      message += `\n☕ *Catatan untuk Barista:*\n${orderNote.trim()}\n`;
    }

    message += `\nMohon segera diproses ya, terima kasih! 🙏\n_UBIGO - Segarnya Ubi dalam Setiap Tegukan_`;

    const whatsappNumber = "628895019900";
    const whatsappURL = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

    // Salin item keranjang untuk payload Midtrans tanpa mereset keranjang sebelum bayar
    const previousCart = [...cart];

    // Integrasi Midtrans QRIS Dinamis Asli & Snap Polling Listener
    if (paymentMethod === "QRIS" || paymentMethod === "Virtual Account") {
      setIsMidtransPaying(true);
      stopMidtransPolling();
      try {
        const resp = await fetch("/api/midtrans/create-transaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            totalAmount: finalCartTotal,
            customerName: cleanName,
            customerPhone: customerPhone.trim(),
            items: previousCart,
            paymentMethod,
            selectedVaBank: paymentMethod === "Virtual Account" ? selectedVaBank : undefined,
          }),
        });

        const snapData = await resp.json();

        if (!resp.ok || snapData.status === "error") {
          const cleaned = getStoredPendingOrders().filter((p) => p.orderId !== orderId);
          setPendingOrders(cleaned);
          savePendingOrders(cleaned);
          showToast(`⚠️ ${snapData.error || "Gagal membuat transaksi Midtrans. Periksa konfigurasi Server Key."}`);
          return;
        }

        const token = snapData.token || "";
        newOrderRecord.midtransSnapToken = token;

        // Callback saat pembayaran sukses (otomatis tampilkan Bukti Pembayaran QRIS Resmi UBIGO)
        let isHandled = false;
        const completePaymentSuccess = (settledOrder: OrderRecord) => {
          if (isHandled) return;
          isHandled = true;
          finalizePaidMidtransOrder(settledOrder);
        };

        // Pasang pendengar polling status setiap 2 detik (verifikasi langsung ke Midtrans Status API)
        midtransPollRef.current = setInterval(async () => {
          if (isHandled) {
            stopMidtransPolling();
            return;
          }
          try {
            const checkResp = await fetch(`/api/midtrans/status/${encodeURIComponent(orderId)}`);
            if (checkResp.ok) {
              const resData = await checkResp.json();
              if (resData.status === "settlement") {
                completePaymentSuccess(newOrderRecord);
              } else if (resData.status === "expire" || resData.status === "cancel") {
                stopMidtransPolling();
                setMidtransActiveToken(null);
                const cleaned = getStoredPendingOrders().filter((p) => p.orderId !== orderId);
                setPendingOrders(cleaned);
                savePendingOrders(cleaned);
                showToast("⚠️ Transaksi QRIS telah kedaluwarsa atau dibatalkan. Silakan ulangi pembayaran.");
              }
            }
          } catch {
            // failover silent
          }
        }, 2000);

        // Jalur 1: Core API QRIS Dinamis Asli Midtrans -> tampilkan langsung kode QRIS asli di popup
        if (snapData.mode === "core_qris" && (snapData.qrCodeUrl || snapData.qrString)) {
          const meta = {
            qrCodeUrl: snapData.qrCodeUrl,
            qrString: snapData.qrString,
            expiryTime: snapData.expiryTime,
            isProduction: Boolean(snapData.isProduction),
          };
          setPendingMidtransMeta((prev) => ({ ...prev, [orderId]: meta }));
          setMidtransActiveToken({
            ...meta,
            order: newOrderRecord,
          });
          return;
        }

        // Jalur 2: Midtrans Snap Resmi (Virtual Account atau Fallback Snap QRIS)
        const snapClient = (window as any).snap;
        if (token && snapClient && typeof snapClient.pay === "function") {
          setPendingMidtransMeta((prev) => ({
            ...prev,
            [orderId]: {
              token,
              redirectUrl: snapData.redirect_url,
              isProduction: Boolean(snapData.isProduction),
            },
          }));
          snapClient.pay(token, {
            onSuccess: (result: any) => {
              console.log("[Midtrans Snap] Berhasil:", result);
              fetch("/api/midtrans/simulate-webhook", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderId, transaction_status: "settlement" }),
              }).catch(() => {});
              completePaymentSuccess(newOrderRecord);
            },
            onPending: (result: any) => {
              console.log("[Midtrans Snap] Pending:", result);
              showToast("⏳ Menunggu Pembayaran Midtrans...");
            },
            onError: (err: any) => {
              console.error("[Midtrans Snap] Error:", err);
              stopMidtransPolling();
              setIsMidtransPaying(false);
              showToast("Pembayaran dibatalkan. Pilihan produk Anda tetap ada di keranjang.");
            },
            onClose: () => {
              console.log("[Midtrans Snap] Dialog ditutup pembeli sebelum bayar");
              stopMidtransPolling();
              setIsMidtransPaying(false);
              showToast("Pembayaran belum selesai. Produk di keranjang tetap tersimpan, Anda dapat mengklik 'Lanjutkan Bayar' kembali.");
            },
          });
        } else if (snapData.redirect_url) {
          const meta = {
            token,
            redirectUrl: snapData.redirect_url,
            isProduction: Boolean(snapData.isProduction),
          };
          setPendingMidtransMeta((prev) => ({ ...prev, [orderId]: meta }));
          setMidtransActiveToken({
            ...meta,
            order: newOrderRecord,
          });
        } else {
          stopMidtransPolling();
          const cleaned = getStoredPendingOrders().filter((p) => p.orderId !== orderId);
          setPendingOrders(cleaned);
          savePendingOrders(cleaned);
          showToast("⚠️ Midtrans Snap belum siap. Mohon muat ulang halaman dan coba kembali.");
        }
      } catch (err) {
        console.error("Gagal memanggil API Midtrans:", err);
        stopMidtransPolling();
        const cleaned = getStoredPendingOrders().filter((p) => p.orderId !== orderId);
        setPendingOrders(cleaned);
        savePendingOrders(cleaned);
        showToast("⚠️ Gagal terhubung ke server pembayaran Midtrans. Silakan coba lagi.");
      } finally {
        setIsMidtransPaying(false);
      }
    } else {
      // Pembayaran Tunai (Pending 1 jam, belum masuk Dashboard Admin sebelum verifikasi kode pembayaran di kasir)
      setCart([]);
      setIsCartModalOpen(false);
      setShowCashCodeForm(false);
      setCashCodeInput("");
      setCashCodeError(null);
      setCashPendingOrder({
        order: newOrderRecord,
        whatsappURL,
        isConfirmed: false,
      });
      showToast(`💵 Pesanan #${orderId} dibuat! Silahkan lakukan pembayaran di kasir terlebih dahulu.`);
    }
  };

  // If Admin Portal is active, render only the Admin Portal UI
  if (isAdminPortal) {
    return (
      <AdminPortal
        onExitAdmin={() => {
          setIsAdminPortal(false);
          if (window.location.hash || window.location.search) {
            window.history.replaceState(null, "", window.location.pathname);
          }
          window.scrollTo({ top: 0, behavior: "instant" });
          document.body.style.overflow = "";
        }}
        orders={orders}
        setOrders={setOrders}
        members={members}
        setMembers={setMembers}
        notifications={notifications}
        setNotifications={setNotifications}
      />
    );
  }

  return (
    <>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            zIndex: 9999,
            background: "#4b1f82",
            color: "#fff",
            padding: "12px 20px",
            borderRadius: "14px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            fontSize: "13px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          {toastMessage}
        </div>
      )}

      {/* Background Blurs */}
      <div className="background-blur blur-1" aria-hidden="true"></div>
      <div className="background-blur blur-2" aria-hidden="true"></div>
      <div className="background-blur blur-3" aria-hidden="true"></div>



      {/* =================================================================== */}
      {/* HEADER / NAVBAR (SESUAI SPESIFIKASI KETAT NO. 2)                   */}
      {/* =================================================================== */}
      <header className={`navbar ${isScrolled ? "scrolled" : ""}`} id="navbar">
        <div className="container nav-container">
          {/* Logo */}
          <a
            href="#home"
            className="logo"
            onClick={(e) => handleScrollTo(e, "home")}
          >
            <div className="logo-main">
              UBI<span>GO</span>
            </div>
            <div className="logo-tagline">Es Ubi Ungu Creamy</div>
          </a>

          {/* Susunan Menu Tengah & Hamburger Menu Mobile */}
          <nav className={`nav-menu ${isMobileMenuOpen ? "active" : ""}`} id="navMenu">
            {/* Khusus Tampilan Mobile Member: Profil di urutan pertama */}
            {currentMember && (
              <div
                className="member-mobile-nav-item"
                onClick={() => {
                  setIsProfileModalOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                style={{
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  margin: "6px 0 10px",
                  background: "linear-gradient(135deg, #f8f0ff, #f3e8ff)",
                  borderRadius: "14px",
                  border: "1.5px solid #e9d5ff",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <img
                    src={
                      currentMember.avatarUrl ||
                      `https://api.dicebear.com/7.x/initials/svg?seed=${currentMember.username}`
                    }
                    alt={currentMember.username}
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "50%",
                      border: "2px solid #fff",
                    }}
                  />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 800, color: "#4b1f82" }}>
                      Profil ({currentMember.username})
                    </div>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#d97706" }}>
                      ⭐ {currentMember.points} Poin Loyalitas
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: "12px", color: "#6f2dbd", fontWeight: 700 }}>
                  Lihat <i className="fa-solid fa-chevron-right" style={{ fontSize: "10px" }}></i>
                </span>
              </div>
            )}

            <a
              href="#home"
              className={`nav-link ${activeSection === "home" ? "active" : ""}`}
              onClick={(e) => handleScrollTo(e, "home")}
            >
              Beranda
            </a>
            <a
              href="#menu"
              className={`nav-link ${activeSection === "menu" ? "active" : ""}`}
              onClick={(e) => handleScrollTo(e, "menu")}
            >
              Menu
            </a>
            <a
              href="#promo"
              className={`nav-link ${activeSection === "promo" ? "active" : ""}`}
              onClick={(e) => handleScrollTo(e, "promo")}
            >
              Promo
            </a>
            <a
              href="#lokasi"
              className={`nav-link ${activeSection === "lokasi" ? "active" : ""}`}
              onClick={(e) => handleScrollTo(e, "lokasi")}
            >
              Lokasi
            </a>

            {/* Khusus Tampilan Mobile Member: Keluar di urutan terakhir */}
            {currentMember && (
              <button
                type="button"
                className="member-mobile-nav-item"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  handleLogout();
                }}
                style={{
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "12px",
                  margin: "10px 0 6px",
                  border: "none",
                  borderRadius: "12px",
                  background: "#fee2e2",
                  color: "#dc2626",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                  width: "100%",
                }}
              >
                <i className="fa-solid fa-arrow-right-from-bracket"></i>
                <span>Keluar</span>
              </button>
            )}
          </nav>

          {/* Sisi Paling Kanan Header */}
          <div className="nav-right" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {/* ------------------------------------------------------------- */}
            {/* KONDISI 1: BELUM LOGIN (GUEST VIEW)                           */}
            {/* Urutan: [🛒 Ikon Keranjang] ➔ [Tombol Login / Daftar]        */}
            {/* ------------------------------------------------------------- */}
            {!currentMember ? (
              <>
                {/* 🛒 Ikon Keranjang Belanja (dengan badge jumlah item) */}
                <button
                  type="button"
                  onClick={handleOpenCartDirectly}
                  title="Keranjang Belanja"
                  aria-label="Keranjang Belanja"
                  style={{
                    position: "relative",
                    background: cart.length > 0 ? "#ffd166" : "#f3e8ff",
                    color: cart.length > 0 ? "#4b1f82" : "#6f2dbd",
                    border: "none",
                    borderRadius: "50%",
                    width: "42px",
                    height: "42px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    boxShadow: "0 4px 12px rgba(111,45,189,0.12)",
                    fontSize: "16px",
                  }}
                >
                  <i className="fa-solid fa-cart-shopping"></i>
                  {cart.length > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        top: "-4px",
                        right: "-4px",
                        background: "#ef4444",
                        color: "#fff",
                        borderRadius: "50%",
                        width: "18px",
                        height: "18px",
                        fontSize: "10px",
                        fontWeight: 900,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: "2px solid #fff",
                      }}
                    >
                      {totalCartCups}
                    </span>
                  )}
                </button>

                {/* [Tombol Login / Daftar] */}
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalTab("login");
                    setIsAuthModalOpen(true);
                  }}
                  style={{
                    border: "none",
                    borderRadius: "50px",
                    background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                    color: "#fff",
                    padding: "5px 11px",
                    fontFamily: "inherit",
                    fontWeight: 700,
                    fontSize: "11px",
                    lineHeight: 1.2,
                    cursor: "pointer",
                    boxShadow: "0 4px 12px rgba(111,45,189,0.20)",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    whiteSpace: "nowrap",
                  }}
                >
                  <i className="fa-solid fa-user" style={{ fontSize: "10px" }}></i>
                  <span>Login / Daftar</span>
                </button>
              </>
            ) : (
              /* ----------------------------------------------------------- */
              /* KONDISI 2: SUDAH LOGIN (MEMBER VIEW)                        */
              /* Urutan: [🔔 Lonceng] ➔ [🛒 Keranjang] ➔ [👤 Avatar] ➔ [🚪 Logout] */
              /* ----------------------------------------------------------- */
              <>
                {/* 🔔 Ikon Lonceng Notifikasi (dengan badge belum dibaca) */}
                <button
                  type="button"
                  onClick={() => setIsNotificationModalOpen(true)}
                  title="Lonceng Notifikasi"
                  aria-label="Notifikasi Member"
                  style={{
                    position: "relative",
                    background: "#f3e8ff",
                    color: "#6f2dbd",
                    border: "none",
                    borderRadius: "50%",
                    width: "40px",
                    height: "40px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: "16px",
                  }}
                >
                  <i className="fa-solid fa-bell"></i>
                  {unreadNotifCount > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        top: "-3px",
                        right: "-3px",
                        background: "#ef4444",
                        color: "#fff",
                        borderRadius: "50%",
                        width: "18px",
                        height: "18px",
                        fontSize: "10px",
                        fontWeight: 900,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: "2px solid #fff",
                      }}
                    >
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {/* 🛒 Ikon Keranjang Belanja */}
                <button
                  type="button"
                  onClick={handleOpenCartDirectly}
                  title="Keranjang Belanja"
                  aria-label="Keranjang Belanja"
                  style={{
                    position: "relative",
                    background: cart.length > 0 ? "#ffd166" : "#f3e8ff",
                    color: cart.length > 0 ? "#4b1f82" : "#6f2dbd",
                    border: "none",
                    borderRadius: "50%",
                    width: "40px",
                    height: "40px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: "15px",
                  }}
                >
                  <i className="fa-solid fa-cart-shopping"></i>
                  {cart.length > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        top: "-3px",
                        right: "-3px",
                        background: "#6f2dbd",
                        color: "#fff",
                        borderRadius: "50%",
                        width: "18px",
                        height: "18px",
                        fontSize: "10px",
                        fontWeight: 900,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: "2px solid #fff",
                      }}
                    >
                      {totalCartCups}
                    </span>
                  )}
                </button>

                {/* 👤 Gambar/Avatar Profil Member (Buka modal profil saat diklik - desktop only) */}
                <button
                  type="button"
                  className="member-desktop-nav-item"
                  onClick={() => setIsProfileModalOpen(true)}
                  title={`Profil: ${currentMember.username} (${currentMember.points} Poin)`}
                  aria-label="Profil Member"
                  style={{
                    alignItems: "center",
                    gap: "8px",
                    background: "#fbf5ff",
                    border: "1.5px solid #d5c4e8",
                    borderRadius: "50px",
                    padding: "4px 10px 4px 4px",
                    cursor: "pointer",
                  }}
                >
                  <img
                    src={
                      currentMember.avatarUrl ||
                      `https://api.dicebear.com/7.x/initials/svg?seed=${currentMember.username}`
                    }
                    alt={currentMember.username}
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      background: "#fff",
                    }}
                  />
                  <div style={{ textAlign: "left", lineHeight: 1.1 }}>
                    <div style={{ fontSize: "11px", fontWeight: 800, color: "#4b1f82" }}>
                      {currentMember.username}
                    </div>
                    <div style={{ fontSize: "9px", fontWeight: 700, color: "#d97706" }}>
                      ⭐ {currentMember.points} Poin
                    </div>
                  </div>
                </button>

                {/* 🚪 Tombol Logout (di posisi paling ujung kanan - desktop only) */}
                <button
                  type="button"
                  className="member-desktop-nav-item"
                  onClick={handleLogout}
                  title="Logout Akun"
                  aria-label="Logout"
                  style={{
                    background: "#fee2e2",
                    color: "#dc2626",
                    border: "none",
                    borderRadius: "50%",
                    width: "36px",
                    height: "36px",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: "14px",
                  }}
                >
                  <i className="fa-solid fa-arrow-right-from-bracket"></i>
                </button>
              </>
            )}

            {/* Mobile menu toggle button */}
            <button
              className="menu-toggle"
              id="menuToggle"
              type="button"
              aria-label={isMobileMenuOpen ? "Tutup menu" : "Buka menu"}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              <i className={`fa-solid ${isMobileMenuOpen ? "fa-xmark" : "fa-bars"}`}></i>
            </button>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* HERO SECTION (TETAP UTUH)                                           */}
      {/* =================================================================== */}
      <section className="hero" id="home">
        <div className="hero-decoration hero-decoration-1"></div>
        <div className="hero-decoration hero-decoration-2"></div>
        <div className="container hero-container">
          <div className="hero-content reveal">
            <div className="hero-label">
              <span className="label-dot"></span>Minuman Kekinian Tegal
            </div>
            <h1 style={{ fontWeight: 800 }}>
              <b>Es Ubi Ungu yang <span className="gradient-text">Creamy</span> dan Segar!</b>
            </h1>
            <p className="hero-description">
              Nikmati perpaduan ubi ungu pilihan dengan rasa creamy, lembut, dan menyegarkan dalam setiap tegukan.
            </p>
            <div className="hero-tagline">
              <span className="tagline-icon">♥</span>Segarnya Ubi dalam Setiap Tegukan
            </div>
            <div className="hero-buttons">
              <a
                href="#menu"
                className="btn btn-primary"
                onClick={(e) => handleScrollTo(e, "menu")}
              >
                <i className="fa-solid fa-mug-hot"></i>Lihat Menu
              </a>
              <button
                className="btn btn-secondary open-order"
                type="button"
                onClick={() => handleOpenConfigurator()}
              >
                <i className="fa-brands fa-whatsapp"></i>Pesan Sekarang
              </button>
            </div>
            <div className="hero-features">
              <div className="feature-item">
                <div className="feature-icon">🍠</div>
                <span>Ubi Pilihan</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon">🥛</div>
                <span>Creamy</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon">❄️</div>
                <span>Fresh</span>
              </div>
            </div>
          </div>

          <div className="hero-visual reveal">
            <div className="product-glow"></div>
            <div className="product-circle">
              <img
                src="/assets/images/ubigo-hero.png"
                alt="UBIGO Es Ubi Ungu Creamy"
                className="hero-product"
              />
            </div>
            <div className="hero-note note-top">
              Creamy<br />
              <span>Lezat & Menyegarkan</span>
            </div>
            <div className="floating-card creamy-card">
              <div className="floating-icon">🥛</div>
              <div>
                <strong>Creamy</strong>
                <small>Lembut & Nikmat</small>
              </div>
            </div>
            <div className="floating-card fresh-card">
              <div className="floating-icon">❄️</div>
              <div>
                <strong>Fresh</strong>
                <small>Segar Setiap Saat</small>
              </div>
            </div>
            <div className="floating-card ubi-card">
              <div className="floating-icon">🍠</div>
              <div>
                <strong>Ubi Ungu</strong>
                <small>Pilihan Terbaik</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* MENU SECTION (TETAP UTUH)                                           */}
      {/* =================================================================== */}
      <section className="menu-section section" id="menu">
        <div className="container">
          <div className="section-heading reveal">
            <div className="section-label">✦ PILIHAN FAVORIT ✦</div>
            <h2 style={{ fontWeight: 800 }}>
              Daftar <span>Menu</span>
            </h2>
            <p>Rasa yang selalu bikin kamu balik lagi!</p>
          </div>

          <div className="menu-grid">
            {MENU_ITEMS.map((item) => (
              <div className="menu-card reveal" key={item.id}>
                {item.isPopular && <div className="popular-badge">FAVORIT</div>}
                <div className={`size-badge ${item.sizeBadge.type}`}>
                  {item.sizeBadge.label}
                  <br />
                  <strong>{item.sizeBadge.oz}</strong>
                </div>
                <div className="menu-image">
                  <img src={item.image} alt={item.name} />
                </div>
                <div className="menu-content">
                  <div className="menu-title-row">
                    <h3>{item.name}</h3>
                    <span className="menu-badge">{item.badge}</span>
                  </div>
                  <p>{item.description}</p>
                  <div className="price-row">
                    <span>Cup Kecil 14 oz</span>
                    <strong>Rp5.000</strong>
                  </div>
                  <div className="price-row">
                    <span>Cup Besar 18 oz</span>
                    <strong>Rp10.000</strong>
                  </div>
                  <button
                    className="menu-order order-product"
                    type="button"
                    onClick={() =>
                      handleOpenConfigurator(
                        item.name,
                        item.sizeBadge.type === "small" ? "small" : "large"
                      )
                    }
                  >
                    <i className="fa-solid fa-cart-plus"></i> Pesan & Kustom
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* ABOUT SECTION (TETAP DI BODY SESUAI INSTRUKSI)                      */}
      {/* =================================================================== */}
      <section className="about-section section" id="tentang">
        <div className="container about-container">
          <div className="about-visual reveal">
            <div className="about-circle"></div>
            <img
              src="/assets/images/ubi-ungu.png"
              alt="Ubi Ungu UBIGO"
              className="about-main-image"
            />
          </div>
          <div className="about-content reveal">
            <div className="section-label">🍠 TENTANG UBIGO</div>
            <h2 style={{ fontWeight: 800 }}>
              Dari Ubi Pilihan Menjadi <span>Minuman Kekinian</span>
            </h2>
            <p>
              UBIGO hadir untuk menghadirkan pengalaman menikmati ubi ungu dalam bentuk minuman yang creamy, segar, dan nikmat. Kami mengolah ubi ungu pilihan dengan bahan berkualitas untuk memberikan rasa terbaik di setiap tegukan.
            </p>
            <div className="about-points">
              <div className="about-point">
                <i className="fa-solid fa-check"></i>Ubi ungu pilihan lokal berkualitas
              </div>
              <div className="about-point">
                <i className="fa-solid fa-check"></i>Rasa creamy, gurih, dan tekstur lembut
              </div>
              <div className="about-point">
                <i className="fa-solid fa-check"></i>Disajikan selalu dalam keadaan fresh & higienis
              </div>
            </div>
            <a
              href="#menu"
              className="btn btn-primary"
              onClick={(e) => handleScrollTo(e, "menu")}
            >
              Selengkapnya <i className="fa-solid fa-arrow-right"></i>
            </a>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* BENEFITS SECTION (TETAP UTUH)                                       */}
      {/* =================================================================== */}
      <section className="benefits-section section">
        <div className="container">
          <div className="section-heading reveal">
            <div className="section-label">✦ KEUNGGULAN UBIGO ✦</div>
            <h2 style={{ fontWeight: 800 }}>
              Kenapa Memilih <span>UBIGO?</span>
            </h2>
          </div>
          <div className="benefits-grid">
            <div className="benefit-card reveal">
              <div className="benefit-icon">🍠</div>
              <div>
                <h3>Ubi Ungu Asli</h3>
                <p>Bahan alami kaya antioksidan tanpa pemanis buatan berlebih.</p>
              </div>
            </div>
            <div className="benefit-card reveal">
              <div className="benefit-icon">🥛</div>
              <div>
                <h3>Creamy & Gurih</h3>
                <p>Perpaduan susu segar pilihan menciptakan sensasi rasa mewah.</p>
              </div>
            </div>
            <div className="benefit-card reveal">
              <div className="benefit-icon">❄️</div>
              <div>
                <h3>Fresh Everyday</h3>
                <p>Diramu langsung saat pesanan masuk, selalu dingin & nikmat.</p>
              </div>
            </div>
            <div className="benefit-card reveal">
              <div className="benefit-icon">♥</div>
              <div>
                <h3>Dibuat Sepenuh Hati</h3>
                <p>Komitmen kebersihan, mutu rasa, dan pelayanan ramah khas UMKM.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* PROMO SECTION (TETAP UTUH)                                          */}
      {/* =================================================================== */}
      <section className="promo-section section" id="promo">
        <div className="container">
          <div className="promo-box reveal">
            <div className="promo-decoration promo-decoration-1"></div>
            <div className="promo-decoration promo-decoration-2"></div>
            <div className="promo-content">
              <div className="promo-label">📣 GRAND OPENING SPECIAL</div>
              <h2 style={{ fontWeight: 800 }}>
                Promo <span>Spesial!</span>
              </h2>
              <p>Harga hemat untuk semua varian UBIGO. Dapatkan potongan Rp1.000 untuk setiap cup!</p>
              <div className="promo-prices">
                <div>
                  <span>CUP KECIL 14 OZ</span>
                  <strong>Rp4.000</strong>
                </div>
                <div>
                  <span>CUP BESAR 18 OZ</span>
                  <strong>Rp9.000</strong>
                </div>
              </div>
              <p className="promo-note">Tersedia untuk pemesanan via Web & WhatsApp!</p>
              <button
                className="btn promo-button order-promo"
                type="button"
                onClick={() => handleOpenConfigurator(undefined, undefined, true)}
              >
                <i className="fa-solid fa-cart-shopping"></i>Ambil Promo Sekarang
              </button>
            </div>
            <div className="promo-visual">
              <img
                src="/assets/images/ubigo-promo.png"
                alt="Promo UBIGO"
                className="promo-image"
              />
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* LOCATION SECTION (TETAP UTUH)                                       */}
      {/* =================================================================== */}
      <section className="location-section section" id="lokasi">
        <div className="container location-wrapper">
          <div className="location-info reveal">
            <div className="section-label">📍 TEMUKAN UBIGO</div>
            <h2>
              Lokasi & Jam <span>Operasional</span>
            </h2>
            <div className="location-item">
              <div className="location-icon">
                <i className="fa-solid fa-location-dot"></i>
              </div>
              <div>
                <h4>Lokasi Outlet</h4>
                <p>
                  Desa Kademangaran RT 2 RW 2, Kecamatan Dukuhturi, Kabupaten Tegal, Jawa Tengah
                  <br />
                  <strong>Depan Masjid Darussalam Kademangaran</strong>
                </p>
              </div>
            </div>
            <div className="location-item">
              <div className="location-icon">
                <i className="fa-regular fa-clock"></i>
              </div>
              <div>
                <h4>Jam Buka</h4>
                <p>
                  <strong>08.00 - 15.00 WIB</strong> (Setiap Hari)
                </p>
              </div>
            </div>
          </div>
          <div className="map-box reveal">
            <iframe
              src="https://www.google.com/maps?q=Desa%20Kademangaran%2C%20Kecamatan%20Dukuhturi%2C%20Kabupaten%20Tegal%2C%20Jawa%20Tengah&output=embed"
              width="100%"
              height="320"
              style={{ border: 0 }}
              allowFullScreen={false}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Lokasi UBIGO Kademangaran"
            ></iframe>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Depan+Masjid+Darussalam+Kademangaran%2C+Desa+Kademangaran%2C+Dukuhturi%2C+Tegal"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary map-button"
            >
              <i className="fa-solid fa-map-location-dot"></i>Buka Google Maps
            </a>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* CTA SECTION (TETAP UTUH)                                            */}
      {/* =================================================================== */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-box reveal">
            <div className="cta-content">
              <div className="cta-icon">🧋</div>
              <div>
                <h2 style={{ fontWeight: 800 }}>Yuk, Cobain UBIGO Hari Ini!</h2>
                <p>
                  Pesan sekarang dan nikmati segarnya ubi dalam setiap tegukan. Jangan lupa bagikan momen bersama UBIGO dan tag{" "}
                  <strong>@ubigo.drink</strong> di Instagram & TikTok!
                </p>
              </div>
            </div>
            <button
              className="cta-button open-order"
              type="button"
              onClick={() => handleOpenConfigurator()}
            >
              <i className="fa-brands fa-whatsapp"></i>Pesan Sekarang
            </button>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* FOOTER (DILENGKAPI TENTANG KAMI & AKSES ADMIN TERSEMBUNYI)          */}
      {/* =================================================================== */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <div className="footer-logo">
                UBI<span>GO</span>
              </div>
              <p>
                Segarnya Ubi dalam
                <br />
                Setiap Tegukan.
              </p>
              <div style={{ marginTop: "10px" }}>
                <a
                  href="#tentang"
                  onClick={(e) => handleScrollTo(e, "tentang")}
                  style={{ color: "#ffd166", fontSize: "12px", textDecoration: "underline" }}
                >
                  Tentang Kami
                </a>
              </div>
            </div>
            <div className="footer-social">
              <h4>Follow Media Sosial</h4>
              <div className="social-icons">
                <a
                  href="https://www.instagram.com/ubigo.drink"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Instagram UBIGO"
                >
                  <i className="fa-brands fa-instagram"></i>
                </a>
                <a
                  href="https://www.tiktok.com/@ubigo.drink"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="TikTok UBIGO"
                >
                  <i className="fa-brands fa-tiktok"></i>
                </a>
                <a
                  href="https://wa.me/628988386882"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="WhatsApp UBIGO"
                >
                  <i className="fa-brands fa-whatsapp"></i>
                </a>
              </div>
            </div>
            <div className="footer-contact">
              <h4>Hubungi Kami</h4>
              <p>
                <i className="fa-brands fa-whatsapp"></i> +628895019900
              </p>
              <p>
                <i className="fa-solid fa-envelope"></i> ubigoofficiall@gmail.com
              </p>
            </div>
          </div>
          <div className="footer-bottom">
            <p>© 2026 UBIGO. All Rights Reserved.</p>
            <p>
              Made with 💜 for UBIGO Indonesia •{" "}
              {/* Akses Admin Tersembunyi */}
              <a
                href="#admin-portal"
                onClick={(e) => {
                  e.preventDefault();
                  setIsAdminPortal(true);
                  window.history.pushState({ page: "admin" }, "", "?page=admin-portal");
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
                style={{ color: "rgba(255,255,255,0.4)", textDecoration: "none", fontSize: "10px" }}
              >
                Admin Portal
              </a>
            </p>
          </div>
        </div>
      </footer>

      {/* FLOATING ACTION BUTTONS */}
      <div
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "12px",
          zIndex: 1000,
        }}
      >
        {/* Floating Pending Payment Pill (agar pelanggan bisa buka ulang Konfirmasi Pembayaran Tunai/Non-Tunai dalam 1 jam) */}
        {pendingOrders.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const latestPending = pendingOrders[0];
              if (latestPending.paymentMethod === "Tunai") {
                setShowCashCodeForm(false);
                setCashCodeInput("");
                setCashCodeError(null);
                setCashPendingOrder({
                  order: latestPending,
                  whatsappURL: `https://wa.me/628895019900?text=${encodeURIComponent(`Konfirmasi pesanan tunai #${latestPending.orderId}`)}`,
                  isConfirmed: false,
                });
              } else {
                const meta = pendingMidtransMeta[latestPending.orderId] || {};
                setMidtransActiveToken({
                  token: meta.token || latestPending.midtransSnapToken,
                  qrCodeUrl: meta.qrCodeUrl,
                  qrString: meta.qrString,
                  redirectUrl: meta.redirectUrl,
                  expiryTime: meta.expiryTime,
                  isProduction: meta.isProduction,
                  order: latestPending,
                });
              }
            }}
            style={{
              background: "#92400e",
              color: "#fff",
              border: "2px solid #fcd34d",
              borderRadius: "50px",
              padding: "9px 16px",
              boxShadow: "0 8px 24px rgba(146,64,14,0.35)",
              fontWeight: 800,
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
            }}
          >
            <i className="fa-solid fa-clock"></i>
            <span>
              Menunggu Bayar (#{pendingOrders[0].orderId})
            </span>
          </button>
        )}

        {/* Floating Cart Pill if Cart has items */}
        {cart.length > 0 && (
          <button
            type="button"
            onClick={handleOpenCartDirectly}
            style={{
              background: "#4b1f82",
              color: "#fff",
              border: "2px solid #ffd166",
              borderRadius: "50px",
              padding: "10px 18px",
              boxShadow: "0 8px 24px rgba(75,31,130,0.4)",
              fontWeight: 800,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
            }}
          >
            <i className="fa-solid fa-cart-shopping"></i>
            <span>
              {totalCartCups} Cup ({formatRupiah(finalCartTotal)})
            </span>
          </button>
        )}

        {/* Floating WhatsApp Chat */}
        <a
          href="https://wa.me/628988386882"
          target="_blank"
          rel="noopener noreferrer"
          className="floating-whatsapp"
          title="Chat WhatsApp UBIGO"
          aria-label="Chat WhatsApp UBIGO"
          style={{ position: "static", textDecoration: "none" }}
        >
          <i className="fa-brands fa-whatsapp"></i>
        </a>
      </div>

      {/* =================================================================== */}
      {/* ORDER & CART MODAL (DUAL-CHECKOUT: GUEST & MEMBER)                  */}
      {/* =================================================================== */}
      <div
        className={`order-modal ${isCartModalOpen ? "active" : ""}`}
        id="orderModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalOrderTitle"
      >
        <div
          className="order-modal-overlay"
          id="closeModal"
          ref={modalOverlayRef}
          onClick={() => setIsCartModalOpen(false)}
        ></div>

        <div className="order-modal-content" style={{ maxWidth: "560px" }}>
          {/* Header */}
          <div className="order-header">
            <div>
              <span className="order-small-title">PESAN RESMI UBIGO</span>
              <h2 id="modalOrderTitle">
                {activeModalTab === "customize" ? "Kustomisasi Minuman 🧋" : "Keranjang Belanja 🛒"}
              </h2>
            </div>
            <button
              className="close-order"
              type="button"
              id="closeOrder"
              aria-label="Tutup form pemesanan"
              onClick={() => setIsCartModalOpen(false)}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          {/* Modal Tabs */}
          <div
            style={{
              display: "flex",
              gap: "8px",
              marginBottom: "18px",
              background: "#f3e8ff",
              padding: "4px",
              borderRadius: "14px",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveModalTab("customize")}
              style={{
                flex: 1,
                border: "none",
                borderRadius: "10px",
                padding: "8px 12px",
                fontWeight: 700,
                fontSize: "12px",
                cursor: "pointer",
                background: activeModalTab === "customize" ? "#fff" : "transparent",
                color: activeModalTab === "customize" ? "#4b1f82" : "#746b80",
                boxShadow:
                  activeModalTab === "customize" ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
                transition: "all 0.2s ease",
              }}
            >
              <i className="fa-solid fa-plus-circle" style={{ marginRight: "6px" }}></i>
              Pilih / Tambah Menu
            </button>
            <button
              type="button"
              onClick={() => setActiveModalTab("cart")}
              style={{
                flex: 1,
                border: "none",
                borderRadius: "10px",
                padding: "8px 12px",
                fontWeight: 700,
                fontSize: "12px",
                cursor: "pointer",
                background: activeModalTab === "cart" ? "#fff" : "transparent",
                color: activeModalTab === "cart" ? "#4b1f82" : "#746b80",
                boxShadow:
                  activeModalTab === "cart" ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
                transition: "all 0.2s ease",
              }}
            >
              <i className="fa-solid fa-basket-shopping" style={{ marginRight: "6px" }}></i>
              Keranjang ({totalCartCups})
            </button>
          </div>

          {/* TAB 1: CUSTOMIZER / BUILDER */}
          {activeModalTab === "customize" && (
            <div>
              {/* Menu Selection */}
              <div className="form-group">
                <label>Pilih Varian Minuman</label>
                <select
                  value={builderMenu}
                  onChange={(e) => setBuilderMenu(e.target.value)}
                  style={{ fontWeight: 600 }}
                >
                  {MENU_ITEMS.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name} {item.isPopular ? "(Favorit)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cup Size */}
              <div className="form-group">
                <label>Ukuran Cup</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setBuilderSize("small")}
                    style={{
                      padding: "10px",
                      borderRadius: "12px",
                      border:
                        builderSize === "small"
                          ? "2px solid #6f2dbd"
                          : "1px solid #e4dbea",
                      background: builderSize === "small" ? "#fbf5ff" : "#fff",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 800, color: "#4b1f82" }}>
                      CUP KECIL 14 OZ
                    </div>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#6f2dbd" }}>
                      {formatRupiah(getBasePrice("small"))}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBuilderSize("large")}
                    style={{
                      padding: "10px",
                      borderRadius: "12px",
                      border:
                        builderSize === "large"
                          ? "2px solid #6f2dbd"
                          : "1px solid #e4dbea",
                      background: builderSize === "large" ? "#fbf5ff" : "#fff",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 800, color: "#4b1f82" }}>
                      CUP BESAR 18 OZ
                    </div>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#6f2dbd" }}>
                      {formatRupiah(getBasePrice("large"))}
                    </div>
                  </button>
                </div>
              </div>

              {/* Level Gula & Level Es */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="form-group">
                  <label>Tingkat Kemanisan</label>
                  <select
                    value={builderSugar}
                    onChange={(e) => setBuilderSugar(e.target.value)}
                  >
                    <option value="Normal (100%)">Normal (100%)</option>
                    <option value="Less Sugar (50%)">Less Sugar (50%)</option>
                    <option value="No Sugar (0%)">No Sugar (0%)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Pilihan Es</label>
                  <select
                    value={builderIce}
                    onChange={(e) => setBuilderIce(e.target.value)}
                  >
                    <option value="Normal">Normal</option>
                    <option value="Sedikit Es">Sedikit Es</option>
                    <option value="Tanpa Es">Tanpa Es</option>
                  </select>
                </div>
              </div>

              {/* Topping Tambahan */}
              <div className="form-group">
                <label>Tambah Topping (+Rp2.000 / item)</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {TOPPING_OPTIONS.map((top) => {
                    const isChecked = builderToppings.includes(top.name);
                    return (
                      <label
                        key={top.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 12px",
                          borderRadius: "10px",
                          background: isChecked ? "#f5edff" : "#fdfaff",
                          border: isChecked ? "1px solid #6f2dbd" : "1px solid #ede5f5",
                          cursor: "pointer",
                          fontSize: "11px",
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleTopping(top.name)}
                          />
                          {top.name}
                        </span>
                        <strong style={{ color: "#6f2dbd" }}>+Rp2.000</strong>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Promo Grand Opening Checkbox */}
              <div className="promo-check" style={{ marginBottom: "14px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={isPromoChecked}
                    onChange={(e) => setIsPromoChecked(e.target.checked)}
                  />
                  <span>
                    <strong>Klaim Diskon Grand Opening!</strong> (Diskon Rp1.000 per cup)
                  </span>
                </label>
              </div>

              {/* Quantity Stepper */}
              <div className="quantity-section" style={{ marginTop: "10px" }}>
                <label>Jumlah Cup Varian Ini</label>
                <div className="quantity-control">
                  <button
                    type="button"
                    onClick={() => setBuilderQuantity(Math.max(1, builderQuantity - 1))}
                  >
                    <i className="fa-solid fa-minus"></i>
                  </button>
                  <input
                    type="number"
                    value={builderQuantity}
                    min={1}
                    onChange={(e) => setBuilderQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  />
                  <button
                    type="button"
                    onClick={() => setBuilderQuantity(builderQuantity + 1)}
                  >
                    <i className="fa-solid fa-plus"></i>
                  </button>
                </div>
              </div>

              {/* Subtotal Item */}
              <div className="total-box" style={{ margin: "16px 0 14px" }}>
                <span>Subtotal Item Ini:</span>
                <strong>{formatRupiah(builderSubtotal)}</strong>
              </div>

              {/* Action Buttons */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  style={{
                    padding: "13px",
                    borderRadius: "12px",
                    border: "2px solid #6f2dbd",
                    background: "#fbf5ff",
                    color: "#6f2dbd",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <i className="fa-solid fa-cart-plus"></i>
                  + Tambah ke Keranjang
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleAddToCart();
                    setActiveModalTab("cart");
                  }}
                  style={{
                    padding: "13px",
                    borderRadius: "12px",
                    border: "none",
                    background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                    color: "#fff",
                    fontWeight: 800,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  Checkout Sekarang <i className="fa-solid fa-arrow-right"></i>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: CART & CHECKOUT FORM (DUAL CHECKOUT) */}
          {activeModalTab === "cart" && (
            <form onSubmit={handleOrderSubmit}>
              {/* Member or Guest Notification Banner */}
              <div
                style={{
                  background: currentMember ? "#f3e8ff" : "#fffaf0",
                  border: currentMember ? "1px solid #d5c4e8" : "1px solid #fed7aa",
                  borderRadius: "12px",
                  padding: "10px 14px",
                  marginBottom: "14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                {currentMember ? (
                  <div style={{ fontSize: "11px", color: "#4b1f82" }}>
                    👑 <strong>Member Checkout:</strong> Halo, <strong>{currentMember.username}</strong>!
                    <span style={{ color: "#d97706", fontWeight: 700, marginLeft: "6px" }}>
                      ({currentMember.points} Poin Loyalitas)
                    </span>
                  </div>
                ) : (
                  <div style={{ fontSize: "11px", color: "#9a3412" }}>
                    👤 <strong>Guest Checkout:</strong> Anda bertransaksi tanpa login.
                    <button
                      type="button"
                      onClick={() => {
                        setIsCartModalOpen(false);
                        setIsAuthModalOpen(true);
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#6f2dbd",
                        fontWeight: 800,
                        cursor: "pointer",
                        textDecoration: "underline",
                        marginLeft: "6px",
                      }}
                    >
                      Login Member untuk dapatkan Poin!
                    </button>
                  </div>
                )}
              </div>

              {/* Cart List */}
              <div style={{ marginBottom: "18px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                  }}
                >
                  <label style={{ fontSize: "11px", fontWeight: 800 }}>
                    DAFTAR MINUMAN ({totalCartCups} CUP)
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveModalTab("customize")}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#6f2dbd",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                      textDecoration: "underline",
                    }}
                  >
                    + Tambah Menu Lain
                  </button>
                </div>

                {cart.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "26px",
                      background: "#faf7fd",
                      borderRadius: "14px",
                      border: "1px dashed #d5c4e8",
                    }}
                  >
                    <div style={{ fontSize: "28px", marginBottom: "8px" }}>🛒</div>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#4b1f82" }}>
                      Keranjang kamu masih kosong
                    </div>
                    <p style={{ fontSize: "11px", color: "#746b80", margin: "4px 0 12px" }}>
                      Silakan pilih menu minuman segar UBIGO terlebih dahulu!
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveModalTab("customize")}
                      className="btn btn-primary"
                      style={{ padding: "8px 16px", fontSize: "11px" }}
                    >
                      Pilih Menu Sekarang
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      maxHeight: "180px",
                      overflowY: "auto",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      paddingRight: "4px",
                    }}
                  >
                    {cart.map((item) => (
                      <div
                        key={item.cartId}
                        style={{
                          padding: "10px 12px",
                          background: "#faf7fd",
                          borderRadius: "12px",
                          border: "1px solid #ede5f5",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <div style={{ flex: 1, paddingRight: "10px" }}>
                          <div style={{ fontSize: "12px", fontWeight: 800, color: "#2d2140" }}>
                            {item.menuName}
                          </div>
                          <div style={{ fontSize: "10px", color: "#6f2dbd", fontWeight: 700 }}>
                            {item.sizeLabel} • Gula {item.sugarLevel} • Es {item.iceLevel}
                          </div>
                          {item.toppings.length > 0 && (
                            <div style={{ fontSize: "9px", color: "#746b80" }}>
                              +{item.toppings.join(", ")}
                            </div>
                          )}
                          <div style={{ fontSize: "11px", fontWeight: 800, color: "#4b1f82", marginTop: "3px" }}>
                            {formatRupiah(item.subtotal)}
                          </div>
                        </div>

                        {/* Quantity Controls in Cart */}
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQuantity(item.cartId, -1)}
                            style={{
                              width: "26px",
                              height: "26px",
                              border: "1px solid #dcd1e6",
                              borderRadius: "8px",
                              background: "#fff",
                              cursor: "pointer",
                              fontSize: "10px",
                            }}
                          >
                            <i className="fa-solid fa-minus"></i>
                          </button>
                          <span style={{ fontSize: "12px", fontWeight: 700, minWidth: "18px", textAlign: "center" }}>
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQuantity(item.cartId, 1)}
                            style={{
                              width: "26px",
                              height: "26px",
                              border: "1px solid #dcd1e6",
                              borderRadius: "8px",
                              background: "#fff",
                              cursor: "pointer",
                              fontSize: "10px",
                            }}
                          >
                            <i className="fa-solid fa-plus"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCartItem(item.cartId)}
                            title="Hapus"
                            style={{
                              width: "26px",
                              height: "26px",
                              border: "none",
                              borderRadius: "8px",
                              background: "#fee2e2",
                              color: "#dc2626",
                              cursor: "pointer",
                              fontSize: "11px",
                              marginLeft: "4px",
                            }}
                          >
                            <i className="fa-solid fa-trash-can"></i>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Fitur Tukar Poin (Redeem 12 Points = Free 1 Cup) */}
              {currentMember && currentMember.points >= 12 && cart.length > 0 && (
                <div
                  style={{
                    background: "#fffaf2",
                    border: "1.5px solid #ffd166",
                    borderRadius: "12px",
                    padding: "10px 14px",
                    marginBottom: "12px",
                  }}
                >
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={isRedeemPointsChecked}
                      onChange={(e) => setIsRedeemPointsChecked(e.target.checked)}
                    />
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "#4b1f82" }}>
                      🎁 <strong>Tukar 12 Poin:</strong> Gratis 1 Cup Minuman UBIGO (-Rp10.000)
                    </span>
                  </label>
                  <div style={{ fontSize: "10px", color: "#746b80", marginLeft: "24px" }}>
                    Saldo poin Anda: {currentMember.points} Poin. Poin akan berkurang 12 poin setelah checkout.
                  </div>
                </div>
              )}

              {/* Customer Info Form */}
              <div className="form-group">
                <label htmlFor="customerName">Nama Pemesan</label>
                <input
                  type="text"
                  id="customerName"
                  placeholder="Masukkan nama Anda"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="customerPhone">Nomor WhatsApp</label>
                <input
                  type="tel"
                  id="customerPhone"
                  ref={phoneInputRef}
                  placeholder="Contoh: 08895019900"
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    if (phoneError) setPhoneError(null);
                  }}
                  style={
                    phoneError
                      ? {
                          borderColor: "#ef4444",
                          boxShadow: "0 0 0 2px rgba(239, 68, 68, 0.2)",
                        }
                      : undefined
                  }
                  required
                />
                {phoneError && (
                  <div
                    style={{
                      color: "#dc2626",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      marginTop: "5px",
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <i className="fa-solid fa-circle-exclamation"></i>
                    <span>Nomor WhatsApp wajib diisi (9–14 digit)</span>
                  </div>
                )}
              </div>

              {/* Order Type: Pickup vs Delivery */}
              <div className="form-group">
                <label>Metode Pengambilan</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <label
                    className={`payment-option ${orderType === "pickup" ? "active" : ""}`}
                    onClick={() => setOrderType("pickup")}
                  >
                    <div>
                      <i className="fa-solid fa-store"></i>
                      <span>Ambil di Outlet</span>
                    </div>
                  </label>
                  <label
                    className={`payment-option ${orderType === "delivery" ? "active" : ""}`}
                    onClick={() => {
                      setOrderType("delivery");
                      if (paymentMethod === "Tunai") {
                        setPaymentMethod("QRIS");
                        showToast("🛵 Layanan Delivery khusus untuk pembayaran non-tunai (QRIS & Virtual Account).");
                      }
                      if (geoStatus === "idle" || geoStatus === "error") {
                        detectUserLocation(true);
                      }
                    }}
                  >
                    <div>
                      <i className="fa-solid fa-motorcycle"></i>
                      <span>Diantar (Delivery)</span>
                    </div>
                  </label>
                </div>
                {orderType === "delivery" && (
                  <div style={{ fontSize: "10px", color: "#6f2dbd", fontWeight: 700, marginTop: "4px" }}>
                    *Layanan Delivery khusus non-tunai (QRIS & Virtual Account) dengan hitung jarak otomatis via GPS.
                  </div>
                )}
              </div>

              {/* Delivery Address & Distance Fields */}
              {orderType === "delivery" && (
                <div
                  style={{
                    background: "#f8f5fc",
                    padding: "16px",
                    borderRadius: "14px",
                    border: "1px solid #e8def0",
                    marginBottom: "15px",
                  }}
                >
                  <div className="form-group" style={{ marginBottom: "12px" }}>
                    <label htmlFor="deliveryAddress">Alamat Lengkap Pengantaran *</label>
                    <input
                      type="text"
                      id="deliveryAddress"
                      placeholder="Jalan, RT/RW, Dusun, Desa Kademangaran / sekitarnya"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: "14px" }}>
                    <label htmlFor="deliveryBenchmark">Patokan / Catatan Rumah (Opsional)</label>
                    <input
                      type="text"
                      id="deliveryBenchmark"
                      placeholder="Contoh: Pagar hitam depan SDN 01, cat hijau"
                      value={deliveryBenchmark}
                      onChange={(e) => setDeliveryBenchmark(e.target.value)}
                    />
                  </div>

                  {/* Estimasi Jarak Delivery Otomatis via Geolocation & Haversine */}
                  <div
                    style={{
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1.5px solid #dcd1e6",
                      padding: "12px 14px",
                      marginBottom: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "11px", fontWeight: 800, color: "#4b1f82" }}>
                        📍 Estimasi Jarak GPS Otomatis
                      </span>
                      {geoStatus === "success" && (
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 700,
                            color: "#16a34a",
                            background: "#dcfce7",
                            padding: "2px 8px",
                            borderRadius: "10px",
                          }}
                        >
                          ✓ GPS Terverifikasi
                        </span>
                      )}
                    </div>

                    {/* Status Loading */}
                    {geoStatus === "loading" && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "10px",
                          background: "#f3e8ff",
                          borderRadius: "8px",
                          fontSize: "11px",
                          color: "#6f2dbd",
                          fontWeight: 600,
                        }}
                      >
                        <i className="fa-solid fa-spinner fa-spin"></i>
                        <span>Mendeteksi koordinat GPS perangkat Anda...</span>
                      </div>
                    )}

                    {/* Status Success / GPS Ditemukan */}
                    {geoStatus === "success" && userCoords && (
                      <div style={{ marginBottom: "6px" }}>
                        <div style={{ fontSize: "10px", color: "#666", marginBottom: "6px" }}>
                          Titik koordinat Anda: <code>{userCoords.lat.toFixed(5)}, {userCoords.lng.toFixed(5)}</code>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "#faf5ff",
                            padding: "10px 12px",
                            borderRadius: "10px",
                            border: "1px solid #e9d5ff",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "11px", color: "#4b1f82", fontWeight: 700 }}>
                              Jarak ke Outlet Kademangaran:
                            </div>
                            <div style={{ fontSize: "15px", fontWeight: 900, color: "#6f2dbd" }}>
                              {deliveryDistanceKm} km
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => detectUserLocation(false)}
                            style={{
                              border: "1px solid #c084fc",
                              background: "#fff",
                              color: "#6f2dbd",
                              padding: "5px 10px",
                              borderRadius: "8px",
                              fontSize: "10.5px",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            <i className="fa-solid fa-arrows-rotate" style={{ marginRight: "4px" }}></i>
                            Perbarui GPS
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Status Idle or Error */}
                    {(geoStatus === "idle" || geoStatus === "error") && (
                      <div>
                        {geoStatus === "error" && (
                          <div
                            style={{
                              background: "#fef2f2",
                              border: "1px solid #fecaca",
                              borderRadius: "8px",
                              padding: "8px 10px",
                              marginBottom: "8px",
                              fontSize: "11px",
                              color: "#dc2626",
                            }}
                          >
                            <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: "6px" }}></i>
                            {geoErrorMsg || "Gagal mengakses sensor GPS perangkat."}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => detectUserLocation(false)}
                          style={{
                            width: "100%",
                            border: "none",
                            borderRadius: "10px",
                            background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                            color: "#fff",
                            padding: "10px 14px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            boxShadow: "0 2px 8px rgba(111,45,189,0.2)",
                          }}
                        >
                          <i className="fa-solid fa-location-crosshairs"></i>
                          <span>{geoStatus === "error" ? "Coba Deteksi GPS Ulang" : "📍 Deteksi Jarak Otomatis via GPS"}</span>
                        </button>

                        {/* Fallback Pilihan Jarak Cepat jika izin GPS peramban tidak diizinkan */}
                        {geoStatus === "error" && (
                          <div style={{ marginTop: "10px" }}>
                            <div style={{ fontSize: "10px", color: "#666", fontWeight: 700, marginBottom: "5px" }}>
                              Atau pilih estimasi radius jarak Anda:
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
                              {[
                                { label: "1 - 2 km", km: 2 },
                                { label: "+2 - 4 km", km: 4 },
                                { label: "+4 - 6 km", km: 6 },
                              ].map((tier) => (
                                <button
                                  key={tier.km}
                                  type="button"
                                  onClick={() => setDeliveryDistanceKm(tier.km)}
                                  style={{
                                    border: deliveryDistanceKm === tier.km ? "2px solid #6f2dbd" : "1px solid #dcd1e6",
                                    background: deliveryDistanceKm === tier.km ? "#f3e8ff" : "#fff",
                                    color: deliveryDistanceKm === tier.km ? "#4b1f82" : "#555",
                                    padding: "6px 4px",
                                    borderRadius: "8px",
                                    fontSize: "10px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  {tier.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Alert Jarak melebihi 6 km */}
                    {deliveryDistanceKm > 6 && (
                      <div
                        style={{
                          marginTop: "8px",
                          background: "#fffbeb",
                          border: "1px solid #fde68a",
                          borderRadius: "8px",
                          padding: "6px 8px",
                          fontSize: "10px",
                          color: "#b45309",
                          fontWeight: 600,
                        }}
                      >
                        ⚠️ Jarak ({deliveryDistanceKm} km) melebihi jangkauan reguler 6 km dari outlet Kademangaran. Hubungi WhatsApp Admin untuk penyesuaian kurir khusus.
                      </div>
                    )}
                  </div>

                  {/* Kotak Rincian Ongkos Kirim Otomatis */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 12px",
                      background: "#fff",
                      borderRadius: "10px",
                      border: "1px solid #e2d9eb",
                      fontSize: "11px",
                      marginBottom: "8px",
                    }}
                  >
                    <span style={{ color: "#555" }}>
                      🛵 Ongkir Pengantaran ({deliveryDistanceKm} km):
                    </span>
                    <strong style={{ color: "#16a34a", fontSize: "13px" }}>{formatRupiah(deliveryFee)}</strong>
                  </div>

                  {/* Keterangan Tarif Resmi UBIGO Sesuai Permintaan */}
                  <div
                    style={{
                      background: "#f0eafc",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      fontSize: "9.5px",
                      color: "#4b1f82",
                      lineHeight: "1.4",
                    }}
                  >
                    <strong>📋 Tarif Resmi Ongkir UBIGO Kademangaran:</strong>
                    <br />• Jarak 1 - 2 km = <strong>Rp8.000</strong>
                    <br />• Jarak +2 - 4 km = <strong>Rp16.000</strong>
                    <br />• Jarak +4 - 6 km = <strong>Rp24.000</strong>
                    <br />
                    <span style={{ color: "#746b80" }}>*Pusat outlet: Depan Masjid Darussalam Kademangaran, Dukuhturi.</span>
                  </div>
                </div>
              )}

              {/* Promo Check in Checkout */}
              <div className="promo-check" style={{ marginBottom: "12px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={isPromoChecked}
                    onChange={(e) => setIsPromoChecked(e.target.checked)}
                  />
                  <span>
                    Gunakan Diskon Grand Opening (Potongan Rp1.000 / cup)
                  </span>
                </label>
              </div>

              {/* Price Breakdown */}
              <div
                style={{
                  background: "#fdfaff",
                  padding: "14px 16px",
                  borderRadius: "14px",
                  border: "1px solid #ede5f5",
                  marginBottom: "14px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "6px" }}>
                  <span style={{ color: "#746b80" }}>Subtotal ({totalCartCups} cup):</span>
                  <strong>{formatRupiah(rawCartTotal)}</strong>
                </div>

                {isPromoChecked && promoDiscount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#38a169", marginBottom: "6px" }}>
                    <span>Diskon % Promo Grand Opening:</span>
                    <strong>-{formatRupiah(promoDiscount)}</strong>
                  </div>
                )}

                {isRedeemPointsChecked && redeemDiscount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#d97706", marginBottom: "6px" }}>
                    <span>Potongan Hadiah Tukar 12 Poin:</span>
                    <strong>-{formatRupiah(redeemDiscount)}</strong>
                  </div>
                )}

                {orderType === "delivery" && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#2563eb", marginBottom: "6px" }}>
                    <span>Ongkos Kirim GoJek ({deliveryDistanceKm} km):</span>
                    <strong>+{formatRupiah(deliveryFee)}</strong>
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "14px",
                    fontWeight: 800,
                    color: "#4b1f82",
                    borderTop: "1px dashed #e4dbea",
                    paddingTop: "8px",
                  }}
                >
                  <span>Total Tagihan:</span>
                  <span style={{ color: "#6f2dbd" }}>{formatRupiah(finalCartTotal)}</span>
                </div>

                {currentMember && (
                  <div style={{ fontSize: "10px", color: "#16a34a", fontWeight: 700, marginTop: "6px" }}>
                    ⭐ +{totalCartCups} Poin Loyalitas akan masuk ke akun Anda setelah pesanan selesai!
                  </div>
                )}
              </div>

              {/* Payment Method (Langkah 3) */}
              <div className="form-group">
                <label>Pilih Metode Pembayaran</label>
                <div className="payment-options" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                  <label className={`payment-option ${paymentMethod === "QRIS" ? "active" : ""}`}>
                    <input
                      type="radio"
                      name="payment"
                      value="QRIS"
                      checked={paymentMethod === "QRIS"}
                      onChange={() => setPaymentMethod("QRIS")}
                    />
                    <div>
                      <i className="fa-solid fa-qrcode"></i>
                      <span>📱 QRIS</span>
                    </div>
                  </label>

                  <label className={`payment-option ${paymentMethod === "Virtual Account" ? "active" : ""}`}>
                    <input
                      type="radio"
                      name="payment"
                      value="Virtual Account"
                      checked={paymentMethod === "Virtual Account"}
                      onChange={() => setPaymentMethod("Virtual Account")}
                    />
                    <div>
                      <i className="fa-solid fa-building-columns"></i>
                      <span>🏦 Virtual Account</span>
                    </div>
                  </label>

                  <label
                    className={`payment-option ${paymentMethod === "Tunai" ? "active" : ""}`}
                    onClick={() => {
                      if (orderType === "delivery") {
                        showToast("🛵 Delivery hanya via QRIS & VA. Metode diubah ke Ambil di Outlet.");
                        setOrderType("pickup");
                      }
                      setPaymentMethod("Tunai");
                    }}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value="Tunai"
                      checked={paymentMethod === "Tunai"}
                      onChange={() => {
                        if (orderType === "delivery") {
                          setOrderType("pickup");
                        }
                        setPaymentMethod("Tunai");
                      }}
                    />
                    <div>
                      <i className="fa-solid fa-money-bill-wave"></i>
                      <span>TUNAI</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Virtual Account Bank Selection (BCA, Mandiri, BNI, BRI) */}
              {paymentMethod === "Virtual Account" && (
                <div
                  style={{
                    background: "#fbf8ff",
                    border: "1.5px solid #d8b4fe",
                    borderRadius: "14px",
                    padding: "14px",
                    marginBottom: "16px",
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#4b1f82",
                      marginBottom: "10px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <i className="fa-solid fa-building-columns" style={{ color: "#6f2dbd" }}></i>
                    <span>🏦 Virtual Account</span>
                    <span style={{ fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>
                      (Khusus BCA, Mandiri, BNI, BRI)
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px" }}>
                    {(["BCA", "Mandiri", "BNI", "BRI"] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setSelectedVaBank(b)}
                        style={{
                          padding: "10px 4px",
                          borderRadius: "10px",
                          border: selectedVaBank === b ? "2px solid #6f2dbd" : "1px solid #e2e8f0",
                          background: selectedVaBank === b ? "#f3e8ff" : "#fff",
                          color: selectedVaBank === b ? "#6f2dbd" : "#475569",
                          fontWeight: 800,
                          fontSize: "12px",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: "4px",
                          boxShadow: selectedVaBank === b ? "0 2px 8px rgba(111, 45, 189, 0.15)" : "none",
                        }}
                      >
                        <i className="fa-solid fa-university" style={{ fontSize: "14px" }}></i>
                        {b}
                      </button>
                    ))}
                  </div>
                  <p style={{ fontSize: "11px", color: "#6b7280", margin: "10px 0 0", textAlign: "center", lineHeight: "1.4" }}>
                    Transfer instan via Bank {selectedVaBank}. Verifikasi otomatis 24 jam tanpa perlu kirim bukti transfer. Kode bayar Virtual Account akan muncul setelah klik "Lanjutkan Bayar".
                  </p>
                </div>
              )}

              {/* QRIS Dinamis Midtrans Snap */}
              {paymentMethod === "QRIS" && (
                <div
                  style={{
                    background: "#fdf4ff",
                    border: "1.5px solid #d8b4fe",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    marginBottom: "16px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: 800,
                      color: "#6f2dbd",
                      marginBottom: "4px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <i className="fa-solid fa-qrcode" style={{ fontSize: "16px" }}></i>
                    <span>📱 QRIS</span>
                  </div>
                  <p style={{ fontSize: "11px", color: "#6b7280", margin: "0", lineHeight: "1.4" }}>
                    Kode QRIS dinamis akan dibuat langsung dengan nominal pas <strong>{formatRupiah(finalCartTotal)}</strong> saat Anda mengklik "Lanjutkan bayar" di bawah. Mendukung QR scanner dengan GoPay, OVO, Dana, ShopeePay, BCA, Livin, BRImo, dan seluruh e-wallet/m-banking.
                  </p>
                </div>
              )}

              {/* Info SOP Pembayaran Tunai (Bayar di Kasir dengan Kode Pembayaran) */}
              {paymentMethod === "Tunai" && (
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1.5px solid #fcd34d",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    marginBottom: "16px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: 800,
                      color: "#92400e",
                      marginBottom: "6px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <i className="fa-solid fa-money-bill-wave" style={{ fontSize: "15px" }}></i>
                    <span>💵 Tunai di Kasir (Batas Waktu 1 Jam)</span>
                  </div>
                  <p style={{ fontSize: "11.5px", color: "#78350f", margin: "0", lineHeight: "1.45", fontWeight: 600 }}>
                    Silahkan lakukan pembayaran di kasir terlebih dahulu dalam waktu maksimal 1 jam. Setelah bayar tunai, masukkan Kode Pembayaran dari kasir pada tombol Konfirmasi Pembayaran.
                  </p>
                </div>
              )}

              {/* Catatan untuk Barista */}
              <div className="form-group">
                <label htmlFor="orderNote">
                  Catatan untuk Barista <small>(Opsional)</small>
                </label>
                <textarea
                  id="orderNote"
                  rows={2}
                  placeholder="Contoh: Es dipisah, manis sedang, tolong sedotan 3 buah"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                ></textarea>
              </div>

              {/* Notice if Closed */}
              {!isStoreOpen && (
                <div
                  style={{
                    background: "#fefcbf",
                    border: "1px solid #ecc94b",
                    padding: "10px 14px",
                    borderRadius: "12px",
                    fontSize: "11px",
                    color: "#744210",
                    marginBottom: "14px",
                  }}
                >
                  <i className="fa-solid fa-clock" style={{ marginRight: "6px" }}></i>
                  Outlet sedang tutup saat ini. Pesanan Anda akan dicatat dan disiapkan saat outlet buka kembali pukul 08.00 WIB.
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className="submit-order"
                disabled={cart.length === 0 || isMidtransPaying}
                style={{
                  opacity: cart.length === 0 || isMidtransPaying ? 0.6 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                }}
              >
                <i
                  className={
                    isMidtransPaying
                      ? "fa-solid fa-spinner fa-spin"
                      : paymentMethod === "Tunai"
                      ? "fa-solid fa-cash-register"
                      : "fa-solid fa-credit-card"
                  }
                  style={{ fontSize: "16px" }}
                ></i>
                {isMidtransPaying ? "Menghubungkan Midtrans Snap..." : "Lanjutkan Bayar"}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* JENDELA PEMBAYARAN QRIS DINAMIS ASLI MIDTRANS                       */}
      {/* =================================================================== */}
      {midtransActiveToken && (
        <div
          className="order-modal active"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.78)",
              backdropFilter: "blur(5px)",
            }}
            onClick={() => {
              stopMidtransPolling();
              setMidtransActiveToken(null);
            }}
          ></div>
          <div
            style={{
              position: "relative",
              zIndex: 3501,
              width: "100%",
              maxWidth: "460px",
              maxHeight: "92vh",
              overflowY: "auto",
              background: "#fff",
              borderRadius: "20px",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.35)",
              border: "2px solid #6f2dbd",
              padding: "22px",
              textAlign: "center",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "#4b1f82",
                color: "#fff",
                padding: "6px 14px",
                borderRadius: "10px",
                fontSize: "11px",
                fontWeight: 800,
                marginBottom: "12px",
              }}
            >
              <i className="fa-solid fa-qrcode"></i>
              QRIS DINAMIS RESMI MIDTRANS {midtransActiveToken.isProduction ? "" : "(SANDBOX)"}
            </div>

            <h3 style={{ fontSize: "17px", fontWeight: 800, color: "#1e293b", margin: "0 0 4px" }}>
              Scan QRIS untuk Membayar
            </h3>
            <p style={{ fontSize: "12px", color: "#64748b", margin: "0 0 14px" }}>
              Pesanan <strong style={{ color: "#6f2dbd" }}>#{midtransActiveToken.order.orderId}</strong> atas nama{" "}
              <strong>{midtransActiveToken.order.customerName}</strong>
            </p>

            {/* Tampilan Kode QRIS Dinamis Asli dari Midtrans */}
            {midtransActiveToken.qrCodeUrl ? (
              <div
                style={{
                  background: "#ffffff",
                  border: "2px solid #e9d5ff",
                  borderRadius: "16px",
                  padding: "16px",
                  marginBottom: "14px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                }}
              >
                <img
                  src={midtransActiveToken.qrCodeUrl}
                  alt={`QRIS Dinamis Midtrans #${midtransActiveToken.order.orderId}`}
                  style={{
                    width: "220px",
                    height: "220px",
                    objectFit: "contain",
                    display: "block",
                    borderRadius: "8px",
                  }}
                />
                <div style={{ fontSize: "11px", color: "#64748b", marginTop: "8px" }}>
                  QRIS berlaku untuk GoPay, OVO, Dana, ShopeePay & Mobile Banking
                </div>

                {!midtransActiveToken.isProduction && (
                  <div
                    style={{
                      marginTop: "10px",
                      width: "100%",
                      background: "#f8fafc",
                      border: "1px dashed #cbd5e1",
                      borderRadius: "10px",
                      padding: "10px",
                      fontSize: "11px",
                      color: "#334155",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: "6px", color: "#4b1f82" }}>
                      Konfirmasi via Midtrans Payment Simulator:
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (midtransActiveToken.qrCodeUrl) {
                            navigator.clipboard
                              .writeText(midtransActiveToken.qrCodeUrl)
                              .then(() => showToast("📋 Link QRIS disalin! Tempel di Midtrans Payment Simulator."))
                              .catch(() => showToast("Gagal menyalin link QRIS."));
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: "7px 10px",
                          borderRadius: "8px",
                          background: "#ede9fe",
                          color: "#5b21b6",
                          border: "1px solid #c4b5fd",
                          fontWeight: 700,
                          fontSize: "11px",
                          cursor: "pointer",
                        }}
                      >
                        <i className="fa-regular fa-copy" style={{ marginRight: "5px" }}></i>
                        Salin URL QRIS
                      </button>
                      <a
                        href="https://simulator.sandbox.midtrans.com/v2/qris/index"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          flex: 1,
                          padding: "7px 10px",
                          borderRadius: "8px",
                          background: "#002b49",
                          color: "#fff",
                          textDecoration: "none",
                          fontWeight: 700,
                          fontSize: "11px",
                          textAlign: "center",
                        }}
                      >
                        <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginRight: "5px" }}></i>
                        Buka Simulator
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : midtransActiveToken.redirectUrl ? (
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "14px",
                  padding: "16px",
                  marginBottom: "14px",
                }}
              >
                <p style={{ fontSize: "12px", color: "#334155", margin: "0 0 12px" }}>
                  Klik tombol di bawah untuk membuka halaman pembayaran resmi Midtrans:
                </p>
                <a
                  href={midtransActiveToken.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-block",
                    padding: "10px 16px",
                    borderRadius: "10px",
                    background: "#002b49",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: "12px",
                    textDecoration: "none",
                  }}
                >
                  Buka Halaman Pembayaran Midtrans
                </a>
              </div>
            ) : null}

            <div
              style={{
                background: "#faf7fd",
                borderRadius: "14px",
                padding: "12px 14px",
                border: "1px solid #ede5f5",
                textAlign: "left",
                fontSize: "12px",
                marginBottom: "14px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#64748b" }}>Status Pembayaran:</span>
                <span style={{ color: "#d97706", fontWeight: 800 }}>⏳ Menunggu Pembayaran (Otomatis)</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  paddingTop: "8px",
                  borderTop: "1px dashed #dcd1e6",
                  fontSize: "14px",
                  fontWeight: 900,
                  color: "#2d124d",
                }}
              >
                <span>Total Tagihan:</span>
                <span style={{ color: "#16a34a" }}>
                  {formatRupiah(midtransActiveToken.order.totalAmount)}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <button
                type="button"
                disabled={isCheckingMidtransStatus}
                onClick={async () => {
                  setIsCheckingMidtransStatus(true);
                  try {
                    const res = await fetch(
                      `/api/midtrans/status/${encodeURIComponent(midtransActiveToken.order.orderId)}`
                    );
                    const data = await res.json();
                    if (data.status === "settlement") {
                      finalizePaidMidtransOrder(midtransActiveToken.order);
                    } else if (data.status === "expire" || data.status === "cancel") {
                      stopMidtransPolling();
                      setMidtransActiveToken(null);
                      showToast("⚠️ Pembayaran telah kedaluwarsa atau dibatalkan.");
                    } else {
                      showToast("⏳ Pembayaran belum terdeteksi lunas di Midtrans. Selesaikan di Payment Simulator lalu cek lagi.");
                    }
                  } catch {
                    showToast("⚠️ Gagal mengecek status pembayaran. Coba beberapa saat lagi.");
                  } finally {
                    setIsCheckingMidtransStatus(false);
                  }
                }}
                style={{
                  width: "100%",
                  padding: "11px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                  color: "#fff",
                  border: "none",
                  fontWeight: 800,
                  fontSize: "13px",
                  cursor: isCheckingMidtransStatus ? "wait" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                }}
              >
                <i className={`fa-solid ${isCheckingMidtransStatus ? "fa-spinner fa-spin" : "fa-rotate"}`}></i>
                {isCheckingMidtransStatus ? "Mengecek ke Midtrans..." : "Cek Status Pembayaran"}
              </button>

              <button
                type="button"
                onClick={() => {
                  stopMidtransPolling();
                  setMidtransActiveToken(null);
                  showToast("Pembayaran ditunda. Pilihan menu di keranjang tetap tersimpan.");
                }}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "12px",
                  background: "#f1f5f9",
                  color: "#475569",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Batal / Bayar Nanti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* POPUP KONFIRMASI PEMBAYARAN TUNAI DI KASIR (SOP DIRACIK SAAT BAYAR) */}
      {/* =================================================================== */}
      {cashPendingOrder && (
        <div
          className="order-modal active"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(30, 10, 45, 0.78)",
              backdropFilter: "blur(5px)",
            }}
            onClick={() => setCashPendingOrder(null)}
          ></div>
          <div
            style={{
              position: "relative",
              zIndex: 3501,
              width: "100%",
              maxWidth: "460px",
              maxHeight: "92vh",
              overflowY: "auto",
              background: "#fff",
              borderRadius: "20px",
              boxShadow: "0 25px 60px rgba(75, 31, 130, 0.35)",
              border: cashPendingOrder.isConfirmed ? "2px solid #22c55e" : "2px solid #f59e0b",
              padding: "22px",
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: cashPendingOrder.isConfirmed
                  ? "linear-gradient(135deg, #10b981, #059669)"
                  : "linear-gradient(135deg, #f59e0b, #d97706)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
                fontSize: "24px",
              }}
            >
              <i className={`fa-solid ${cashPendingOrder.isConfirmed ? "fa-check" : "fa-cash-register"}`}></i>
            </div>

            <span
              style={{
                display: "inline-block",
                fontSize: "10px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.8px",
                padding: "4px 12px",
                borderRadius: "10px",
                background: cashPendingOrder.isConfirmed ? "#dcfce7" : "#fef3c7",
                color: cashPendingOrder.isConfirmed ? "#166534" : "#92400e",
                marginBottom: "10px",
              }}
            >
              {cashPendingOrder.isConfirmed ? "🟢 MENUNGGU PROSES" : "💵 PEMBAYARAN TUNAI DI KASIR"}
            </span>

            <h3 style={{ fontSize: "17px", fontWeight: 800, color: "#2d124d", margin: "0 0 6px" }}>
              {cashPendingOrder.isConfirmed
                ? `Pembayaran Tunai Dikonfirmasi!`
                : `Pesanan #${cashPendingOrder.order.orderId}`}
            </h3>

            {/* Status di HP Pelanggan */}
            <div
              style={{
                background: cashPendingOrder.isConfirmed ? "#f0fdf4" : "#fffbeb",
                border: cashPendingOrder.isConfirmed ? "1.5px solid #86efac" : "1.5px dashed #f59e0b",
                borderRadius: "12px",
                padding: "12px 14px",
                margin: "12px 0 14px",
                fontSize: "12.5px",
                fontWeight: 700,
                color: cashPendingOrder.isConfirmed ? "#166534" : "#92400e",
                lineHeight: "1.5",
              }}
            >
              {cashPendingOrder.isConfirmed ? (
                `Terimakasih ${cashPendingOrder.order.customerName}, pembayaran tunai telah diverifikasi. Status pesanan Anda: Menunggu Proses.`
              ) : (
                <>
                  <div>Silahkan lakukan pembayaran di kasir terlebih dahulu</div>
                  <div style={{ fontSize: "11px", fontWeight: 600, marginTop: "4px", color: "#b45309" }}>
                    ⏳ Batas waktu pembayaran 1 jam (otomatis dibatalkan & dihapus jika melewati batas waktu).
                  </div>
                </>
              )}
            </div>

            {/* Ringkasan Pesanan Tunai */}
            <div
              style={{
                background: "#faf7fd",
                borderRadius: "14px",
                padding: "12px 14px",
                border: "1px solid #ede5f5",
                textAlign: "left",
                fontSize: "12px",
                marginBottom: "16px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#64748b" }}>Kode Pesanan:</span>
                <strong style={{ color: "#6f2dbd" }}>#{cashPendingOrder.order.orderId}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#64748b" }}>Nama Pemesan:</span>
                <strong>{cashPendingOrder.order.customerName}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#64748b" }}>Status Pesanan:</span>
                <strong style={{ color: cashPendingOrder.isConfirmed ? "#16a34a" : "#d97706" }}>
                  {cashPendingOrder.isConfirmed ? "🟢 Menunggu Proses" : "⏳ Menunggu Pembayaran di Kasir"}
                </strong>
              </div>
              <div style={{ margin: "6px 0", borderTop: "1px dashed #dcd1e6", paddingTop: "6px", fontSize: "11px" }}>
                {cashPendingOrder.order.items.map((it, idx) => (
                  <div key={idx} style={{ display: "flex", justifyContent: "space-between", marginBottom: "2px" }}>
                    <span>• {it.quantity}x {it.menuName} ({it.sizeLabel})</span>
                    <strong>{formatRupiah(it.subtotal)}</strong>
                  </div>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  paddingTop: "8px",
                  borderTop: "2px solid #e9d5ff",
                  fontSize: "14px",
                  fontWeight: 900,
                  color: "#4b1f82",
                }}
              >
                <span>Total Bayar Tunai:</span>
                <span style={{ color: "#16a34a" }}>{formatRupiah(cashPendingOrder.order.totalAmount)}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {!cashPendingOrder.isConfirmed && !showCashCodeForm && (
                <button
                  type="button"
                  onClick={() => {
                    setCashCodeInput("");
                    setCashCodeError(null);
                    setShowCashCodeForm(true);
                  }}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "12px",
                    background: "linear-gradient(135deg, #10b981, #059669)",
                    color: "#fff",
                    border: "none",
                    fontWeight: 800,
                    fontSize: "13px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 6px 18px rgba(16, 185, 129, 0.28)",
                  }}
                >
                  <i className="fa-solid fa-circle-check"></i>
                  Konfirmasi Pembayaran
                </button>
              )}

              {!cashPendingOrder.isConfirmed && showCashCodeForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleConfirmCashPayment(cashPendingOrder.order, cashCodeInput);
                  }}
                  style={{
                    background: "#f8f5fc",
                    border: "1.5px solid #d8b4fe",
                    borderRadius: "14px",
                    padding: "12px",
                    textAlign: "left",
                  }}
                >
                  <label
                    htmlFor="cashPaymentCodeInput"
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#4b1f82",
                      marginBottom: "6px",
                    }}
                  >
                    Masukkan Kode Pembayaran dari Kasir
                  </label>
                  <input
                    id="cashPaymentCodeInput"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9*]*"
                    maxLength={4}
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={"*".repeat(cashCodeInput.length)}
                    onChange={(e) => {
                      const rawVal = e.target.value;
                      const prevLen = cashCodeInput.length;
                      const digitsOnly = rawVal.replace(/[^0-9]/g, "");
                      const starCount = (rawVal.match(/\*/g) || []).length;

                      if (rawVal.length === 0) {
                        setCashCodeInput("");
                      } else if (starCount === 0) {
                        setCashCodeInput(digitsOnly.slice(0, 4));
                      } else if (rawVal.length < prevLen && digitsOnly.length === 0) {
                        setCashCodeInput(cashCodeInput.slice(0, starCount));
                      } else if (digitsOnly.length > 0) {
                        const firstDigitIdx = rawVal.search(/[0-9]/);
                        const prefixStars = firstDigitIdx >= 0 ? firstDigitIdx : starCount;
                        const next =
                          cashCodeInput.slice(0, prefixStars) +
                          digitsOnly +
                          cashCodeInput.slice(prefixStars + Math.max(0, prevLen - starCount));
                        setCashCodeInput(next.slice(0, 4));
                      }

                      if (cashCodeError) setCashCodeError(null);
                    }}
                    placeholder="**** (4 digit)"
                    autoFocus
                    required
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: cashCodeError ? "1.5px solid #ef4444" : "1.5px solid #c4b5fd",
                      fontSize: "18px",
                      fontWeight: 900,
                      letterSpacing: "6px",
                      textAlign: "center",
                      marginBottom: "6px",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ fontSize: "10.5px", color: "#64748b", marginBottom: "8px", textAlign: "center" }}>
                    Demi kerahasiaan, input hanya menampilkan tanda bintang (*).
                  </div>
                  {cashCodeError && (
                    <div
                      style={{
                        color: "#dc2626",
                        fontSize: "11px",
                        fontWeight: 700,
                        marginBottom: "8px",
                      }}
                    >
                      ⚠️ {cashCodeError}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="submit"
                      style={{
                        flex: 1,
                        padding: "10px",
                        borderRadius: "10px",
                        background: "linear-gradient(135deg, #10b981, #059669)",
                        color: "#fff",
                        border: "none",
                        fontWeight: 800,
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
                      Kirim
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCashCodeForm(false);
                        setCashCodeError(null);
                      }}
                      style={{
                        padding: "10px 14px",
                        borderRadius: "10px",
                        background: "#e2e8f0",
                        color: "#475569",
                        border: "none",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              <button
                type="button"
                onClick={() => setCashPendingOrder(null)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "12px",
                  background: cashPendingOrder.isConfirmed
                    ? "linear-gradient(135deg, #6f2dbd, #9b5de5)"
                    : "#f1f5f9",
                  color: cashPendingOrder.isConfirmed ? "#fff" : "#475569",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                {cashPendingOrder.isConfirmed ? "Tutup Jendela Ini" : "Tutup / Bayar Nanti di Kasir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* POPUP BUKTI PEMBAYARAN QRIS RESMI UBIGO                             */}
      {/* =================================================================== */}
      {isQrisPaymentModalOpen && qrisSuccessOrder && (
        <div
          className="order-modal active"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          {/* Overlay */}
          <div
            className="order-modal-overlay"
            onClick={() => setIsQrisPaymentModalOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(30, 10, 45, 0.78)",
              backdropFilter: "blur(6px)",
            }}
          ></div>

          {/* Modal Card */}
          <div
            style={{
              position: "relative",
              zIndex: 3001,
              width: "100%",
              maxWidth: "480px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#fff",
              borderRadius: "24px",
              boxShadow: "0 25px 60px rgba(75, 31, 130, 0.35)",
              border: "2px solid #e9d5ff",
              padding: "24px",
              textAlign: "center",
            }}
          >
            {/* Header Badge */}
            <div
              style={{
                width: "60px",
                height: "60px",
                background: "linear-gradient(135deg, #10b981, #059669)",
                color: "#fff",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
                fontSize: "26px",
                boxShadow: "0 8px 20px rgba(16, 185, 129, 0.3)",
              }}
            >
              <i className="fa-solid fa-check"></i>
            </div>

            <span
              style={{
                fontSize: "10px",
                fontWeight: 800,
                color: "#6f2dbd",
                textTransform: "uppercase",
                letterSpacing: "1px",
                background: "#f3e8ff",
                padding: "4px 12px",
                borderRadius: "20px",
              }}
            >
              {qrisSuccessOrder.paymentMethod === "Virtual Account"
                ? `Bukti Pembayaran Midtrans VA ${qrisSuccessOrder.selectedVaBank || "Bank"}`
                : "Bukti Pembayaran QRIS Resmi UBIGO"}
            </span>

            {/* Pesan Utama (Sesuai Spesifikasi) */}
            <h2
              style={{
                fontSize: "17px",
                fontWeight: 900,
                color: "#2d124d",
                margin: "12px 0 10px",
                lineHeight: "1.4",
              }}
            >
              Anda telah melakukan pembayaran{" "}
              <span style={{ color: "#16a34a" }}>{formatRupiah(qrisSuccessOrder.totalAmount)}</span>{" "}
              untuk pesanan{" "}
              <span style={{ color: "#6f2dbd" }}>#{qrisSuccessOrder.orderId}</span>
            </h2>

            {/* Peringatan Screenshot (Sesuai Spesifikasi) */}
            <div
              style={{
                background: "#fef3c7",
                border: "1.5px dashed #f59e0b",
                borderRadius: "14px",
                padding: "12px 14px",
                margin: "12px 0 16px",
                fontSize: "12px",
                fontWeight: 700,
                color: "#92400e",
                lineHeight: "1.45",
              }}
            >
              ⚠️ Jika bukan member lakukan Screenshot pada halaman ini sebagai bukti pembayaran pesanan
            </div>

            {/* Kartu Rincian Pesanan */}
            <div
              style={{
                background: "#fdfaff",
                border: "1px solid #ede5f5",
                borderRadius: "16px",
                padding: "14px 16px",
                textAlign: "left",
                fontSize: "11px",
                marginBottom: "16px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", borderBottom: "1px solid #f1e9f7", paddingBottom: "6px" }}>
                <span style={{ color: "#6b7280" }}>Kode Pesanan:</span>
                <strong style={{ color: "#6f2dbd", fontSize: "12px" }}>#{qrisSuccessOrder.orderId}</strong>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#6b7280" }}>Tanggal:</span>
                <span>{qrisSuccessOrder.date} ({currentWibTime})</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#6b7280" }}>Nama Pemesan:</span>
                <strong>{qrisSuccessOrder.customerName} {qrisSuccessOrder.isMember ? "(👑 Member)" : "(Guest)"}</strong>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#6b7280" }}>WhatsApp:</span>
                <span>{qrisSuccessOrder.customerPhone}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ color: "#6b7280" }}>Metode Pengambilan:</span>
                <strong>{qrisSuccessOrder.orderType === "pickup" ? "Ambil di Outlet" : `Delivery (${qrisSuccessOrder.deliveryDistanceKm} km)`}</strong>
              </div>

              {qrisSuccessOrder.orderType === "delivery" && qrisSuccessOrder.deliveryAddress && (
                <div style={{ marginBottom: "6px", background: "#f5f3ff", padding: "8px 10px", borderRadius: "8px", fontSize: "11px" }}>
                  <span style={{ color: "#6b7280" }}>Alamat Kirim: </span>
                  <strong>{qrisSuccessOrder.deliveryAddress}</strong>
                  {qrisSuccessOrder.deliveryBenchmark && <div><span style={{ color: "#6b7280" }}>Patokan: </span>{qrisSuccessOrder.deliveryBenchmark}</div>}
                  <div style={{ color: "#2563eb", marginTop: "3px" }}>Ongkir GoJek: {formatRupiah(qrisSuccessOrder.deliveryFee || 0)}</div>
                </div>
              )}

              <div style={{ margin: "8px 0 4px", borderTop: "1px dashed #dcd1e6", paddingTop: "8px" }}>
                <span style={{ color: "#6b7280", fontWeight: 700 }}>Minuman ({qrisSuccessOrder.totalCups} cup):</span>
                <div style={{ marginTop: "4px" }}>
                  {qrisSuccessOrder.items.map((it, idx) => (
                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "3px" }}>
                      <span>• {it.quantity}x {it.menuName} ({it.sizeLabel})</span>
                      <strong>{formatRupiah(it.subtotal)}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {qrisSuccessOrder.baristaNote && (
                <div style={{ background: "#fffbeb", padding: "6px 10px", borderRadius: "8px", fontSize: "11px", color: "#b45309", marginTop: "6px" }}>
                  <strong>☕ Catatan Barista:</strong> "{qrisSuccessOrder.baristaNote}"
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "13px",
                  fontWeight: 900,
                  color: "#4b1f82",
                  borderTop: "2px solid #e9d5ff",
                  paddingTop: "8px",
                  marginTop: "8px",
                }}
              >
                <span>Total Lunas {qrisSuccessOrder.paymentMethod === "Virtual Account" ? `VA ${qrisSuccessOrder.selectedVaBank || "Bank"}` : "QRIS"}:</span>
                <span style={{ color: "#16a34a" }}>{formatRupiah(qrisSuccessOrder.totalAmount)}</span>
              </div>

              {/* Status Menunggu Proses */}
              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 12px",
                  background: "#f0fdf4",
                  borderRadius: "10px",
                  border: "1px solid #bbf7d0",
                  color: "#166534",
                  fontSize: "12px",
                  fontWeight: 800,
                  textAlign: "center",
                }}
              >
                Terimakasih {qrisSuccessOrder.customerName}, Pembayaran Lunas! Status pesanan: Menunggu Proses
              </div>
            </div>

            {/* Bagian Paling Bawah: TTD, Admin (Sesuai Instruksi Mutlak) */}
            <div
              style={{
                borderTop: "1px dashed #cbd5e1",
                paddingTop: "12px",
                marginBottom: "18px",
                textAlign: "right",
                paddingRight: "8px",
              }}
            >
              <div style={{ fontSize: "10px", color: "#64748b" }}>UBIGO Kademangaran, Tegal</div>
              <div style={{ fontSize: "12px", fontWeight: 800, color: "#334155", marginTop: "22px" }}>
                TTD, Admin
              </div>
            </div>

            {/* Tombol Aksi */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setIsQrisPaymentModalOpen(false)}
                style={{
                  width: "100%",
                  padding: "12px",
                  background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                  color: "#fff",
                  border: "none",
                  borderRadius: "14px",
                  fontSize: "13px",
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 6px 18px rgba(111, 45, 189, 0.25)",
                }}
              >
                Tutup Jendela Ini
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL AUTH (LOGIN / REGISTER DENGAN EMAILJS)                        */}
      {/* =================================================================== */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        defaultTab={authModalTab}
      />

      {/* =================================================================== */}
      {/* MODAL PROFIL MEMBER (POIN & RIWAYAT PESANAN)                        */}
      {/* =================================================================== */}
      {currentMember && (
        <MemberProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          user={currentMember}
          orders={orders}
          pendingOrders={pendingOrders}
          onOpenPendingOrder={(pendingOrd) => {
            setShowCashCodeForm(false);
            setCashCodeInput("");
            setCashCodeError(null);
            setCashPendingOrder({
              order: pendingOrd,
              whatsappURL: `https://wa.me/628895019900?text=${encodeURIComponent(`Konfirmasi pesanan tunai #${pendingOrd.orderId}`)}`,
              isConfirmed: false,
            });
          }}
          onRedeemPoints={handleRedeemFromProfile}
        />
      )}

      {/* =================================================================== */}
      {/* MODAL NOTIFIKASI LONCENG MEMBER                                     */}
      {/* =================================================================== */}
      {currentMember && (
        <NotificationModal
          isOpen={isNotificationModalOpen}
          onClose={() => setIsNotificationModalOpen(false)}
          notifications={notifications}
          currentMemberId={currentMember.id}
          onMarkAllAsRead={handleMarkAllNotificationsRead}
        />
      )}
    </>
  );
}
