import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  CartItem,
  CodConfirmationMethod,
  CodStatus,
  ContactSubmission,
  Coupon,
  CustomerNote,
  OrderStatus,
  Product,
  ProductReview,
  ReviewStatus,
  SavedAddress,
  StoreConfig,
} from './src/types/zevrn.ts';
import {
  acknowledgeOrderNotification,
  adjustProductStock,
  calculateCouponValueServer,
  createOrderAtomic,
  dispatchAdminOrderNotification,
  getAdminAuthStatus,
  getEnvAdminConfig,
  hashPassword,
  loadDb,
  normalizePhoneServer,
  sanitizeCustomer,
  saveDb,
  setReviewStatusServer,
  signSessionToken,
  toOrderTracking,
  updateOrderStatusAtomic,
  upsertCustomerAddress,
  verifyFirebaseAdminToken,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';
import {
  generateMarketingCopyAi,
  generateProductDescriptionAi,
  runZevrnAiChat,
} from './server/ai.ts';

const PORT = Number(process.env.PORT) || 3000;
const CUSTOMER_COOKIE = 'zevrn_session';
const ADMIN_COOKIE = 'zevrn_admin_session';

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

function getCookieOptions(req: Request, maxAgeSeconds: number) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    req.headers.origin?.startsWith('https://');
  return {
    httpOnly: true,
    sameSite: (isHttps ? 'none' : 'lax') as 'none' | 'lax',
    secure: Boolean(isHttps),
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  };
}

function extractBearer(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

function enforceSameOriginForCookies(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  const allowedOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || '')
    .split(',').map((value) => value.trim().replace(/\/$/, '')).filter(Boolean);
  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      const isSameOrigin = parsedOrigin.host === host;
      const isConfiguredFrontend = allowedOrigins.includes(origin.replace(/\/$/, ''));
      if (!isSameOrigin && !isConfiguredFrontend) {
        res.status(403).json({ error: 'Cross-origin request rejected.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid origin header.' });
      return;
    }
  }
  next();
}

function resolveCustomerSession(req: Request) {
  const bearer = extractBearer(req);
  const cookies = parseCookies(req);
  const token = bearer || cookies[CUSTOMER_COOKIE];
  return verifySessionToken(token, 'customer');
}

async function resolveAdminSession(
  req: Request
): Promise<{ email: string; authMethod: 'passcode' | 'firebase' } | null> {
  const bearer = extractBearer(req);
  const cookies = parseCookies(req);
  const session = verifySessionToken(bearer || cookies[ADMIN_COOKIE], 'admin');
  if (session) {
    return { email: session.email, authMethod: session.authMethod || 'passcode' };
  }

  const firebaseToken = req.headers['x-firebase-token'];
  if (typeof firebaseToken === 'string' && firebaseToken.length > 20) {
    const verified = await verifyFirebaseAdminToken(firebaseToken);
    if (verified) return { email: verified.email, authMethod: 'firebase' };
  }
  return null;
}

function requireCustomer(req: Request, res: Response) {
  const sess = resolveCustomerSession(req);
  if (!sess) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return null;
  }
  const db = loadDb();
  const customer = db.customers.find((c) => c.id === sess.sub);
  if (!customer) {
    res.status(401).json({ error: 'Customer session no longer valid.' });
    return null;
  }
  return { sess, customer, db };
}

async function requireAdmin(req: Request, res: Response) {
  const admin = await resolveAdminSession(req);
  if (!admin) {
    res.status(403).json({ error: 'Admin authorization required.' });
    return null;
  }
  return admin;
}

const UPLOAD_DIR = path.resolve(process.cwd(), '.zevrn-data', 'uploads');

async function startServer() {
  loadDb();
  const app = express();
  app.set('trust proxy', 1);
  const allowedOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || '')
    .split(',').map((value) => value.trim().replace(/\/$/, '')).filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin.replace(/\/$/, ''))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Firebase-Token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: '8mb' }));
  app.use('/api', enforceSameOriginForCookies);

  // ================= PUBLIC STOREFRONT ROUTES =================

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zevrn-store', timestamp: new Date().toISOString() });
  });

  app.get('/api/storefront', (_req, res) => {
    const db = loadDb();
    const publishedProducts = db.products.filter((p) => p.published !== false);
    const approvedReviews = db.reviews.filter((r) => (r.status || 'approved') === 'approved');
    res.json({
      products: publishedProducts,
      reviews: approvedReviews,
      storeConfig: db.storeConfig,
    });
  });

  app.post('/api/coupons/validate', (req, res) => {
    const { code, subtotal } = (req.body || {}) as { code?: string; subtotal?: number };
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      res.status(400).json({ error: 'Enter a promo code.' });
      return;
    }
    const db = loadDb();
    const coupon = db.coupons.find((c) => c.code === cleanCode && c.active);
    if (!coupon) {
      res.status(404).json({ error: `Coupon "${cleanCode}" is invalid or inactive.` });
      return;
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: `Coupon "${cleanCode}" has expired.` });
      return;
    }
    if (coupon.maxUses && (coupon.usageCount ?? 0) >= coupon.maxUses) {
      res.status(400).json({ error: `Coupon "${cleanCode}" usage limit reached.` });
      return;
    }
    const sub = Number(subtotal || 0);
    if (sub > 0 && sub < coupon.minOrder) {
      res.status(400).json({
        error: `Minimum order ₹${coupon.minOrder.toLocaleString('en-IN')} required for ${cleanCode}.`,
      });
      return;
    }
    const discount = calculateCouponValueServer(sub, coupon, false);
    res.json({ coupon, discount });
  });

  app.post('/api/newsletter', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const db = loadDb();
    if (!db.subscribers.includes(email)) {
      db.subscribers.unshift(email);
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/contact', (req, res) => {
    const { fullName, email, phone, subject, message } = (req.body || {}) as Partial<ContactSubmission>;
    if (!fullName || fullName.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!message || message.trim().length < 8) {
      res.status(400).json({ error: 'Please share a message of at least 8 characters.' });
      return;
    }
    const db = loadDb();
    const submission: ContactSubmission = {
      id: `msg-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      fullName: fullName.trim().slice(0, 100),
      email: email.trim().toLowerCase().slice(0, 120),
      phone: normalizePhoneServer(phone || '').slice(0, 15),
      subject: (subject || 'General Inquiry').trim().slice(0, 120),
      message: message.trim().slice(0, 2000),
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    db.contactMessages.unshift(submission);
    saveDb(db);
    res.status(201).json({ submission });
  });

  app.post('/api/reviews', (req, res) => {
    const { productId, authorName, city, rating, comment } = (req.body || {}) as Partial<ProductReview>;
    const db = loadDb();
    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (!authorName || authorName.trim().length < 2 || !comment || comment.trim().length < 5) {
      res.status(400).json({ error: 'Please enter your name and review notes.' });
      return;
    }
    const review: ProductReview = {
      id: `rev-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      productId: product.id,
      authorName: authorName.trim().slice(0, 60),
      city: (city || 'India').trim().slice(0, 60),
      rating: Math.max(1, Math.min(5, Math.round(Number(rating || 5)))),
      comment: comment.trim().slice(0, 600),
      verifiedPurchase: true,
      status: 'approved',
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    product.reviewCount = (product.reviewCount || 0) + 1;
    saveDb(db);
    res.status(201).json({ review });
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const db = loadDb();
      const customerSession = resolveCustomerSession(req);
      if (db.storeConfig.requireLoginForCheckout !== false) {
        if (!customerSession) {
          res.status(401).json({
            error: 'Please sign in to your ZEVRN account before placing an order.',
          });
          return;
        }
        const registeredCustomer = db.customers.find((c) => c.id === customerSession.sub);
        if (!registeredCustomer) {
          res.status(401).json({
            error: 'Customer session expired. Please sign in again before checkout.',
          });
          return;
        }
      }

      const body = req.body || {};
      const order = createOrderAtomic({
        customerId: customerSession?.sub,
        customerName: String(body.customerName || ''),
        email: body.email ? String(body.email) : undefined,
        phone: String(body.phone || ''),
        houseNo: body.houseNo ? String(body.houseNo) : undefined,
        street: body.street ? String(body.street) : undefined,
        landmark: body.landmark ? String(body.landmark) : undefined,
        address: String(body.address || ''),
        city: String(body.city || ''),
        state: body.state ? String(body.state) : undefined,
        pincode: String(body.pincode || ''),
        items: Array.isArray(body.items) ? body.items : [],
        couponCode: body.couponCode ? String(body.couponCode) : undefined,
        referralCode: body.referralCode ? String(body.referralCode) : undefined,
        codConfirmationMethod: (body.codConfirmationMethod || 'whatsapp') as CodConfirmationMethod,
      });

      let notifMeta: {
        adminNotificationStatus?: string;
        adminNotifiedNumberMasked?: string;
      } = {};
      if (db.storeConfig.autoNotifyAdminOnOrder !== false) {
        try {
          const notif = await dispatchAdminOrderNotification(order, false);
          notifMeta = {
            adminNotificationStatus: notif.status,
            adminNotifiedNumberMasked: `******${notif.recipientPhone.slice(-4)}`,
          };
        } catch {
          // Non-blocking: order itself succeeded
        }
      }

      res.status(201).json({ order, ...notifMeta });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place COD order.' });
    }
  });

  app.post('/api/orders/lookup', (req, res) => {
    const queryInput = String(req.body?.query || '').trim();
    if (!queryInput) {
      res.json({ results: [] });
      return;
    }
    const db = loadDb();
    if (/^ZEV-[A-Za-z0-9_-]+$/i.test(queryInput)) {
      const cleanId = queryInput.toUpperCase();
      const found = db.orders.filter((o) => o.orderId.toUpperCase() === cleanId);
      res.json({ results: found.map(toOrderTracking) });
      return;
    }
    const norm = normalizePhoneServer(queryInput);
    if (norm.length < 10) {
      res.json({ results: [] });
      return;
    }
    const matches = db.orders
      .filter((o) => normalizePhoneServer(o.phone) === norm)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toOrderTracking);
    res.json({ results: matches });
  });

  // ================= CUSTOMER AUTH & ACCOUNT ROUTES =================

  app.post('/api/auth/register', (req, res) => {
    const { fullName, email, phone, password } = (req.body || {}) as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
    };
    const cleanName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = normalizePhoneServer(String(phone || ''));
    const rawPassword = String(password || '');

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (cleanPhone.length !== 10) {
      res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
      return;
    }
    if (rawPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const db = loadDb();
    const duplicate = db.customers.find(
      (c) => c.email === cleanEmail || normalizePhoneServer(c.phone) === cleanPhone
    );
    if (duplicate) {
      res.status(409).json({
        error: 'An account already exists with this email or mobile number. Please sign in.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const newCustomer = {
      id: `cust-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      fullName: cleanName.slice(0, 100),
      email: cleanEmail.slice(0, 120),
      phone: cleanPhone,
      passwordHash: hashPassword(rawPassword),
      addresses: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.customers.unshift(newCustomer);
    saveDb(db);

    const token = signSessionToken(
      { sub: newCustomer.id, role: 'customer', email: newCustomer.email, name: newCustomer.fullName },
      60 * 60 * 24 * 7
    );
    res.cookie(CUSTOMER_COOKIE, token, getCookieOptions(req, 60 * 60 * 24 * 7));
    res.status(201).json({ customer: sanitizeCustomer(newCustomer), token });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password, rememberMe } = (req.body || {}) as {
      identifier?: string;
      password?: string;
      rememberMe?: boolean;
    };
    const rawId = String(identifier || '').trim();
    const rawPw = String(password || '');
    if (!rawId || !rawPw) {
      res.status(400).json({ error: 'Enter your email or mobile number and password.' });
      return;
    }

    const db = loadDb();
    const cleanEmail = rawId.toLowerCase();
    const cleanPhone = normalizePhoneServer(rawId);
    const customer = db.customers.find(
      (c) => c.email === cleanEmail || (cleanPhone.length >= 10 && normalizePhoneServer(c.phone) === cleanPhone)
    );

    if (!customer || !verifyPassword(rawPw, customer.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Check your email/phone and password.' });
      return;
    }

    const ttl = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const token = signSessionToken(
      { sub: customer.id, role: 'customer', email: customer.email, name: customer.fullName },
      ttl
    );
    res.cookie(CUSTOMER_COOKIE, token, getCookieOptions(req, ttl));
    res.json({
      customer: sanitizeCustomer(customer),
      cart: db.carts[customer.id] || [],
      token,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie(CUSTOMER_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const sess = resolveCustomerSession(req);
    if (!sess) {
      res.json({ customer: null, cart: [] });
      return;
    }
    const db = loadDb();
    const customer = db.customers.find((c) => c.id === sess.sub);
    if (!customer) {
      res.json({ customer: null, cart: [] });
      return;
    }
    const freshToken = signSessionToken(
      { sub: customer.id, role: 'customer', email: customer.email, name: customer.fullName },
      60 * 60 * 24 * 7
    );
    res.json({
      customer: sanitizeCustomer(customer),
      cart: db.carts[customer.id] || [],
      token: freshToken,
    });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const db = loadDb();
    const customer = db.customers.find((c) => c.email === email);
    if (!customer) {
      // Uniform response avoids email enumeration while guiding local verification
      res.json({
        ok: true,
        message: 'If an account matches that email, a verification code has been issued.',
      });
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    db.resetTokens[email] = { email, code, expiresAt: Date.now() + 15 * 60 * 1000 };
    saveDb(db);
    res.json({
      ok: true,
      message: 'Verification code generated. Use it within 15 minutes to reset your password.',
      demoVerificationCode: process.env.NODE_ENV !== 'production' ? code : undefined,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { email, code, newPassword } = (req.body || {}) as {
      email?: string;
      code?: string;
      newPassword?: string;
    };
    const cleanEmail = String(email || '').trim().toLowerCase();
    const db = loadDb();
    const entry = db.resetTokens[cleanEmail];
    if (!entry || entry.code !== String(code || '').trim() || entry.expiresAt < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const customer = db.customers.find((c) => c.email === cleanEmail);
    if (!customer) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    customer.passwordHash = hashPassword(newPassword);
    customer.updatedAt = new Date().toISOString();
    delete db.resetTokens[cleanEmail];
    saveDb(db);
    res.json({ ok: true });
  });

  app.put('/api/account/profile', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    const { fullName, phone } = (req.body || {}) as { fullName?: string; phone?: string };
    if (fullName && fullName.trim().length >= 2) {
      ctx.customer.fullName = fullName.trim().slice(0, 100);
    }
    if (phone) {
      const norm = normalizePhoneServer(phone);
      if (norm.length !== 10) {
        res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
        return;
      }
      ctx.customer.phone = norm;
    }
    ctx.customer.updatedAt = new Date().toISOString();
    saveDb(ctx.db);
    res.json({ customer: sanitizeCustomer(ctx.customer) });
  });

  app.put('/api/account/addresses', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    const { action, address, addressId } = (req.body || {}) as {
      action?: 'save' | 'delete';
      address?: Omit<SavedAddress, 'id'> & { id?: string };
      addressId?: string;
    };
    if (action === 'delete' && addressId) {
      ctx.customer.addresses = ctx.customer.addresses.filter((a) => a.id !== addressId);
      ctx.customer.updatedAt = new Date().toISOString();
      saveDb(ctx.db);
      res.json({ customer: sanitizeCustomer(ctx.customer) });
      return;
    }
    if (!address || !address.street || !address.city || !/^[0-9]{6}$/.test(address.pincode || '')) {
      res.status(400).json({ error: 'Complete address, city, and 6-digit PIN code are required.' });
      return;
    }
    upsertCustomerAddress(ctx.customer, address);
    saveDb(ctx.db);
    res.json({ customer: sanitizeCustomer(ctx.customer) });
  });

  app.put('/api/account/password', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    const { currentPassword, newPassword } = (req.body || {}) as {
      currentPassword?: string;
      newPassword?: string;
    };
    if (!currentPassword || !verifyPassword(currentPassword, ctx.customer.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    ctx.customer.passwordHash = hashPassword(newPassword);
    ctx.customer.updatedAt = new Date().toISOString();
    saveDb(ctx.db);
    res.json({ ok: true });
  });

  app.get('/api/account/orders', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    const phone = normalizePhoneServer(ctx.customer.phone);
    const orders = ctx.db.orders
      .filter(
        (o) =>
          o.customerId === ctx.customer.id ||
          (o.email && o.email.toLowerCase() === ctx.customer.email) ||
          (phone.length === 10 && normalizePhoneServer(o.phone) === phone)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ orders });
  });

  app.post('/api/account/orders/:orderId/cancel', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    const order = ctx.db.orders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const owns =
      order.customerId === ctx.customer.id ||
      normalizePhoneServer(order.phone) === normalizePhoneServer(ctx.customer.phone);
    if (!owns) {
      res.status(403).json({ error: 'You cannot modify this order.' });
      return;
    }
    if (!['pending', 'placed', 'confirmed', 'processing'].includes(order.status)) {
      res.status(400).json({ error: `Cannot cancel order once it is ${order.status}.` });
      return;
    }
    const updated = updateOrderStatusAtomic(order.orderId, { status: 'cancelled' }, ctx.customer.email);
    res.json({ order: updated });
  });

  app.get('/api/account/cart', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    res.json({ cart: ctx.db.carts[ctx.customer.id] || [] });
  });

  app.put('/api/account/cart', (req, res) => {
    const ctx = requireCustomer(req, res);
    if (!ctx) return;
    const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
    ctx.db.carts[ctx.customer.id] = items.slice(0, 30);
    saveDb(ctx.db);
    res.json({ cart: ctx.db.carts[ctx.customer.id] });
  });

  // ================= ADMIN AUTH ROUTES =================

  app.get('/api/admin/auth/status', async (req, res) => {
    const status = getAdminAuthStatus();
    const admin = await resolveAdminSession(req);
    res.json({
      ...status,
      authenticated: Boolean(admin),
      email: admin?.email || null,
      authMethod: admin?.authMethod || null,
    });
  });

  app.post('/api/admin/auth/claim', (req, res) => {
    const status = getAdminAuthStatus();
    if (!status.canClaimFirstRun) {
      res.status(403).json({ error: 'Admin access is already configured. Please sign in.' });
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const passcode = String(req.body?.passcode || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid admin email.' });
      return;
    }
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Admin passcode must be between 8 and 128 characters.' });
      return;
    }
    const db = loadDb();
    db.adminCredential = {
      email,
      passwordHash: hashPassword(passcode),
      createdAt: new Date().toISOString(),
    };
    saveDb(db);

    const token = signSessionToken(
      { sub: `admin:${email}`, role: 'admin', email, authMethod: 'passcode' },
      60 * 60 * 12
    );
    res.cookie(ADMIN_COOKIE, token, getCookieOptions(req, 60 * 60 * 12));
    res.status(201).json({ authenticated: true, email, token, authMethod: 'passcode' });
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    const { email, passcode, firebaseIdToken } = (req.body || {}) as {
      email?: string;
      passcode?: string;
      firebaseIdToken?: string;
    };

    if (firebaseIdToken) {
      const verified = await verifyFirebaseAdminToken(firebaseIdToken);
      if (!verified) {
        res.status(403).json({ error: 'Google account is not authorized as ZEVRN Admin.' });
        return;
      }
      const token = signSessionToken(
        { sub: `admin:${verified.email}`, role: 'admin', email: verified.email, authMethod: 'firebase' },
        60 * 60 * 12
      );
      res.cookie(ADMIN_COOKIE, token, getCookieOptions(req, 60 * 60 * 12));
      res.json({ authenticated: true, email: verified.email, token, authMethod: 'firebase' });
      return;
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPass = String(passcode || '');
    const envCfg = getEnvAdminConfig();
    const db = loadDb();

    let authorized = false;
    if (envCfg) {
      authorized = cleanEmail === envCfg.email && rawPass === envCfg.passcode;
    } else if (db.adminCredential) {
      authorized =
        cleanEmail === db.adminCredential.email && verifyPassword(rawPass, db.adminCredential.passwordHash);
    }

    if (!authorized) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    const token = signSessionToken(
      { sub: `admin:${cleanEmail}`, role: 'admin', email: cleanEmail, authMethod: 'passcode' },
      60 * 60 * 12
    );
    res.cookie(ADMIN_COOKIE, token, getCookieOptions(req, 60 * 60 * 12));
    res.json({ authenticated: true, email: cleanEmail, token, authMethod: 'passcode' });
  });

  app.put('/api/admin/auth/password', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const envCfg = getEnvAdminConfig();
    if (envCfg) {
      res.status(400).json({
        error:
          'Admin passcode is managed by environment configuration (ADMIN_PASSCODE). Update that secret to rotate it.',
      });
      return;
    }

    const { currentPasscode, newPasscode, email } = (req.body || {}) as {
      currentPasscode?: string;
      newPasscode?: string;
      email?: string;
    };

    const nextPass = String(newPasscode || '');
    if (nextPass.length < 8 || nextPass.length > 128) {
      res.status(400).json({ error: 'New admin passcode must be between 8 and 128 characters.' });
      return;
    }

    const db = loadDb();
    const targetEmail = String(email || db.adminCredential?.email || admin.email || '')
      .trim()
      .toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      res.status(400).json({ error: 'Enter a valid admin email address.' });
      return;
    }

    if (db.adminCredential && admin.authMethod !== 'firebase') {
      const curPass = String(currentPasscode || '');
      if (!curPass || !verifyPassword(curPass, db.adminCredential.passwordHash)) {
        res.status(400).json({ error: 'Current admin passcode is incorrect.' });
        return;
      }
    }

    db.adminCredential = {
      email: targetEmail,
      passwordHash: hashPassword(nextPass),
      createdAt: new Date().toISOString(),
    };
    saveDb(db);

    const token = signSessionToken(
      { sub: `admin:${targetEmail}`, role: 'admin', email: targetEmail, authMethod: 'passcode' },
      60 * 60 * 12
    );
    res.cookie(ADMIN_COOKIE, token, getCookieOptions(req, 60 * 60 * 12));
    res.json({ ok: true, email: targetEmail, token, authMethod: 'passcode' });
  });

  app.post('/api/admin/auth/logout', (_req, res) => {
    res.clearCookie(ADMIN_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  // ================= PROTECTED ADMIN CRUD & ANALYTICS =================

  app.get('/api/admin/dashboard', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    res.json({
      products: db.products,
      orders: db.orders,
      coupons: db.coupons,
      reviews: db.reviews,
      contactMessages: db.contactMessages,
      inventoryLogs: db.inventoryLogs,
      aiLogs: db.aiLogs,
      orderNotifications: db.orderNotifications,
      storeConfig: db.storeConfig,
      customers: db.customers.map(sanitizeCustomer),
      customerNotes: db.customerNotes,
      subscribersCount: db.subscribers.length,
    });
  });

  app.get('/api/admin/notifications', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    res.json({ orderNotifications: db.orderNotifications });
  });

  app.post('/api/admin/notifications/:id/ack', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const updated = acknowledgeOrderNotification(req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: updated });
  });

  app.post('/api/admin/notifications/test', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    const testOrder = {
      orderId: `ZEV-TEST-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: 'ZEVRN System Test',
      phone: db.storeConfig.adminNotificationPhone || db.storeConfig.contactPhone || '7838990698',
      phoneHash: 'test',
      address: 'ZEVRN Atelier Studio',
      city: 'New Delhi',
      pincode: '110016',
      items: [
        {
          productId: 'zevrn-heavyweight-500-hoodie',
          name: '500gsm Concrete Boxy Hoodie',
          size: 'L',
          color: 'Washed Charcoal',
          quantity: 1,
          unitPrice: 3699,
        },
      ],
      subtotal: 3699,
      discount: 0,
      shippingFee: 0,
      total: 3699,
      paymentMethod: 'COD' as const,
      codStatus: 'pending' as const,
      codConfirmationMethod: 'whatsapp' as const,
      codConfirmed: false,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const notification = await dispatchAdminOrderNotification(testOrder, true);
    res.status(201).json({ notification });
  });

  app.post('/api/admin/upload', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { filename, dataUrl } = (req.body || {}) as {
      filename?: string;
      dataUrl?: string;
    };
    const rawData = String(dataUrl || '').trim();
    const match = rawData.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only JPG, PNG, and WEBP image uploads are supported.' });
      return;
    }
    const ext = match[1] === 'jpeg' || match[1] === 'jpg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Uploaded image must be under 5MB.' });
      return;
    }
    const base = path
      .basename(String(filename || 'zevrn-piece'))
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'zevrn-piece';
    const safeName = `${base}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}.${ext}`;
    const targetPath = path.resolve(UPLOAD_DIR, safeName);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/uploads/${safeName}` });
  });

  app.post('/api/admin/products', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const input = req.body as Product;
    if (!input || !input.name || !input.id || !input.slug) {
      res.status(400).json({ error: 'Product name, id, and slug are required.' });
      return;
    }
    const cleanSizes = Array.isArray(input.sizes)
      ? Array.from(new Set(input.sizes.map((s) => String(s).trim()).filter(Boolean)))
      : ['S', 'M', 'L', 'XL'];
    const cleanColors = Array.isArray(input.colors)
      ? Array.from(new Set(input.colors.map((c) => String(c).trim()).filter(Boolean)))
      : ['Obsidian Black'];
    const cleanImages = Array.isArray(input.images)
      ? Array.from(new Set(input.images.map((u) => String(u).trim()).filter(Boolean)))
      : [];
    const front = String(input.frontImage || cleanImages[0] || '').trim();
    const back = String(input.backImage || cleanImages[1] || '').trim();
    const mergedImages = Array.from(new Set([front, back, ...cleanImages].filter(Boolean)));
    const db = loadDb();
    const nowIso = new Date().toISOString();
    const nextProduct: Product = {
      ...input,
      name: String(input.name).trim(),
      slug: String(input.slug).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      price: Math.max(0, Math.round(Number(input.price || 0))),
      compareAtPrice:
        input.compareAtPrice && Number(input.compareAtPrice) > 0
          ? Math.round(Number(input.compareAtPrice))
          : undefined,
      discountPercent: Math.max(0, Math.min(95, Math.round(Number(input.discountPercent || 0)))),
      sizes: cleanSizes,
      colors: cleanColors,
      images: mergedImages,
      frontImage: front || mergedImages[0],
      backImage: back || undefined,
      published: input.published ?? true,
      createdAt: input.createdAt || nowIso,
      updatedAt: nowIso,
    };
    const existingIdx = db.products.findIndex((p) => p.id === nextProduct.id);
    if (existingIdx >= 0) db.products[existingIdx] = nextProduct;
    else db.products.unshift(nextProduct);
    saveDb(db);
    res.status(201).json({ product: nextProduct });
  });

  app.put('/api/admin/products/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const updated: Product = {
      ...db.products[idx],
      ...(req.body as Partial<Product>),
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    db.products[idx] = updated;
    saveDb(db);
    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    db.products = db.products.filter((p) => p.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/inventory/adjust', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { productId, size, delta, reason } = (req.body || {}) as {
      productId?: string;
      size?: string;
      delta?: number;
      reason?: string;
    };
    try {
      const product = adjustProductStock(
        String(productId || ''),
        String(size || ''),
        Number(delta || 0),
        String(reason || 'Manual admin inventory adjustment'),
        admin.email
      );
      res.json({ product });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Stock adjustment failed.' });
    }
  });

  app.put('/api/admin/orders/:orderId', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = (req.body || {}) as {
      status?: OrderStatus;
      codStatus?: CodStatus;
      codConfirmed?: boolean;
      trackingNumber?: string;
      courier?: string;
    };
    try {
      const order = updateOrderStatusAtomic(req.params.orderId, body, admin.email);
      res.json({ order });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Order not found.' });
    }
  });

  app.post('/api/admin/coupons', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const input = req.body as Coupon;
    const code = String(input.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (!code || code.length < 3) {
      res.status(400).json({ error: 'Valid coupon code required.' });
      return;
    }
    const db = loadDb();
    const nowIso = new Date().toISOString();
    const coupon: Coupon = {
      code,
      discountType: input.discountType === 'flat' ? 'flat' : 'percent',
      value: Math.max(1, Number(input.value || 10)),
      minOrder: Math.max(0, Number(input.minOrder || 0)),
      maxUses: input.maxUses ? Number(input.maxUses) : undefined,
      expiresAt: input.expiresAt || undefined,
      active: Boolean(input.active ?? true),
      usageCount: Number(input.usageCount || 0),
      createdAt: input.createdAt || nowIso,
      updatedAt: nowIso,
    };
    const idx = db.coupons.findIndex((c) => c.code === code);
    if (idx >= 0) db.coupons[idx] = coupon;
    else db.coupons.unshift(coupon);
    saveDb(db);
    res.status(201).json({ coupon });
  });

  app.delete('/api/admin/coupons/:code', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    db.coupons = db.coupons.filter((c) => c.code !== req.params.code.toUpperCase());
    saveDb(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/reviews/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { status, featured } = (req.body || {}) as { status?: ReviewStatus; featured?: boolean };
    const updated = setReviewStatusServer(req.params.id, status || 'approved', featured);
    if (!updated) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ review: updated });
  });

  app.delete('/api/admin/reviews/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/contact/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    const item = db.contactMessages.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const nextStatus = req.body?.status;
    if (nextStatus === 'new' || nextStatus === 'replied' || nextStatus === 'resolved') {
      item.status = nextStatus;
      saveDb(db);
    }
    res.json({ submission: item });
  });

  app.put('/api/admin/customer-notes/:phoneHash', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    const body = (req.body || {}) as Partial<CustomerNote>;
    const note: CustomerNote = {
      phoneHash: req.params.phoneHash,
      tags: Array.isArray(body.tags) ? body.tags.slice(0, 10) : [],
      notes: String(body.notes || '').slice(0, 1000),
      updatedAt: new Date().toISOString(),
    };
    db.customerNotes[req.params.phoneHash] = note;
    saveDb(db);
    res.json({ note });
  });

  app.put('/api/admin/config', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const db = loadDb();
    db.storeConfig = {
      ...db.storeConfig,
      ...(req.body as Partial<StoreConfig>),
      updatedAt: new Date().toISOString(),
    };
    saveDb(db);
    res.json({ storeConfig: db.storeConfig });
  });

  // ================= PROTECTED ZEVRN AI ROUTES =================

  app.post('/api/ai/chat', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const prompt = String(req.body?.prompt || '').trim();
    const mode = req.body?.mode === 'insights' ? 'insights' : 'assistant';
    if (!prompt) {
      res.status(400).json({ error: 'Enter a prompt for ZEVRN AI.' });
      return;
    }
    try {
      const data = await runZevrnAiChat(prompt, mode, admin.email);
      res.json(data);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'ZEVRN AI could not process this request.',
      });
    }
  });

  app.post('/api/ai/describe', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = req.body || {};
    if (!body.name) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }
    try {
      const data = await generateProductDescriptionAi(
        {
          name: String(body.name || ''),
          fabric: String(body.fabric || '500gsm combed organic cotton'),
          fit: String(body.fit || 'Boxy relaxed streetwear block'),
          color: String(body.color || 'Obsidian Black'),
          style: String(body.style || 'Minimal luxury streetwear'),
        },
        admin.email
      );
      res.json(data);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Product description generation failed.',
      });
    }
  });

  app.post('/api/ai/marketing', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = req.body || {};
    try {
      const data = await generateMarketingCopyAi(
        {
          campaignGoal: String(body.campaignGoal || 'Drop Launch'),
          productFocus: String(body.productFocus || 'Drop 04 Capsule'),
          channel: String(body.channel || 'Instagram & Email'),
          offerCode: body.offerCode ? String(body.offerCode) : undefined,
        },
        admin.email
      );
      res.json(data);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Marketing copy generation failed.',
      });
    }
  });

  // ================= VITE / STATIC FRONTEND SERVING =================

  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
    })
  );

  app.use(
    '/src/assets/images',
    express.static(path.resolve(process.cwd(), 'src/assets/images'), {
      maxAge: '7d',
    })
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZEVRN server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZEVRN server:', err);
  process.exit(1);
});
