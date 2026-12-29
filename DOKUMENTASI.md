# 🍠 DOKUMENTASI SISTEM APLIKASI WEB UBIGO (ES UBI UNGU CREAMY)

<!-- AUTO_UPDATE_START -->
> 🕒 **Terakhir Diperbarui:** `2026-11-03`  
> 🏷️ **Status Versi:** `Produksi (Full-Stack Node.js Express + React 19 + Midtrans Snap)`  
> 🌿 **Cabang Git:** `main` (`latest`)
<!-- AUTO_UPDATE_END -->

Dokumentasi ini menyajikan arsitektur sistem, teknologi, alur transaksi dual-checkout (Guest & Member), sistem estimasi jarak otomatis via GPS Haversine, integrasi payment gateway Midtrans Snap, sistem loyalitas poin, validasi in-app visual, portal back-office admin, serta seluruh spesifikasi operasional aplikasi web **UBIGO (Es Ubi Ungu Creamy)**.

---

## 📌 DAFTAR ISI
1. [Profil & Identitas Aplikasi](#1-profil--identitas-aplikasi)
2. [Teknologi & Arsitektur Sistem](#2-teknologi--arsitektur-sistem)
3. [Alur Transaksi & Skema Checkout (Dual-Checkout)](#3-alur-transaksi--skema-checkout-dual-checkout)
4. [Metode Pengambilan & Estimasi Jarak GPS Otomatis (Tarif Delivery UBIGO)](#4-metode-pengambilan--estimasi-jarak-gps-otomatis-tarif-delivery-ubigo)
5. [Metode Pembayaran & Integrasi Midtrans Snap (QRIS & Virtual Account)](#5-metode-pembayaran--integrasi-midtrans-snap-qris--virtual-account)
6. [Sistem Membership & Loyalitas Poin](#6-sistem-membership--loyalitas-poin)
7. [Validasi Formulir & Pengalaman Pengguna (In-App UX)](#7-validasi-formulir--pengalaman-pengguna-in-app-ux)
8. [Struktur Navigasi Header & Menu Mobile](#8-struktur-navigasi-header--menu-mobile)
9. [Portal & Dashboard Administrator (Back-Office)](#9-portal--dashboard-administrator-back-office)
10. [SOP Penanganan Anomali & Verifikasi Otomatis](#10-sop-penanganan-anomali--verifikasi-otomatis)
11. [Struktur Direktori & Komponen Kode](#11-struktur-direktori--komponen-kode)
12. [Spesifikasi Use Case Sistem Aplikasi UBIGO](#12-spesifikasi-use-case-sistem-aplikasi-ubigo)
13. [Arsitektur Teknis Backend & Midtrans Gateway (`server.ts`)](#13-arsitektur-teknis-backend--midtrans-gateway-serverts)

---

## 1. PROFIL & IDENTITAS APLIKASI
* **Nama Brand:** UBIGO
* **Tagline:** Es Ubi Ungu Creamy — *Segarnya Ubi dalam Setiap Tegukan*
* **Titik Pusat Outlet:** Depan Masjid Darussalam Kademangaran, RT 2 RW 2, Kec. Dukuhturi, Kab. Tegal, Jawa Tengah
* **Koordinat Geografis Outlet:** Latitude `-6.8938`, Longitude `109.1447`
* **Jam Operasional Outlet:** 08.00 – 15.00 WIB (Pemesanan di luar rentang jam ini otomatis diberi catatan pesanan pra-buka besok pagi)
* **Nomor WhatsApp Resmi Outlet:** `+62 889-5019-900`
* **Karakter Visual:** Palet ungu ubi dipadukan krem susu (*Deep Purple* `#4b1f82`, *Vibrant Purple* `#6f2dbd`, *Cream Warmth* `#faf7fd`, *Gold Accent* `#ffd166`), antarmuka responsif tanpa *pill-shaped buttons* berlebih, dan tipografi modern yang nyaman di perangkat seluler.

---

## 2. TEKNOLOGI & ARSITEKTUR SISTEM

Sistem aplikasi web UBIGO dibangun dengan arsitektur Full-Stack monolitik modular modern dengan pembagian peran yang tegas:

### A. Frontend
Frontend menangani seluruh tampilan antarmuka interaktif, manajemen state keranjang belanja, deteksi lokasi pengguna, komunikasi real-time, dan pengalaman pengguna:
* **React 19 (UI Library):** Library antarmuka berbasis komponen (*component-based UI library*) untuk rendering reaktif keranjang belanja, modal konfigurator minuman, navigasi dinamis, dan dialog checkout.
* **TypeScript:** Bahasa pemrograman bertipe data statis (*type-safe*) yang menjamin konsistensi struktur data produk, pesanan, profil member, notifikasi, serta payload pembayaran (`src/types.ts`).
* **HTML5 & Semantic Elements:** Struktur halaman semantik untuk aksesibilitas dan performa SEO optimal.
* **Modern CSS3:** Penataan animasi transisi lembut, layout fleksibel (*Flexbox* dan *CSS Grid*), serta sistem *reveal-on-scroll* menggunakan *Intersection Observer API*.
* **Web Geolocation API + Rumus Haversine:** Integrasi sensor GPS bawaan peramban pembeli untuk mendeteksi koordinat latitude/longitude secara instan, dikombinasikan dengan algoritma matematis Haversine untuk menghitung jarak garis lurus akurat (dalam kilometer) menuju koordinat outlet Kademangaran.
* **Web Audio API:** Audio synthesizer murni peramban yang membangkitkan nada bel (*chime*) notifikasi transaksi dan pembaruan pesanan tanpa memerlukan ketergantungan file MP3/WAV eksternal.
* **Chart.js & React-ChartJS-2:** Engine visualisasi grafik interaktif pada Dashboard Administrator kasir untuk memantau tren omzet harian, mingguan, bulanan, dan perbandingan varian minuman terlaris.
* **EmailJS Client SDK:** Layanan pengiriman email otomatis di sisi klien untuk mengirimkan kredensial akun member baru langsung ke email pendaftar.
* **Midtrans Snap JS Client (`snap.js`):** Script frontend resmi Midtrans untuk memunculkan jendela pop-up pembayaran instan QRIS dan Virtual Account tanpa *redirect* halaman yang mengganggu.

### B. Backend
Backend bertindak sebagai pengelola transaksi finansial, penghubung Payment Gateway, validasi keamanan data pesanan, dan penyaji aset aplikasi:
* **Node.js (Runtime Environment):** Lingkungan eksekusi JavaScript server-side berperforma tinggi untuk menjalankan server aplikasi.
* **Midtrans Snap Core Gateway Integration:**
  * **Endpoint `/api/midtrans/create-transaction`:** Menghasilkan Snap Token transaksi resmi, memverifikasi `gross_amount`, serta melakukan normalisasi harga bersih item (`item_details`) agar transaksi promo tidak pernah ditolak oleh Midtrans.
  * **Endpoint `/api/midtrans/webhook`:** Webhook listener otomatis untuk menerima notifikasi status pelunasan transaksi secara asynchronous langsung dari server Midtrans (*settlement*, *pending*, *expire*, *cancel*).
  * **Endpoint `/api/midtrans/status/:orderId` & `/api/midtrans/all-statuses`:** Layanan pengecekan status transaksi real-time untuk polling frontend pembeli dan sinkronisasi live di layar Dashboard Kasir.
* **Penyimpanan Data (Persistence / Storage Layer):**
  * **LocalStorage API Engine:** Engine penyimpanan data lokal berbasis browser (`src/services/store.ts`) yang terstruktur menyerupai dokumen NoSQL (kompatibel Firestore) untuk menyimpan pesanan (`ubigo_orders_db`), data member (`ubigo_members_db`), dan notifikasi broadcast (`ubigo_notifications_db`).
  * **Server-side Memory Cache:** Penyimpanan sementara status transaksi Midtrans di sisi server untuk sinkronisasi webhook instan.

### C. Framework & Tooling
* **Express.js (Backend Framework):** Framework backend minimalis dan cepat di atas Node.js untuk mengatur routing API REST (`/api/midtrans/*`), penanganan request payload JSON, manajemen CORS, serta mengintegrasikan middleware Vite dalam mode pengembangan.
* **Tailwind CSS v4 (CSS Framework):** Framework utility-first CSS generasi terbaru yang diimpor langsung melalui CSS global (`@import "tailwindcss";`) untuk menghasilkan styling konsisten, responsif pada berbagai ukuran layar, dan bebas dependensi class usang.
* **Vite (Frontend Tooling & Build Framework):** Bundler dan build tool modern berbasis ES Modules yang menyajikan Hot Module Replacement (HMR) berkecepatan tinggi dalam tahap development serta menghasilkan bundle produksi yang teroptimasi dan efisien.

---

## 3. ALUR TRANSAKSI & SKEMA CHECKOUT (DUAL-CHECKOUT)

Sistem mengadopsi mekanisme **Dual-Checkout** yang fleksibel untuk mengakomodasi pembeli baru yang ingin memesan secara cepat tanpa hambatan pendaftaran, sekaligus memberikan keuntungan eksklusif bagi pelanggan setia:

### A. Guest Checkout (Pengunjung Baru / Tanpa Login)
1. **Pemilihan Menu:** Pengunjung memilih menu, ukuran (*Small 14 oz* atau *Large 18 oz*), level gula, es, serta aneka topping pilihan melalui Modal Konfigurator Minuman.
2. **Review Keranjang:** Mengakses tab keranjang belanja. Banner atas menampilkan penanda berwarna jingga:  
   *`👤 Guest Checkout: Anda bertransaksi tanpa login. [Login Member untuk dapatkan Poin!]`*
3. **Pengisian Identitas:**
   * Nama Pemesan diisi secara manual.
   * Nomor WhatsApp wajib diisi (diverifikasi dengan validasi visual in-app 9–14 digit).
4. **Promo Grand Opening:** Pengunjung tetap dapat mencentang promo potongan harga Rp1.000 per cup.
5. **Penerbitan Order ID:** Sistem menerbitkan Order ID unik otomatis (format `#UBG-xxxx`).
6. **Keterbatasan Guest:** Transaksi Guest tidak mendapatkan akumulasi Poin Loyalitas dan tidak dapat menukarkan poin reward.

### B. Member Checkout (Pelanggan Terdaftar)
1. **Identifikasi Akun Member:**
   * Pembeli telah login menggunakan akun member (atau login langsung dari banner keranjang via tautan modal autentikasi).
   * Status sesi tersimpan aktif di penyimpanan lokal (`ubigo_active_member`).
2. **Banner Eksklusif Member di Keranjang:**
   * Begitu keranjang dibuka, banner atas secara otomatis menampilkan status VIP berwarna ungu lembut:  
     `👑 Member Checkout: Halo, [Username]! ([X] Poin Loyalitas)`
3. **Sinkronisasi Otomatis Data Pemesan (*Auto-Fill*):**
   * Kolom **Nama Pemesan** secara otomatis terisi dengan username member dan tersinkronisasi penuh dengan profil akun, memangkas waktu pengisian formulir.
   * Member hanya perlu memastikan nomor WhatsApp aktif untuk kebutuhan koordinasi pesanan dan kurir.
4. **Fitur Tukar Poin Reward (Redeem 12 Poin):**
   * Jika saldo poin member $\ge 12$ poin, sistem otomatis menampilkan kotak penawaran khusus berwarna emas-krem di atas formulir data:  
     `🎁 Tukar 12 Poin: Gratis 1 Cup Minuman UBIGO (-Rp10.000)`  
     *Saldo poin Anda: [X] Poin. Poin akan berkurang 12 poin setelah checkout.*
   * Opsi ini juga dapat dipicu langsung dari tombol *“Tukar 12 Poin Sekarang”* pada Modal Profil Member.
   * Saat dicentang, total tagihan keranjang langsung dipotong diskon reward senilai **Rp10.000**.
5. **Pemotongan Saldo Poin Real-Time Saat Submit:**
   * Saat tombol checkout diklik, saldo member langsung dipotong 12 poin secara instan pada profil member di database, mencegah penggunaan ganda (*double-spending*).
6. **Mekanisme Akumulasi Poin Baru (1 Cup = 1 Poin):**
   * Sistem mencatat kalkulasi poin yang berhak diperoleh member berdasarkan total cup yang dipesan (`pointsToEarn = totalCartCups`).
   * **Poin baru TIDAK langsung masuk saat pesanan dibuat**, melainkan akan dikreditkan secara otomatis saat Admin/Kasir menandai status pesanan menjadi **"Selesai"** di Dashboard Kasir.
   * Pada saat yang sama, profil member diperbarui secara otomatis:
     * Poin aktif bertambah (`+totalCartCups Poin`).
     * Statistik `totalCupsBought` bertambah.
     * Statistik akumulasi transaksi `totalSpent` diperbarui.
7. **Notifikasi Transaksi Khusus Member:**
   * Notifikasi pembuatan pesanan langsung dikirimkan ke lonceng notifikasi akun member (`target: memberId`).
   * Ketika pesanan diproses oleh barista, lonceng member berbunyi dan memunculkan notifikasi:  
     *`☕ Pesanan #[ID] Sedang Diproses! Sedang diracik oleh Barista UBIGO.`*
   * Ketika pesanan selesai diserahterimakan, member menerima notifikasi kepastian:  
     *`🎉 Pesanan #[ID] Selesai! +[X] Poin berhasil ditambahkan ke akun Anda!`*
8. **Format Pesan WhatsApp Member:**
   * Jika pesanan diteruskan ke WhatsApp resmi outlet, pesan memuat header identitas:  
     `👑 *MEMBER CHECKOUT* ([Username])`  
     `⭐ *Poin Didapat:* +[X] Poin (setelah selesai)`  
     Serta rincian potongan reward `🎁 *Tukar 12 Poin:* Gratis 1 Cup (-Rp10.000)` apabila digunakan.

---

## 4. METODE PENGAMBILAN & ESTIMASI JARAK GPS OTOMATIS (TARIF DELIVERY UBIGO)

Sistem menyediakan 2 opsi pengambilan pesanan yang disesuaikan dengan kebutuhan pelanggan:

### A. Ambil di Outlet (Pickup)
* **Biaya Pengiriman:** **Rp0 (Gratis)**.
* **Lokasi Pengambilan:** Outlet UBIGO Kademangaran (Depan Masjid Darussalam Kademangaran, Dukuhturi, Tegal).
* **Metode Pembayaran:** Fleksibel — mendukung **QRIS Dinamis Midtrans**, **Virtual Account**, maupun **Tunai di Tempat (COD)** saat pesanan diambil.

### B. Diantar (Delivery)
* **Ketentuan Pembayaran:** Layanan Delivery **wajib menggunakan pembayaran non-tunai** (QRIS & Virtual Account via Midtrans Snap) untuk menjamin kepastian transaksi sebelum pesanan diberangkatkan.
* **Slider Manual Ditiadakan:** Slider pengisian jarak manual telah dihapus sepenuhnya dari antarmuka guna mencegah salah hitung maupun manipulasi jarak oleh pemesan.
* **Deteksi Jarak Otomatis via Web Geolocation API & Rumus Haversine:**
  1. Saat pembeli memilih opsi *"🛵 Diantar (Delivery)"* atau menekan tombol **"📍 Deteksi Jarak Otomatis via GPS"**, peramban meminta izin sensor lokasi perangkat.
  2. Sistem menangkap koordinat akurat pembeli (`latitude`, `longitude`).
  3. Sistem menghitung jarak garis lurus ke titik pusat outlet UBIGO Kademangaran (`lat: -6.8938, lng: 109.1447`) menggunakan rumus matematika **Haversine**:
     $$d = 2R \cdot \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)$$
     *(di mana $R = 6.371\text{ km}$, $\phi$ adalah latitude, dan $\lambda$ adalah longitude)*.
  4. Nilai jarak (dalam satuan km, minimal 1 km) langsung ditampilkan pada label status GPS hijau terverifikasi di antarmuka.
  5. Jika kolom alamat pengantaran masih kosong, sistem secara otomatis melakukan *reverse geocoding* nama jalan/kelurahan melalui OpenStreetMap Nominatim API untuk mempermudah pembeli.
* **Struktur Tarif Resmi Delivery UBIGO:**
  * **Jarak 1 – 2 km:** **Rp8.000**
  * **Jarak +2 – 4 km:** **Rp16.000**
  * **Jarak +4 – 6 km:** **Rp24.000**
  * **Jarak > 6 km:** Menampilkan kotak peringatan khusus:  
    *⚠️ Jarak melebihi radius reguler 6 km dari outlet Kademangaran. Hubungi WhatsApp Admin untuk penyesuaian kurir khusus.*
* **Penanganan Keamanan & Fallback GPS:**
  * Apabila izin sensor lokasi ditolak oleh pembeli atau perangkat tidak mendukung GPS, antarmuka tidak macet; sistem menampilkan pesan peringatan ramah, tombol **"Coba Deteksi GPS Ulang"**, serta tombol pintas pemilihan tier radius cepat (`1 - 2 km`, `+2 - 4 km`, `+4 - 6 km`) agar pembeli tetap dapat menyelesaikan pesanannya dengan nyaman.

---

## 5. METODE PEMBAYARAN & INTEGRASI MIDTRANS SNAP (QRIS & VIRTUAL ACCOUNT)

Aplikasi telah beralih sepenuhnya ke **Midtrans Snap Popup Terintegrasi** (gambar statis manual `qris-ubigo.png` telah dihapus sepenuhnya dari kode):

### A. Pilihan Kanal Pembayaran
1. **📱 QRIS Dinamis Otomatis (Midtrans):**
   * Kode QRIS resmi diterbitkan langsung oleh server Midtrans dengan nominal presisi sesuai total tagihan saat tombol **"Lanjutkan Bayar"** diklik.
   * Mendukung scan langsung dari seluruh e-wallet dan mobile banking nasional: GoPay, OVO, Dana, ShopeePay, LinkAja, BCA Mobile, Livin by Mandiri, BRImo, BNI Mobile, serta seluruh aplikasi berstandar QRIS Indonesia.
   * Parameter `enabled_payments: ['qris']` disaring di backend sehingga jendela Snap langsung menampilkan kode QRIS tanpa membingungkan pembeli dengan menu pilihan lain.
2. **🏦 Virtual Account (Midtrans):**
   * Pembayaran instan melalui transfer Virtual Account resmi bank ternama: **BCA, Mandiri, BNI, dan BRI**.
   * Nomor pembayaran VA unik diterbitkan otomatis oleh Midtrans dengan verifikasi otomatis 24 jam tanpa memerlukan unggah struk transfer bukti bayar.
3. **💵 Tunai di Tempat (COD):**
   * Khusus untuk pesanan Ambil di Outlet (Pickup).
   * Setelah formulir dikirimkan, keranjang belanja langsung diselesaikan dan pembeli diarahkan ke obrolan WhatsApp resmi kasir UBIGO.

### B. Proteksi Keranjang Belanja (*Cart Persistence*)
* Jika pembeli membuka jendela Midtrans Snap namun menutupnya (*dismiss/close*) sebelum menyelesaikan pembayaran, **daftar pesanan dan kustomisasi di dalam keranjang belanja tetap tersimpan utuh**.
* Keranjang belanja **HANYA** akan dikosongkan secara otomatis setelah status pembayaran resmi dinyatakan `settlement` (Lunas) oleh Midtrans, sehingga pembeli tidak perlu repot memilih ulang menu jika terjadi kendala jaringan saat pembayaran.

### C. Alur Pelunasan & Notifikasi Real-Time
1. Begitu scan QRIS atau transfer VA berhasil diselesaikan pembeli:
   * Midtrans mengirimkan sinyal pelunasan ke listener frontend dan webhook server.
   * Jendela Snap tertutup otomatis dan memunculkan pop-up bukti pembayaran resmi bertanda centang hijau:  
     *`Terimakasih [Nama Pembeli], Pesanan anda sedang kami proses`*
   * Web Audio API membunyikan lonceng bel (*chime*) di perangkat kasir.
   * Di Dashboard Kasir, status pesanan otomatis berganti dari `⏳ Menunggu Pembayaran Midtrans` menjadi `🟢 Lunas Midtrans` dan status pesanan beralih ke `Diproses`.

---

## 6. SISTEM MEMBERSHIP & LOYALITAS POIN

### A. Registrasi & Manajemen Sesi
* Form pendaftaran pop-up mencakup: **Email**, **Username**, dan **Password**.
* Menggunakan integrasi EmailJS untuk mengirimkan konfirmasi pendaftaran secara otomatis ke inbox email member.
* Sesi login dikelola aman di penyimpanan lokal peramban (`ubigo_active_member`).

### B. Perhitungan Poin & Klaim Reward
* **Perolehan Poin:** Setiap pembelian **1 cup minuman** bernilai **+1 Poin Loyalitas**.
* **Klaim Hadiah:** Akumulasi **12 Poin = Gratis 1 Cup Minuman UBIGO (-Rp10.000)**.
* **Pencairan Poin:** Poin baru dikreditkan secara otomatis saat Admin kasir mengklik tombol **"Selesaikan"** pada pesanan terkait di Dashboard Admin.

---

## 7. VALIDASI FORMULIR & PENGALAMAN PENGGUNA (IN-APP UX)

Untuk mematuhi standar modern peramban dan kompatibilitas lingkungan iframe tanpa terblokir oleh *browser-blocking alerts* (`window.alert`):

### A. Validasi Kolom Nomor WhatsApp
Jika pembeli menekan tombol *"Lanjutkan Bayar"* namun nomor WhatsApp belum diisi atau tidak valid (kurang dari 9 atau lebih dari 14 digit angka):
1. Kotak input seketika diberikan **border merah tegas** (`#ef4444`) dan efek *focus ring* merah lembut.
2. Tepat di bawah kotak input muncul label teks peringatan merah:  
   **⚠️ Nomor WhatsApp wajib diisi (9–14 digit)**
3. Kursor otomatis diarahkan (*auto-focus*) dan tampilan layar bergulir mulus (*smooth scroll*) ke kolom tersebut.
4. Peringatan merah otomatis hilang begitu pembeli mengetikkan nomor yang valid.

### B. Validasi Keranjang & Alamat Pengantaran
* Upaya checkout dengan keranjang kosong atau alamat delivery yang belum terisi direspons menggunakan **In-App Toast Notification** melayang di sudut atas layar tanpa menghentikan eksekusi script.

---

## 8. STRUKTUR NAVIGASI HEADER & MENU MOBILE

### A. Tampilan Desktop (> 700px)
* **Sisi Kiri:** Logo UBIGO (`UBIGO - Es Ubi Ungu Creamy`).
* **Sisi Tengah:** Tautan navigasi `Beranda` • `Menu` • `Promo` • `Lokasi`.
* **Sisi Kanan (Guest / Belum Login):**  
  `[🛒 Ikon Keranjang + Badge Jumlah Cup]` ➔ `[Tombol Login / Daftar]`
* **Sisi Kanan (Member / Sudah Login):**  
  `[🔔 Lonceng Notifikasi + Badge Unread]` ➔ `[🛒 Ikon Keranjang]` ➔ `[👤 Avatar Profil & Poin]` ➔ `[🚪 Logout]`

### B. Tampilan Mobile (Smartphone $\le$ 700px)
* Header sisi kanan diringkas proporsional: `[🔔 Lonceng]` `[🛒 Keranjang]` `[☰ Hamburger]`.
* Tombol "Login / Daftar" didesain ringkas pas dengan teks.
* Pada akun Member, menu hamburger (☰) menampilkan urutan:
  1. **Profil Member** (Avatar, nama, total poin, dan tautan ke modal profil).
  2. **Beranda**
  3. **Menu**
  4. **Promo**
  5. **Lokasi**
  6. **Keluar** (Logout sesi).

---

## 9. PORTAL & DASHBOARD ADMINISTRATOR (BACK-OFFICE)

### A. Akses Tersembunyi (Hidden Access)
* **URL Akses:** `?page=admin-portal` atau `?admin=true`
* **Hash Akses:** `#admin-ubigo` atau `#admin-portal`
* **Footer Link:** Tautan tersembunyi "Admin Portal" di bagian footer paling bawah.
* **Kredensial Default:**
  * **Username:** `admin`
  * **Password:** `ubigoadmin2026`

### B. Fitur Unggulan Dashboard Kasir:
1. **Manajemen Antrean Pesanan Real-Time:**
   * Memantau antrean pesanan masuk dari Guest maupun Member.
   * Menampilkan kustomisasi lengkap (ukuran cup, gula, es, topping, dan catatan khusus barista).
   * Rincian pengiriman delivery (jarak km GPS dan ongkos kirim resmi).
   * Indikator status Midtrans: `⏳ Menunggu Pembayaran Midtrans` vs `🟢 Lunas Midtrans`.
   * Tombol aksi kerja kasir: **"Proses"** (meracik) dan **"Selesaikan"** (serah terima, otomatis membunyikan bel dan mengkreditkan poin loyalitas ke member).
2. **Manajemen Pelanggan (CRM Data Member):**
   * Tabel daftar seluruh member terdaftar, email, saldo poin aktif, total cup terbeli, dan riwayat belanja.
3. **Pusat Siaran Promo Massal (Broadcast Push Notification):**
   * Mengirimkan voucher promo atau pengumuman serentak ke lonceng notifikasi seluruh akun member.
4. **Analitik Bisnis & Grafik Penjualan (Chart.js):**
   * Visualisasi omzet harian, mingguan, bulanan, total cup terjual, dan diagram batang perbandingan varian minuman terlaris.

---

## 10. SOP PENANGANAN ANOMALI & VERIFIKASI OTOMATIS

Sistem menerapkan proteksi integritas transaksi berlapis:
1. **Verifikasi Webhook Midtrans:** Transaksi non-tunai diverifikasi secara otomatis oleh server Midtrans. Pesanan tidak dapat diselesaikan jika status Midtrans belum dinyatakan lunas (`settlement`).
2. **Validasi Khusus Pesanan Tunai:** Pesanan tunai hanya diperbolehkan untuk Ambil di Outlet (Pickup), memitigasi risiko pembatalan sepihak pesanan delivery.
3. **Tombol Pembatalan Pesanan Fiktif:** Jika pesanan tunai tidak diambil atau dicurigai fiktif, kasir dapat menekan tombol **"Dibatalkan"** untuk membatalkan pesanan tanpa membuang stok bahan baku dan tanpa mencairkan poin loyalitas.

---

## 11. STRUKTUR DIREKTORI & KOMPONEN KODE

```
/
├── DOKUMENTASI.md               # Dokumentasi lengkap sistem aplikasi UBIGO (file ini)
├── server.ts                    # Backend Express: Endpoint Midtrans, webhook, normalisasi harga bersih
├── src/
│   ├── App.tsx                  # Komponen utama, Landing Page, Keranjang, Dual-Checkout, Geolocation GPS
│   ├── main.tsx                 # Entry point React Vite
│   ├── types.ts                 # Definisi type TypeScript (Member, Order, Notif, CartItem, Status)
│   ├── index.css                # Konfigurasi CSS Tailwind v4 & utilitas visual
│   ├── services/
│   │   ├── store.ts             # Storage database, tarif resmi delivery, rumus Haversine, & audio chime
│   │   └── emailService.ts      # Integrasi EmailJS registrasi member
│   └── components/
│       ├── AdminPortal.tsx      # Dashboard Back-Office Kasir, Sinkronisasi Webhook, & Chart.js
│       ├── AuthModal.tsx        # Modal Autentikasi Login & Pendaftaran Member
│       ├── MemberProfileModal.tsx # Panel Profil Member & Riwayat Poin Loyalitas
│       └── NotificationModal.tsx  # Modal Lonceng Notifikasi Transaksi & Promo Member
├── public/
│   ├── style.css                # Skrip gaya orisinal pelengkap tema
│   ├── script.js                # Skrip pendukung interaksi landing page
│   └── assets/images/           # Aset grafis resmi UBIGO (Original, Cheese, Choco)
└── package.json                 # Konfigurasi dependensi project, script dev, dan build
```

---

## 12. SPESIFIKASI USE CASE SISTEM APLIKASI UBIGO

### Matriks Pemetaan Use Case

| Kode | Nama Use Case | Aktor Utama | Deskripsi Singkat |
| :--- | :--- | :--- | :--- |
| **UC-01** | Eksplorasi & Kustomisasi Produk | Guest, Member | Memilih varian menu, ukuran cup (14 oz / 18 oz), kadar gula, es, dan aneka pilihan topping. |
| **UC-02** | Guest Checkout (Pemesanan Cepat) | Guest | Menyelesaikan pesanan tanpa login dengan mengisi nama dan WhatsApp (validasi visual in-app). |
| **UC-03** | Registrasi & Login Member | Member | Mendaftar akun baru dengan konfirmasi EmailJS atau login ke akun yang sudah ada. |
| **UC-04** | Member Checkout & Kumpul Poin | Member | Memesan dengan akun login untuk mendapatkan +1 Poin per cup setelah pesanan selesai. |
| **UC-05** | Tukar Poin Reward (Redeem) | Member | Menukarkan 12 Poin untuk Gratis 1 Cup Minuman UBIGO (-Rp10.000) langsung di keranjang. |
| **UC-06** | Pengambilan & Estimasi Jarak GPS | Guest, Member | Memilih opsi Ambil di Outlet (Gratis) atau Diantar (Delivery) dengan kalkulasi jarak GPS Haversine otomatis & tarif resmi UBIGO. |
| **UC-07** | Pembayaran Midtrans Snap (QRIS / VA) | Guest, Member | Membayar via QRIS dinamis atau Virtual Account, membuka jendela Snap otomatis via tombol "Lanjutkan Bayar", dan memperoleh tanda terima digital. |
| **UC-08** | Login Portal Admin Tersembunyi | Admin | Mengakses back-office kasir melalui URL rahasia (`#admin-ubigo`) dengan autentikasi aman. |
| **UC-09** | Validasi & Pemrosesan Pesanan | Admin, Barista | Memantau status pelunasan Midtrans, mengubah status pesanan ke "Diproses" dan "Selesaikan". |
| **UC-10** | Pembatalan Pesanan Anomali (Anti-Fraud) | Admin | Membatalkan pesanan fiktif agar bahan baku tidak terbuang dan poin tidak dicairkan. |
| **UC-11** | Manajemen CRM & Data Member | Admin | Memantau direktori seluruh member, saldo poin aktif, total cup terbeli, dan riwayat belanja. |
| **UC-12** | Broadcast Promo Massal | Admin | Menyiarkan pesan voucher promo ke lonceng notifikasi seluruh akun member secara serentak. |
| **UC-13** | Monitoring Analitik & Grafik Penjualan | Admin | Memantau grafik visual omzet penjualan dan produk terlaris via Chart.js. |

---

## 13. ARSITEKTUR TEKNIS BACKEND & MIDTRANS GATEWAY (`server.ts`)

### A. Kredensial & Lingkungan
* **Merchant ID:** `M924208070`
* **Client Key:** `Mid-client-eUaWLDfZ6x3aU2sJ`
* **Server Key:** Dikelola aman di server environment (`process.env.MIDTRANS_SERVER_KEY`).

### B. Penyesuaian Harga Bersih Otomatis (`gross_amount` vs `item_details`)
Untuk mematuhi aturan baku Payment Gateway Midtrans di mana nilai `gross_amount` harus sama persis dengan total penjumlahan `price * quantity` pada `item_details` dan **Midtrans secara ketat menolak nilai item bertanda minus (negatif)**:
1. **Distribusi Diskon Promo Otomatis:** Ketika diskon promo (misal potongan Rp1.000/cup) digunakan, sistem di backend langsung membagikan potongan ke harga satuan item minuman (misal: UBIGO Original berharga Rp10.000 dikirimkan ke Midtrans senilai Rp9.000).
2. **Rangkuman Bersih Diskon Gabungan:** Apabila terdapat diskon gabungan (promo promo grand opening + tukar 12 poin loyalitas) atau sisa potongan yang tidak terbagi rata, backend langsung merangkum seluruh keranjang menjadi satu baris item tagihan bersih:  
   *`"Total Pesanan UBIGO (Bersih)"`* dengan nominal harga pas senilai `gross_amount`.
3. **Ongkos Kirim:** Biaya pengiriman hasil kalkulasi GPS dimasukkan sebagai item biaya layanan terpisah bertanda positif (`shipping-service-fee`).
4. **Jaminan Sinkronisasi:** Selisih antara total tagihan dan akumulasi rincian item dipastikan bernilai Rp0, menjamin transaksi tidak pernah lagi mengalami penolakan error *“gross_amount is not equal to the sum of item_details”*.

---
*Dokumentasi ini mencerminkan kondisi riil implementasi kode, fitur, dan arsitektur aplikasi web UBIGO (Es Ubi Ungu Creamy).*
