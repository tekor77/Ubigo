import React from "react";
import { BroadcastNotification } from "../types";

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: BroadcastNotification[];
  currentMemberId: string;
  onMarkAllAsRead: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  notifications,
  currentMemberId,
  onMarkAllAsRead,
}) => {
  if (!isOpen) return null;

  // Filter notifications relevant to this member
  const memberNotifs = notifications.filter(
    (n) => n.target === "all" || n.target === currentMemberId
  );

  return (
    <div
      className="order-modal active"
      style={{ zIndex: 3000 }}
      role="dialog"
      aria-modal="true"
    >
      <div className="order-modal-overlay" onClick={onClose}></div>
      <div className="order-modal-content" style={{ maxWidth: "480px", padding: "24px" }}>
        {/* Header */}
        <div className="order-header" style={{ marginBottom: "16px" }}>
          <div>
            <span className="order-small-title">PESAN & PENGUMUMAN</span>
            <h2 style={{ fontSize: "20px" }}>Lonceng Notifikasi 🔔</h2>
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

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
          <span style={{ fontSize: "11px", color: "#746b80" }}>
            Total {memberNotifs.length} notifikasi
          </span>
          <button
            type="button"
            onClick={onMarkAllAsRead}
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
            Tandai Semua Sudah Dibaca
          </button>
        </div>

        {memberNotifs.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "30px",
              background: "#faf7fd",
              borderRadius: "14px",
              border: "1px dashed #d5c4e8",
              fontSize: "12px",
              color: "#746b80",
            }}
          >
            <div style={{ fontSize: "28px", marginBottom: "8px" }}>🔕</div>
            Belum ada notifikasi baru saat ini.
          </div>
        ) : (
          <div
            style={{
              maxHeight: "360px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              paddingRight: "4px",
            }}
          >
            {memberNotifs.map((notif) => {
              const isRead = Array.isArray(notif.isReadBy) ? notif.isReadBy.includes(currentMemberId) : false;
              return (
                <div
                  key={notif.id}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "12px",
                    background: isRead ? "#faf7fd" : "#fbf5ff",
                    border: isRead ? "1px solid #ede5f5" : "1.5px solid #9b5de5",
                    position: "relative",
                  }}
                >
                  {!isRead && (
                    <span
                      style={{
                        position: "absolute",
                        top: "10px",
                        right: "10px",
                        width: "8px",
                        height: "8px",
                        borderRadius: "50%",
                        background: "#6f2dbd",
                      }}
                    ></span>
                  )}

                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                    <span style={{ fontSize: "14px" }}>
                      {notif.type === "promo" ? "📣" : notif.type === "order" ? "🥤" : "ℹ️"}
                    </span>
                    <strong style={{ fontSize: "12px", color: "#4b1f82" }}>{notif.title}</strong>
                  </div>

                  <p style={{ margin: "4px 0", fontSize: "11px", color: "#554a63", lineHeight: 1.4 }}>
                    {notif.message}
                  </p>

                  <div style={{ fontSize: "9px", color: "#746b80", marginTop: "4px" }}>
                    {notif.dateStr}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
