import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_STORE_CONFIG,
  SAMPLE_DEMO_ORDERS,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from '../data/seedData';
import type {
  CodStatus,
  Coupon,
  CustomerNote,
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  Product,
  ProductReview,
  StoreConfig,
} from '../types/zevrn';
import {
  getCustomerInitials,
  hashPhoneSha256,
  hashValueSha256,
  normalizePhone,
} from '../utils/commerce';
import {
  createApiCodOrder,
  fetchApiStorefront,
  lookupApiOrderTracking,
  submitApiNewsletter,
  submitApiReview,
  validateApiCoupon,
} from './apiClient';

const LOCAL_ORDERS_KEY = 'zevrn_local_orders_v1';
const LOCAL_REVIEWS_KEY = 'zevrn_local_reviews_v1';
const LOCAL_SUBSCRIBERS_KEY = 'zevrn_local_subscribers_v1';

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function tsToIso(val: unknown): string {
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function loadStorefrontData(): Promise<{
  products: Product[];
  reviews: ProductReview[];
  storeConfig: StoreConfig;
  isSeedFallback: boolean;
}> {
  try {
    const apiData = await fetchApiStorefront();
    if (apiData.products.length > 0) {
      return {
        products: apiData.products,
        reviews: apiData.reviews,
        storeConfig: { ...DEFAULT_STORE_CONFIG, ...apiData.storeConfig },
        isSeedFallback: false,
      };
    }
  } catch {
    // Fall back to Firestore/seed if API unavailable
  }

  const localReviews = readLocalJson<ProductReview[]>(LOCAL_REVIEWS_KEY, []);
  try {
    const [productsSnap, reviewsSnap, configSnap] = await Promise.all([
      getDocs(collection(db, 'products')),
      getDocs(query(collection(db, 'reviews'), orderBy('createdAt', 'desc'))),
      getDoc(doc(db, 'storeConfig', 'main')),
    ]);

    const fsProducts: Product[] = productsSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Product),
        id: d.id,
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    });

    const fsReviews: ProductReview[] = reviewsSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as ProductReview),
        id: d.id,
        createdAt: tsToIso(data.createdAt),
      };
    });

    const storeConfig: StoreConfig = configSnap.exists()
      ? {
          ...DEFAULT_STORE_CONFIG,
          ...(configSnap.data() as StoreConfig),
          updatedAt: tsToIso(configSnap.data().updatedAt),
        }
      : DEFAULT_STORE_CONFIG;

    const products = fsProducts.length > 0 ? fsProducts : SEED_PRODUCTS;
    const mergedReviews =
      fsReviews.length > 0
        ? [...localReviews.filter((lr) => !fsReviews.some((fr) => fr.id === lr.id)), ...fsReviews]
        : [...localReviews, ...SEED_REVIEWS];

    return {
      products,
      reviews: mergedReviews,
      storeConfig,
      isSeedFallback: fsProducts.length === 0,
    };
  } catch {
    return {
      products: SEED_PRODUCTS,
      reviews: [...localReviews, ...SEED_REVIEWS],
      storeConfig: DEFAULT_STORE_CONFIG,
      isSeedFallback: true,
    };
  }
}

export async function lookupCoupon(codeRaw: string, subtotal = 0): Promise<Coupon | null> {
  const code = codeRaw.trim().toUpperCase();
  if (!code || !/^[A-Z0-9_-]{3,24}$/.test(code)) return null;
  try {
    const res = await validateApiCoupon(code, subtotal);
    return res.coupon;
  } catch {
    // Fall back to Firestore if API returned 404/network
  }
  try {
    const snap = await getDoc(doc(db, 'coupons', code));
    if (snap.exists()) {
      const data = snap.data() as Coupon;
      return data.active ? data : null;
    }
  } catch {
    // fall back to seed coupons if not seeded
  }
  const seed = SEED_COUPONS.find((c) => c.code === code && c.active);
  return seed ?? null;
}

export async function subscribeNewsletter(emailRaw: string): Promise<void> {
  const cleanEmail = emailRaw.trim().toLowerCase();
  const existing = readLocalJson<string[]>(LOCAL_SUBSCRIBERS_KEY, []);
  if (!existing.includes(cleanEmail)) {
    writeLocalJson(LOCAL_SUBSCRIBERS_KEY, [cleanEmail, ...existing]);
  }
  try {
    await submitApiNewsletter(cleanEmail);
  } catch {
    // non-fatal
  }
  try {
    const emailHash = await hashValueSha256('zevrn_sub', cleanEmail);
    await setDoc(doc(db, 'subscribers', emailHash), {
      emailHash,
      email: cleanEmail.slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Saved locally/API even if offline/quota
  }
}

export async function createCodOrder(
  order: Omit<OrderRecord, 'createdAt' | 'updatedAt'>
): Promise<OrderRecord> {
  let finalOrder: OrderRecord;

  // Primary: server-authoritative atomic COD order creation (validates & decrements stock)
  try {
    const apiRes = await createApiCodOrder({
      customerName: order.customerName,
      email: order.email,
      phone: order.phone,
      houseNo: order.houseNo,
      street: order.street,
      landmark: order.landmark,
      address: order.address,
      city: order.city,
      state: order.state,
      pincode: order.pincode,
      items: order.items.map((i) => ({
        productId: i.productId,
        size: i.size,
        color: i.color,
        quantity: i.quantity,
      })),
      couponCode: order.couponCode,
      referralCode: order.referralCode,
      codConfirmationMethod: order.codConfirmationMethod,
    });
    finalOrder = apiRes.order;
  } catch (apiErr) {
    // Re-throw genuine auth, stock, or validation errors from API
    if (
      apiErr instanceof Error &&
      (apiErr.message.toLowerCase().includes('sign in') ||
        apiErr.message.includes('Customer session') ||
        apiErr.message.includes('stock') ||
        apiErr.message.includes('Insufficient') ||
        apiErr.message.includes('unavailable') ||
        apiErr.message.includes('valid'))
    ) {
      throw apiErr;
    }
    const nowIso = new Date().toISOString();
    finalOrder = {
      ...order,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  const existingLocal = readLocalJson<OrderRecord[]>(LOCAL_ORDERS_KEY, []);
  writeLocalJson(LOCAL_ORDERS_KEY, [finalOrder, ...existingLocal]);

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', finalOrder.orderId);
    const trackingRef = doc(db, 'orderTracking', finalOrder.orderId);
    const phoneRef = doc(db, 'phoneTrackings', finalOrder.phoneHash);

    const orderPayload: Record<string, unknown> = {
      orderId: finalOrder.orderId,
      customerName: finalOrder.customerName.trim().slice(0, 100),
      phone: normalizePhone(finalOrder.phone),
      phoneHash: finalOrder.phoneHash,
      address: finalOrder.address.trim().slice(0, 300),
      city: finalOrder.city.trim().slice(0, 80),
      pincode: finalOrder.pincode.trim().slice(0, 6),
      items: finalOrder.items.slice(0, 25),
      subtotal: finalOrder.subtotal,
      discount: finalOrder.discount,
      shippingFee: finalOrder.shippingFee,
      total: finalOrder.total,
      paymentMethod: 'COD',
      codStatus: 'pending',
      codConfirmationMethod: finalOrder.codConfirmationMethod,
      codConfirmed: finalOrder.codConfirmed,
      status: 'placed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (finalOrder.couponCode) orderPayload.couponCode = finalOrder.couponCode;
    if (finalOrder.referralCode) orderPayload.referralCode = finalOrder.referralCode;

    const itemCount = finalOrder.items.reduce((acc, it) => acc + it.quantity, 0);
    const trackingPayload = {
      orderId: finalOrder.orderId,
      customerInitials: getCustomerInitials(finalOrder.customerName),
      city: finalOrder.city.trim().slice(0, 80),
      status: 'placed',
      codStatus: 'pending',
      codConfirmed: finalOrder.codConfirmed,
      itemCount,
      total: finalOrder.total,
      itemsSummary: finalOrder.items.slice(0, 25).map((i) => `${i.name} (${i.size}) x${i.quantity}`),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    let existingOrderIds: string[] = [];
    try {
      const phoneSnap = await getDoc(phoneRef);
      if (phoneSnap.exists()) {
        const data = phoneSnap.data();
        if (Array.isArray(data.orderIds)) {
          existingOrderIds = data.orderIds.filter((x): x is string => typeof x === 'string');
        }
      }
    } catch {
      existingOrderIds = [];
    }

    const nextOrderIds = Array.from(new Set([...existingOrderIds, finalOrder.orderId])).slice(-25);
    const phonePayload = {
      phoneHash: finalOrder.phoneHash,
      orderIds: nextOrderIds,
      lastOrderId: finalOrder.orderId,
      updatedAt: serverTimestamp(),
    };

    batch.set(orderRef, orderPayload);
    batch.set(trackingRef, trackingPayload);
    batch.set(phoneRef, phonePayload);
    await batch.commit();
  } catch (error) {
    console.warn('Firestore order sync note:', error instanceof Error ? error.message : String(error));
  }

  return finalOrder;
}

export async function lookupOrderTracking(queryInput: string): Promise<OrderTrackingRecord[]> {
  const trimmed = queryInput.trim();
  if (!trimmed) return [];

  try {
    const apiRes = await lookupApiOrderTracking(trimmed);
    if (apiRes.results.length > 0) {
      return apiRes.results;
    }
  } catch {
    // Fall back to Firestore + local
  }

  const localOrders = readLocalJson<OrderRecord[]>(LOCAL_ORDERS_KEY, []);
  const allFallbackOrders = [...localOrders, ...SAMPLE_DEMO_ORDERS];

  const toTracking = (o: OrderRecord): OrderTrackingRecord => ({
    orderId: o.orderId,
    customerInitials: getCustomerInitials(o.customerName),
    city: o.city,
    status: o.status,
    codStatus: o.codStatus,
    codConfirmed: o.codConfirmed,
    itemCount: o.items.reduce((acc, i) => acc + i.quantity, 0),
    total: o.total,
    itemsSummary: o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`),
    trackingNumber: o.trackingNumber,
    courier: o.courier,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  });

  if (/^ZEV-[A-Za-z0-9_-]+$/i.test(trimmed)) {
    const cleanId = trimmed.toUpperCase();
    try {
      const snap = await getDoc(doc(db, 'orderTracking', cleanId));
      if (snap.exists()) {
        const data = snap.data();
        return [
          {
            ...(data as OrderTrackingRecord),
            orderId: snap.id,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          },
        ];
      }
    } catch {
      // fall through
    }
    const found = allFallbackOrders.find((o) => o.orderId.toUpperCase() === cleanId);
    return found ? [toTracking(found)] : [];
  }

  const normalized = normalizePhone(trimmed);
  if (normalized.length < 10) return [];
  const phoneHash = await hashPhoneSha256(normalized);

  const results: OrderTrackingRecord[] = [];
  try {
    const phoneSnap = await getDoc(doc(db, 'phoneTrackings', phoneHash));
    if (phoneSnap.exists()) {
      const orderIds = (phoneSnap.data().orderIds as string[]) || [];
      const docs = await Promise.all(orderIds.map((id) => getDoc(doc(db, 'orderTracking', id))));
      for (const d of docs) {
        if (d.exists()) {
          const data = d.data();
          results.push({
            ...(data as OrderTrackingRecord),
            orderId: d.id,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          });
        }
      }
    }
  } catch {
    // ignore
  }

  const localMatches = allFallbackOrders
    .filter((o) => normalizePhone(o.phone) === normalized)
    .map(toTracking);

  for (const m of localMatches) {
    if (!results.some((r) => r.orderId === m.orderId)) {
      results.push(m);
    }
  }

  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createProductReview(
  review: Omit<ProductReview, 'id' | 'createdAt'>
): Promise<ProductReview> {
  try {
    const res = await submitApiReview({
      productId: review.productId,
      authorName: review.authorName,
      city: review.city,
      rating: review.rating,
      comment: review.comment,
    });
    return res.review;
  } catch {
    // Fall back to Firestore/local
  }

  const id = `rev-${Date.now()}`;
  const fullReview: ProductReview = {
    ...review,
    id,
    status: 'approved',
    createdAt: new Date().toISOString(),
  };

  const existingLocal = readLocalJson<ProductReview[]>(LOCAL_REVIEWS_KEY, []);
  writeLocalJson(LOCAL_REVIEWS_KEY, [fullReview, ...existingLocal]);

  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      productId: review.productId,
      authorName: review.authorName.trim().slice(0, 60),
      city: (review.city || 'India').trim().slice(0, 60),
      rating: Math.max(1, Math.min(5, Math.round(review.rating))),
      comment: review.comment.trim().slice(0, 600),
      verifiedPurchase: Boolean(review.verifiedPurchase),
      ...(review.orderRef ? { orderRef: review.orderRef.trim().slice(0, 40) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Local review already stored
  }

  return fullReview;
}

// ================= FIRESTORE ADMIN HELPERS (Kept for Firebase sync) =================

function buildProductPayload(product: Product): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: product.id,
    slug: product.slug,
    name: product.name.trim().slice(0, 120),
    category: product.category,
    price: Number(product.price),
    discountPercent: Number(product.discountPercent || 0),
    description: product.description.trim().slice(0, 2000),
    fabricAndCare: (product.fabricAndCare || 'Dry clean recommended.').trim().slice(0, 400),
    images: product.images.slice(0, 6),
    sizes: product.sizes.slice(0, 10),
    unavailableSizes: (product.unavailableSizes || []).slice(0, 10),
    colors: product.colors.slice(0, 6),
    stock: Number(product.stock),
    trending: Boolean(product.trending),
    featured: Boolean(product.featured),
    bestSeller: Boolean(product.bestSeller),
    newArrival: Boolean(product.newArrival),
    rackOrder: Number(product.rackOrder ?? 99),
    completeTheLookIds: (product.completeTheLookIds || []).slice(0, 4),
    ratingAvg: Number(product.ratingAvg ?? 4.8),
    reviewCount: Number(product.reviewCount ?? 12),
    viewerSeed: Number(product.viewerSeed ?? 10),
    updatedAt: serverTimestamp(),
  };
  if (product.compareAtPrice && product.compareAtPrice > 0) {
    payload.compareAtPrice = Number(product.compareAtPrice);
  }
  if (product.frontImage) payload.frontImage = product.frontImage;
  if (product.backImage) payload.backImage = product.backImage;
  if (product.rackImage) payload.rackImage = product.rackImage;
  if (product.colorImages && Object.keys(product.colorImages).length > 0) {
    payload.colorImages = product.colorImages;
  }
  return payload;
}

export async function seedFirestoreCatalog(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const p of SEED_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), {
        ...buildProductPayload(p),
        createdAt: serverTimestamp(),
      });
    }
    for (const r of SEED_REVIEWS) {
      batch.set(doc(db, 'reviews', r.id), {
        id: r.id,
        productId: r.productId,
        authorName: r.authorName,
        city: r.city || 'India',
        rating: r.rating,
        comment: r.comment,
        verifiedPurchase: r.verifiedPurchase,
        createdAt: serverTimestamp(),
      });
    }
    for (const c of SEED_COUPONS) {
      batch.set(doc(db, 'coupons', c.code), {
        code: c.code,
        discountType: c.discountType,
        value: c.value,
        minOrder: c.minOrder,
        active: c.active,
        usageCount: c.usageCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'storeConfig', 'main'), {
      announcementText: DEFAULT_STORE_CONFIG.announcementText,
      heroTitle: DEFAULT_STORE_CONFIG.heroTitle,
      heroSubtitle: DEFAULT_STORE_CONFIG.heroSubtitle,
      saleBannerTitle: DEFAULT_STORE_CONFIG.saleBannerTitle,
      saleEndsAtIso: DEFAULT_STORE_CONFIG.saleEndsAtIso,
      freeShippingThreshold: DEFAULT_STORE_CONFIG.freeShippingThreshold,
      shippingFee: DEFAULT_STORE_CONFIG.shippingFee,
      showHangingRack: true,
      showNewArrivals: true,
      showBestSellers: true,
      showFeaturedEditorial: true,
      showBrandStory: true,
      showNewsletter: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/seed');
  }
}

export async function fetchAdminAllData(): Promise<{
  orders: OrderRecord[];
  coupons: Coupon[];
  customerNotes: Record<string, CustomerNote>;
}> {
  const localOrders = readLocalJson<OrderRecord[]>(LOCAL_ORDERS_KEY, []);
  try {
    const [ordersSnap, couponsSnap, notesSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'))),
      getDocs(collection(db, 'coupons')),
      getDocs(collection(db, 'customerNotes')),
    ]);

    const fsOrders: OrderRecord[] = ordersSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as OrderRecord),
        orderId: d.id,
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    });

    const coupons: Coupon[] = couponsSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Coupon),
        code: d.id,
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    });

    const customerNotes: Record<string, CustomerNote> = {};
    for (const d of notesSnap.docs) {
      const data = d.data();
      customerNotes[d.id] = {
        ...(data as CustomerNote),
        phoneHash: d.id,
        updatedAt: tsToIso(data.updatedAt),
      };
    }

    const mergedOrders = [
      ...fsOrders,
      ...localOrders.filter((lo) => !fsOrders.some((fo) => fo.orderId === lo.orderId)),
      ...SAMPLE_DEMO_ORDERS.filter(
        (so) =>
          !fsOrders.some((fo) => fo.orderId === so.orderId) &&
          !localOrders.some((lo) => lo.orderId === so.orderId)
      ),
    ];

    return {
      orders: mergedOrders,
      coupons: coupons.length > 0 ? coupons : SEED_COUPONS,
      customerNotes,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function adminUpsertProduct(product: Product, isNew: boolean): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const ref = doc(db, 'products', product.id);
    const payload = buildProductPayload(product);

    if (isNew) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, payload);
      } else {
        payload.createdAt = serverTimestamp();
        await setDoc(ref, payload);
      }
    }
  } catch {
    // Non-blocking when using server API store
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch {
    // Non-blocking
  }
}

export async function adminUpdateOrder(
  orderId: string,
  updates: { status: OrderStatus; codStatus: CodStatus; codConfirmed: boolean }
): Promise<void> {
  const localOrders = readLocalJson<OrderRecord[]>(LOCAL_ORDERS_KEY, []);
  const updatedLocal = localOrders.map((o) =>
    o.orderId === orderId ? { ...o, ...updates, updatedAt: new Date().toISOString() } : o
  );
  writeLocalJson(LOCAL_ORDERS_KEY, updatedLocal);

  try {
    const orderSnap = await getDoc(doc(db, 'orders', orderId));
    if (!orderSnap.exists()) return;
    const batch = writeBatch(db);
    const fsStatus = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'].includes(
      updates.status
    )
      ? updates.status
      : 'confirmed';
    batch.update(doc(db, 'orders', orderId), {
      status: fsStatus,
      codStatus: updates.codStatus,
      codConfirmed: updates.codConfirmed,
      updatedAt: serverTimestamp(),
    });
    const trackingSnap = await getDoc(doc(db, 'orderTracking', orderId));
    if (trackingSnap.exists()) {
      batch.update(doc(db, 'orderTracking', orderId), {
        status: fsStatus,
        codStatus: updates.codStatus,
        codConfirmed: updates.codConfirmed,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch {
    // Non-blocking
  }
}

export async function adminSaveCoupon(coupon: Coupon): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  try {
    const ref = doc(db, 'coupons', code);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        discountType: coupon.discountType,
        value: Number(coupon.value),
        minOrder: Number(coupon.minOrder),
        active: Boolean(coupon.active),
        usageCount: Number(coupon.usageCount ?? 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        code,
        discountType: coupon.discountType,
        value: Number(coupon.value),
        minOrder: Number(coupon.minOrder),
        active: Boolean(coupon.active),
        usageCount: Number(coupon.usageCount ?? 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking
  }
}

export async function adminDeleteCoupon(code: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch {
    // Non-blocking
  }
}

export async function adminSaveStoreConfig(config: StoreConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'storeConfig', 'main'), {
      announcementText: config.announcementText.trim().slice(0, 160),
      heroTitle: config.heroTitle.trim().slice(0, 100),
      heroSubtitle: config.heroSubtitle.trim().slice(0, 240),
      saleBannerTitle: config.saleBannerTitle.trim().slice(0, 120),
      saleEndsAtIso: config.saleEndsAtIso,
      freeShippingThreshold: Number(config.freeShippingThreshold),
      shippingFee: Number(config.shippingFee),
      showHangingRack: config.showHangingRack ?? true,
      showNewArrivals: config.showNewArrivals ?? true,
      showBestSellers: config.showBestSellers ?? true,
      showFeaturedEditorial: config.showFeaturedEditorial ?? true,
      showBrandStory: config.showBrandStory ?? true,
      showNewsletter: config.showNewsletter ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}

export async function adminSaveCustomerNote(note: CustomerNote): Promise<void> {
  try {
    await setDoc(doc(db, 'customerNotes', note.phoneHash), {
      phoneHash: note.phoneHash,
      tags: note.tags.slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
      notes: note.notes.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}
