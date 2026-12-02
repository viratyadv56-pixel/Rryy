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
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  Product,
  ProductReview,
  ReviewStatus,
  SavedAddress,
  StoreConfig,
} from '../types/zevrn';

// API requests target the Render service in production, and remain same-origin locally.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

// Auth tokens live strictly in JS memory (never localStorage/sessionStorage).
let customerBearerToken: string | null = null;
let adminBearerToken: string | null = null;
let firebaseAdminToken: string | null = null;

export function setCustomerBearerToken(token: string | null) {
  customerBearerToken = token;
}

export function setAdminBearerToken(token: string | null) {
  adminBearerToken = token;
}

export function setFirebaseAdminIdToken(token: string | null) {
  firebaseAdminToken = token;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit & { authMode?: 'customer' | 'admin' } = {}
): Promise<T> {
  const { authMode, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (authMode === 'customer' && customerBearerToken) {
    reqHeaders.set('Authorization', `Bearer ${customerBearerToken}`);
  }
  if (authMode === 'admin') {
    if (adminBearerToken) reqHeaders.set('Authorization', `Bearer ${adminBearerToken}`);
    if (firebaseAdminToken) reqHeaders.set('X-Firebase-Token', firebaseAdminToken);
  }

  const apiUrl = url.startsWith('/api/') ? `${API_BASE_URL}${url}` : url;
  const res = await fetch(apiUrl, {
    credentials: 'include',
    headers: reqHeaders,
    ...rest,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// ================= STOREFRONT & ORDERS =================

export function fetchApiStorefront() {
  return apiFetch<{
    products: Product[];
    reviews: ProductReview[];
    storeConfig: StoreConfig;
  }>('/api/storefront');
}

export function validateApiCoupon(code: string, subtotal: number) {
  return apiFetch<{ coupon: Coupon; discount: number }>('/api/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ code, subtotal }),
  });
}

export function submitApiNewsletter(email: string) {
  return apiFetch<{ ok: boolean }>('/api/newsletter', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function submitApiContact(payload: {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}) {
  return apiFetch<{ submission: ContactSubmission }>('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitApiReview(payload: {
  productId: string;
  authorName: string;
  city?: string;
  rating: number;
  comment: string;
}) {
  return apiFetch<{ review: ProductReview }>('/api/reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createApiCodOrder(payload: {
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
}) {
  return apiFetch<{
    order: OrderRecord;
    adminNotificationStatus?: string;
    adminNotifiedNumberMasked?: string;
  }>('/api/orders', {
    method: 'POST',
    authMode: 'customer',
    body: JSON.stringify(payload),
  });
}

export function lookupApiOrderTracking(query: string) {
  return apiFetch<{ results: OrderTrackingRecord[] }>('/api/orders/lookup', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

// ================= CUSTOMER AUTH & ACCOUNT =================

export function apiRegisterCustomer(payload: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}) {
  return apiFetch<{ customer: CustomerAccount; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiLoginCustomer(payload: {
  identifier: string;
  password: string;
  rememberMe: boolean;
}) {
  return apiFetch<{ customer: CustomerAccount; cart: CartItem[]; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiLogoutCustomer() {
  return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST', authMode: 'customer' });
}

export function apiGetCustomerMe() {
  return apiFetch<{ customer: CustomerAccount | null; cart: CartItem[]; token?: string }>(
    '/api/auth/me',
    { authMode: 'customer' }
  );
}

export function apiForgotPassword(email: string) {
  return apiFetch<{ ok: boolean; message: string; demoVerificationCode?: string }>(
    '/api/auth/forgot-password',
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    }
  );
}

export function apiResetPassword(payload: { email: string; code: string; newPassword: string }) {
  return apiFetch<{ ok: boolean }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiUpdateCustomerProfile(payload: { fullName: string; phone: string }) {
  return apiFetch<{ customer: CustomerAccount }>('/api/account/profile', {
    method: 'PUT',
    authMode: 'customer',
    body: JSON.stringify(payload),
  });
}

export function apiUpdateCustomerAddresses(payload: {
  action: 'save' | 'delete';
  address?: Omit<SavedAddress, 'id'> & { id?: string };
  addressId?: string;
}) {
  return apiFetch<{ customer: CustomerAccount }>('/api/account/addresses', {
    method: 'PUT',
    authMode: 'customer',
    body: JSON.stringify(payload),
  });
}

export function apiChangeCustomerPassword(payload: {
  currentPassword: string;
  newPassword: string;
}) {
  return apiFetch<{ ok: boolean }>('/api/account/password', {
    method: 'PUT',
    authMode: 'customer',
    body: JSON.stringify(payload),
  });
}

export function apiFetchCustomerOrders() {
  return apiFetch<{ orders: OrderRecord[] }>('/api/account/orders', { authMode: 'customer' });
}

export function apiCancelCustomerOrder(orderId: string) {
  return apiFetch<{ order: OrderRecord }>(`/api/account/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    authMode: 'customer',
  });
}

export function apiSyncCustomerCart(items: CartItem[]) {
  return apiFetch<{ cart: CartItem[] }>('/api/account/cart', {
    method: 'PUT',
    authMode: 'customer',
    body: JSON.stringify({ items }),
  });
}

// ================= ADMIN API =================

export function apiGetAdminAuthStatus() {
  return apiFetch<{
    configured: boolean;
    canClaimFirstRun: boolean;
    managedByEnv: boolean;
    adminEmailHint: string | null;
    authenticated: boolean;
    email: string | null;
    authMethod: 'passcode' | 'firebase' | null;
  }>('/api/admin/auth/status', { authMode: 'admin' });
}

export function apiClaimFirstRunAdmin(email: string, passcode: string) {
  return apiFetch<{
    authenticated: boolean;
    email: string;
    token: string;
    authMethod: 'passcode' | 'firebase';
  }>('/api/admin/auth/claim', {
    method: 'POST',
    body: JSON.stringify({ email, passcode }),
  });
}

export function apiAdminLogin(payload: {
  email?: string;
  passcode?: string;
  firebaseIdToken?: string;
}) {
  return apiFetch<{
    authenticated: boolean;
    email: string;
    token: string;
    authMethod: 'passcode' | 'firebase';
  }>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiChangeAdminPassword(payload: {
  currentPasscode?: string;
  newPasscode: string;
  email?: string;
}) {
  return apiFetch<{
    ok: boolean;
    email: string;
    token: string;
    authMethod: 'passcode' | 'firebase';
  }>('/api/admin/auth/password', {
    method: 'PUT',
    authMode: 'admin',
    body: JSON.stringify(payload),
  });
}

export function apiAdminLogout() {
  return apiFetch<{ ok: boolean }>('/api/admin/auth/logout', {
    method: 'POST',
    authMode: 'admin',
  });
}

export interface AdminDashboardPayload {
  products: Product[];
  orders: OrderRecord[];
  coupons: Coupon[];
  reviews: ProductReview[];
  contactMessages: ContactSubmission[];
  inventoryLogs: InventoryMovement[];
  aiLogs: AiActivityLog[];
  orderNotifications?: AdminOrderNotification[];
  storeConfig: StoreConfig;
  customers: CustomerAccount[];
  customerNotes: Record<string, CustomerNote>;
  subscribersCount: number;
}

export function apiFetchAdminDashboard() {
  return apiFetch<AdminDashboardPayload>('/api/admin/dashboard', { authMode: 'admin' });
}

export function apiAdminGetNotifications() {
  return apiFetch<{ orderNotifications: AdminOrderNotification[] }>('/api/admin/notifications', {
    authMode: 'admin',
  });
}

export function apiAdminAckNotification(id: string) {
  return apiFetch<{ notification: AdminOrderNotification }>(
    `/api/admin/notifications/${encodeURIComponent(id)}/ack`,
    {
      method: 'POST',
      authMode: 'admin',
    }
  );
}

export function apiAdminSendTestOrderAlert() {
  return apiFetch<{ notification: AdminOrderNotification }>('/api/admin/notifications/test', {
    method: 'POST',
    authMode: 'admin',
  });
}

export function apiAdminUploadImage(filename: string, dataUrl: string) {
  return apiFetch<{ url: string }>('/api/admin/upload', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify({ filename, dataUrl }),
  });
}

export function apiAdminSaveProduct(product: Product) {
  return apiFetch<{ product: Product }>('/api/admin/products', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify(product),
  });
}

export function apiAdminDeleteProduct(productId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    authMode: 'admin',
  });
}

export function apiAdminAdjustInventory(payload: {
  productId: string;
  size: string;
  delta: number;
  reason: string;
}) {
  return apiFetch<{ product: Product }>('/api/admin/inventory/adjust', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify(payload),
  });
}

export function apiAdminUpdateOrder(
  orderId: string,
  updates: {
    status?: OrderStatus;
    codStatus?: CodStatus;
    codConfirmed?: boolean;
    trackingNumber?: string;
    courier?: string;
  }
) {
  return apiFetch<{ order: OrderRecord }>(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'PUT',
    authMode: 'admin',
    body: JSON.stringify(updates),
  });
}

export function apiAdminSaveCoupon(coupon: Coupon) {
  return apiFetch<{ coupon: Coupon }>('/api/admin/coupons', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify(coupon),
  });
}

export function apiAdminDeleteCoupon(code: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    authMode: 'admin',
  });
}

export function apiAdminUpdateReview(id: string, status: ReviewStatus, featured?: boolean) {
  return apiFetch<{ review: ProductReview }>(`/api/admin/reviews/${encodeURIComponent(id)}`, {
    method: 'PUT',
    authMode: 'admin',
    body: JSON.stringify({ status, featured }),
  });
}

export function apiAdminDeleteReview(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/reviews/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    authMode: 'admin',
  });
}

export function apiAdminUpdateContactStatus(
  id: string,
  status: 'new' | 'replied' | 'resolved'
) {
  return apiFetch<{ submission: ContactSubmission }>(`/api/admin/contact/${encodeURIComponent(id)}`, {
    method: 'PUT',
    authMode: 'admin',
    body: JSON.stringify({ status }),
  });
}

export function apiAdminSaveCustomerNote(note: CustomerNote) {
  return apiFetch<{ note: CustomerNote }>(
    `/api/admin/customer-notes/${encodeURIComponent(note.phoneHash)}`,
    {
      method: 'PUT',
      authMode: 'admin',
      body: JSON.stringify(note),
    }
  );
}

export function apiAdminSaveConfig(config: StoreConfig) {
  return apiFetch<{ storeConfig: StoreConfig }>('/api/admin/config', {
    method: 'PUT',
    authMode: 'admin',
    body: JSON.stringify(config),
  });
}

export function apiAiChat(prompt: string, mode: 'assistant' | 'insights' = 'assistant') {
  return apiFetch<{ reply: string; log: AiActivityLog }>('/api/ai/chat', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify({ prompt, mode }),
  });
}

export function apiAiDescribeProduct(payload: {
  name: string;
  fabric: string;
  fit: string;
  color: string;
  style: string;
}) {
  return apiFetch<{
    description: string;
    material: string;
    specifications: string[];
    seoTitle: string;
    seoDescription: string;
    log: AiActivityLog;
  }>('/api/ai/describe', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify(payload),
  });
}

export function apiAiMarketingCopy(payload: {
  campaignGoal: string;
  productFocus: string;
  channel: string;
  offerCode?: string;
}) {
  return apiFetch<{
    headline: string;
    instagramCaption: string;
    launchAnnouncement: string;
    emailSubject: string;
    emailBody: string;
    log: AiActivityLog;
  }>('/api/ai/marketing', {
    method: 'POST',
    authMode: 'admin',
    body: JSON.stringify(payload),
  });
}
