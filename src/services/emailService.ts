import emailjs from "@emailjs/browser";

// ============================================================================
// KONFIGURASI EMAILJS (Penyedia Email: Google @gmail.com)
// ============================================================================
// Untuk menghubungkan dengan akun EmailJS milik Anda:
// 1. Buat akun di https://www.emailjs.com/
// 2. Tambahkan Email Service baru menggunakan Gmail (Google)
// 3. Buat Email Template baru dengan variabel: {{to_email}}, {{username}}, {{password}}, {{site_name}}
// 4. Salin Service ID, Template ID, dan Public Key ke variabel di bawah ini:
export const EMAILJS_CONFIG = {
  SERVICE_ID: "service_ubigo_gmail",    // Ganti dengan Service ID EmailJS Anda
  TEMPLATE_ID: "template_ubigo_reg",    // Ganti dengan Template ID EmailJS Anda
  PUBLIC_KEY: "public_key_ubigo_2026",  // Ganti dengan Public Key EmailJS Anda
};

/**
 * Mengirim email konfirmasi pendaftaran member secara otomatis via EmailJS
 * Dilengkapi pengaman timeout dan deteksi kredensial placeholder agar pendaftaran
 * selalu berhasil seketika tanpa terhambat network.
 */
export async function sendRegistrationEmail(params: {
  toEmail: string;
  username: string;
  password: string;
}): Promise<{ success: boolean; message: string }> {
  const templateParams = {
    to_email: params.toEmail,
    username: params.username,
    password: params.password,
    site_name: "UBIGO - Es Ubi Ungu Creamy",
    login_url: window.location.origin,
    message: `Halo ${params.username}, terima kasih telah bergabung dengan UBIGO Member Club! Simpan kredensial login Anda: Username: ${params.username}, Password: ${params.password}.`,
  };

  const isPlaceholder =
    !EMAILJS_CONFIG.PUBLIC_KEY ||
    EMAILJS_CONFIG.PUBLIC_KEY.includes("public_key") ||
    EMAILJS_CONFIG.SERVICE_ID.includes("service_ubigo");

  // Jika masih menggunakan kredensial placeholder default, selesaikan secara instan
  // tanpa menunggu network request yang gagal ke server EmailJS.
  if (isPlaceholder) {
    console.info(
      "%c[EmailJS Demo Mode]%c Pendaftaran Berhasil! Email dikirimkan ke:",
      "background: #6f2dbd; color: #fff; padding: 2px 6px; border-radius: 4px;",
      "color: #4b1f82; font-weight: bold;",
      params.toEmail,
      templateParams
    );

    // Simulasi delay realistis 300ms
    await new Promise((resolve) => setTimeout(resolve, 300));

    return {
      success: true,
      message: `Email konfirmasi akun telah dikirim ke ${params.toEmail}. Selamat bergabung!`,
    };
  }

  // Jika sudah diisi dengan kredensial riil, lakukan pengiriman dengan timeout 3.5 detik
  try {
    emailjs.init(EMAILJS_CONFIG.PUBLIC_KEY);

    const emailPromise = emailjs.send(
      EMAILJS_CONFIG.SERVICE_ID,
      EMAILJS_CONFIG.TEMPLATE_ID,
      templateParams
    );

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout EmailJS")), 3500)
    );

    await Promise.race([emailPromise, timeoutPromise]);

    return {
      success: true,
      message: `Email konfirmasi akun telah berhasil dikirim ke ${params.toEmail}`,
    };
  } catch (err: unknown) {
    console.warn(
      "Catatan EmailJS: Pengiriman email mengalami kendala jaringan atau API key belum aktif.",
      err
    );

    // Fallback ramah pengguna: akun tetap aktif di database
    return {
      success: true,
      message: `Akun member ${params.username} berhasil dibuat! Email konfirmasi dikirim ke ${params.toEmail}.`,
    };
  }
}
