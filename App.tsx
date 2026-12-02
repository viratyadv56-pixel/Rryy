import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  Instagram,
  Mail,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { AuthProvider, useCustomerAuth } from './context/AuthContext';
import { DEFAULT_STORE_CONFIG, SEED_PRODUCTS, SEED_REVIEWS } from './data/seedData';
import { testConnection } from './firebase';
import { apiSyncCustomerCart } from './services/apiClient';
import {
  createProductReview,
  loadStorefrontData,
  lookupCoupon,
  subscribeNewsletter,
} from './services/firestoreService';
import type {
  CartItem,
  Coupon,
  OrderRecord,
  Product,
  ProductCategory,
  ProductReview,
  StoreConfig,
} from './types/zevrn';
import { filterAndSortProducts, formatINR, getColorHex, isSizeAvailable } from './utils/commerce';
import { AdminView } from './components/AdminView';
import { CartDrawer } from './components/CartDrawer';
import { OrderConfirmationView } from './components/CheckoutView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExitIntentModal } from './components/ExitIntentModal';
import { Footer } from './components/Footer';
import { HangingClothesRack } from './components/HangingClothesRack';
import { Header, type AppRoute } from './components/Header';
import { HeroSlider } from './components/HeroSlider';
import { OfferCountdownStrip } from './components/OfferCountdownStrip';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { QuickViewModal } from './components/QuickViewModal';
import { SizeGuideModal } from './components/SizeGuideModal';
import { TrackOrderView } from './components/TrackOrderView';
import { WishlistDrawer } from './components/WishlistDrawer';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { RegisterPage, SignInPage } from './pages/AuthPages';
import { CartPage } from './pages/CartPage';
import {
  CheckoutPage,
  PaymentPage,
  type CheckoutShippingDraft,
} from './pages/CheckoutAndPaymentPages';
import { ContactPage } from './pages/ContactPage';
import { PolicyPage, type PolicySlug } from './pages/PolicyPage';
import { ShopPage } from './pages/ShopPage';

const CART_STORAGE_KEY = 'zevrn_cart_v1';
const WISHLIST_STORAGE_KEY = 'zevrn_wishlist_v1';
const RECENT_STORAGE_KEY = 'zevrn_recent_v1';
const THEME_STORAGE_KEY = 'zevrn_theme_v1';
const LAST_ORDER_STORAGE_KEY = 'zevrn_last_confirmed_order_v1';

const POLICY_SLUGS: PolicySlug[] = [
  'faq',
  'shipping-policy',
  'return-policy',
  'privacy-policy',
  'terms',
];

function parseRouteFromPath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin') return { name: 'admin' };
  if (clean === '/shop') return { name: 'shop', category: 'all' };
  if (clean === '/about') return { name: 'about' };
  if (clean === '/contact') return { name: 'contact' };
  if (clean === '/signin') return { name: 'signin' };
  if (clean === '/register') return { name: 'register' };
  if (clean === '/cart') return { name: 'cart' };
  if (clean === '/checkout') return { name: 'checkout' };
  if (clean === '/payment') return { name: 'payment' };
  if (clean === '/track') return { name: 'track' };
  if (clean === '/account') return { name: 'account' };
  if (clean.startsWith('/order-confirmed/')) {
    return {
      name: 'confirmation',
      orderId: decodeURIComponent(clean.replace('/order-confirmed/', '')),
    };
  }
  if (clean.startsWith('/product/')) {
    return { name: 'product', slug: decodeURIComponent(clean.replace('/product/', '')) };
  }
  if (clean.startsWith('/policies/')) {
    const slug = clean.replace('/policies/', '') as PolicySlug;
    if (POLICY_SLUGS.includes(slug)) {
      return { name: 'policy', slug };
    }
    return { name: 'policy', slug: 'faq' };
  }
  return { name: 'home' };
}

function routeToPath(nextRoute: AppRoute): string {
  switch (nextRoute.name) {
    case 'shop':
      return '/shop';
    case 'product':
      return `/product/${encodeURIComponent(nextRoute.slug)}`;
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'signin':
      return '/signin';
    case 'register':
      return '/register';
    case 'cart':
      return '/cart';
    case 'checkout':
      return '/checkout';
    case 'payment':
      return '/payment';
    case 'confirmation':
      return `/order-confirmed/${encodeURIComponent(nextRoute.orderId)}`;
    case 'track':
      return '/track';
    case 'account':
      return '/account';
    case 'policy':
      return `/policies/${nextRoute.slug}`;
    case 'admin':
      return '/admin';
    case 'home':
    default:
      return '/';
  }
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readSessionStorage<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function mergeCartItems(localItems: CartItem[], serverItems: CartItem[]): CartItem[] {
  const merged = new Map<string, CartItem>();
  for (const item of [...serverItems, ...localItems]) {
    const key = `${item.productId}::${item.size}::${item.color}`;
    const existing = merged.get(key);
    if (existing) {
      merged.set(key, { ...existing, quantity: Math.max(existing.quantity, item.quantity) });
    } else {
      merged.set(key, item);
    }
  }
  return Array.from(merged.values());
}

function AppShell() {
  const { customer } = useCustomerAuth();

  const [route, setRoute] = useState<AppRoute>(() =>
    parseRouteFromPath(window.location.pathname)
  );
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = readStorage<string | null>(THEME_STORAGE_KEY, null);
    return saved === 'dark';
  });

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [reviews, setReviews] = useState<ProductReview[]>(SEED_REVIEWS);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_STORAGE_KEY, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorage<string[]>(WISHLIST_STORAGE_KEY, [])
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readStorage<string[]>(RECENT_STORAGE_KEY, [])
  );
  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);
  const [referralApplied, setReferralApplied] = useState(false);
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutShippingDraft | null>(null);
  const [postAuthRedirect, setPostAuthRedirect] = useState<'account' | 'checkout'>('account');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(() =>
    readSessionStorage<OrderRecord | null>(LAST_ORDER_STORAGE_KEY, null)
  );

  // Drawers & modals
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Home catalog filter controls
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [colorFilter, setColorFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState(20000);
  const [sortBy, setSortBy] = useState<
    'featured' | 'newest' | 'popular' | 'price-asc' | 'price-desc'
  >('featured');

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'done'>('idle');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const skipNextCartSyncRef = useRef(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(darkMode ? 'dark' : 'light'));
  }, [darkMode]);

  // Persist cart locally & sync to server when signed in
  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    if (!customer) return;
    if (skipNextCartSyncRef.current) {
      skipNextCartSyncRef.current = false;
      return;
    }
    void apiSyncCustomerCart(cart).catch(() => {});
  }, [cart, customer]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentlyViewedIds));
  }, [recentlyViewedIds]);

  const refreshStorefront = useCallback(async () => {
    const data = await loadStorefrontData();
    setProducts(data.products);
    setReviews(data.reviews);
    setStoreConfig(data.storeConfig);
  }, []);

  useEffect(() => {
    void testConnection();
    void refreshStorefront();
  }, [refreshStorefront]);

  // Handle browser back/forward
  useEffect(() => {
    const handlePop = () => {
      setRoute(parseRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const path = routeToPath(nextRoute);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openProduct = useCallback(
    (slug: string) => {
      const found = products.find((p) => p.slug === slug);
      if (found) {
        setRecentlyViewedIds((prev) =>
          [found.id, ...prev.filter((id) => id !== found.id)].slice(0, 6)
        );
      }
      navigate({ name: 'product', slug });
    },
    [products, navigate]
  );

  const addToCart = useCallback(
    (product: Product, size: string, color: string, quantity = 1) => {
      const qtyToAdd = Math.max(1, quantity);
      const imageForItem =
        product.colorImages?.[color] || product.frontImage || product.images[0];
      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (i) => i.productId === product.id && i.size === size && i.color === color
        );
        if (existingIdx >= 0) {
          return prev.map((item, idx) =>
            idx === existingIdx ? { ...item, quantity: item.quantity + qtyToAdd } : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price: product.price,
            image: imageForItem,
            category: product.category,
            size,
            color,
            quantity: qtyToAdd,
          },
        ];
      });
    },
    []
  );

  const updateCartQty = useCallback(
    (productId: string, size: string, color: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) =>
            item.productId === productId && item.size === size && item.color === color
              ? { ...item, quantity: item.quantity + delta }
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const removeCartItem = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size && item.color === color)
      )
    );
  }, []);

  const proceedToCheckoutWithAuth = useCallback(() => {
    const requireLogin = storeConfig.requireLoginForCheckout !== false;
    setCartOpen(false);
    if (requireLogin && !customer) {
      setPostAuthRedirect('checkout');
      navigate({ name: 'signin' });
      return;
    }
    navigate({ name: 'checkout' });
  }, [storeConfig.requireLoginForCheckout, customer, navigate]);

  const handleBuyNow = useCallback(
    (product: Product, size: string, color: string, quantity = 1) => {
      addToCart(product, size, color, quantity);
      proceedToCheckoutWithAuth();
    },
    [addToCart, proceedToCheckoutWithAuth]
  );

  const addBundleToCart = useCallback(
    (items: { product: Product; size: string; color: string }[]) => {
      for (const entry of items) {
        addToCart(entry.product, entry.size, entry.color, 1);
      }
      setCartOpen(true);
    },
    [addToCart]
  );

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
  }, []);

  const handleApplyCouponCode = useCallback(async (code: string) => {
    const coupon = await lookupCoupon(code);
    if (!coupon) {
      return { ok: false, message: `Coupon "${code}" is invalid or expired.` };
    }
    setActiveCoupon(coupon);
    return {
      ok: true,
      message: `Applied ${coupon.code} (${
        coupon.discountType === 'percent' ? `${coupon.value}% off` : `${formatINR(coupon.value)} off`
      }).`,
    };
  }, []);

  const handleOrderConfirmed = useCallback(
    (order: OrderRecord) => {
      setConfirmedOrder(order);
      try {
        sessionStorage.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(order));
      } catch {
        // Ignore storage errors
      }
      setCart([]);
      setActiveCoupon(null);
      setReferralApplied(false);
      setCheckoutDraft(null);
      void refreshStorefront();
      navigate({ name: 'confirmation', orderId: order.orderId });
    },
    [navigate, refreshStorefront]
  );

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.published === false) continue;
      for (const c of p.colors) set.add(c);
    }
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        query: searchQuery,
        category: categoryFilter,
        size: sizeFilter,
        color: colorFilter,
        maxPrice,
        sort: sortBy,
      }),
    [products, searchQuery, categoryFilter, sizeFilter, colorFilter, maxPrice, sortBy]
  );

  const newArrivals = useMemo(
    () => products.filter((p) => p.published !== false && p.newArrival).slice(0, 4),
    [products]
  );

  const bestSellers = useMemo(
    () => products.filter((p) => p.published !== false && (p.bestSeller || p.trending)).slice(0, 4),
    [products]
  );

  const featuredSpotlight = useMemo(
    () =>
      products.find((p) => p.published !== false && p.featured) ||
      products.find((p) => p.published !== false) ||
      products[0],
    [products]
  );

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const approvedReviews = useMemo(
    () => reviews.filter((r) => r.status !== 'rejected'),
    [reviews]
  );

  const totalBagCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const activeProduct =
    route.name === 'product'
      ? products.find((p) => p.slug === route.slug) || products[0]
      : null;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) return;
    setNewsletterStatus('submitting');
    await subscribeNewsletter(newsletterEmail);
    setNewsletterStatus('done');
    setNewsletterEmail('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F0] text-[#252A26] dark:bg-[#0E1813] dark:text-[#F8F6F0] transition-colors duration-200">
      <Header
        route={route}
        announcementText={
          storeConfig.announcementText ||
          'Free Shipping on Orders Above ₹2,999 · Cash on Delivery Only Across India'
        }
        showAnnouncementBar={storeConfig.showAnnouncementBar ?? true}
        announcementScrolling={storeConfig.announcementScrolling ?? false}
        cartCount={totalBagCount}
        wishlistCount={wishlistIds.length}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onFocusSearch={() => {
          if (route.name === 'home') {
            catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
            window.setTimeout(() => searchInputRef.current?.focus(), 100);
          } else {
            navigate({ name: 'shop', category: 'all' });
          }
        }}
      />

      {route.name === 'home' && (
        <main className="flex-1 zevrn-page-enter">
          {/* 1. Editorial Hero */}
          <HeroSlider
            storeConfig={storeConfig}
            onShopNow={(cat) => navigate({ name: 'shop', category: cat })}
          />

          {/* 1b. Infinite Marquee Scroller Ticker */}
          {(storeConfig.showScrollerTicker ?? true) && (
            <section
              aria-label="ZEVRN marquee ticker"
              className="bg-[#172820] text-[#F8F6F0] border-y border-white/12 py-2.5 overflow-hidden"
            >
              <div className="zevrn-marquee-wrap">
                <div
                  className={`zevrn-marquee-track animate-zevrn-marquee-${
                    storeConfig.scrollerSpeed || 'normal'
                  } text-[11px] sm:text-xs uppercase tracking-[0.22em] font-medium gap-10 pr-10`}
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <span key={idx} className="inline-flex items-center gap-6 shrink-0">
                      <span>
                        {storeConfig.scrollerText ||
                          'WEAR THE VIBE · DROP 04 LIVE · 500GSM HEAVYWEIGHT STREETWEAR · CASH ON DELIVERY INDIA'}
                      </span>
                      <span aria-hidden="true" className="text-[#B49A75]">
                        ◆
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 2. Interactive Hanging Clothes Rack */}
          {(storeConfig.showHangingRack ?? true) && (
            <HangingClothesRack
              products={products}
              kicker={storeConfig.rackKicker}
              heading={storeConfig.rackHeading}
              onOpenProduct={openProduct}
            />
          )}

          {/* 3. Limited Offer Countdown Strip */}
          <OfferCountdownStrip
            storeConfig={storeConfig}
            onApplyCode={(code) => {
              void handleApplyCouponCode(code);
            }}
          />

          {/* 4. New Arrivals */}
          {(storeConfig.showNewArrivals ?? true) && newArrivals.length > 0 && (
            <section
              id="new-arrivals"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12"
            >
              <div className="flex items-end justify-between gap-4 mb-7">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
                    {storeConfig.newArrivalsKicker || 'Drop 04 Arrivals'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                    {storeConfig.newArrivalsTitle || 'New Arrivals'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'shop', category: 'all', filter: 'new' })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172820] dark:text-[#E8E0D1] hover:text-[#B49A75] transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {newArrivals.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={toggleWishlist}
                    onQuickView={setQuickViewProduct}
                    onQuickAdd={(p, size, color) => addToCart(p, size, color, 1)}
                    onOpenProduct={openProduct}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 5. Best Sellers */}
          {(storeConfig.showBestSellers ?? true) && bestSellers.length > 0 && (
            <section
              id="best-sellers"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#D7D1C4] dark:border-[#2D4035]"
            >
              <div className="flex items-end justify-between gap-4 mb-7">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
                    {storeConfig.bestSellersKicker || 'Client Favourites'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                    {storeConfig.bestSellersTitle || 'Best Sellers'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'shop', category: 'all', filter: 'bestsellers' })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172820] dark:text-[#E8E0D1] hover:text-[#B49A75] transition-colors"
                >
                  <span>Shop Popular</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {bestSellers.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={toggleWishlist}
                    onQuickView={setQuickViewProduct}
                    onQuickAdd={(p, size, color) => addToCart(p, size, color, 1)}
                    onOpenProduct={openProduct}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 6. Shop by Collection + Interactive Archive */}
          {(storeConfig.showCollectionsBanner ?? true) && (
            <section
              id="collections"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 border-t border-[#D7D1C4] dark:border-[#2D4035]"
            >
              <div className="flex items-end justify-between mb-7">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
                    {storeConfig.collectionsKicker || 'Shop by Category'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                    {storeConfig.collectionsHeading || 'Streetwear Silhouettes'}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      name: 'shop',
                      category: storeConfig.collection1Category || 'streetwear',
                    })
                  }
                  className="group relative aspect-[16/10] overflow-hidden text-left bg-[#172820] border border-[#D7D1C4] dark:border-[#2D4035]"
                >
                  <img
                    src={
                      storeConfig.collection1Image ||
                      '/src/assets/images/product_heavyweight_hoodie_1796135807487.jpg'
                    }
                    alt={storeConfig.collection1Title || 'Hoodies & Fleece'}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#172820]/90 via-[#172820]/30 to-transparent" />
                  <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-[#E8E0D1] font-medium">
                        {storeConfig.collection1Kicker || '500gsm Heavyweight Cotton'}
                      </p>
                      <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                        {storeConfig.collection1Title || 'Hoodies & Fleece'}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8F6F0] group-hover:text-[#B49A75] transition-colors">
                      Explore <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      name: 'shop',
                      category: storeConfig.collection2Category || 'suits',
                    })
                  }
                  className="group relative aspect-[16/10] overflow-hidden text-left bg-[#172820] border border-[#D7D1C4] dark:border-[#2D4035]"
                >
                  <img
                    src={
                      storeConfig.collection2Image ||
                      '/src/assets/images/product_street_jacket_1796141397302.jpg'
                    }
                    alt={storeConfig.collection2Title || 'Outerwear & Cargos'}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#172820]/90 via-[#172820]/30 to-transparent" />
                  <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-[#E8E0D1] font-medium">
                        {storeConfig.collection2Kicker || 'Utility Cargo & Technical Shells'}
                      </p>
                      <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                        {storeConfig.collection2Title || 'Outerwear & Cargos'}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8F6F0] group-hover:text-[#B49A75] transition-colors">
                      Explore <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </button>
              </div>
            </section>
          )}

          <section
            id="catalog"
            ref={catalogSectionRef}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 pb-6 border-b border-[#D7D1C4] dark:border-[#2D4035]">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
                  Drop 04 Archive
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                  Curated Collection
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747C6D]" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    aria-label="Search garments"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search hoodies, cargos, outerwear..."
                    className="w-full pl-10 pr-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setWishlistOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 border border-[#172820] dark:border-[#A5AA91] bg-transparent text-[#172820] dark:text-[#F8F6F0] hover:bg-[#172820] hover:text-white transition-colors text-xs font-semibold"
                >
                  <Heart className="w-4 h-4" />
                  <span>Saved ({wishlistIds.length})</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-8">
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                {(
                  [
                    ['all', 'All Pieces'],
                    ['streetwear', 'Streetwear'],
                    ['suits', 'Outerwear & Utility'],
                    ['accessories', 'Accessories'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`px-4 py-2 border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === key
                        ? 'bg-[#172820] dark:bg-[#F8F6F0] text-[#FFFFFF] dark:text-[#172820] border-[#172820] dark:border-[#F8F6F0]'
                        : 'bg-[#FFFFFF] dark:bg-[#15231C] border-[#D7D1C4] dark:border-[#2D4035] text-[#252A26] dark:text-[#E8E0D1] hover:border-[#172820]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <div className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#747C6D]" />
                  <select
                    aria-label="Filter by size"
                    value={sizeFilter}
                    onChange={(e) => setSizeFilter(e.target.value)}
                    className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-xs font-medium"
                  >
                    <option value="all">All Sizes</option>
                    <option value="XS">Size XS</option>
                    <option value="S">Size S</option>
                    <option value="M">Size M</option>
                    <option value="L">Size L</option>
                    <option value="XL">Size XL</option>
                    <option value="XXL">Size XXL</option>
                  </select>
                </div>

                <select
                  aria-label="Filter by colour"
                  value={colorFilter}
                  onChange={(e) => setColorFilter(e.target.value)}
                  className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-xs font-medium"
                >
                  <option value="all">All Colours</option>
                  {availableColors.map((clr) => (
                    <option key={clr} value={clr}>
                      {clr}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C]">
                  <span className="text-[#747C6D] dark:text-[#A5AA91]">Under</span>
                  <span className="font-mono-num font-semibold text-[#172820] dark:text-[#F8F6F0]">
                    {formatINR(maxPrice)}
                  </span>
                  <input
                    type="range"
                    aria-label="Maximum price filter"
                    min={2000}
                    max={20000}
                    step={500}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-20 accent-[#172820] dark:accent-[#B49A75]"
                  />
                </div>

                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | 'featured'
                        | 'newest'
                        | 'popular'
                        | 'price-asc'
                        | 'price-desc'
                    )
                  }
                  className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-xs font-medium"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="newest">Sort: Newest</option>
                  <option value="popular">Sort: Popularity</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-16 text-center border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C]">
                <p className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0] mb-2">
                  No pieces match your filter
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setSizeFilter('all');
                    setColorFilter('all');
                    setMaxPrice(20000);
                  }}
                  className="mt-2 px-5 py-2.5 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={toggleWishlist}
                    onQuickView={setQuickViewProduct}
                    onQuickAdd={(p, size, color) => addToCart(p, size, color, 1)}
                    onOpenProduct={openProduct}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 7. Featured Product Spotlight */}
          {(storeConfig.showFeaturedEditorial ?? true) && featuredSpotlight && (
            <section
              id="featured-editorial"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#D7D1C4] dark:border-[#2D4035]"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] overflow-hidden shadow-[0_8px_28px_rgba(23,40,32,0.04)]">
                <div className="lg:col-span-6 aspect-[4/5] lg:aspect-auto lg:h-[520px] bg-[#E8E0D1] dark:bg-[#1D2E25]">
                  <img
                    src={featuredSpotlight.frontImage || featuredSpotlight.images[0]}
                    alt={featuredSpotlight.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="lg:col-span-6 p-6 sm:p-10 space-y-5">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">
                    {storeConfig.featuredSpotlightKicker || 'Featured Editorial Spotlight'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] leading-tight">
                    {featuredSpotlight.name}
                  </h2>
                  <p className="text-sm sm:text-base text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
                    {featuredSpotlight.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <span className="font-mono-num text-2xl font-bold text-[#172820] dark:text-[#F8F6F0]">
                      {formatINR(featuredSpotlight.price)}
                    </span>
                    <div className="flex items-center gap-2">
                      {featuredSpotlight.colors.map((clr) => (
                        <span
                          key={clr}
                          title={clr}
                          className="w-4 h-4 rounded-full border border-[#172820]/20"
                          style={{ backgroundColor: getColorHex(clr) }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => openProduct(featuredSpotlight.slug)}
                      className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors"
                    >
                      <span>Inspect Full Piece</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickViewProduct(featuredSpotlight)}
                      className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] border border-[#172820] dark:border-[#A5AA91] bg-transparent text-[#172820] dark:text-[#F8F6F0] text-sm font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                    >
                      <span>Quick Select</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 8. Brand Story */}
          {(storeConfig.showBrandStory ?? true) && (
            <section
              id="about"
              className="bg-[#FFFFFF] dark:bg-[#15231C] border-y border-[#D7D1C4] dark:border-[#2D4035] py-16"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 space-y-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
                    {storeConfig.brandStoryKicker || 'The ZEVRN Atelier'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] leading-tight">
                    {storeConfig.aboutHeadline || 'WEAR THE VIBE.'}
                  </h2>
                  <p className="text-sm sm:text-base text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
                    {storeConfig.aboutStory}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'about' })}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#172820] dark:text-[#E8E0D1] underline hover:text-[#B49A75]"
                  >
                    <span>Read Brand Story</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="lg:col-span-6 grid grid-cols-3 gap-4">
                  <div className="p-5 bg-[#E8E0D1]/45 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035]">
                    <p className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      {storeConfig.stat1Value || '280gsm'}
                    </p>
                    <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
                      {storeConfig.stat1Label || 'Heavy Boxy Jersey'}
                    </p>
                  </div>
                  <div className="p-5 bg-[#E8E0D1]/45 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035]">
                    <p className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      {storeConfig.stat2Value || '500gsm'}
                    </p>
                    <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
                      {storeConfig.stat2Label || 'Combed Boxy Fleece'}
                    </p>
                  </div>
                  <div className="p-5 bg-[#E8E0D1]/45 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035]">
                    <p className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      {storeConfig.stat3Value || '100%'}
                    </p>
                    <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
                      {storeConfig.stat3Label || 'COD Across India'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 9. Customer Reviews & Instagram @zevrn.in Lookbook */}
          {((storeConfig.showReviews ?? true) || (storeConfig.showLookbook ?? true)) && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {(storeConfig.showReviews ?? true) && (
                  <div
                    className={`${
                      (storeConfig.showLookbook ?? true) ? 'lg:col-span-7' : 'lg:col-span-12'
                    } space-y-4`}
                  >
                    <p className="text-xs uppercase tracking-[0.18em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
                      {storeConfig.reviewsKicker || 'Verified Clients'}
                    </p>
                    <h2 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      {storeConfig.reviewsHeading || 'Worn Across India'}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      {approvedReviews.slice(0, 4).map((rev) => (
                        <div
                          key={rev.id}
                          className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-2.5"
                        >
                          <div className="flex items-center gap-0.5 text-[#B49A75]">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                            ))}
                          </div>
                          <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
                            &ldquo;{rev.comment}&rdquo;
                          </p>
                          <p className="text-xs font-semibold text-[#747C6D] dark:text-[#A5AA91]">
                            {rev.authorName} · {rev.city || 'India'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(storeConfig.showLookbook ?? true) && (
                  <div
                    className={`${
                      (storeConfig.showReviews ?? true) ? 'lg:col-span-5' : 'lg:col-span-12'
                    } p-6 bg-[#172820] text-[#F8F6F0] border border-[#2D4035] space-y-4`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-[#A5AA91] font-semibold">
                          {storeConfig.lookbookKicker || 'Lookbook Journal'}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#F8F6F0] mt-0.5">
                          {storeConfig.instagramHandle || '@zevrn.in'}
                        </h3>
                      </div>
                      <a
                        href={storeConfig.instagramUrl || 'https://instagram.com/zevrn.in'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#B49A75]/60 text-xs font-semibold text-[#F8F6F0] hover:bg-[#F8F6F0] hover:text-[#172820] transition-colors shrink-0"
                      >
                        <Instagram className="w-4 h-4" />
                        <span>{storeConfig.lookbookCtaText || 'Follow'}</span>
                      </a>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {(storeConfig.lookbookImages && storeConfig.lookbookImages.length > 0
                        ? storeConfig.lookbookImages
                        : [
                            '/src/assets/images/hero_streetwear_urban_1796141397156.jpg',
                            '/src/assets/images/product_street_cargo_1796141397504.jpg',
                            '/src/assets/images/product_street_tee_1796141397344.jpg',
                            '/src/assets/images/product_street_jacket_1796141397302.jpg',
                          ]
                      )
                        .slice(0, 4)
                        .map((src, i) => (
                          <a
                            key={`${src}-${i}`}
                            href={storeConfig.instagramUrl || 'https://instagram.com/zevrn.in'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="aspect-square overflow-hidden block group bg-[#1D2E25]"
                          >
                            <img
                              src={src}
                              alt={`Zevrn Instagram look ${i + 1}`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                          </a>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 10. Newsletter Subscription */}
          {(storeConfig.showNewsletter ?? true) && (
            <section id="newsletter" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
              <div className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="max-w-xl space-y-2">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">
                    {storeConfig.newsletterKicker || 'Private Drop Dispatch'}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                    {storeConfig.newsletterTitle || 'Early Access to Numbered Capsules'}
                  </h2>
                  <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
                    {storeConfig.newsletterSubtitle ||
                      'Join our dispatch list for private drop alerts, restock notifications, and 10% off your first Cash on Delivery order.'}
                  </p>
                </div>

                {newsletterStatus === 'done' ? (
                  <div className="inline-flex items-center gap-2.5 px-5 py-3.5 bg-[#A5AA91]/20 border border-[#A5AA91] text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
                    <CheckCircle2 className="w-5 h-5 text-[#172820] dark:text-[#A5AA91]" />
                    <span>Subscribed — use code ZEVRN10 at checkout.</span>
                  </div>
                ) : (
                  <form
                    onSubmit={handleNewsletterSubmit}
                    className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto lg:min-w-[400px]"
                  >
                    <div className="relative flex-1">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747C6D]" />
                      <input
                        type="email"
                        required
                        aria-label="Email address for newsletter"
                        value={newsletterEmail}
                        onChange={(e) => setNewsletterEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full pl-10 pr-4 py-3 min-h-[48px] border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={newsletterStatus === 'submitting'}
                      className="px-6 py-3 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors whitespace-nowrap shrink-0"
                    >
                      {newsletterStatus === 'submitting'
                        ? 'Joining...'
                        : storeConfig.newsletterButtonText || 'Join Dispatch'}
                    </button>
                  </form>
                )}
              </div>
            </section>
          )}
        </main>
      )}

      {route.name === 'shop' && (
        <ShopPage
          products={products}
          wishlistIds={wishlistIds}
          initialCategory={route.category}
          initialFilter={route.filter}
          onToggleWishlist={toggleWishlist}
          onQuickView={setQuickViewProduct}
          onQuickAdd={(p, size, color) => addToCart(p, size, color, 1)}
          onOpenProduct={openProduct}
        />
      )}

      {route.name === 'product' && activeProduct && (
        <ProductDetailView
          product={activeProduct}
          allProducts={products}
          reviews={approvedReviews}
          recentlyViewedIds={recentlyViewedIds}
          wishlistIds={wishlistIds}
          onBack={() => navigate({ name: 'shop', category: 'all' })}
          onAddToCart={(p, size, color, qty) => {
            addToCart(p, size, color, qty);
            setCartOpen(true);
          }}
          onBuyNow={handleBuyNow}
          onAddBundleToCart={addBundleToCart}
          onToggleWishlist={toggleWishlist}
          onOpenProduct={openProduct}
          onQuickView={setQuickViewProduct}
          onQuickAdd={(p, size, color) => addToCart(p, size, color, 1)}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
          onSubmitReview={async (rev) => {
            const saved = await createProductReview(rev);
            setReviews((prev) => [saved, ...prev]);
          }}
        />
      )}

      {route.name === 'about' && (
        <AboutPage
          storeConfig={storeConfig}
          onShopNow={() => navigate({ name: 'shop', category: 'all' })}
          onContact={() => navigate({ name: 'contact' })}
        />
      )}

      {route.name === 'contact' && <ContactPage storeConfig={storeConfig} />}

      {route.name === 'signin' && (
        <SignInPage
          checkoutRedirect={postAuthRedirect === 'checkout'}
          onSuccess={(serverCart) => {
            const merged = mergeCartItems(cart, serverCart);
            skipNextCartSyncRef.current = true;
            setCart(merged);
            void apiSyncCustomerCart(merged).catch(() => {});
            const target = postAuthRedirect === 'checkout' ? 'checkout' : 'account';
            setPostAuthRedirect('account');
            navigate({ name: target });
          }}
          onGoRegister={() => navigate({ name: 'register' })}
        />
      )}

      {route.name === 'register' && (
        <RegisterPage
          checkoutRedirect={postAuthRedirect === 'checkout'}
          onSuccess={() => {
            void apiSyncCustomerCart(cart).catch(() => {});
            const target = postAuthRedirect === 'checkout' ? 'checkout' : 'account';
            setPostAuthRedirect('account');
            navigate({ name: target });
          }}
          onGoSignIn={() => navigate({ name: 'signin' })}
          onOpenTerms={() => navigate({ name: 'policy', slug: 'terms' })}
        />
      )}

      {route.name === 'cart' && (
        <CartPage
          items={cart}
          storeConfig={storeConfig}
          activeCoupon={activeCoupon}
          referralApplied={referralApplied}
          requireLoginForCheckout={storeConfig.requireLoginForCheckout !== false}
          isSignedIn={Boolean(customer)}
          onUpdateQty={updateCartQty}
          onRemoveItem={removeCartItem}
          onApplyCouponCode={handleApplyCouponCode}
          onClearCoupon={() => setActiveCoupon(null)}
          onContinueShopping={() => navigate({ name: 'shop', category: 'all' })}
          onProceedCheckout={proceedToCheckoutWithAuth}
        />
      )}

      {route.name === 'checkout' && (
        <CheckoutPage
          items={cart}
          storeConfig={storeConfig}
          activeCoupon={activeCoupon}
          referralApplied={referralApplied}
          initialDraft={checkoutDraft}
          requireLogin={storeConfig.requireLoginForCheckout !== false}
          onGoSignIn={() => {
            setPostAuthRedirect('checkout');
            navigate({ name: 'signin' });
          }}
          onBackToCart={() => navigate({ name: 'cart' })}
          onProceedToPayment={(draft) => {
            setCheckoutDraft(draft);
            navigate({ name: 'payment' });
          }}
        />
      )}

      {route.name === 'payment' && (
        <PaymentPage
          items={cart}
          draft={checkoutDraft}
          storeConfig={storeConfig}
          activeCoupon={activeCoupon}
          referralApplied={referralApplied}
          requireLogin={storeConfig.requireLoginForCheckout !== false}
          onGoSignIn={() => {
            setPostAuthRedirect('checkout');
            navigate({ name: 'signin' });
          }}
          onBackToCheckout={() => navigate({ name: 'checkout' })}
          onOrderSuccess={handleOrderConfirmed}
        />
      )}

      {route.name === 'confirmation' && confirmedOrder && (
        <OrderConfirmationView
          order={confirmedOrder}
          onTrackOrder={(orderId) => navigate({ name: 'track', initialQuery: orderId })}
          onContinueShopping={() => navigate({ name: 'shop', category: 'all' })}
        />
      )}

      {route.name === 'confirmation' && !confirmedOrder && (
        <main className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4 zevrn-page-enter">
          <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Order Reference: {route.orderId}
          </h1>
          <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
            Use our live tracker with your Order ID or mobile number to view dispatch progress.
          </p>
          <button
            type="button"
            onClick={() => navigate({ name: 'track', initialQuery: route.orderId })}
            className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold hover:bg-[#1F362B]"
          >
            Track {route.orderId}
          </button>
        </main>
      )}

      {route.name === 'track' && (
        <TrackOrderView
          initialQuery={route.initialQuery}
          onOpenProductCatalog={() => navigate({ name: 'shop', category: 'all' })}
        />
      )}

      {route.name === 'account' && (
        <AccountPage
          onGoSignIn={() => navigate({ name: 'signin' })}
          onTrackOrder={(orderId) => navigate({ name: 'track', initialQuery: orderId })}
          onOrdersMutated={refreshStorefront}
        />
      )}

      {route.name === 'policy' && (
        <PolicyPage slug={route.slug} onBack={() => navigate({ name: 'home' })} />
      )}

      {route.name === 'admin' && (
        <AdminView
          products={products}
          storeConfig={storeConfig}
          onRefreshStorefront={refreshStorefront}
          onBackToStore={() => navigate({ name: 'home' })}
        />
      )}

      {route.name !== 'admin' && (
        <Footer
          darkMode={darkMode}
          storeConfig={storeConfig}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onNavigate={navigate}
        />
      )}

      <CartDrawer
        open={cartOpen}
        items={cart}
        storeConfig={storeConfig}
        activeCoupon={activeCoupon}
        referralApplied={referralApplied}
        requireLoginForCheckout={storeConfig.requireLoginForCheckout !== false}
        isSignedIn={Boolean(customer)}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onApplyCouponCode={handleApplyCouponCode}
        onClearCoupon={() => setActiveCoupon(null)}
        onToggleReferral={(code) => {
          if (code.trim().length >= 3) setReferralApplied((r) => !r);
        }}
        onViewCartPage={() => {
          setCartOpen(false);
          navigate({ name: 'cart' });
        }}
        onProceedCheckout={proceedToCheckoutWithAuth}
      />

      <WishlistDrawer
        open={wishlistOpen}
        products={wishlistProducts}
        onClose={() => setWishlistOpen(false)}
        onMoveToCart={(p) => {
          const size = p.sizes.find((s) => isSizeAvailable(p, s)) || p.sizes[0] || 'M';
          addToCart(p, size, p.colors[0] || 'Obsidian Black', 1);
          setWishlistOpen(false);
          setCartOpen(true);
        }}
        onRemove={toggleWishlist}
        onOpenProduct={openProduct}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={(p, size, color, qty) => {
          addToCart(p, size, color, qty);
          setCartOpen(true);
        }}
        onOpenFullDetails={openProduct}
      />

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      <ExitIntentModal
        onApplyFirstOrderCode={(code) => {
          void handleApplyCouponCode(code);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
