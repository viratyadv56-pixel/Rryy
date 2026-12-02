import type {
  CartItem,
  Coupon,
  CustomerNote,
  OrderRecord,
  Product,
  ProductCategory,
  VipCustomerSummary,
} from '../types/zevrn';

export const ZEVRN_WHATSAPP_NUMBER = '917838990698';
export const ZEVRN_PHONE_DISPLAY = '7838990698';
export const ZEVRN_INSTAGRAM = '@zevrn.in';
export const ZEVRN_SUPPORT_EMAIL = 'support@zevrn.in';

const COLOR_HEX_MAP: Record<string, string> = {
  'Obsidian Black': '#111111',
  'Matte Black': '#19191D',
  'Midnight Charcoal': '#26272B',
  'Jet Charcoal': '#2D2F36',
  'Washed Charcoal': '#34363D',
  Charcoal: '#2E3036',
  Slate: '#4A5058',
  'Chalk Ivory': '#EFECE4',
  'Off-White': '#F4F1EA',
  'Warm Sand': '#D7CBB8',
  'Black / Gold': '#1B1A17',
  'Espresso / Gold': '#4B3626',
};

export function getColorHex(colorName: string): string {
  if (COLOR_HEX_MAP[colorName]) return COLOR_HEX_MAP[colorName];
  const lower = colorName.toLowerCase();
  if (lower.includes('black') || lower.includes('obsidian')) return '#111111';
  if (lower.includes('charcoal') || lower.includes('slate')) return '#34373E';
  if (lower.includes('ivory') || lower.includes('white') || lower.includes('chalk')) return '#EDEAE2';
  if (lower.includes('sand') || lower.includes('beige')) return '#D6C9B4';
  if (lower.includes('gold')) return '#C59B38';
  if (lower.includes('olive')) return '#474F42';
  if (lower.includes('navy')) return '#1B2538';
  return '#686870';
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export async function hashValueSha256(prefix: string, raw: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${prefix}:${raw}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const bytes = Array.from(new Uint8Array(hashBuffer));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPhoneSha256(phone: string): Promise<string> {
  return hashValueSha256('zevrn_phone', normalizePhone(phone));
}

export function getCustomerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Z.';
  if (parts.length === 1) return `${parts[0][0].toUpperCase()}.`;
  return `${parts[0][0].toUpperCase()}. ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function calculateCouponDiscount(
  subtotal: number,
  coupon: Coupon | null,
  referralApplied = false
): number {
  let discount = 0;
  if (coupon && coupon.active && subtotal >= coupon.minOrder) {
    const notExpired = !coupon.expiresAt || new Date(coupon.expiresAt).getTime() >= Date.now();
    const underMax = !coupon.maxUses || (coupon.usageCount ?? 0) < coupon.maxUses;
    if (notExpired && underMax) {
      if (coupon.discountType === 'percent') {
        discount = Math.round((subtotal * coupon.value) / 100);
      } else {
        discount = Math.round(coupon.value);
      }
    }
  }
  if (referralApplied && subtotal >= 1999) {
    discount += 300;
  }
  return Math.min(subtotal, Math.max(0, discount));
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  freeShippingRemaining: number;
  freeShippingProgressPct: number;
  itemCount: number;
}

export function calculateCartTotals(
  items: CartItem[],
  coupon: Coupon | null,
  freeShippingThreshold: number,
  standardShippingFee: number,
  referralApplied = false
): CartTotals {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const discount = calculateCouponDiscount(subtotal, coupon, referralApplied);
  const netAfterDiscount = Math.max(0, subtotal - discount);
  const shippingFee =
    subtotal === 0 || netAfterDiscount >= freeShippingThreshold ? 0 : standardShippingFee;
  const freeShippingRemaining = Math.max(0, freeShippingThreshold - netAfterDiscount);
  const freeShippingProgressPct =
    freeShippingThreshold <= 0
      ? 100
      : Math.min(100, Math.round((netAfterDiscount / freeShippingThreshold) * 100));

  return {
    subtotal,
    discount,
    shippingFee,
    total: netAfterDiscount + shippingFee,
    freeShippingRemaining,
    freeShippingProgressPct,
    itemCount,
  };
}

export interface CatalogFilterOptions {
  query: string;
  category: 'all' | ProductCategory;
  collectionTag?: string;
  size: string;
  color?: string;
  inStockOnly?: boolean;
  newArrivalsOnly?: boolean;
  bestSellersOnly?: boolean;
  maxPrice: number;
  sort: 'featured' | 'newest' | 'popular' | 'price-asc' | 'price-desc' | 'trending';
}

export function filterAndSortProducts(
  products: Product[],
  options: CatalogFilterOptions
): Product[] {
  const q = options.query.trim().toLowerCase();
  const colorFilter = (options.color || 'all').toLowerCase();
  const collectionFilter = (options.collectionTag || 'all').toLowerCase();

  const filtered = products.filter((p) => {
    if (p.published === false) return false;
    if (options.category !== 'all' && p.category !== options.category) return false;
    if (collectionFilter !== 'all' && (p.collectionTag || '').toLowerCase() !== collectionFilter) {
      return false;
    }
    if (options.inStockOnly && p.stock <= 0) return false;
    if (options.newArrivalsOnly && !p.newArrival) return false;
    if (options.bestSellersOnly && !p.bestSeller) return false;
    if (options.size !== 'all') {
      const availableSizes = p.sizes.filter((s) => isSizeAvailable(p, s));
      if (!availableSizes.includes(options.size)) return false;
    }
    if (colorFilter !== 'all') {
      const matchesColor = p.colors.some((c) => c.toLowerCase().includes(colorFilter));
      if (!matchesColor) return false;
    }
    if (p.price > options.maxPrice) return false;
    if (q) {
      const hay = `${p.name} ${p.category} ${p.collectionTag || ''} ${p.description} ${p.colors.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      sorted.sort(
        (a, b) =>
          Number(Boolean(b.newArrival)) - Number(Boolean(a.newArrival)) ||
          (b.createdAt || '').localeCompare(a.createdAt || '')
      );
      break;
    case 'popular':
    case 'trending':
      sorted.sort(
        (a, b) =>
          Number(Boolean(b.bestSeller || b.trending)) -
            Number(Boolean(a.bestSeller || a.trending)) ||
          (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
      );
      break;
    case 'featured':
    default:
      sorted.sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) || Number(b.trending) - Number(a.trending)
      );
      break;
  }
  return sorted;
}

export function getOrderedRackProducts(products: Product[]): Product[] {
  return [...products]
    .filter((p) => p.published !== false)
    .sort(
      (a, b) => (a.rackOrder ?? 999) - (b.rackOrder ?? 999) || Number(b.featured) - Number(a.featured)
    );
}

export function isSizeAvailable(product: Product, size: string): boolean {
  if (!product.sizes.includes(size)) return false;
  if ((product.unavailableSizes || []).includes(size)) return false;
  if (product.sizeStock && typeof product.sizeStock[size] === 'number') {
    return product.sizeStock[size] > 0;
  }
  return product.stock > 0;
}

export function getSizeStockCount(product: Product, size: string): number {
  if (!product.sizes.includes(size) || (product.unavailableSizes || []).includes(size)) return 0;
  if (product.sizeStock && typeof product.sizeStock[size] === 'number') {
    return Math.max(0, product.sizeStock[size]);
  }
  return Math.max(0, product.stock);
}

export interface CheckoutFormInput {
  customerName: string;
  email?: string;
  phone: string;
  houseNo?: string;
  street?: string;
  address: string;
  city: string;
  state?: string;
  pincode: string;
}

export function validateCheckoutInput(input: CheckoutFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.customerName.trim().length < 2) {
    errors.customerName = 'Enter your full name (min 2 characters).';
  }
  if (input.email !== undefined && input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  const phone = normalizePhone(input.phone);
  if (!/^[6-9][0-9]{9}$/.test(phone) && !/^[0-9]{10}$/.test(phone)) {
    errors.phone = 'Enter a valid 10-digit mobile number.';
  }
  if (input.houseNo !== undefined && input.houseNo.trim().length < 1) {
    errors.houseNo = 'Enter house / flat / building number.';
  }
  if (input.street !== undefined && input.street.trim().length < 3) {
    errors.street = 'Enter street / locality.';
  }
  if (input.address.trim().length < 8) {
    errors.address = 'Enter your complete delivery address.';
  }
  if (input.city.trim().length < 2) {
    errors.city = 'Enter your city.';
  }
  if (input.state !== undefined && input.state.trim().length < 2) {
    errors.state = 'Enter your state.';
  }
  if (!/^[0-9]{6}$/.test(input.pincode.trim())) {
    errors.pincode = 'Enter a valid 6-digit PIN code.';
  }
  return errors;
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
} {
  if (password.length < 6) return { score: 0, label: 'Too weak' };
  let points = 1;
  if (password.length >= 8) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) points += 1;
  const clamped = Math.min(4, points) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, 'Weak' | 'Fair' | 'Strong' | 'Very strong'> = {
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very strong',
  };
  return { score: clamped, label: labels[clamped] };
}

export function generateOrderId(now = new Date()): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const stamp = `${now.getMonth() + 1}${now.getDate()}`;
  return `ZEV-${stamp}${rand}`;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${ZEVRN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildAbandonedCartWhatsAppMessage(items: CartItem[], total: number): string {
  if (items.length === 0) {
    return 'Hi ZEVRN team, I would like styling and sizing help for my next order.';
  }
  const lines = items.map(
    (item) =>
      `• ${item.name} (${item.size}, ${item.color}) x${item.quantity} — ${formatINR(item.price * item.quantity)}`
  );
  return `Hi ZEVRN! Please hold my bag for Cash on Delivery:\n${lines.join('\n')}\nEstimated Total: ${formatINR(total)}\nNeed assistance completing this order.`;
}

export function buildCodConfirmationMessage(
  order: Pick<OrderRecord, 'orderId' | 'customerName' | 'total' | 'city' | 'pincode'>
): string {
  return `Hi ZEVRN, please confirm my Cash on Delivery order ${order.orderId} for ${order.customerName} (${order.city} - ${order.pincode}). COD Total: ${formatINR(order.total)}.`;
}

export function aggregateVipCustomers(
  orders: OrderRecord[],
  notesMap: Record<string, CustomerNote>
): VipCustomerSummary[] {
  const byPhone = new Map<string, Omit<VipCustomerSummary, 'rank' | 'tier' | 'tags' | 'notes'>>();

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    const key = order.phoneHash || normalizePhone(order.phone);
    const existing = byPhone.get(key);
    const spend = order.status === 'returned' ? 0 : order.total;
    if (!existing) {
      byPhone.set(key, {
        phone: order.phone,
        phoneHash: order.phoneHash,
        customerName: order.customerName,
        email: order.email,
        city: order.city,
        orderCount: 1,
        totalSpend: spend,
        lastOrderAt: order.createdAt,
      });
    } else {
      existing.orderCount += 1;
      existing.totalSpend += spend;
      if (order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
        existing.customerName = order.customerName;
        existing.city = order.city;
        if (order.email) existing.email = order.email;
      }
    }
  }

  const sorted = Array.from(byPhone.values()).sort(
    (a, b) => b.totalSpend - a.totalSpend || b.orderCount - a.orderCount
  );

  return sorted.map((c, idx) => {
    const note = notesMap[c.phoneHash];
    const tier: VipCustomerSummary['tier'] =
      c.totalSpend >= 20000 || c.orderCount >= 3
        ? 'Obsidian VIP'
        : c.totalSpend >= 9000 || c.orderCount >= 2
          ? 'Gold Circle'
          : 'Member';
    return {
      ...c,
      rank: idx + 1,
      tier,
      tags: note?.tags ?? (tier === 'Obsidian VIP' ? ['VIP', 'Priority COD'] : []),
      notes: note?.notes ?? '',
    };
  });
}

export function customersToCsv(customers: VipCustomerSummary[]): string {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    'Rank',
    'Name',
    'Phone',
    'City',
    'Tier',
    'Orders',
    'Lifetime Spend (INR)',
    'Tags',
    'Notes',
  ];
  const rows = customers.map((c) => [
    c.rank,
    c.customerName,
    c.phone,
    c.city,
    c.tier,
    c.orderCount,
    c.totalSpend,
    c.tags.join('; '),
    c.notes,
  ]);
  return [header, ...rows].map((r) => r.map(escape).join(',')).join('\n');
}

export function ordersToCsv(orders: OrderRecord[]): string {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    'Order ID',
    'Date',
    'Customer',
    'Phone',
    'City',
    'Pincode',
    'Items',
    'Subtotal',
    'Discount',
    'Shipping',
    'Total (INR)',
    'Status',
    'COD Status',
    'Tracking',
  ];
  const rows = orders.map((o) => [
    o.orderId,
    o.createdAt,
    o.customerName,
    o.phone,
    o.city,
    o.pincode,
    o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join('; '),
    o.subtotal,
    o.discount,
    o.shippingFee,
    o.total,
    o.status,
    o.codStatus,
    o.trackingNumber || '',
  ]);
  return [header, ...rows].map((r) => r.map(escape).join(',')).join('\n');
}

export function getRemainingCountdown(
  targetIso: string,
  nowMs = Date.now()
): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
} {
  const target = new Date(targetIso).getTime();
  if (!Number.isFinite(target) || target <= nowMs) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const diff = Math.floor((target - nowMs) / 1000);
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;
  return { days, hours, minutes, seconds, expired: false };
}
