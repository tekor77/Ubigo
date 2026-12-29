import React, { useState, useEffect } from "react";
import { MemberUser } from "../types";
import {
  getStoredMembers,
  saveMembers,
  setActiveMember,
  updateMemberPassword,
} from "../services/store";
import { sendRegistrationEmail } from "../services/emailService";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: MemberUser) => void;
  defaultTab?: "login" | "register";
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
  defaultTab = "login",
}) => {
  const [tab, setTab] = useState<"login" | "register">(defaultTab);

  // Form states
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Status states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [existingUserHint, setExistingUserHint] = useState<MemberUser | null>(null);

  // Selalu sinkronkan tab saat modal dibuka kembali
  useEffect(() => {
    if (isOpen) {
      setTab(defaultTab);
      setErrorMessage("");
      setSuccessMessage("");
      setExistingUserHint(null);
    }
  }, [defaultTab, isOpen]);

  if (!isOpen) return null;

  // ============================================================================
  // PENDAFTARAN MEMBER (REGISTRASI)
  // ============================================================================
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setExistingUserHint(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMessage("Silakan masukkan alamat email yang valid (@gmail.com).");
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      setErrorMessage("Username minimal 3 karakter.");
      return;
    }
    if (!cleanPassword || cleanPassword.length < 4) {
      setErrorMessage("Password minimal 4 karakter.");
      return;
    }

    setIsLoading(true);

    try {
      const members = getStoredMembers();
      const existing = members.find(
        (m) =>
          m.email.toLowerCase() === cleanEmail ||
          m.username.toLowerCase() === cleanUsername.toLowerCase()
      );

      // Jika user sudah terdaftar sebelumnya:
      if (existing) {
        setExistingUserHint(existing);
        setErrorMessage(
          `Akun dengan email "${existing.email}" atau username "${existing.username}" sudah terdaftar.`
        );
        setIsLoading(false);
        return;
      }

      const newMember: MemberUser = {
        id: `mem-${Date.now().toString().slice(-6)}`,
        username: cleanUsername,
        email: cleanEmail,
        password: cleanPassword,
        points: 0,
        totalCupsBought: 0,
        totalSpent: 0,
        joinedAt: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanUsername)}&backgroundColor=6f2dbd,9b5de5`,
      };

      // 1. Simpan ke database browser (localStorage)
      const updatedMembers = [...members, newMember];
      saveMembers(updatedMembers);
      setActiveMember(newMember);

      // 2. Kirim Email Konfirmasi Otomatis (EmailJS)
      const emailResult = await sendRegistrationEmail({
        toEmail: cleanEmail,
        username: cleanUsername,
        password: cleanPassword,
      });

      setSuccessMessage(emailResult.message || "Pendaftaran sukses!");
      setIsLoading(false);

      setTimeout(() => {
        onAuthSuccess(newMember);
        onClose();
      }, 900);
    } catch (err) {
      console.error("Gagal mendaftar:", err);
      setErrorMessage("Terjadi kendala saat mendaftar. Silakan coba lagi.");
      setIsLoading(false);
    }
  };

  // ============================================================================
  // MASUK AKUN (LOGIN)
  // ============================================================================
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setExistingUserHint(null);

    const iden = loginIdentifier.trim().toLowerCase();
    const pass = loginPassword.trim();

    if (!iden) {
      setErrorMessage("Silakan masukkan username atau email.");
      return;
    }
    if (!pass) {
      setErrorMessage("Silakan masukkan password akun Anda.");
      return;
    }

    const members = getStoredMembers();

    // 1. Cari apakah username / email ada di database
    const userFound = members.find(
      (m) =>
        m.email.toLowerCase() === iden ||
        m.username.toLowerCase() === iden
    );

    if (!userFound) {
      setErrorMessage(`Akun "${loginIdentifier}" belum terdaftar.`);
      return;
    }

    // 2. Cek kecocokan password
    const isPasswordCorrect = userFound.password === pass;

    if (!isPasswordCorrect) {
      setExistingUserHint(userFound);
      setErrorMessage("Password salah. Silakan periksa kembali password Anda.");
      return;
    }

    // Berhasil Login
    setActiveMember(userFound);
    setSuccessMessage(`Selamat datang kembali, ${userFound.username}!`);

    setTimeout(() => {
      onAuthSuccess(userFound);
      onClose();
    }, 600);
  };

  // Helper jika user lupa password / ingin mereset password langsung
  const handleDirectPasswordResetAndLogin = () => {
    if (!existingUserHint) return;
    const newPass = loginPassword.trim() || password.trim() || "password123";

    updateMemberPassword(existingUserHint.email, newPass);
    const updatedMember = { ...existingUserHint, password: newPass };
    setActiveMember(updatedMember);

    setSuccessMessage(`Password akun "${updatedMember.username}" berhasil diperbarui! Masuk...`);
    setTimeout(() => {
      onAuthSuccess(updatedMember);
      onClose();
    }, 700);
  };

  // Quick Demo Login
  const handleQuickDemoLogin = (demoUsername: string) => {
    const members = getStoredMembers();
    let found = members.find((m) => m.username === demoUsername);

    if (!found) {
      // Jika belum ada, buat instan
      found = {
        id: `mem-demo-${Date.now().toString().slice(-4)}`,
        username: demoUsername,
        email: `${demoUsername}@gmail.com`,
        password: "password123",
        points: 15,
        totalCupsBought: 15,
        totalSpent: 125000,
        joinedAt: "15 Okt 2026",
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${demoUsername}&backgroundColor=6f2dbd,9b5de5`,
      };
      saveMembers([...members, found]);
    }

    setActiveMember(found);
    onAuthSuccess(found);
    onClose();
  };

  return (
    <div
      className="order-modal active"
      style={{ zIndex: 3000 }}
      role="dialog"
      aria-modal="true"
    >
      <div className="order-modal-overlay" onClick={onClose}></div>
      <div className="order-modal-content" style={{ maxWidth: "460px", padding: "26px" }}>
        {/* Header */}
        <div className="order-header" style={{ marginBottom: "16px" }}>
          <div>
            <span className="order-small-title">UBIGO MEMBER</span>
            <h2 style={{ fontSize: "22px" }}>
              {tab === "login" ? "Masuk Akun Member 🔐" : "Daftar Member Baru 🍠"}
            </h2>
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

        {/* Tab Switcher */}
        <div
          style={{
            display: "flex",
            gap: "8px",
            marginBottom: "18px",
            background: "#f3e8ff",
            padding: "4px",
            borderRadius: "12px",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setErrorMessage("");
              setSuccessMessage("");
              setExistingUserHint(null);
            }}
            style={{
              flex: 1,
              border: "none",
              borderRadius: "10px",
              padding: "9px 12px",
              fontWeight: 700,
              fontSize: "13px",
              cursor: "pointer",
              background: tab === "login" ? "#fff" : "transparent",
              color: tab === "login" ? "#4b1f82" : "#746b80",
              boxShadow: tab === "login" ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
              transition: "all 0.2s ease",
            }}
          >
            <i className="fa-solid fa-right-to-bracket" style={{ marginRight: "6px" }}></i>
            Masuk (Login)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setErrorMessage("");
              setSuccessMessage("");
              setExistingUserHint(null);
            }}
            style={{
              flex: 1,
              border: "none",
              borderRadius: "10px",
              padding: "9px 12px",
              fontWeight: 700,
              fontSize: "13px",
              cursor: "pointer",
              background: tab === "register" ? "#fff" : "transparent",
              color: tab === "register" ? "#4b1f82" : "#746b80",
              boxShadow: tab === "register" ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
              transition: "all 0.2s ease",
            }}
          >
            <i className="fa-solid fa-user-plus" style={{ marginRight: "6px" }}></i>
            Daftar Member
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            style={{
              background: "#fee2e2",
              border: "1px solid #f87171",
              color: "#991b1b",
              borderRadius: "12px",
              padding: "12px 14px",
              fontSize: "12px",
              fontWeight: 600,
              marginBottom: "14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{errorMessage}</span>
            </div>

            {/* Tombol Bantuan Pintar jika Akun Sudah Terdaftar atau Lupa Password */}
            {existingUserHint && (
              <div style={{ marginTop: "8px", paddingTop: "8px", borderTop: "1px dashed #fca5a5" }}>
                {tab === "register" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLoginIdentifier(existingUserHint.email);
                      setTab("login");
                      setErrorMessage("");
                      setExistingUserHint(null);
                    }}
                    style={{
                      background: "#6f2dbd",
                      color: "#fff",
                      border: "none",
                      borderRadius: "8px",
                      padding: "6px 12px",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    👉 Klik di sini untuk Masuk dengan {existingUserHint.username}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDirectPasswordResetAndLogin}
                    style={{
                      background: "#b91c1c",
                      color: "#fff",
                      border: "none",
                      borderRadius: "8px",
                      padding: "6px 12px",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    🔑 Masuk & Atur Password Baru untuk {existingUserHint.username}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div
            style={{
              background: "#dcfce7",
              border: "1px solid #86efac",
              color: "#166534",
              borderRadius: "12px",
              padding: "12px 14px",
              fontSize: "12px",
              fontWeight: 600,
              marginBottom: "14px",
            }}
          >
            <i className="fa-solid fa-circle-check" style={{ marginRight: "6px" }}></i>
            {successMessage}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 1: FORM LOGIN                                               */}
        {/* ================================================================ */}
        {tab === "login" ? (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Username atau Email Member</label>
              <input
                type="text"
                placeholder="Contoh: member_demo atau nama@gmail.com"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label>Password</label>
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#6f2dbd",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                    marginBottom: "4px",
                  }}
                >
                  <i className={`fa-solid ${showLoginPassword ? "fa-eye-slash" : "fa-eye"}`} style={{ marginRight: "4px" }}></i>
                  {showLoginPassword ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
              <input
                type={showLoginPassword ? "text" : "password"}
                placeholder="Masukkan password akun Anda"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "16px",
                fontSize: "11px",
                color: "#746b80",
              }}
            >
              <span>
                Belum punya akun?{" "}
                <strong
                  onClick={() => {
                    setTab("register");
                    setErrorMessage("");
                  }}
                  style={{ color: "#6f2dbd", cursor: "pointer", textDecoration: "underline" }}
                >
                  Daftar Member Baru
                </strong>
              </span>
            </div>

            <button
              type="submit"
              className="submit-order"
              style={{
                background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                marginBottom: "16px",
              }}
            >
              <i className="fa-solid fa-right-to-bracket" style={{ marginRight: "8px" }}></i>
              Masuk Sekarang
            </button>

            {/* Quick Demo Logins Helper */}
            <div
              style={{
                borderTop: "1px dashed #e4dbea",
                paddingTop: "12px",
                textAlign: "center",
              }}
            >
              <span style={{ fontSize: "10px", fontWeight: 700, color: "#746b80", textTransform: "uppercase" }}>
                Akun Demo Uji Coba Cepat (Password: password123):
              </span>
              <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin("member_demo")}
                  style={{
                    background: "#f3e8ff",
                    border: "1px solid #d5c4e8",
                    borderRadius: "8px",
                    padding: "6px 12px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#4b1f82",
                    cursor: "pointer",
                  }}
                >
                  👤 member_demo (15 Poin)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin("budi_tegal")}
                  style={{
                    background: "#f3e8ff",
                    border: "1px solid #d5c4e8",
                    borderRadius: "8px",
                    padding: "6px 12px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#4b1f82",
                    cursor: "pointer",
                  }}
                >
                  👤 budi_tegal (24 Poin)
                </button>
              </div>
            </div>
          </form>
        ) : (
          /* ================================================================ */
          /* TAB 2: FORM REGISTRASI MEMBER BARU                               */
          /* ================================================================ */
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label>Alamat Email (@gmail.com)</label>
              <input
                type="email"
                placeholder="namaanda@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
              <small style={{ color: "#746b80", fontSize: "10px", marginTop: "3px", display: "block" }}>
                *Kredensial dan info akun akan dikirimkan otomatis ke email ini.
              </small>
            </div>

            <div className="form-group">
              <label>Username Member</label>
              <input
                type="text"
                placeholder="Contoh: ubigo_lovers atau tekor77"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label>Password Akun</label>
                <button
                  type="button"
                  onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#6f2dbd",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                    marginBottom: "4px",
                  }}
                >
                  <i className={`fa-solid ${showRegisterPassword ? "fa-eye-slash" : "fa-eye"}`} style={{ marginRight: "4px" }}></i>
                  {showRegisterPassword ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
              <input
                type={showRegisterPassword ? "text" : "password"}
                placeholder="Minimal 4 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>

            <div
              style={{
                background: "#faf5ff",
                border: "1px solid #f3e7ff",
                padding: "10px 12px",
                borderRadius: "10px",
                fontSize: "11px",
                color: "#4b1f82",
                marginBottom: "16px",
              }}
            >
              <i className="fa-solid fa-gift" style={{ marginRight: "6px", color: "#f4b400" }}></i>
              <strong>Keuntungan Member:</strong> Beli 1 cup = <strong>+1 Poin</strong>. Kumpulkan 12 poin untuk ditukar dengan <strong>Gratis 1 Cup UBIGO</strong>!
            </div>

            <button
              type="submit"
              className="submit-order"
              disabled={isLoading}
              style={{
                background: "linear-gradient(135deg, #6f2dbd, #9b5de5)",
                opacity: isLoading ? 0.7 : 1,
              }}
            >
              {isLoading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: "8px" }}></i>
                  Memproses Pendaftaran & Mengirim Email...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-paper-plane" style={{ marginRight: "8px" }}></i>
                  Daftar Member & Kirim Email Konfirmasi
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
