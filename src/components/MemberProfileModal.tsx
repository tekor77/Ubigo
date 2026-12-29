import React from "react";
import { MemberUser, OrderRecord } from "../types";

interface MemberProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: MemberUser;
  orders: OrderRecord[];
  pendingOrders?: OrderRecord[];
  onOpenPendingOrder?: (order: OrderRecord) => void;
  onRedeemPoints: () => void;
}

export const MemberProfileModal: React.FC<MemberProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  orders,
  pendingOrders = [],
  onOpenPendingOrder,
  onRedeemPoints,
}) => {
  if (!isOpen) return null;

  // Filter orders for this member (pending + paid)
  const memberPendingOrders = pendingOrders.filter(
    (o) => o.memberId === user.id || o.customerName === user.username
  );
  const memberPaidOrders = orders.filter(
    (o) => o.memberId === user.id || o.customerName === user.username
  );
  const memberOrders = [...memberPendingOrders, ...memberPaidOrders];

  const canRedeem = user.points >= 12;

  const formatRupiah = (num: number): string => {
    return "Rp" + Number(num).toLocaleString("id-ID");
  };

  return (
    <div
      className="order-modal active"
      style={{ zIndex: 3000 }}
      role="dialog"
      aria-modal="true"
    >
      <div className="order-modal-overlay" onClick={onClose}></div>
      <div className="order-modal-content" style={{ maxWidth: "540px", padding: "26px" }}>
        {/* Header */}
        <div className="order-header" style={{ marginBottom: "16px" }}>
          <div>
            <span className="order-small-title">PROFIL & LOYALITAS MEMBER</span>
            <h2 style={{ fontSize: "22px" }}>Akun Member UBIGO 👑</h2>
          </div>
          <button
            className="close-order"
            type="button"
            onClick={onClose}
            aria-label="Tutup"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* User Card */}
        <div
          style={{
            background: "linear-gradient(135deg, #4b1f82, #6f2dbd)",
            borderRadius: "18px",
            padding: "20px",
            color: "#fff",
            marginBottom: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 10px 25px rgba(111,45,189,0.3)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <img
              src={
                user.avatarUrl ||
                `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.username)}`
              }
              alt={user.username}
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                border: "3px solid #ffd166",
                background: "#fff",
              }}
            />
            <div>
              <div style={{ fontSize: "18px", fontWeight: 800 }}>{user.username}</div>
              <div style={{ fontSize: "11px", opacity: 0.85 }}>{user.email}</div>
              <div style={{ fontSize: "10px", opacity: 0.7, marginTop: "2px" }}>
                Bergabung: {user.joinedAt}
              </div>
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "1px", color: "#ffd166", fontWeight: 700 }}>
              Poin Loyalitas
            </div>
            <div style={{ fontSize: "32px", fontWeight: 900, lineHeight: 1.1, color: "#ffd166" }}>
              {user.points}
            </div>
            <div style={{ fontSize: "9px", opacity: 0.85 }}>Poin Tersedia</div>
          </div>
        </div>

        {/* Loyalty Reward Box */}
        <div
          style={{
            background: "#fffaf2",
            border: "1px solid #ffd166",
            borderRadius: "16px",
            padding: "16px",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "20px" }}>🎁</span>
              <div>
                <strong style={{ fontSize: "13px", color: "#4b1f82" }}>Program Tukar 12 Poin</strong>
                <div style={{ fontSize: "11px", color: "#746b80" }}>
                  12 Poin = Gratis 1 Cup Minuman UBIGO Pilihan Anda!
                </div>
              </div>
            </div>
          </div>

          {/* Progress bar towards 12 points */}
          <div style={{ margin: "10px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px" }}>
              <span>Progress Rewards:</span>
              <strong>{user.points >= 12 ? "Siap Ditukar! 🎉" : `${user.points} / 12 Poin`}</strong>
            </div>
            <div
              style={{
                width: "100%",
                height: "10px",
                background: "#f3e7ff",
                borderRadius: "10px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, (user.points / 12) * 100)}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #6f2dbd, #ffd166)",
                  borderRadius: "10px",
                  transition: "width 0.4s ease",
                }}
              ></div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRedeemPoints}
            disabled={!canRedeem}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: "12px",
              border: "none",
              background: canRedeem ? "linear-gradient(135deg, #ffd166, #f4b400)" : "#e2e8f0",
              color: canRedeem ? "#4b1f82" : "#94a3b8",
              fontWeight: 800,
              fontSize: "12px",
              cursor: canRedeem ? "pointer" : "not-allowed",
              boxShadow: canRedeem ? "0 4px 14px rgba(244,180,0,0.3)" : "none",
            }}
          >
            {canRedeem
              ? "✨ Tukar 12 Poin Sekarang (Gratis 1 Cup di Keranjang)"
              : `Kurang ${12 - user.points} Poin Lagi untuk Gratis 1 Cup`}
          </button>
        </div>

        {/* Order History */}
        <div>
          <h3 style={{ fontSize: "14px", fontWeight: 800, color: "#2d2140", marginBottom: "12px" }}>
            <i className="fa-solid fa-clock-rotate-left" style={{ marginRight: "6px", color: "#6f2dbd" }}></i>
            Riwayat Pesanan Anda ({memberOrders.length})
          </h3>

          {memberOrders.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "20px",
                background: "#faf7fd",
                borderRadius: "12px",
                border: "1px dashed #d5c4e8",
                fontSize: "12px",
                color: "#746b80",
              }}
            >
              Belum ada riwayat pesanan. Mulai pesan sekarang untuk kumpulkan poin!
            </div>
          ) : (
            <div style={{ maxHeight: "220px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
              {memberOrders.map((order) => {
                const isPendingUnpaid = order.status === "Menunggu Pembayaran";
                const isPendingCash = isPendingUnpaid && order.paymentMethod === "Tunai";
                return (
                  <div
                    key={order.orderId}
                    style={{
                      padding: "12px",
                      background: isPendingUnpaid ? "#fffbeb" : "#faf7fd",
                      borderRadius: "12px",
                      border: isPendingUnpaid ? "1px solid #fcd34d" : "1px solid #ede5f5",
                      fontSize: "11px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "4px" }}>
                      <strong style={{ color: "#4b1f82" }}>#{order.orderId}</strong>
                      <span
                        style={{
                          padding: "3px 8px",
                          borderRadius: "8px",
                          fontWeight: 700,
                          fontSize: "10px",
                          background:
                            order.status === "Selesai"
                              ? "#dcfce7"
                              : order.status === "Diproses"
                              ? "#fef9c3"
                              : isPendingUnpaid
                              ? "#fef3c7"
                              : "#f3e8ff",
                          color:
                            order.status === "Selesai"
                              ? "#15803d"
                              : order.status === "Diproses"
                              ? "#854d0e"
                              : isPendingUnpaid
                              ? "#92400e"
                              : "#6f2dbd",
                        }}
                      >
                        {isPendingCash
                          ? "Silahkan lakukan pembayaran di kasir terlebih dahulu"
                          : order.status}
                      </span>
                    </div>
                    <div style={{ color: "#746b80", marginBottom: "4px" }}>
                      {order.date} • {order.totalCups} cup • {formatRupiah(order.totalAmount)} ({order.paymentMethod})
                    </div>
                    <div style={{ color: "#4b1f82", fontWeight: 600 }}>
                      {order.items.map((i) => `${i.quantity}x ${i.menuName} (${i.size === "small" ? "14oz" : "18oz"})`).join(", ")}
                    </div>
                    {isPendingCash && onOpenPendingOrder && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPendingOrder(order);
                        }}
                        style={{
                          marginTop: "8px",
                          width: "100%",
                          padding: "7px 10px",
                          borderRadius: "8px",
                          border: "none",
                          background: "linear-gradient(135deg, #10b981, #059669)",
                          color: "#fff",
                          fontWeight: 800,
                          fontSize: "11px",
                          cursor: "pointer",
                        }}
                      >
                        Konfirmasi Pembayaran
                      </button>
                    )}
                    {order.pointsEarned > 0 && !isPendingUnpaid && (
                      <div style={{ color: "#15803d", fontWeight: 700, marginTop: "4px", fontSize: "10px" }}>
                        ⭐ +{order.pointsEarned} Poin {order.status === "Selesai" ? "Didapatkan" : "(Masuk saat Selesai)"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
