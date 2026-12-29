import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMsg: string;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMsg: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMsg: error?.message || "Terjadi kendala tampilan." };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  handleResetStorage = () => {
    try {
      localStorage.removeItem("ubigo_active_member");
      localStorage.removeItem("ubigo_members_db");
      localStorage.removeItem("ubigo_orders_db");
      localStorage.removeItem("ubigo_notifications_db");
      localStorage.removeItem("ubigo_admin_session");
    } catch {
      // ignore
    }
    window.location.href = window.location.pathname;
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            background: "radial-gradient(circle at center, #fbf5ff 0%, #fff 100%)",
            fontFamily: "'Poppins', sans-serif",
            textAlign: "center",
            color: "#2d2140",
          }}
        >
          <div
            style={{
              width: "min(480px, 100%)",
              background: "#fff",
              padding: "32px",
              borderRadius: "24px",
              boxShadow: "0 20px 60px rgba(75, 31, 130, 0.12)",
              border: "1px solid rgba(111, 45, 189, 0.12)",
            }}
          >
            <div style={{ fontSize: "40px", marginBottom: "12px" }}>🍠</div>
            <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#6f2dbd", margin: "0 0 8px" }}>
              UBIGO - Segarnya Ubi dalam Setiap Tegukan
            </h2>
            <p style={{ fontSize: "12px", color: "#746b80", margin: "0 0 20px" }}>
              Terdeteksi penyesuaian cache versi baru. Klik tombol di bawah untuk memuat ulang tampilan dengan bersih.
            </p>

            <button
              type="button"
              onClick={this.handleResetStorage}
              style={{
                width: "100%",
                padding: "13px",
                border: "none",
                borderRadius: "14px",
                background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                color: "#fff",
                fontWeight: 800,
                fontSize: "13px",
                cursor: "pointer",
                boxShadow: "0 8px 24px rgba(111, 45, 189, 0.25)",
              }}
            >
              🔄 Muat Ulang Halaman & Sinkronkan
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
