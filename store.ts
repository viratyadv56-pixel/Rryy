import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminOrderNotification,
  AiActivityLog,
  CartItem,
  CodConfirmationMethod,
  CodStatus,
  ContactSubmission,
  Coupon,
  CustomerAccount,
  CustomerNote,
  InventoryMovement,
  OrderItem,
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  Product,
  ProductReview,
  ReviewStatus,
  SavedAddress,
  StoreConfig,
} from '../src/types/zevrn.ts';
import {
  DEFAULT_STORE_CONFIG,
  SAMPLE_DEMO_ORDERS,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from '../src/data/seedData.ts';

export interface StoredCustomer extends CustomerAccount {
  passwordHash: string;
}

export interface AdminCredentialRecord {
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface PasswordResetEntry {
  email: string;
  code: string;
  expiresAt: number;
}

export interface StoreDatabase {
  products: Product[];
  reviews: ProductReview[];
  coupons: Coupon[];
  orders: OrderRecord[];
  storeConfig: StoreConfig;
  customers: StoredCustomer[];
  carts: Record<string, CartItem[]>;
  contactMessages: ContactSubmission[];
  inventoryLogs: InventoryMovement[];
  aiLogs: AiActivityLog[];
  orderNotifications: AdminOrderNotification[];
  subscribers: string[];
  customerNotes: Record<string, CustomerNote>;
  resetTokens: Record<string, PasswordResetEntry>;
  adminCredential: AdminCredentialRecord | null;
}

export interface SessionTokenPayload {
  sub: string;
  role: 'customer' | 'admin';
  email: string;
  name?: string;
  authMethod?: 'passcode' | 'firebase';
  exp: number;
}

const DATA_DIR = path.join(process.cwd(), '.zevrn-data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const FIREBASE_PROJECT_ID = 'gen-lang-client-0069850524';
const AUTHORIZED_ADMIN_GOOGLE_EMAILS = new Set([
  'viratyadv56@gmail.com',
  'virat.reader@gmail.com',
]);

const RUNTIME_SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

let cachedDb: StoreDatabase | null = null;
let jwksCache: { fetchedAt: number; keys: Record<string, JsonWebKey> } | null = null;

export function normalizePhoneServer(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function hashPhoneServer(phone: string): string {
  const normalized = normalizePhoneServer(phone);
  return crypto.createHash('sha256').update(`zevrn_phone:${normalized}`).digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function signSessionToken(
  payload: Omit<SessionTokenPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const full: SessionTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  expectedRole?: 'customer' | 'admin'
): SessionTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    if (expectedRole && decoded.role !== expectedRole) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function verifyFirebaseAdminToken(idToken: string): Promise<{ uid: string; email: string } | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      kid?: string;
      alg?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (!header.kid || header.alg !== 'RS256') return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.email || payload.email_verified !== true) return null;
    if (!AUTHORIZED_ADMIN_GOOGLE_EMAILS.has(payload.email.toLowerCase())) return null;

    if (!jwksCache || Date.now() - jwksCache.fetchedAt > 3600 * 1000 || !jwksCache.keys[header.kid]) {
      const res = await fetch(
        'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
      );
      if (!res.ok) return null;
      const json = (await res.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
      const map: Record<string, JsonWebKey> = {};
      for (const k of json.keys || []) {
        if (k.kid) map[k.kid] = k;
      }
      jwksCache = { fetchedAt: Date.now(), keys: map };
    }

    const jwk = jwksCache.keys[header.kid];
    if (!jwk) return null;
    const publicKey = crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: 'jwk' });
    const verified = crypto.verify(
      'RSA-SHA256',
      Buffer.from(`${headerB64}.${payloadB64}`, 'utf8'),
      publicKey,
      Buffer.from(sigB64, 'base64url')
    );
    if (!verified) return null;
    return { uid: payload.sub, email: payload.email.toLowerCase() };
  } catch {
    return null;
  }
}

function createInitialDb(): StoreDatabase {
  return {
    products: structuredClone(SEED_PRODUCTS),
    reviews: structuredClone(SEED_REVIEWS),
    coupons: structuredClone(SEED_COUPONS),
    orders: structuredClone(SAMPLE_DEMO_ORDERS),
    storeConfig: structuredClone(DEFAULT_STORE_CONFIG),
    customers: [],
    carts: {},
    contactMessages: [
      {
        id: 'msg-seed-1',
        fullName: 'Rohan Khanna',
        email: 'rohan.khanna@example.in',
        phone: '9876543210',
        subject: 'Sizing assistance for 500gsm Hoodie',
        message: 'Hi ZEVRN, I usually wear L in oversized hoodies. Would L give a boxy shoulder drape?',
        status: 'new',
        createdAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
      },
    ],
    inventoryLogs: [
      {
        id: 'inv-seed-1',
        productId: 'zevrn-heavyweight-500-hoodie',
        productName: '500gsm Concrete Boxy Hoodie',
        size: 'L',
        delta: 5,
        previousStock: 0,
        newStock: 5,
        reason: 'Drop 04 initial stock allocation',
        actor: 'system',
        createdAt: '2026-11-26T09:00:00.000Z',
      },
    ],
    aiLogs: [],
    orderNotifications: [],
    subscribers: [],
    customerNotes: {},
    resetTokens: {},
    adminCredential: null,
  };
}

export function loadDb(): StoreDatabase {
  if (cachedDb && fs.existsSync(DATA_FILE)) return cachedDb;
  cachedDb = null;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
      const initial = createInitialDb();
      cachedDb = {
        ...initial,
        ...parsed,
        storeConfig: { ...initial.storeConfig, ...(parsed.storeConfig || {}) },
        products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : initial.products,
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : initial.reviews,
        coupons: Array.isArray(parsed.coupons) ? parsed.coupons : initial.coupons,
        orders: Array.isArray(parsed.orders) ? parsed.orders : initial.orders,
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        carts: parsed.carts && typeof parsed.carts === 'object' ? parsed.carts : {},
        contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : initial.contactMessages,
        inventoryLogs: Array.isArray(parsed.inventoryLogs) ? parsed.inventoryLogs : initial.inventoryLogs,
        aiLogs: Array.isArray(parsed.aiLogs) ? parsed.aiLogs : [],
        orderNotifications: Array.isArray(parsed.orderNotifications) ? parsed.orderNotifications : [],
        subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
        customerNotes: parsed.customerNotes && typeof parsed.customerNotes === 'object' ? parsed.customerNotes : {},
        resetTokens: parsed.resetTokens && typeof parsed.resetTokens === 'object' ? parsed.resetTokens : {},
        adminCredential: parsed.adminCredential ?? null,
      };
      return cachedDb;
    }
  } catch (err) {
    console.warn('Zevrn store bootstrap fallback:', err instanceof Error ? err.message : String(err));
  }
  cachedDb = createInitialDb();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: StoreDatabase): void {
  cachedDb = db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export function sanitizeCustomer(c: StoredCustomer): CustomerAccount {
  return {
    id: c.id,
    fullName: c.fullName,
    email: c.email,
    phone: c.phone,
    addresses: c.addresses || [],
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function getEnvAdminConfig(): { email: string; passcode: string } | null {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const passcode = (process.env.ADMIN_PASSCODE || '').trim();
  if (email && passcode) return { email, passcode };
  return null;
}

export function getAdminAuthStatus(): {
  configured: boolean;
  canClaimFirstRun: boolean;
  managedByEnv: boolean;
  adminEmailHint: string | null;
} {
  const db = loadDb();
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    return {
      configured: true,
      canClaimFirstRun: false,
      managedByEnv: true,
      adminEmailHint: envCfg.email,
    };
  }
  if (db.adminCredential) {
    return {
      configured: true,
      canClaimFirstRun: false,
      managedByEnv: false,
      adminEmailHint: db.adminCredential.email,
    };
  }
  return {
    configured: false,
    canClaimFirstRun: true,
    managedByEnv: false,
    adminEmailHint: null,
  };
}

export function getProductSizeStock(product: Product, size: string): number {
  if (!product.sizes.includes(size) || (product.unavailableSizes || []).includes(size)) {
    return 0;
  }
  if (product.sizeStock && typeof product.sizeStock[size] === 'number') {
    return Math.max(0, product.sizeStock[size]);
  }
  return Math.max(0, product.stock);
}

function recalcProductStock(product: Product): void {
  if (product.sizeStock) {
    let total = 0;
    const unavail = new Set<string>(product.unavailableSizes || []);
    for (const s of product.sizes) {
      const qty = Math.max(0, Number(product.sizeStock[s] ?? 0));
      product.sizeStock[s] = qty;
      total += qty;
      if (qty === 0) unavail.add(s);
      else unavail.delete(s);
    }
    product.stock = total;
    product.unavailableSizes = Array.from(unavail);
  }
  product.updatedAt = new Date().toISOString();
}

export function appendInventoryMovement(
  db: StoreDatabase,
  entry: Omit<InventoryMovement, 'id' | 'createdAt'>
): void {
  const log: InventoryMovement = {
    ...entry,
    id: `inv-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    createdAt: new Date().toISOString(),
  };
  db.inventoryLogs.unshift(log);
  if (db.inventoryLogs.length > 300) {
    db.inventoryLogs = db.inventoryLogs.slice(0, 300);
  }
}

export function adjustProductStock(
  productId: string,
  size: string,
  delta: number,
  reason: string,
  actor: string,
  orderId?: string
): Product {
  const db = loadDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) {
    throw new Error('Product not found.');
  }
  if (!product.sizeStock) {
    const perSize = Math.max(1, Math.floor(product.stock / Math.max(1, product.sizes.length)));
    product.sizeStock = {};
    for (const s of product.sizes) {
      product.sizeStock[s] = (product.unavailableSizes || []).includes(s) ? 0 : perSize;
    }
  }
  const prev = Math.max(0, Number(product.sizeStock[size] ?? 0));
  const next = Math.max(0, prev + delta);
  product.sizeStock[size] = next;
  recalcProductStock(product);
  appendInventoryMovement(db, {
    productId: product.id,
    productName: product.name,
    size,
    delta: next - prev,
    previousStock: prev,
    newStock: next,
    reason,
    orderId,
    actor,
  });
  saveDb(db);
  return product;
}

export interface CreateServerOrderInput {
  customerId?: string;
  customerName: string;
  email?: string;
  phone: string;
  houseNo?: string;
  street?: string;
  landmark?: string;
  address: string;
  city: string;
  state?: string;
  pincode: string;
  items: Array<{ productId: string; size: string; color: string; quantity: number }>;
  couponCode?: string;
  referralCode?: string;
  codConfirmationMethod: CodConfirmationMethod;
}

export function calculateCouponValueServer(subtotal: number, coupon: Coupon | null, referralApplied: boolean): number {
  let discount = 0;
  if (coupon && coupon.active && subtotal >= coupon.minOrder) {
    const notExpired = !coupon.expiresAt || new Date(coupon.expiresAt).getTime() >= Date.now();
    const underMax = !coupon.maxUses || (coupon.usageCount ?? 0) < coupon.maxUses;
    if (notExpired && underMax) {
      discount =
        coupon.discountType === 'percent'
          ? Math.round((subtotal * coupon.value) / 100)
          : Math.round(coupon.value);
    }
  }
  if (referralApplied && subtotal >= 1999) {
    discount += 300;
  }
  return Math.min(subtotal, Math.max(0, discount));
}

export function createOrderAtomic(input: CreateServerOrderInput): OrderRecord {
  const db = loadDb();
  if (!input.items || input.items.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const cleanPhone = normalizePhoneServer(input.phone);
  if (cleanPhone.length !== 10) {
    throw new Error('Enter a valid 10-digit mobile number.');
  }
  if (!/^[0-9]{6}$/.test(input.pincode.trim())) {
    throw new Error('Enter a valid 6-digit PIN code.');
  }

  // Validate stock and build canonical server-priced items
  const resolvedItems: OrderItem[] = [];
  for (const reqItem of input.items) {
    const product = db.products.find((p) => p.id === reqItem.productId);
    if (!product || product.published === false) {
      throw new Error(`Product "${reqItem.productId}" is unavailable.`);
    }
    const qty = Math.max(1, Math.min(20, Math.round(reqItem.quantity)));
    const avail = getProductSizeStock(product, reqItem.size);
    if (avail < qty) {
      throw new Error(
        `Insufficient stock for ${product.name} in size ${reqItem.size} (${avail} left).`
      );
    }
    resolvedItems.push({
      productId: product.id,
      name: product.name,
      size: reqItem.size,
      color: reqItem.color || product.colors[0] || 'Obsidian Black',
      quantity: qty,
      unitPrice: product.price,
      image: product.frontImage || product.images[0],
    });
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  let matchedCoupon: Coupon | null = null;
  if (input.couponCode) {
    const code = input.couponCode.trim().toUpperCase();
    matchedCoupon = db.coupons.find((c) => c.code === code && c.active) || null;
  }
  const referralApplied = Boolean(input.referralCode && input.referralCode.trim().length >= 3);
  const discount = calculateCouponValueServer(subtotal, matchedCoupon, referralApplied);
  const net = Math.max(0, subtotal - discount);
  const shippingFee =
    net >= db.storeConfig.freeShippingThreshold ? 0 : db.storeConfig.shippingFee;
  const total = net + shippingFee;

  const now = new Date();
  const orderId = `ZEV-${now.getMonth() + 1}${now.getDate()}${Math.floor(1000 + Math.random() * 9000)}`;
  const nowIso = now.toISOString();

  // Decrement stock cleanly
  for (const item of resolvedItems) {
    const product = db.products.find((p) => p.id === item.productId)!;
    if (!product.sizeStock) {
      const perSize = Math.max(1, Math.floor(product.stock / Math.max(1, product.sizes.length)));
      product.sizeStock = {};
      for (const s of product.sizes) {
        product.sizeStock[s] = (product.unavailableSizes || []).includes(s) ? 0 : perSize;
      }
    }
    const prev = Math.max(0, Number(product.sizeStock[item.size] ?? 0));
    const next = Math.max(0, prev - item.quantity);
    product.sizeStock[item.size] = next;
    recalcProductStock(product);
    appendInventoryMovement(db, {
      productId: product.id,
      productName: product.name,
      size: item.size,
      delta: -item.quantity,
      previousStock: prev,
      newStock: next,
      reason: 'Cash on Delivery order placed',
      orderId,
      actor: input.email || cleanPhone,
    });
  }

  if (matchedCoupon) {
    matchedCoupon.usageCount = (matchedCoupon.usageCount || 0) + 1;
    matchedCoupon.updatedAt = nowIso;
  }

  const order: OrderRecord = {
    orderId,
    customerId: input.customerId,
    customerName: input.customerName.trim().slice(0, 100),
    email: input.email?.trim().slice(0, 120),
    phone: cleanPhone,
    phoneHash: hashPhoneServer(cleanPhone),
    houseNo: input.houseNo?.trim().slice(0, 60),
    street: input.street?.trim().slice(0, 140),
    landmark: input.landmark?.trim().slice(0, 140),
    address: input.address.trim().slice(0, 300),
    city: input.city.trim().slice(0, 80),
    state: input.state?.trim().slice(0, 80),
    pincode: input.pincode.trim().slice(0, 6),
    items: resolvedItems,
    subtotal,
    discount,
    shippingFee,
    total,
    couponCode: matchedCoupon?.code,
    referralCode: referralApplied ? input.referralCode?.trim() : undefined,
    paymentMethod: 'COD',
    codStatus: 'pending',
    codConfirmationMethod: input.codConfirmationMethod || 'whatsapp',
    codConfirmed: false,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.orders.unshift(order);
  if (input.customerId) {
    db.carts[input.customerId] = [];
  }
  saveDb(db);
  return order;
}

export function updateOrderStatusAtomic(
  orderId: string,
  updates: {
    status?: OrderStatus;
    codStatus?: CodStatus;
    codConfirmed?: boolean;
    trackingNumber?: string;
    courier?: string;
  },
  actor: string
): OrderRecord {
  const db = loadDb();
  const order = db.orders.find((o) => o.orderId === orderId);
  if (!order) throw new Error('Order not found.');

  const prevStatus = order.status;
  const nextStatus = updates.status ?? order.status;
  const wasInactive = prevStatus === 'cancelled' || prevStatus === 'returned';
  const willBecomeInactive = nextStatus === 'cancelled' || nextStatus === 'returned';

  if (!wasInactive && willBecomeInactive) {
    for (const item of order.items) {
      const product = db.products.find((p) => p.id === item.productId);
      if (product) {
        if (!product.sizeStock) {
          product.sizeStock = {};
          for (const s of product.sizes) product.sizeStock[s] = 0;
        }
        const prev = Math.max(0, Number(product.sizeStock[item.size] ?? 0));
        const next = prev + item.quantity;
        product.sizeStock[item.size] = next;
        recalcProductStock(product);
        appendInventoryMovement(db, {
          productId: product.id,
          productName: product.name,
          size: item.size,
          delta: item.quantity,
          previousStock: prev,
          newStock: next,
          reason: `Order ${nextStatus} — stock restored`,
          orderId: order.orderId,
          actor,
        });
      }
    }
  }

  order.status = nextStatus;
  if (updates.codStatus !== undefined) order.codStatus = updates.codStatus;
  if (updates.codConfirmed !== undefined) order.codConfirmed = updates.codConfirmed;
  if (updates.trackingNumber !== undefined) order.trackingNumber = updates.trackingNumber.trim();
  if (updates.courier !== undefined) order.courier = updates.courier.trim();
  order.updatedAt = new Date().toISOString();

  saveDb(db);
  return order;
}

export function toOrderTracking(order: OrderRecord): OrderTrackingRecord {
  const parts = order.customerName.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0
      ? 'Z.'
      : parts.length === 1
        ? `${parts[0][0].toUpperCase()}.`
        : `${parts[0][0].toUpperCase()}. ${parts[parts.length - 1][0].toUpperCase()}.`;
  return {
    orderId: order.orderId,
    customerInitials: initials,
    city: order.city,
    status: order.status,
    codStatus: order.codStatus,
    codConfirmed: order.codConfirmed,
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    total: order.total,
    itemsSummary: order.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`),
    trackingNumber: order.trackingNumber,
    courier: order.courier,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function upsertCustomerAddress(
  customer: StoredCustomer,
  address: Omit<SavedAddress, 'id'> & { id?: string }
): SavedAddress[] {
  const id = address.id || `addr-${Date.now()}`;
  const clean: SavedAddress = {
    id,
    label: address.label.trim() || 'Home',
    fullName: address.fullName.trim(),
    phone: normalizePhoneServer(address.phone),
    houseNo: address.houseNo.trim(),
    street: address.street.trim(),
    landmark: address.landmark?.trim() || '',
    city: address.city.trim(),
    state: address.state.trim(),
    pincode: address.pincode.trim(),
    isDefault: Boolean(address.isDefault),
  };
  let next = customer.addresses.filter((a) => a.id !== id);
  if (clean.isDefault || next.length === 0) {
    next = next.map((a) => ({ ...a, isDefault: false }));
    clean.isDefault = true;
  }
  next.unshift(clean);
  customer.addresses = next;
  customer.updatedAt = new Date().toISOString();
  return customer.addresses;
}

export function setReviewStatusServer(reviewId: string, status: ReviewStatus, featured?: boolean): ProductReview | null {
  const db = loadDb();
  const rev = db.reviews.find((r) => r.id === reviewId);
  if (!rev) return null;
  rev.status = status;
  if (featured !== undefined) rev.featured = featured;
  saveDb(db);
  return rev;
}

export async function dispatchAdminOrderNotification(
  order: OrderRecord,
  isTest = false
): Promise<AdminOrderNotification> {
  const db = loadDb();
  const rawRecipient =
    db.storeConfig.adminNotificationPhone || db.storeConfig.contactPhone || '7838990698';
  const normalized = normalizePhoneServer(rawRecipient);
  const recipientPhone = normalized.length >= 10 ? normalized : '7838990698';
  const channel = db.storeConfig.adminNotifyChannel || 'whatsapp';
  const itemsSummary = order.items
    .map((i) => `${i.name} (${i.size}/${i.color}) x${i.quantity}`)
    .join(', ');
  const prefix = isTest ? '[ZEVRN TEST ALERT]' : '[ZEVRN NEW COD ORDER]';
  const messageText = [
    `${prefix} #${order.orderId}`,
    `Total: ₹${order.total.toLocaleString('en-IN')} (Cash on Delivery)`,
    `Customer: ${order.customerName} (${order.phone})`,
    `Location: ${order.city}${order.pincode ? ` - ${order.pincode}` : ''}`,
    `Items: ${itemsSummary}`,
  ].join(' | ');
  const whatsappDispatchUrl = `https://wa.me/91${recipientPhone}?text=${encodeURIComponent(messageText)}`;

  let status: AdminOrderNotification['status'] = 'ready_whatsapp';
  let providerNote = `Queued on Admin Console & ready for +91 ${recipientPhone} WhatsApp dispatch.`;

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  const webhookUrl = process.env.ORDER_NOTIFY_WEBHOOK_URL?.trim();

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const toAddress =
        channel === 'whatsapp' ? `whatsapp:+91${recipientPhone}` : `+91${recipientPhone}`;
      const fromAddress =
        channel === 'whatsapp' && !twilioFrom.startsWith('whatsapp:')
          ? `whatsapp:${twilioFrom}`
          : twilioFrom;
      const params = new URLSearchParams({
        To: toAddress,
        From: fromAddress,
        Body: messageText,
      });
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
          signal: AbortSignal.timeout(6000),
        }
      );
      if (res.ok) {
        status = 'auto_dispatched';
        providerNote = `Automatically delivered via Twilio (${channel.toUpperCase()}) to +91 ${recipientPhone}.`;
      } else {
        providerNote = `Twilio HTTP ${res.status} — fallback alert saved in Admin Console.`;
      }
    } catch (err) {
      providerNote = `Twilio dispatch error (${err instanceof Error ? err.message : 'network'}) — saved in Admin Console.`;
    }
  } else if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: isTest ? 'zevrn.order.test' : 'zevrn.order.placed',
          recipientPhone: `+91${recipientPhone}`,
          channel,
          orderId: order.orderId,
          total: order.total,
          customerName: order.customerName,
          customerPhone: order.phone,
          city: order.city,
          itemsSummary,
          messageText,
          whatsappDispatchUrl,
          createdAt: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        status = 'auto_dispatched';
        providerNote = `Automatically pushed via Order Webhook to +91 ${recipientPhone}.`;
      } else {
        providerNote = `Webhook returned HTTP ${res.status} — fallback alert saved in Admin Console.`;
      }
    } catch (err) {
      providerNote = `Webhook error (${err instanceof Error ? err.message : 'timeout'}) — saved in Admin Console.`;
    }
  }

  const record: AdminOrderNotification = {
    id: `notif-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    orderId: order.orderId,
    customerName: order.customerName,
    customerPhone: order.phone,
    recipientPhone,
    channel,
    status,
    total: order.total,
    itemsSummary,
    city: order.city,
    messageText,
    whatsappDispatchUrl,
    providerNote,
    createdAt: new Date().toISOString(),
  };

  db.orderNotifications.unshift(record);
  if (db.orderNotifications.length > 200) {
    db.orderNotifications = db.orderNotifications.slice(0, 200);
  }
  saveDb(db);
  return record;
}

export function acknowledgeOrderNotification(id: string): AdminOrderNotification | null {
  const db = loadDb();
  const item = db.orderNotifications.find((n) => n.id === id);
  if (!item) return null;
  item.status = 'acknowledged';
  item.acknowledgedAt = new Date().toISOString();
  saveDb(db);
  return item;
}
