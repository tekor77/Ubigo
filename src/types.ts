export interface MenuItem {
  id: string;
  name: string;
  badge: string;
  sizeBadge: { type: "small" | "big"; label: string; oz: string };
  image: string;
  description: string;
  isPopular?: boolean;
}

export interface CartItem {
  cartId: string;
  menuName: string;
  size: "small" | "large";
  sizeLabel: string;
  sugarLevel: string;
  iceLevel: string;
  toppings: string[];
  unitBasePrice: number;
  toppingsPrice: number;
  finalUnitPrice: number;
  quantity: number;
  subtotal: number;
  isRedeemedFree?: boolean; // If gained via 12 Points Redeem
}

export interface MemberUser {
  id: string;
  username: string;
  email: string;
  password?: string;
  points: number;
  totalCupsBought: number;
  totalSpent: number;
  joinedAt: string;
  avatarUrl?: string;
}

export type OrderStatus =
  | "Menunggu Pembayaran"
  | "Menunggu Proses"
  | "Menunggu Konfirmasi"
  | "Diproses"
  | "Selesai"
  | "Dibatalkan";

export interface OrderRecord {
  orderId: string;
  date: string;
  timestamp: number;
  paymentConfirmedAt?: number;
  expiresAt?: number;
  customerName: string;
  customerPhone: string;
  isMember: boolean;
  memberId?: string;
  memberUsername?: string;
  items: CartItem[];
  totalCups: number;
  orderType: "pickup" | "delivery";
  deliveryAddress?: string;
  deliveryBenchmark?: string;
  deliveryDistanceKm?: number;
  deliveryFee?: number;
  paymentMethod: "QRIS" | "Virtual Account" | "Tunai";
  selectedVaBank?: "BCA" | "Mandiri" | "BNI" | "BRI";
  midtransStatus?: "pending" | "settlement" | "expire" | "cancel";
  midtransSnapToken?: string;
  cashPaymentStatus?: "pending" | "paid";
  isPromoApplied: boolean;
  pointsRedeemed: number; // e.g. 12 if redeemed free cup
  pointsEarned: number;   // 1 point per cup
  totalAmount: number;
  rawSubtotal?: number;
  discountAmount?: number;
  redeemDiscountAmount?: number;
  note?: string;
  baristaNote?: string;
  status: OrderStatus;
}

export interface BroadcastNotification {
  id: string;
  title: string;
  message: string;
  target: "all" | string; // 'all' or specific memberId
  type: "promo" | "order" | "system";
  timestamp: number;
  dateStr: string;
  isReadBy: string[]; // memberIds who read this
}
