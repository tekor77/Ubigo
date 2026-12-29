import { MemberUser, OrderRecord, BroadcastNotification } from "../types";

const MEMBERS_KEY = "ubigo_members_db";
const ORDERS_KEY = "ubigo_orders_db";
const PENDING_ORDERS_KEY = "ubigo_pending_orders_db";
const NOTIFICATIONS_KEY = "ubigo_notifications_db";
const CURRENT_USER_KEY = "ubigo_active_member";
const ADMIN_AUTH_KEY = "ubigo_admin_session";
const CASHIER_CODE_KEY = "ubigo_cashier_code_db";

export const PENDING_ORDER_TTL_MS = 60 * 60 * 1000; // Batas waktu pembayaran 1 jam

export function getWibDateKey(timestamp: number = Date.now()): string {
  const wib = new Date(timestamp + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function generateRandom4DigitCode(excludeCode?: string): string {
  let code = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  if (excludeCode && code === excludeCode) {
    code = String((Number(code) + 1379) % 10000).padStart(4, "0");
  }
  return code;
}

export function getCashierPaymentCode(): string {
  const todayKey = getWibDateKey(Date.now());
  try {
    const raw = localStorage.getItem(CASHIER_CODE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { code?: string; dateKey?: string };
      if (
        parsed &&
        typeof parsed.code === "string" &&
        /^\d{4}$/.test(parsed.code) &&
        parsed.dateKey === todayKey
      ) {
        return parsed.code;
      }
    }
  } catch {
    // fallback generate new code
  }
  const freshCode = generateRandom4DigitCode();
  try {
    localStorage.setItem(CASHIER_CODE_KEY, JSON.stringify({ code: freshCode, dateKey: todayKey }));
  } catch {
    // ignore storage quota errors
  }
  return freshCode;
}

export function regenerateCashierPaymentCode(): string {
  const todayKey = getWibDateKey(Date.now());
  let currentCode: string | undefined;
  try {
    const raw = localStorage.getItem(CASHIER_CODE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { code?: string };
      if (parsed && typeof parsed.code === "string") {
        currentCode = parsed.code;
      }
    }
  } catch {
    // ignore
  }
  const nextCode = generateRandom4DigitCode(currentCode);
  try {
    localStorage.setItem(CASHIER_CODE_KEY, JSON.stringify({ code: nextCode, dateKey: todayKey }));
  } catch {
    // ignore
  }
  return nextCode;
}

// Data Awal (Seed Data) Demo yang Lengkap & Teruji
const SEED_MEMBERS: MemberUser[] = [
  {
    id: "mem-demo-1",
    username: "member_demo",
    email: "member@ubigo.id",
    password: "password123",
    points: 15,
    totalCupsBought: 15,
    totalSpent: 125000,
    joinedAt: "15 Okt 2026",
    avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=member_demo&backgroundColor=6f2dbd,9b5de5",
  },
  {
    id: "mem-demo-2",
    username: "siti_rahma",
    email: "siti.rahma@gmail.com",
    password: "password123",
    points: 8,
    totalCupsBought: 8,
    totalSpent: 70000,
    joinedAt: "16 Okt 2026",
    avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=siti_rahma&backgroundColor=6f2dbd,9b5de5",
  },
  {
    id: "mem-demo-3",
    username: "budi_tegal",
    email: "budi.tegal@gmail.com",
    password: "password123",
    points: 24,
    totalCupsBought: 28,
    totalSpent: 240000,
    joinedAt: "14 Okt 2026",
    avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=budi_tegal&backgroundColor=6f2dbd,9b5de5",
  },
];

const SEED_ORDERS: OrderRecord[] = [
  {
    orderId: "UBG-8412",
    date: "19 Okt 2026",
    timestamp: Date.now() - 86400000 * 2,
    customerName: "member_demo",
    customerPhone: "08895019900",
    isMember: true,
    memberId: "mem-demo-1",
    memberUsername: "member_demo",
    items: [
      {
        cartId: "c1",
        menuName: "UBIGO Cheese",
        size: "large",
        sizeLabel: "Cup Besar 18 oz",
        sugarLevel: "Normal (100%)",
        iceLevel: "Normal",
        toppings: ["Extra Keju Parut"],
        unitBasePrice: 10000,
        toppingsPrice: 2000,
        finalUnitPrice: 12000,
        quantity: 2,
        subtotal: 24000,
      },
    ],
    totalCups: 2,
    orderType: "pickup",
    paymentMethod: "QRIS",
    midtransStatus: "settlement",
    isPromoApplied: true,
    pointsRedeemed: 0,
    pointsEarned: 2,
    totalAmount: 22000,
    status: "Selesai",
  },
  {
    orderId: "UBG-9104",
    date: "20 Okt 2026",
    timestamp: Date.now() - 86400000 * 2,
    customerName: "Rian Pratama",
    customerPhone: "081234567890",
    isMember: false,
    items: [
      {
        cartId: "c2",
        menuName: "UBIGO Original",
        size: "small",
        sizeLabel: "Cup Kecil 14 oz",
        sugarLevel: "Normal (100%)",
        iceLevel: "Sedikit Es",
        toppings: [],
        unitBasePrice: 5000,
        toppingsPrice: 0,
        finalUnitPrice: 5000,
        quantity: 1,
        subtotal: 5000,
      },
    ],
    totalCups: 1,
    orderType: "delivery",
    deliveryAddress: "Jl. Merpati No. 14 RT 02 RW 01, Kademangaran",
    deliveryBenchmark: "Dekat lapangan bola",
    paymentMethod: "Tunai",
    cashPaymentStatus: "paid",
    isPromoApplied: true,
    pointsRedeemed: 0,
    pointsEarned: 0,
    totalAmount: 4000,
    status: "Diproses",
  },
  {
    orderId: "UBG-9320",
    date: "20 Okt 2026",
    timestamp: Date.now() - 86400000 * 2,
    customerName: "siti_rahma",
    customerPhone: "081987654321",
    isMember: true,
    memberId: "mem-demo-2",
    memberUsername: "siti_rahma",
    items: [
      {
        cartId: "c3",
        menuName: "UBIGO Choco",
        size: "large",
        sizeLabel: "Cup Besar 18 oz",
        sugarLevel: "Less Sugar (50%)",
        iceLevel: "Normal",
        toppings: ["Boba Brown Sugar"],
        unitBasePrice: 10000,
        toppingsPrice: 2000,
        finalUnitPrice: 12000,
        quantity: 2,
        subtotal: 24000,
      },
    ],
    totalCups: 2,
    orderType: "pickup",
    paymentMethod: "QRIS",
    midtransStatus: "settlement",
    isPromoApplied: false,
    pointsRedeemed: 0,
    pointsEarned: 2,
    totalAmount: 24000,
    status: "Menunggu Proses",
  },
];

const SEED_NOTIFICATIONS: BroadcastNotification[] = [
  {
    id: "notif-1",
    title: "🎉 Selamat Datang di UBIGO Member Club!",
    message: "Dapatkan 1 Poin Loyalitas setiap pembelian 1 cup UBIGO. Kumpulkan 12 poin dan tukarkan dengan Gratis 1 Cup!",
    target: "all",
    type: "system",
    timestamp: Date.now() - 86400000 * 3,
    dateStr: "17 Okt 2026",
    isReadBy: [],
  },
  {
    id: "notif-2",
    title: "📣 PROMO GRAND OPENING SPESIAL",
    message: "Nikmati potongan harga Rp1.000 untuk setiap cup ukuran kecil maupun besar. Berlaku untuk semua varian rasa!",
    target: "all",
    type: "promo",
    timestamp: Date.now() - 86400000,
    dateStr: "19 Okt 2026",
    isReadBy: [],
  },
];

// Helper Functions dengan Strict Array Validation & Auto-Repair
export function getStoredMembers(): MemberUser[] {
  try {
    const raw = localStorage.getItem(MEMBERS_KEY);
    if (!raw) {
      localStorage.setItem(MEMBERS_KEY, JSON.stringify(SEED_MEMBERS));
      return SEED_MEMBERS;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(MEMBERS_KEY, JSON.stringify(SEED_MEMBERS));
      return SEED_MEMBERS;
    }

    // Auto-Migrasi & sanitasi setiap member
    let needsSave = false;
    const migratedMembers = parsed.map((m) => {
      let updated = m;
      if (!m.password) {
        needsSave = true;
        updated = { ...updated, password: "password123" };
      }
      if (typeof m.points !== "number") {
        needsSave = true;
        updated = { ...updated, points: 0 };
      }
      return updated;
    });

    if (needsSave) {
      localStorage.setItem(MEMBERS_KEY, JSON.stringify(migratedMembers));
    }

    return migratedMembers;
  } catch {
    return SEED_MEMBERS;
  }
}

export function saveMembers(members: MemberUser[]) {
  const safe = Array.isArray(members) ? members : SEED_MEMBERS;
  localStorage.setItem(MEMBERS_KEY, JSON.stringify(safe));
}

export function updateMemberPassword(emailOrUsername: string, newPassword: string): boolean {
  try {
    const members = getStoredMembers();
    const cleanId = emailOrUsername.trim().toLowerCase();
    let found = false;

    const updated = members.map((m) => {
      if (m.email.toLowerCase() === cleanId || m.username.toLowerCase() === cleanId) {
        found = true;
        return { ...m, password: newPassword };
      }
      return m;
    });

    if (found) {
      saveMembers(updated);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getStoredOrders(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(SEED_ORDERS));
      return SEED_ORDERS;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(SEED_ORDERS));
      return SEED_ORDERS;
    }

    // Pastikan setiap order memiliki items array yang valid
    return parsed.map((o) => ({
      ...o,
      items: Array.isArray(o.items) ? o.items : [],
      totalCups: typeof o.totalCups === "number" ? o.totalCups : 1,
      totalAmount: typeof o.totalAmount === "number" ? o.totalAmount : 0,
      pointsRedeemed: typeof o.pointsRedeemed === "number" ? o.pointsRedeemed : 0,
      pointsEarned: typeof o.pointsEarned === "number" ? o.pointsEarned : 0,
    }));
  } catch {
    return SEED_ORDERS;
  }
}

export function saveOrders(orders: OrderRecord[]) {
  const safe = Array.isArray(orders) ? orders : SEED_ORDERS;
  localStorage.setItem(ORDERS_KEY, JSON.stringify(safe));
}

export function getStoredPendingOrders(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(PENDING_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter((o: OrderRecord) => {
      const deadline = typeof o.expiresAt === "number" ? o.expiresAt : (o.timestamp || 0) + PENDING_ORDER_TTL_MS;
      return now <= deadline;
    });
    if (valid.length !== parsed.length) {
      localStorage.setItem(PENDING_ORDERS_KEY, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

export function savePendingOrders(pendingOrders: OrderRecord[]) {
  const safe = Array.isArray(pendingOrders) ? pendingOrders : [];
  const now = Date.now();
  const valid = safe.filter((o) => {
    const deadline = typeof o.expiresAt === "number" ? o.expiresAt : (o.timestamp || 0) + PENDING_ORDER_TTL_MS;
    return now <= deadline;
  });
  localStorage.setItem(PENDING_ORDERS_KEY, JSON.stringify(valid));
}

export function getStoredNotifications(): BroadcastNotification[] {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY);
    if (!raw) {
      localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(SEED_NOTIFICATIONS));
      return SEED_NOTIFICATIONS;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(SEED_NOTIFICATIONS));
      return SEED_NOTIFICATIONS;
    }

    // Pastikan isReadBy selalu berupa Array agar n.isReadBy.includes tidak pernah crash
    return parsed.map((n) => ({
      ...n,
      isReadBy: Array.isArray(n.isReadBy) ? n.isReadBy : [],
    }));
  } catch {
    return SEED_NOTIFICATIONS;
  }
}

export function saveNotifications(notifications: BroadcastNotification[]) {
  const safe = Array.isArray(notifications) ? notifications : SEED_NOTIFICATIONS;
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(safe));
}

export function getActiveMember(): MemberUser | null {
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.username) {
      localStorage.removeItem(CURRENT_USER_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setActiveMember(user: MemberUser | null) {
  if (user) {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(CURRENT_USER_KEY);
  }
}

export function isAdminAuthenticated(): boolean {
  return localStorage.getItem(ADMIN_AUTH_KEY) === "true";
}

export function setAdminAuthenticated(val: boolean) {
  if (val) {
    localStorage.setItem(ADMIN_AUTH_KEY, "true");
  } else {
    localStorage.removeItem(ADMIN_AUTH_KEY);
  }
}

// Koordinat Resmi Outlet UBIGO Kademangaran (Depan Masjid Darussalam Kademangaran, Tegal)
export const UBIGO_OUTLET_COORDS = {
  lat: -6.8938,
  lng: 109.1447,
  address: "Desa Kademangaran RT 2 RW 2, Dukuhturi, Tegal (Depan Masjid Darussalam)",
};

// Hitung Jarak Garis Lurus (Haversine Formula) dalam Satuan Kilometer
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number = UBIGO_OUTLET_COORDS.lat,
  lon2: number = UBIGO_OUTLET_COORDS.lng
): number {
  const R = 6371; // Radius bumi dalam kilometer
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  // Return distance rounded to 1 decimal place (e.g. 2.1 km)
  return Math.round(distance * 10) / 10;
}

// Hitung Ongkos Kirim Otomatis Sesuai Tarif UBIGO:
// - Jarak 1 - 2 km = Rp8.000
// - Jarak +2 - 4 km = Rp16.000
// - Jarak +4 - 6 km = Rp24.000
export function calculateDeliveryFee(distanceKm: number): number {
  if (distanceKm <= 0) return 0;
  if (distanceKm <= 2) {
    return 8000;
  }
  if (distanceKm <= 4) {
    return 16000;
  }
  if (distanceKm <= 6) {
    return 24000;
  }
  // Di atas 6 km (melebihi radius standar)
  return 24000 + Math.ceil(distanceKm - 6) * 4000;
}

// Kompatibilitas alias
export const calculateGojekDeliveryFee = calculateDeliveryFee;

// Bunyikan Lonceng Notifikasi (Web Audio API Synthesizer)
export function playChimeSound() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(659.25, now); // E5
    osc.frequency.setValueAtTime(880.0, now + 0.14); // A5

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.65);
  } catch {
    // Autoplay safety
  }
}
