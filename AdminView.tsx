import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  Check,
  CheckCircle2,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Ruler,
  Send,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import type {
  AdminOrderNotification,
  AiActivityLog,
  CodStatus,
  ContactSubmission,
  Coupon,
  CustomerAccount,
  CustomerNote,
  InventoryMovement,
  OrderRecord,
  OrderStatus,
  Product,
  ProductCategory,
  ProductReview,
  ReviewStatus,
  StoreConfig,
} from '../types/zevrn';
import {
  apiAdminAckNotification,
  apiAdminAdjustInventory,
  apiAdminDeleteCoupon,
  apiAdminDeleteProduct,
  apiAdminDeleteReview,
  apiAdminGetNotifications,
  apiAdminLogin,
  apiAdminLogout,
  apiAdminSaveConfig,
  apiAdminSaveCoupon,
  apiAdminSaveCustomerNote,
  apiAdminSaveProduct,
  apiAdminSendTestOrderAlert,
  apiAdminUpdateContactStatus,
  apiAdminUpdateOrder,
  apiAdminUpdateReview,
  apiAdminUploadImage,
  apiChangeAdminPassword,
  apiClaimFirstRunAdmin,
  apiFetchAdminDashboard,
  apiGetAdminAuthStatus,
  setAdminBearerToken,
  setFirebaseAdminIdToken,
} from '../services/apiClient';
import {
  adminDeleteCoupon,
  adminDeleteProduct,
  adminSaveCoupon,
  adminSaveCustomerNote,
  adminSaveStoreConfig,
  adminUpdateOrder,
  adminUpsertProduct,
  seedFirestoreCatalog,
} from '../services/firestoreService';
import {
  aggregateVipCustomers,
  customersToCsv,
  formatINR,
  getColorHex,
  ordersToCsv,
} from '../utils/commerce';
import { AdminAiModule } from './AdminAiModule';

const STUDIO_IMAGE_OPTIONS = [
  { label: '500gsm Boxy Hoodie', path: '/src/assets/images/product_heavyweight_hoodie_1796135807487.jpg' },
  { label: 'Monolith Overshirt & Cargo', path: '/src/assets/images/product_cargo_overshirt_1796135807381.jpg' },
  { label: 'Streetwear Gallery Campaign', path: '/src/assets/images/hero_streetwear_drop_1796135805292.jpg' },
  { label: 'Brutalist Urban Workwear', path: '/src/assets/images/hero_streetwear_urban_1796141397156.jpg' },
  { label: 'Pleated Street Cargo', path: '/src/assets/images/product_street_cargo_1796141397504.jpg' },
  { label: '280gsm Chalk Boxy Tee', path: '/src/assets/images/product_street_tee_1796141397344.jpg' },
  { label: 'Obsidian Matte Bomber', path: '/src/assets/images/product_street_jacket_1796141397302.jpg' },
];

const COLLECTION_TAG_PRESETS = [
  'Hoodies & Fleece',
  'Outerwear',
  'Cargos & Bottoms',
  'Oversized Tees',
  'Accessories',
];

const COLOR_PRESETS = [
  'Obsidian Black',
  'Washed Charcoal',
  'Matte Black',
  'Slate',
  'Chalk Ivory',
  'Off-White',
  'Warm Sand',
  'Olive Ash',
];

const SIZE_PRESETS: Record<string, string[]> = {
  'Streetwear XS–XXL': ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  'Standard S–XL': ['S', 'M', 'L', 'XL'],
  'Tailored 38–44': ['38', '40', '42', '44'],
  'One Size': ['OS'],
};

const QUICK_SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'OS', '38', '40', '42', '44'];

function slugifyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function toLocalDatetimeValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 72 * 3600 * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'coupons'
  | 'reviews'
  | 'cms'
  | 'reports'
  | 'security'
  | 'ai';

interface AdminViewProps {
  products: Product[];
  storeConfig: StoreConfig;
  onRefreshStorefront: () => Promise<void>;
  onBackToStore: () => void;
}

export function AdminView({
  products: propProducts,
  storeConfig: propConfig,
  onRefreshStorefront,
  onBackToStore,
}: AdminViewProps) {
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [canClaimFirstRun, setCanClaimFirstRun] = useState(false);
  const [managedByEnv, setManagedByEnv] = useState(false);
  const [authMethod, setAuthMethod] = useState<'passcode' | 'firebase' | null>(null);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(auth.currentUser);

  // Login / First-run setup form
  const [emailInput, setEmailInput] = useState('viratyadv56@gmail.com');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showLoginPasscode, setShowLoginPasscode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Admin password change form
  const [secEmailInput, setSecEmailInput] = useState('viratyadv56@gmail.com');
  const [secCurrentPasscode, setSecCurrentPasscode] = useState('');
  const [secNewPasscode, setSecNewPasscode] = useState('');
  const [secConfirmPasscode, setSecConfirmPasscode] = useState('');
  const [showSecCurrent, setShowSecCurrent] = useState(false);
  const [showSecNew, setShowSecNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [secFeedback, setSecFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [products, setProducts] = useState<Product[]>(propProducts);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactSubmission[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryMovement[]>([]);
  const [aiLogs, setAiLogs] = useState<AiActivityLog[]>([]);
  const [customers, setCustomers] = useState<CustomerAccount[]>([]);
  const [customerNotes, setCustomerNotes] = useState<Record<string, CustomerNote>>({});
  const [orderNotifications, setOrderNotifications] = useState<AdminOrderNotification[]>([]);
  const [sendingTestAlert, setSendingTestAlert] = useState(false);
  const [cmsUploadingField, setCmsUploadingField] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<StoreConfig>(propConfig);
  const [subscribersCount, setSubscribersCount] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Analytics timeframe
  const [chartWindow, setChartWindow] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [reportWindow, setReportWindow] = useState<'all' | '7d' | '30d'>('all');

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderQuery, setOrderQuery] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');

  // Product editor modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [customColorInput, setCustomColorInput] = useState('');
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [newSpecInput, setNewSpecInput] = useState('');

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent');
  const [newCouponValue, setNewCouponValue] = useState(15);
  const [newCouponMinOrder, setNewCouponMinOrder] = useState(2000);
  const [newCouponMaxUses, setNewCouponMaxUses] = useState(200);
  const [newCouponExpiry, setNewCouponExpiry] = useState('2027-03-31');

  // Customer note editor
  const [editingCustomerHash, setEditingCustomerHash] = useState<string | null>(null);
  const [noteTagsInput, setNoteTagsInput] = useState('');
  const [noteTextInput, setNoteTextInput] = useState('');

  const checkStatus = useCallback(async () => {
    setAuthStatusLoading(true);
    try {
      const status = await apiGetAdminAuthStatus();
      setCanClaimFirstRun(status.canClaimFirstRun);
      setManagedByEnv(Boolean(status.managedByEnv));
      setAdminAuthenticated(status.authenticated);
      setAdminEmail(status.email);
      setAuthMethod(status.authMethod || null);
      if (status.adminEmailHint) {
        setEmailInput(status.adminEmailHint);
        setSecEmailInput(status.email || status.adminEmailHint);
      } else if (status.email) {
        setSecEmailInput(status.email);
      }
    } catch {
      setAdminAuthenticated(false);
    } finally {
      setAuthStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      if (
        nextUser &&
        (nextUser.email === 'viratyadv56@gmail.com' || nextUser.email === 'virat.reader@gmail.com') &&
        nextUser.emailVerified
      ) {
        try {
          const idToken = await nextUser.getIdToken();
          setFirebaseAdminIdToken(idToken);
          const loginRes = await apiAdminLogin({ firebaseIdToken: idToken });
          setAdminBearerToken(loginRes.token);
          setAdminAuthenticated(true);
          setAdminEmail(loginRes.email);
          setSecEmailInput(loginRes.email);
          setAuthMethod(loginRes.authMethod || 'firebase');
          setCanClaimFirstRun(false);
        } catch {
          // ignore if Firebase token rejected
        }
      }
    });
    return () => unsub();
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await apiFetchAdminDashboard();
      setProducts(data.products);
      setOrders(data.orders);
      setCoupons(data.coupons);
      setReviews(data.reviews);
      setContactMessages(data.contactMessages);
      setInventoryLogs(data.inventoryLogs);
      setAiLogs(data.aiLogs);
      setCustomers(data.customers);
      setCustomerNotes(data.customerNotes);
      setOrderNotifications(data.orderNotifications || []);
      setConfigDraft(data.storeConfig);
      setSubscribersCount(data.subscribersCount);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not load dashboard.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (adminAuthenticated) {
      void loadDashboard();
    }
  }, [adminAuthenticated, loadDashboard]);

  // Poll live order alerts every 15s while logged into Admin
  useEffect(() => {
    if (!adminAuthenticated) return;
    const timer = window.setInterval(() => {
      void apiAdminGetNotifications()
        .then((res) => setOrderNotifications(res.orderNotifications || []))
        .catch(() => {});
    }, 15000);
    return () => window.clearInterval(timer);
  }, [adminAuthenticated]);

  const handleFirstRunClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await apiClaimFirstRunAdmin(emailInput, passcodeInput);
      setAdminBearerToken(res.token);
      setAdminAuthenticated(true);
      setAdminEmail(res.email);
      setSecEmailInput(res.email);
      setAuthMethod(res.authMethod || 'passcode');
      setCanClaimFirstRun(false);
      setPasscodeInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasscodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await apiAdminLogin({ email: emailInput, passcode: passcodeInput });
      setAdminBearerToken(res.token);
      setAdminAuthenticated(true);
      setAdminEmail(res.email);
      setSecEmailInput(res.email);
      setAuthMethod(res.authMethod || 'passcode');
      setPasscodeInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin credentials.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      const idToken = await cred.user.getIdToken();
      setFirebaseAdminIdToken(idToken);
      const res = await apiAdminLogin({ firebaseIdToken: idToken });
      setAdminBearerToken(res.token);
      setAdminAuthenticated(true);
      setAdminEmail(res.email);
      setSecEmailInput(res.email);
      setAuthMethod(res.authMethod || 'firebase');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Admin sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiAdminLogout();
      if (firebaseUser) await signOut(auth);
    } finally {
      setAdminBearerToken(null);
      setFirebaseAdminIdToken(null);
      setAdminAuthenticated(false);
      setAdminEmail(null);
      setAuthMethod(null);
      setStatusMessage(null);
      setSecFeedback(null);
      setSecCurrentPasscode('');
      setSecNewPasscode('');
      setSecConfirmPasscode('');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecFeedback(null);

    if (secNewPasscode.length < 8) {
      setSecFeedback({
        type: 'error',
        text: 'New admin password must be at least 8 characters.',
      });
      return;
    }
    if (secNewPasscode !== secConfirmPasscode) {
      setSecFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await apiChangeAdminPassword({
        currentPasscode: authMethod === 'firebase' ? undefined : secCurrentPasscode,
        newPasscode: secNewPasscode,
        email: secEmailInput.trim() || undefined,
      });
      setAdminBearerToken(res.token);
      setAdminEmail(res.email);
      setEmailInput(res.email);
      setSecEmailInput(res.email);
      setAuthMethod(res.authMethod || 'passcode');
      setCanClaimFirstRun(false);
      setSecCurrentPasscode('');
      setSecNewPasscode('');
      setSecConfirmPasscode('');
      setSecFeedback({
        type: 'success',
        text: `Admin password updated for ${res.email}. Use your new password on your next login.`,
      });
      setStatusMessage(`Admin login password updated for ${res.email}.`);
    } catch (err) {
      setSecFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update admin password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const vipCustomers = useMemo(
    () => aggregateVipCustomers(orders, customerNotes),
    [orders, customerNotes]
  );

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = validOrders
      .filter((o) => o.status !== 'returned')
      .reduce((acc, o) => acc + o.total, 0);
    const codCollected = validOrders
      .filter((o) => o.codStatus === 'collected')
      .reduce((acc, o) => acc + o.total, 0);
    const codPending = validOrders
      .filter((o) => o.codStatus === 'pending' && o.status !== 'returned')
      .reduce((acc, o) => acc + o.total, 0);
    const pendingOrdersCount = orders.filter((o) =>
      ['pending', 'placed', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery'].includes(
        o.status
      )
    ).length;
    const deliveredOrdersCount = orders.filter((o) => o.status === 'delivered').length;
    const lowStockProducts = products.filter((p) => p.stock <= 8);

    const productSales = new Map<string, { name: string; qty: number; rev: number }>();
    for (const o of validOrders) {
      for (const item of o.items) {
        const cur = productSales.get(item.productId) || { name: item.name, qty: 0, rev: 0 };
        cur.qty += item.quantity;
        cur.rev += item.unitPrice * item.quantity;
        productSales.set(item.productId, cur);
      }
    }
    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 5);

    const statusBuckets: Array<{ label: string; count: number }> = [
      { label: 'Pending / Confirmed', count: orders.filter((o) => ['pending', 'placed', 'confirmed', 'processing'].includes(o.status)).length },
      { label: 'Packed / Shipped', count: orders.filter((o) => ['packed', 'shipped', 'out_for_delivery'].includes(o.status)).length },
      { label: 'Delivered', count: deliveredOrdersCount },
      { label: 'Cancelled / Returned', count: orders.filter((o) => ['cancelled', 'returned'].includes(o.status)).length },
    ];

    return {
      totalRevenue,
      codCollected,
      codPending,
      totalOrders: orders.length,
      pendingOrdersCount,
      deliveredOrdersCount,
      lowStockProducts,
      topProducts,
      statusBuckets,
    };
  }, [orders, products]);

  // Build real revenue chart points from orders
  const chartSeries = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'returned');
    const grouped = new Map<string, number>();
    for (const o of valid) {
      const d = new Date(o.createdAt);
      const label =
        chartWindow === 'monthly'
          ? `${d.toLocaleString('en-IN', { month: 'short' })} ${String(d.getFullYear()).slice(-2)}`
          : chartWindow === 'weekly'
            ? `Wk ${Math.ceil(d.getDate() / 7)} ${d.toLocaleString('en-IN', { month: 'short' })}`
            : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      grouped.set(label, (grouped.get(label) || 0) + o.total);
    }
    const entries = Array.from(grouped.entries()).slice(-7);
    if (entries.length === 0) return [{ label: 'Today', value: 0 }];
    return entries.map(([label, value]) => ({ label, value }));
  }, [orders, chartWindow]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (q) {
        const hay = `${o.orderId} ${o.customerName} ${o.phone} ${o.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderQuery]);

  const reportOrders = useMemo(() => {
    if (reportWindow === 'all') return orders;
    const days = reportWindow === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 86400 * 1000;
    return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
  }, [orders, reportWindow]);

  const downloadFile = (filename: string, content: string, mime = 'text/csv;charset=utf-8;') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openProductEditor = (prod?: Product) => {
    setUploadError(null);
    setImageUrlInput('');
    setCustomColorInput('');
    setCustomSizeInput('');
    setNewSpecInput('');
    if (prod) {
      const mergedImages = Array.from(
        new Set(
          [prod.frontImage, prod.backImage, ...(prod.images || [])].filter((u): u is string => Boolean(u))
        )
      );
      setIsNewProduct(false);
      setSlugManuallyEdited(true);
      setEditingProduct({
        ...prod,
        sizes: [...(prod.sizes || [])],
        colors: [...(prod.colors || [])],
        images: mergedImages.length > 0 ? mergedImages : [STUDIO_IMAGE_OPTIONS[0].path],
        frontImage: prod.frontImage || mergedImages[0] || STUDIO_IMAGE_OPTIONS[0].path,
        backImage: prod.backImage || mergedImages[1],
        colorImages: prod.colorImages ? { ...prod.colorImages } : {},
        specifications: prod.specifications ? [...prod.specifications] : [],
        sizeStock: prod.sizeStock ? { ...prod.sizeStock } : undefined,
      });
    } else {
      const stamp = Date.now().toString().slice(-6);
      setIsNewProduct(true);
      setSlugManuallyEdited(false);
      setEditingProduct({
        id: `zevrn-${stamp}`,
        slug: `zevrn-piece-${stamp}`,
        name: '',
        category: 'streetwear',
        collectionTag: 'Hoodies & Fleece',
        price: 3999,
        compareAtPrice: 4999,
        discountPercent: 20,
        description: '',
        material: '100% Combed Organic Cotton · 500gsm',
        specifications: ['Boxy streetwear silhouette', 'Pre-shrunk heavyweight finish'],
        fabricAndCare: 'Cold machine wash inside out · Do not tumble dry.',
        images: [STUDIO_IMAGE_OPTIONS[0].path, STUDIO_IMAGE_OPTIONS[2].path],
        frontImage: STUDIO_IMAGE_OPTIONS[0].path,
        backImage: STUDIO_IMAGE_OPTIONS[2].path,
        colorImages: {
          'Obsidian Black': STUDIO_IMAGE_OPTIONS[0].path,
        },
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        unavailableSizes: [],
        sizeStock: { XS: 4, S: 5, M: 6, L: 6, XL: 4, XXL: 2 },
        colors: ['Obsidian Black'],
        stock: 27,
        published: true,
        trending: true,
        featured: true,
        bestSeller: false,
        newArrival: true,
        rackOrder: products.length + 1,
      });
    }
  };

  const handleProductImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !editingProduct) return;
    setUploadError(null);
    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
          throw new Error(`Unsupported file "${file.name}". Please upload JPG, PNG, or WEBP.`);
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds 5MB limit.`);
        }
        const dataUrl = await readFileAsDataUrl(file);
        const res = await apiAdminUploadImage(file.name, dataUrl);
        uploadedUrls.push(res.url);
      }
      setEditingProduct((prev) => {
        if (!prev) return prev;
        const hadOnlyDefault =
          prev.images.length <= 2 &&
          prev.images.every((img) => STUDIO_IMAGE_OPTIONS.some((opt) => opt.path === img)) &&
          isNewProduct;
        const baseGallery = hadOnlyDefault ? [] : prev.images;
        const merged = Array.from(new Set([...uploadedUrls, ...baseGallery].filter(Boolean)));
        return {
          ...prev,
          images: merged,
          frontImage: uploadedUrls[0] || prev.frontImage || merged[0],
          backImage: uploadedUrls[1] || (hadOnlyDefault ? undefined : prev.backImage) || merged[1],
        };
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const addImageToProductGallery = (urlRaw: string) => {
    const url = urlRaw.trim();
    if (!url || !editingProduct) return;
    setEditingProduct((prev) => {
      if (!prev) return prev;
      const merged = Array.from(new Set([...prev.images, url]));
      return {
        ...prev,
        images: merged,
        frontImage: prev.frontImage || url,
      };
    });
    setImageUrlInput('');
  };

  const removeImageFromProductGallery = (url: string) => {
    if (!editingProduct) return;
    const remaining = editingProduct.images.filter((img) => img !== url);
    if (remaining.length === 0) {
      setUploadError('Product requires at least one image.');
      return;
    }
    const nextColorImages: Record<string, string> = {};
    for (const [col, mapped] of Object.entries(editingProduct.colorImages || {})) {
      if (mapped !== url) nextColorImages[col] = mapped;
    }
    setEditingProduct({
      ...editingProduct,
      images: remaining,
      frontImage: editingProduct.frontImage === url ? remaining[0] : editingProduct.frontImage,
      backImage:
        editingProduct.backImage === url
          ? remaining.find((r) => r !== (editingProduct.frontImage === url ? remaining[0] : editingProduct.frontImage))
          : editingProduct.backImage,
      colorImages: nextColorImages,
    });
  };

  const toggleProductColor = (color: string) => {
    if (!editingProduct) return;
    const exists = editingProduct.colors.includes(color);
    if (exists && editingProduct.colors.length === 1) return;
    const nextColors = exists
      ? editingProduct.colors.filter((c) => c !== color)
      : [...editingProduct.colors, color];
    const nextColorImages = { ...(editingProduct.colorImages || {}) };
    if (exists) delete nextColorImages[color];
    setEditingProduct({ ...editingProduct, colors: nextColors, colorImages: nextColorImages });
  };

  const addCustomColor = () => {
    if (!editingProduct) return;
    const clean = customColorInput.trim();
    if (!clean) return;
    if (!editingProduct.colors.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setEditingProduct({
        ...editingProduct,
        colors: [...editingProduct.colors, clean],
      });
    }
    setCustomColorInput('');
  };

  const toggleProductSize = (size: string) => {
    if (!editingProduct) return;
    const exists = editingProduct.sizes.includes(size);
    if (exists && editingProduct.sizes.length === 1) return;
    const nextSizes = exists
      ? editingProduct.sizes.filter((s) => s !== size)
      : [...editingProduct.sizes, size];
    const nextStock = { ...(editingProduct.sizeStock || {}) };
    if (exists) {
      delete nextStock[size];
    } else if (nextStock[size] === undefined) {
      nextStock[size] = 5;
    }
    setEditingProduct({ ...editingProduct, sizes: nextSizes, sizeStock: nextStock });
  };

  const addCustomSize = () => {
    if (!editingProduct) return;
    const clean = customSizeInput.trim().toUpperCase();
    if (!clean) return;
    if (!editingProduct.sizes.includes(clean)) {
      setEditingProduct({
        ...editingProduct,
        sizes: [...editingProduct.sizes, clean],
        sizeStock: { ...(editingProduct.sizeStock || {}), [clean]: 5 },
      });
    }
    setCustomSizeInput('');
  };

  const applySizePreset = (presetSizes: string[]) => {
    if (!editingProduct) return;
    const nextStock: Record<string, number> = {};
    for (const s of presetSizes) {
      nextStock[s] = editingProduct.sizeStock?.[s] ?? 5;
    }
    setEditingProduct({
      ...editingProduct,
      sizes: [...presetSizes],
      sizeStock: nextStock,
    });
  };

  const computeDiscount = (price: number, compareAt?: number): number => {
    if (!compareAt || compareAt <= price || compareAt <= 0) return 0;
    return Math.max(0, Math.min(95, Math.round(((compareAt - price) / compareAt) * 100)));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (editingProduct.colors.length === 0) {
      setUploadError('Please select at least one color.');
      return;
    }
    if (editingProduct.sizes.length === 0) {
      setUploadError('Please select at least one size.');
      return;
    }
    const slugClean = editingProduct.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const cleanSizes = editingProduct.sizes;
    const sizeStockMap: Record<string, number> = {};
    let computedStock = 0;
    const unavail: string[] = [];
    for (const s of cleanSizes) {
      const val = Math.max(0, Math.round(Number(editingProduct.sizeStock?.[s] ?? 4)));
      sizeStockMap[s] = val;
      computedStock += val;
      if (val === 0) unavail.push(s);
    }

    const front = editingProduct.frontImage || editingProduct.images[0] || STUDIO_IMAGE_OPTIONS[0].path;
    const back = editingProduct.backImage && editingProduct.backImage !== front ? editingProduct.backImage : undefined;
    const mergedGallery = Array.from(
      new Set([front, back, ...editingProduct.images].filter((u): u is string => Boolean(u)))
    );

    const toSave: Product = {
      ...editingProduct,
      slug: slugClean || editingProduct.id,
      sizeStock: sizeStockMap,
      stock: computedStock,
      unavailableSizes: unavail,
      frontImage: front,
      backImage: back,
      images: mergedGallery,
      specifications: (editingProduct.specifications || []).map((s) => s.trim()).filter(Boolean),
    };

    await apiAdminSaveProduct(toSave);
    void adminUpsertProduct(toSave, isNewProduct);
    setEditingProduct(null);
    await loadDashboard();
    await onRefreshStorefront();
    setStatusMessage(`Saved "${toSave.name}" successfully.`);
  };

  const handleDeleteProduct = async (id: string) => {
    await apiAdminDeleteProduct(id);
    void adminDeleteProduct(id);
    await loadDashboard();
    await onRefreshStorefront();
    setStatusMessage('Product deleted.');
  };

  const handleOrderUpdate = async (
    orderId: string,
    updates: {
      status?: OrderStatus;
      codStatus?: CodStatus;
      codConfirmed?: boolean;
      trackingNumber?: string;
      courier?: string;
    }
  ) => {
    const res = await apiAdminUpdateOrder(orderId, updates);
    void adminUpdateOrder(orderId, {
      status: res.order.status,
      codStatus: res.order.codStatus,
      codConfirmed: res.order.codConfirmed,
    });
    await loadDashboard();
    await onRefreshStorefront();
    setStatusMessage(`Order ${orderId} updated (${res.order.status}).`);
  };

  const handleAckNotification = async (id: string) => {
    const res = await apiAdminAckNotification(id);
    setOrderNotifications((prev) =>
      prev.map((n) => (n.id === id ? res.notification : n))
    );
  };

  const handleSendTestAlert = async () => {
    setSendingTestAlert(true);
    try {
      const res = await apiAdminSendTestOrderAlert();
      setOrderNotifications((prev) => [res.notification, ...prev]);
      setStatusMessage(
        `Test alert logged for ${res.notification.recipientPhone} (${res.notification.status}).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to send test alert.');
    } finally {
      setSendingTestAlert(false);
    }
  };

  const handleCmsImageUpload = async (
    file: File | undefined,
    onUrl: (url: string) => void,
    fieldKey: string
  ) => {
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setStatusMessage('Please upload JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage('CMS image must be under 5MB.');
      return;
    }
    setCmsUploadingField(fieldKey);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiAdminUploadImage(file.name, dataUrl);
      onUrl(res.url);
      setStatusMessage('CMS image uploaded. Click "Save Website Content" to publish.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'CMS image upload failed.');
    } finally {
      setCmsUploadingField(null);
    }
  };

  const unreadAlertsCount = orderNotifications.filter(
    (n) => n.status !== 'acknowledged' && !n.acknowledgedAt
  ).length;

  if (authStatusLoading) {
    return (
      <main className="max-w-md mx-auto px-4 py-20 text-center text-sm text-[#747C6D] dark:text-[#A5AA91]">
        Checking admin console session...
      </main>
    );
  }

  if (!adminAuthenticated) {
    return (
      <main className="max-w-md mx-auto px-4 py-14 sm:py-20 pb-24">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#747C6D] hover:text-[#172820] dark:text-[#A5AA91] dark:hover:text-[#F8F6F0] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to ZEVRN Storefront</span>
        </button>

        <div className="bg-white dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#172820] text-[#F8F6F0] flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#B49A75]" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#172820] dark:text-[#F8F6F0]">
                {canClaimFirstRun ? 'Configure ZEVRN Admin' : 'ZEVRN Admin Login'}
              </h1>
              <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
                {canClaimFirstRun
                  ? 'First-run administrator bootstrap. Set your admin email & passcode.'
                  : 'Protected owner console — sign in with admin passcode or Google.'}
              </p>
            </div>
          </div>

          <form
            onSubmit={canClaimFirstRun ? handleFirstRunClaim : handlePasscodeLogin}
            className="space-y-4"
          >
            <div>
              <label htmlFor="adm-email" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                Admin Email
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="viratyadv56@gmail.com"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-white dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
            </div>

            <div>
              <label htmlFor="adm-pass" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                {canClaimFirstRun ? 'Create Admin Passcode (min 8 chars)' : 'Admin Passcode'}
              </label>
              <div className="relative">
                <input
                  id="adm-pass"
                  type={showLoginPasscode ? 'text' : 'password'}
                  required
                  minLength={canClaimFirstRun ? 8 : 4}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 border border-[#D7D1C4] dark:border-[#2D4035] bg-white dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPasscode((v) => !v)}
                  aria-label={showLoginPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747C6D] hover:text-[#172820] dark:hover:text-[#F8F6F0]"
                >
                  {showLoginPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && <p className="text-xs text-red-600 font-medium">{authError}</p>}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-3.5 min-h-[46px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors"
            >
              {signingIn
                ? 'Verifying...'
                : canClaimFirstRun
                  ? 'Claim Admin Console'
                  : 'Sign In to Admin'}
            </button>
          </form>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-[#D7D1C4] dark:border-[#2D4035]" />
            <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91]">
              OR
            </span>
            <div className="flex-grow border-t border-[#D7D1C4] dark:border-[#2D4035]" />
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="w-full py-3 border border-[#172820] dark:border-[#E8E0D1] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white dark:hover:bg-[#F8F6F0] dark:hover:text-[#172820] transition-colors"
          >
            Sign in with Authorized Google Account
          </button>

          {!canClaimFirstRun && !managedByEnv && (
            <p className="text-[11px] text-[#747C6D] dark:text-[#A5AA91] leading-relaxed text-center">
              Forgot your admin passcode? Sign in with your authorized Google account above, then open{' '}
              <span className="font-semibold text-[#172820] dark:text-[#F8F6F0]">Admin Security</span> to set a new passcode.
            </p>
          )}
        </div>
      </main>
    );
  }

  const maxChartVal = Math.max(1, ...chartSeries.map((c) => c.value));

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#252A26] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#172820] text-[#F8F6F0] flex flex-col justify-between shrink-0 border-r border-[#243B30]">
        <div>
          <div className="px-6 py-5 border-b border-[#243B30]">
            <p className="font-sans text-base font-semibold uppercase tracking-[0.26em] text-[#F8F6F0]">
              ZEVRN <span className="text-[#B49A75]">ADMIN</span>
            </p>
            <p className="text-[11px] text-[#A5AA91] mt-1 truncate">{adminEmail}</p>
          </div>
          <nav className="p-3 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-1 text-xs">
            {(
              [
                ['overview', 'Overview', LayoutDashboard],
                ['products', 'Products', ShoppingBag],
                ['orders', 'Orders & COD', Package],
                ['inventory', 'Inventory', Boxes],
                ['customers', 'Customers', Users],
                ['coupons', 'Coupons', Tag],
                ['reviews', 'Reviews & Inquiries', MessageSquare],
                ['cms', 'Website CMS', FileText],
                ['reports', 'Reports', BarChart3],
                ['security', 'Admin Security', KeyRound],
                ['ai', 'ZEVRN AI', Sparkles],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-left font-medium transition-colors ${
                  activeTab === key
                    ? 'bg-[#F8F6F0] text-[#172820] font-semibold'
                    : 'text-[#E8E0D1] hover:bg-[#21362C] hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {key === 'orders' && unreadAlertsCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#B49A75] text-[#172820]">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#243B30] space-y-2">
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full flex items-center gap-2 px-3 py-2 border border-[#A5AA91]/40 text-xs text-[#F8F6F0] hover:bg-[#21362C] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Live Store</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#A5AA91] hover:text-[#F8F6F0] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10 space-y-6 pb-20 overflow-x-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D7D1C4] pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#747C6D] font-semibold">
              Operations Console
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172820] capitalize mt-0.5">
              {activeTab === 'ai'
                ? 'ZEVRN AI Assistant'
                : activeTab === 'security'
                  ? 'Admin Security & Password'
                  : activeTab}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void loadDashboard();
                void onRefreshStorefront();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-xs font-semibold hover:border-[#172820] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void seedFirestoreCatalog();
                setStatusMessage('Synced catalog & config to Firestore.');
              }}
              className="px-4 py-2 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors"
            >
              Sync Firestore
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="p-3.5 bg-white border border-[#172820]/30 flex items-center justify-between text-xs font-medium shadow-xs">
            <span className="inline-flex items-center gap-2 text-[#172820]">
              <CheckCircle2 className="w-4 h-4 text-[#172820]" />
              {statusMessage}
            </span>
            <button type="button" onClick={() => setStatusMessage(null)} className="underline text-[#747C6D]">
              Dismiss
            </button>
          </div>
        )}

        {/* 1. OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D] uppercase tracking-wider">Total Revenue</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-2">
                  {formatINR(metrics.totalRevenue)}
                </p>
                <p className="text-[11px] text-[#747C6D] mt-1">
                  COD Collected: {formatINR(metrics.codCollected)}
                </p>
              </div>
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D] uppercase tracking-wider">Total Orders</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-2">{metrics.totalOrders}</p>
                <p className="text-[11px] text-[#747C6D] mt-1">
                  Active: {metrics.pendingOrdersCount} · Delivered: {metrics.deliveredOrdersCount}
                </p>
              </div>
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D] uppercase tracking-wider">COD Receivable</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-2">
                  {formatINR(metrics.codPending)}
                </p>
                <p className="text-[11px] text-[#747C6D] mt-1">
                  Subscribers: {subscribersCount} · Accounts: {customers.length}
                </p>
              </div>
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D] uppercase tracking-wider">Low Stock Alerts</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-2">
                  {metrics.lowStockProducts.length}
                </p>
                <p className="text-[11px] text-[#747C6D] mt-1">
                  SKUs with ≤ 8 units total
                </p>
              </div>
            </div>

            {/* Live Auto-Alerts to Admin Phone */}
            <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs" data-testid="admin-order-alerts-panel">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Bell className="w-4 h-4 text-[#172820]" />
                  <div>
                    <h2 className="font-display text-base font-bold text-[#172820]">
                      Live Order Phone Alerts ({configDraft.adminNotificationPhone || '7838990698'})
                    </h2>
                    <p className="text-[11px] text-[#747C6D]">
                      Auto-notify {configDraft.autoNotifyAdminOnOrder !== false ? 'ENABLED' : 'PAUSED'} · Channel:{' '}
                      {(configDraft.adminNotifyChannel || 'whatsapp').toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={sendingTestAlert}
                  onClick={() => void handleSendTestAlert()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTestAlert ? 'Sending...' : 'Send Test Order Alert'}</span>
                </button>
              </div>

              {orderNotifications.length === 0 ? (
                <p className="text-xs text-[#747C6D]">
                  When a customer places a COD order, an instant alert for {configDraft.adminNotificationPhone || '7838990698'} appears here and dispatches via configured webhook/SMS or WhatsApp.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {orderNotifications.slice(0, 4).map((n) => {
                    const isAcked = n.status === 'acknowledged' || Boolean(n.acknowledgedAt);
                    return (
                      <div
                        key={n.id}
                        className={`p-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                          isAcked ? 'border-[#D7D1C4] bg-[#F8F6F0]/70' : 'border-[#172820] bg-[#E8E0D1]/45'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num font-bold text-[#172820]">{n.orderId}</span>
                            <span>
                              · {n.customerName} ({n.city})
                            </span>
                            <span className="font-mono-num font-semibold text-[#172820]">{formatINR(n.total)}</span>
                            <span className="px-1.5 py-0.5 bg-[#172820] text-[#F8F6F0] text-[10px] uppercase">
                              {isAcked
                                ? 'Acknowledged'
                                : n.status === 'auto_dispatched'
                                  ? 'Auto-Dispatched'
                                  : 'WhatsApp Ready'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#747C6D] line-clamp-1">{n.messageText}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={n.whatsappDispatchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#172820] text-[#172820] bg-white font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                          {!isAcked && (
                            <button
                              type="button"
                              onClick={() => void handleAckNotification(n.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#172820] text-white font-semibold hover:bg-[#1F362B]"
                            >
                              <Check className="w-3 h-3" />
                              <span>Ack</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Interactive SVG Revenue Chart */}
              <div className="lg:col-span-8 bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#172820]">Sales Performance</h2>
                    <p className="text-xs text-[#747C6D]">Order revenue (INR) by {chartWindow}</p>
                  </div>
                  <div className="flex border border-[#D7D1C4] text-xs">
                    {(['daily', 'weekly', 'monthly'] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setChartWindow(w)}
                        className={`px-3 py-1.5 capitalize ${
                          chartWindow === w ? 'bg-[#172820] text-white' : 'bg-white text-[#747C6D] hover:text-[#172820]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-56 w-full pt-2">
                  <svg viewBox="0 0 600 200" className="w-full h-full overflow-visible">
                    {chartSeries.map((pt, idx) => {
                      const barW = Math.min(54, Math.floor(480 / Math.max(1, chartSeries.length)));
                      const gap = (560 - chartSeries.length * barW) / (chartSeries.length + 1);
                      const x = 20 + gap + idx * (barW + gap);
                      const h = Math.max(8, Math.round((pt.value / maxChartVal) * 140));
                      const y = 165 - h;
                      return (
                        <g key={pt.label}>
                          <rect x={x} y={y} width={barW} height={h} fill="#172820" />
                          <text
                            x={x + barW / 2}
                            y={y - 6}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#252A26"
                          >
                            {formatINR(pt.value)}
                          </text>
                          <text
                            x={x + barW / 2}
                            y={186}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#747C6D"
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                    <line x1="10" y1="165" x2="590" y2="165" stroke="#D7D1C4" />
                  </svg>
                </div>
              </div>

              {/* Order Status Breakdown + Top Products */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white border border-[#D7D1C4] p-6 space-y-3 shadow-xs">
                  <h2 className="font-display text-lg font-bold text-[#172820]">Order Status Breakdown</h2>
                  <div className="space-y-2.5 text-xs">
                    {metrics.statusBuckets.map((b) => {
                      const pct = metrics.totalOrders
                        ? Math.round((b.count / metrics.totalOrders) * 100)
                        : 0;
                      return (
                        <div key={b.label} className="space-y-1">
                          <div className="flex justify-between">
                            <span>{b.label}</span>
                            <span className="font-mono-num font-semibold text-[#172820]">{b.count}</span>
                          </div>
                          <div className="h-1.5 bg-[#E8E0D1]">
                            <div className="h-full bg-[#172820]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white border border-[#D7D1C4] p-6 space-y-3 shadow-xs">
                  <h2 className="font-display text-lg font-bold text-[#172820]">Top Performing Products</h2>
                  <div className="space-y-2 text-xs">
                    {metrics.topProducts.map((tp) => (
                      <div key={tp.name} className="flex justify-between gap-2 py-1 border-b border-[#E8E0D1]/70">
                        <span className="line-clamp-1">{tp.name} ({tp.qty})</span>
                        <span className="font-mono-num font-semibold text-[#172820] shrink-0">{formatINR(tp.rev)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-xs text-[#747C6D]">{products.length} products in archive</p>
              <button
                type="button"
                onClick={() => openProductEditor()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {products.map((p) => (
                <div key={p.id} className="bg-white border border-[#D7D1C4] p-4 flex gap-4 shadow-xs">
                  <img
                    src={p.frontImage || p.images[0]}
                    alt={p.name}
                    className="w-20 h-24 object-cover object-top shrink-0 bg-[#E8E0D1]"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#747C6D]">
                        {p.collectionTag || p.category} · {p.published === false ? 'Draft' : 'Published'}
                      </p>
                      <p className="font-semibold text-sm text-[#172820] line-clamp-1">{p.name}</p>
                      <p className="font-mono-num text-xs text-[#252A26] mt-1">
                        {formatINR(p.price)} · Stock: {p.stock}
                      </p>
                      <p className="text-[11px] text-[#747C6D] mt-0.5 line-clamp-1">
                        {p.colors.length} color{p.colors.length === 1 ? '' : 's'} · {p.sizes.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => openProductEditor(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D7D1C4] text-[#252A26] text-xs hover:border-[#172820]"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-200 text-red-600 text-xs hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. ORDERS & COD */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#D7D1C4] p-4 space-y-2.5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#172820]">
                  <Smartphone className="w-4 h-4" /> Admin Order Dispatch Queue ({configDraft.adminNotificationPhone || '7838990698'})
                </span>
                <button
                  type="button"
                  disabled={sendingTestAlert}
                  onClick={() => void handleSendTestAlert()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B]"
                >
                  <Send className="w-3 h-3" />
                  <span>{sendingTestAlert ? 'Sending...' : 'Send Test Alert'}</span>
                </button>
              </div>
              {orderNotifications.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {orderNotifications.slice(0, 6).map((n) => {
                    const isAcked = n.status === 'acknowledged' || Boolean(n.acknowledgedAt);
                    return (
                      <div
                        key={n.id}
                        className="p-3 border border-[#D7D1C4] bg-[#F8F6F0] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-num font-bold text-[#172820] truncate">
                            {n.orderId} · {formatINR(n.total)} → {n.recipientPhone}
                          </p>
                          <p className="text-[11px] text-[#747C6D] truncate">
                            {n.customerName} · {n.city} ({n.status})
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={n.whatsappDispatchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 border border-[#172820] text-[#172820] bg-white text-[11px] font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                          >
                            WhatsApp
                          </a>
                          {!isAcked && (
                            <button
                              type="button"
                              onClick={() => void handleAckNotification(n.id)}
                              className="px-2 py-1 bg-[#172820] text-white text-[11px] font-semibold"
                            >
                              Ack
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="Search Order ID, name, phone, city..."
                  className="px-3.5 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-xs w-64"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                  className="px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-xs"
                >
                  <option value="all">All Statuses</option>
                  {[
                    'pending',
                    'placed',
                    'confirmed',
                    'processing',
                    'packed',
                    'shipped',
                    'out_for_delivery',
                    'delivered',
                    'cancelled',
                    'returned',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => downloadFile('zevrn-orders.csv', ordersToCsv(filteredOrders))}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B]"
              >
                <Download className="w-3.5 h-3.5" /> Export Orders CSV
              </button>
            </div>

            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <div key={order.orderId} className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-num text-sm font-bold text-[#172820]">
                        {order.orderId} · {formatINR(order.total)}
                      </p>
                      <p className="text-xs text-[#747C6D]">
                        {order.customerName} ({order.phone}) · {order.address}, {order.city} – {order.pincode}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        aria-label={`Order status for ${order.orderId}`}
                        value={order.status}
                        onChange={(e) =>
                          void handleOrderUpdate(order.orderId, {
                            status: e.target.value as OrderStatus,
                          })
                        }
                        className="px-2.5 py-1.5 border border-[#D7D1C4] bg-[#F8F6F0] text-[#252A26]"
                      >
                        {[
                          'pending',
                          'placed',
                          'confirmed',
                          'processing',
                          'packed',
                          'shipped',
                          'out_for_delivery',
                          'delivered',
                          'cancelled',
                          'returned',
                        ].map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={`COD payment status for ${order.orderId}`}
                        value={order.codStatus}
                        onChange={(e) =>
                          void handleOrderUpdate(order.orderId, {
                            codStatus: e.target.value as CodStatus,
                          })
                        }
                        className="px-2.5 py-1.5 border border-[#D7D1C4] bg-[#F8F6F0] text-[#252A26]"
                      >
                        <option value="pending">COD Pending</option>
                        <option value="collected">COD Collected</option>
                        <option value="refunded">COD Refunded</option>
                      </select>

                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#D7D1C4]">
                        <input
                          type="checkbox"
                          checked={order.codConfirmed}
                          onChange={(e) =>
                            void handleOrderUpdate(order.orderId, {
                              codConfirmed: e.target.checked,
                            })
                          }
                        />
                        <span>COD Verified</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8E0D1]/70 text-xs">
                    <span className="text-[#747C6D]">
                      {order.items.map((i) => `${i.name} (${i.size}) ×${i.quantity}`).join(' · ')}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        defaultValue={order.courier || ''}
                        placeholder="Courier"
                        onBlur={(e) =>
                          e.target.value !== (order.courier || '') &&
                          void handleOrderUpdate(order.orderId, { courier: e.target.value })
                        }
                        className="px-2 py-1 border border-[#D7D1C4] bg-white w-28"
                      />
                      <input
                        type="text"
                        defaultValue={order.trackingNumber || ''}
                        placeholder="AWB / Tracking #"
                        onBlur={(e) =>
                          e.target.value !== (order.trackingNumber || '') &&
                          void handleOrderUpdate(order.orderId, { trackingNumber: e.target.value })
                        }
                        className="px-2 py-1 border border-[#D7D1C4] bg-white font-mono-num w-36"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. INVENTORY */}
        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#D7D1C4] p-5 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820]">Live Stock by Product &amp; Size</h2>
              <div className="space-y-4">
                {products.map((p) => (
                  <div key={p.id} className="p-4 border border-[#D7D1C4] space-y-2.5">
                    <div className="flex justify-between items-center">
                      <p className="font-semibold text-sm text-[#172820]">{p.name}</p>
                      <span className="font-mono-num text-xs font-bold text-[#172820]">Total: {p.stock}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {p.sizes.map((size) => {
                        const qty = p.sizeStock?.[size] ?? 0;
                        return (
                          <div
                            key={size}
                            className="flex items-center gap-2 px-2.5 py-1.5 border border-[#D7D1C4] bg-[#F8F6F0] text-xs"
                          >
                            <span className="font-semibold text-[#172820]">{size}:</span>
                            <span className="font-mono-num font-bold text-[#172820]">{qty}</span>
                            <button
                              type="button"
                              onClick={() =>
                                void apiAdminAdjustInventory({
                                  productId: p.id,
                                  size,
                                  delta: -1,
                                  reason: 'Admin quick decrement',
                                }).then(loadDashboard)
                              }
                              className="px-1.5 border border-[#D7D1C4] bg-white hover:border-[#172820]"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void apiAdminAdjustInventory({
                                  productId: p.id,
                                  size,
                                  delta: 5,
                                  reason: 'Admin quick restock',
                                }).then(loadDashboard)
                              }
                              className="px-1.5 border border-[#D7D1C4] bg-white hover:border-[#172820]"
                            >
                              +5
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820]">Inventory Movement History</h2>
              <div className="divide-y divide-[#D7D1C4] text-xs">
                {inventoryLogs.slice(0, 25).map((log) => (
                  <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                    <span>
                      <strong className="text-[#172820]">{log.productName}</strong> ({log.size}) · {log.reason}
                      {log.orderId ? ` [${log.orderId}]` : ''}
                    </span>
                    <span className="font-mono-num text-[#747C6D]">
                      {log.delta > 0 ? `+${log.delta}` : log.delta} ({log.previousStock} →{' '}
                      {log.newStock}) · {new Date(log.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. CUSTOMERS & VIP */}
        {activeTab === 'customers' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="search"
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
                placeholder="Search customer name, email, phone..."
                className="px-3.5 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-xs w-64"
              />
              <button
                type="button"
                onClick={() => downloadFile('zevrn-customers-vip.csv', customersToCsv(vipCustomers))}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B]"
              >
                <Download className="w-3.5 h-3.5" /> Export Customers CSV
              </button>
            </div>

            {customers.length > 0 && (
              <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
                <h2 className="font-display text-lg font-bold text-[#172820]">Registered Accounts ({customers.length})</h2>
                <div className="divide-y divide-[#D7D1C4] text-xs">
                  {customers
                    .filter(
                      (c) =>
                        !customerQuery.trim() ||
                        `${c.fullName} ${c.email} ${c.phone}`
                          .toLowerCase()
                          .includes(customerQuery.toLowerCase())
                    )
                    .map((c) => (
                      <div key={c.id} className="py-2.5 flex justify-between gap-3">
                        <span>
                          <strong className="text-[#172820]">{c.fullName}</strong> · {c.email} · {c.phone}
                        </span>
                        <span className="text-[#747C6D]">
                          {c.addresses.length} saved address(es)
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#B49A75]" /> Spend-Ranked VIP Directory
              </h2>
              <div className="space-y-3">
                {vipCustomers
                  .filter(
                    (c) =>
                      !customerQuery.trim() ||
                      `${c.customerName} ${c.phone} ${c.city}`
                        .toLowerCase()
                        .includes(customerQuery.toLowerCase())
                  )
                  .map((c) => (
                    <div key={c.phoneHash} className="p-4 border border-[#D7D1C4] space-y-2">
                      <div className="flex flex-wrap justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono-num font-bold text-[#172820] mr-2">#{c.rank}</span>
                          <strong className="text-[#172820]">{c.customerName}</strong> · {c.phone} · {c.city}
                          <span className="ml-2 px-2 py-0.5 bg-[#172820] text-[#F8F6F0] text-[10px]">
                            {c.tier}
                          </span>
                        </div>
                        <div className="font-mono-num font-bold text-[#172820]">
                          {c.orderCount} orders · {formatINR(c.totalSpend)}
                        </div>
                      </div>

                      {editingCustomerHash === c.phoneHash ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            value={noteTagsInput}
                            onChange={(e) => setNoteTagsInput(e.target.value)}
                            placeholder="Tags (comma-separated)"
                            className="px-2.5 py-1.5 border border-[#D7D1C4] bg-white text-xs flex-1"
                          />
                          <input
                            value={noteTextInput}
                            onChange={(e) => setNoteTextInput(e.target.value)}
                            placeholder="CRM note..."
                            className="px-2.5 py-1.5 border border-[#D7D1C4] bg-white text-xs flex-1"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const note: CustomerNote = {
                                phoneHash: c.phoneHash,
                                tags: noteTagsInput
                                  .split(',')
                                  .map((t) => t.trim())
                                  .filter(Boolean),
                                notes: noteTextInput,
                              };
                              await apiAdminSaveCustomerNote(note);
                              void adminSaveCustomerNote(note);
                              setEditingCustomerHash(null);
                              await loadDashboard();
                            }}
                            className="px-3 py-1.5 bg-[#172820] text-white text-xs font-semibold"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs text-[#747C6D]">
                          <span>
                            Tags: {c.tags.join(', ') || 'None'} · Note: {c.notes || '—'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCustomerHash(c.phoneHash);
                              setNoteTagsInput(c.tags.join(', '));
                              setNoteTextInput(c.notes);
                            }}
                            className="underline text-[#172820]"
                          >
                            Edit CRM
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. COUPONS */}
        {activeTab === 'coupons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const coupon: Coupon = {
                  code: newCouponCode.trim().toUpperCase(),
                  discountType: newCouponType,
                  value: newCouponValue,
                  minOrder: newCouponMinOrder,
                  maxUses: newCouponMaxUses,
                  expiresAt: newCouponExpiry,
                  active: true,
                  usageCount: 0,
                };
                await apiAdminSaveCoupon(coupon);
                void adminSaveCoupon(coupon);
                setNewCouponCode('');
                await loadDashboard();
              }}
              className="lg:col-span-5 bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs"
            >
              <h2 className="font-display text-lg font-bold text-[#172820]">Create Promo Coupon</h2>
              <input
                required
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="Code (e.g. VIBE20)"
                className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-sm font-mono-num uppercase"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newCouponType}
                  onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'flat')}
                  className="px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-sm"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat Discount (₹)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={newCouponValue}
                  onChange={(e) => setNewCouponValue(Number(e.target.value))}
                  placeholder="Value"
                  className="px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-sm font-mono-num"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={0}
                  value={newCouponMinOrder}
                  onChange={(e) => setNewCouponMinOrder(Number(e.target.value))}
                  placeholder="Min Order (₹)"
                  className="px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-sm font-mono-num"
                />
                <input
                  type="number"
                  min={1}
                  value={newCouponMaxUses}
                  onChange={(e) => setNewCouponMaxUses(Number(e.target.value))}
                  placeholder="Usage Limit"
                  className="px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-sm font-mono-num"
                />
              </div>
              <input
                type="date"
                value={newCouponExpiry}
                onChange={(e) => setNewCouponExpiry(e.target.value)}
                className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B]"
              >
                Save Coupon
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820]">Active &amp; Archived Coupons</h2>
              <div className="space-y-2.5 text-xs">
                {coupons.map((c) => (
                  <div
                    key={c.code}
                    className="p-3.5 border border-[#D7D1C4] flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono-num font-bold text-sm text-[#172820]">
                        {c.code}{' '}
                        <span className="font-sans text-[11px] font-normal text-[#747C6D]">
                          ({c.discountType === 'percent' ? `${c.value}%` : formatINR(c.value)} off · Min{' '}
                          {formatINR(c.minOrder)})
                        </span>
                      </p>
                      <p className="text-[#747C6D]">
                        Used {c.usageCount}
                        {c.maxUses ? `/${c.maxUses}` : ''} · Expires {c.expiresAt || 'Never'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiAdminSaveCoupon({ ...c, active: !c.active });
                          await loadDashboard();
                        }}
                        className="px-2.5 py-1 border border-[#D7D1C4] hover:border-[#172820]"
                      >
                        {c.active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiAdminDeleteCoupon(c.code);
                          void adminDeleteCoupon(c.code);
                          await loadDashboard();
                        }}
                        className="px-2.5 py-1 border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. REVIEWS & INQUIRIES */}
        {activeTab === 'reviews' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820]">
                Customer Reviews ({reviews.length})
              </h2>
              <div className="space-y-3 text-xs">
                {reviews.map((r) => (
                  <div key={r.id} className="p-3.5 border border-[#D7D1C4] space-y-2">
                    <div className="flex justify-between">
                      <strong className="text-[#172820]">
                        {r.authorName} ({r.rating}★)
                      </strong>
                      <span className="uppercase text-[10px] font-semibold text-[#747C6D]">
                        {r.status || 'approved'}
                      </span>
                    </div>
                    <p className="text-[#747C6D]">{r.comment}</p>
                    <div className="flex gap-2">
                      {(
                        [
                          ['approved', 'Approve'],
                          ['rejected', 'Reject'],
                        ] as [ReviewStatus, string][]
                      ).map(([st, label]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            await apiAdminUpdateReview(r.id, st, r.featured);
                            await loadDashboard();
                            await onRefreshStorefront();
                          }}
                          className="px-2.5 py-1 border border-[#D7D1C4] hover:border-[#172820]"
                        >
                          {label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={async () => {
                          await apiAdminDeleteReview(r.id);
                          await loadDashboard();
                          await onRefreshStorefront();
                        }}
                        className="px-2.5 py-1 border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820]">
                Contact Us Inquiries ({contactMessages.length})
              </h2>
              <div className="space-y-3 text-xs">
                {contactMessages.map((msg) => (
                  <div key={msg.id} className="p-3.5 border border-[#D7D1C4] space-y-1.5">
                    <div className="flex justify-between font-semibold text-[#172820]">
                      <span>
                        {msg.fullName} · {msg.subject}
                      </span>
                      <select
                        value={msg.status}
                        onChange={async (e) => {
                          await apiAdminUpdateContactStatus(
                            msg.id,
                            e.target.value as 'new' | 'replied' | 'resolved'
                          );
                          await loadDashboard();
                        }}
                        className="border border-[#D7D1C4] bg-white px-2 py-0.5 text-[11px]"
                      >
                        <option value="new">New</option>
                        <option value="replied">Replied</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                    <p className="text-[#747C6D]">
                      {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                    </p>
                    <p className="text-[#252A26]">{msg.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 8. WEBSITE CONTENT CMS */}
        {activeTab === 'cms' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiAdminSaveConfig(configDraft);
              void adminSaveStoreConfig(configDraft);
              await onRefreshStorefront();
              setStatusMessage('Website content & storefront CMS settings saved.');
            }}
            className="space-y-6 max-w-5xl text-xs"
          >
            {/* 1. Announcement Bar & Marquee Scroller */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                1. Announcement Bar &amp; Infinite Scroller Ticker
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 flex flex-wrap gap-5">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft.showAnnouncementBar ?? true}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, showAnnouncementBar: e.target.checked })
                      }
                    />
                    <span>Show Top Announcement Bar</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft.announcementScrolling ?? false}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, announcementScrolling: e.target.checked })
                      }
                    />
                    <span>Scroll Top Announcement Bar</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft.showScrollerTicker ?? true}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, showScrollerTicker: e.target.checked })
                      }
                    />
                    <span>Show Homepage Marquee Scroller</span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Announcement Bar Text</label>
                  <input
                    value={configDraft.announcementText}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, announcementText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Homepage Marquee Scroller Text</label>
                  <input
                    value={configDraft.scrollerText || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, scrollerText: e.target.value })
                    }
                    placeholder="WEAR THE VIBE · DROP 04 LIVE · 500GSM HEAVYWEIGHT STREETWEAR..."
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Scroller Speed</label>
                  <select
                    value={configDraft.scrollerSpeed || 'normal'}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        scrollerSpeed: e.target.value as 'slow' | 'normal' | 'fast',
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  >
                    <option value="slow">Slow</option>
                    <option value="normal">Normal</option>
                    <option value="fast">Fast</option>
                  </select>
                </div>
              </div>
            </section>

            {/* 2. Campaign Hero Slides */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                2. Campaign Hero Slides (Slide 1 &amp; Slide 2)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Slide 1 Kicker</label>
                  <input
                    value={configDraft.heroKicker || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, heroKicker: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slide 1 Headline</label>
                  <input
                    value={configDraft.heroTitle}
                    onChange={(e) => setConfigDraft({ ...configDraft, heroTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slide 1 Supporting Text</label>
                  <input
                    value={configDraft.heroSubtitle}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSubtitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slide 1 CTA Label</label>
                  <input
                    value={configDraft.heroCtaText || 'Shop Now'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroCtaText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">Slide 1 Image</label>
                    <select
                      value={configDraft.heroImage || ''}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, heroImage: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                    >
                      {STUDIO_IMAGE_OPTIONS.map((opt) => (
                        <option key={opt.path} value={opt.path}>
                          {opt.label}
                        </option>
                      ))}
                      {configDraft.heroImage &&
                        !STUDIO_IMAGE_OPTIONS.some((o) => o.path === configDraft.heroImage) && (
                          <option value={configDraft.heroImage}>
                            Uploaded: {configDraft.heroImage}
                          </option>
                        )}
                    </select>
                  </div>
                  <label className="px-3 py-2 border border-[#172820] text-[#172820] text-center font-semibold cursor-pointer hover:bg-[#172820] hover:text-white transition-colors">
                    {cmsUploadingField === 'hero1' ? 'Uploading...' : 'Upload Slide 1'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        void handleCmsImageUpload(
                          e.target.files?.[0],
                          (url) => setConfigDraft((prev) => ({ ...prev, heroImage: url })),
                          'hero1'
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-[#D7D1C4] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Slide 2 Kicker</label>
                  <input
                    value={configDraft.heroSlide2Kicker || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSlide2Kicker: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slide 2 Headline</label>
                  <input
                    value={configDraft.heroSlide2Title || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSlide2Title: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slide 2 Supporting Text</label>
                  <input
                    value={configDraft.heroSlide2Subtitle || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSlide2Subtitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slide 2 CTA Label</label>
                  <input
                    value={configDraft.heroSlide2CtaText || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSlide2CtaText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">Slide 2 Image</label>
                    <select
                      value={configDraft.heroSlide2Image || ''}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, heroSlide2Image: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                    >
                      {STUDIO_IMAGE_OPTIONS.map((opt) => (
                        <option key={opt.path} value={opt.path}>
                          {opt.label}
                        </option>
                      ))}
                      {configDraft.heroSlide2Image &&
                        !STUDIO_IMAGE_OPTIONS.some((o) => o.path === configDraft.heroSlide2Image) && (
                          <option value={configDraft.heroSlide2Image}>
                            Uploaded: {configDraft.heroSlide2Image}
                          </option>
                        )}
                    </select>
                  </div>
                  <label className="px-3 py-2 border border-[#172820] text-[#172820] text-center font-semibold cursor-pointer hover:bg-[#172820] hover:text-white transition-colors">
                    {cmsUploadingField === 'hero2' ? 'Uploading...' : 'Upload Slide 2'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        void handleCmsImageUpload(
                          e.target.files?.[0],
                          (url) => setConfigDraft((prev) => ({ ...prev, heroSlide2Image: url })),
                          'hero2'
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* 3. Countdown Timer & Drop Offer Banner */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                3. Countdown Timer &amp; Drop Offer Banner
              </h2>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={configDraft.showCountdownStrip ?? true}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, showCountdownStrip: e.target.checked })
                  }
                />
                <span>Show Drop Countdown Strip on Homepage</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Offer Kicker</label>
                  <input
                    value={configDraft.saleBannerKicker || 'Limited Drop Offer'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, saleBannerKicker: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Promo Code on Strip</label>
                  <input
                    value={configDraft.salePromoCode || 'ZEVRN10'}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        salePromoCode: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm font-mono-num uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Drop Offer Banner Headline</label>
                  <input
                    value={configDraft.saleBannerTitle}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, saleBannerTitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="block font-semibold">Timer End Date &amp; Time</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      value={toLocalDatetimeValue(configDraft.saleEndsAtIso)}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        setConfigDraft({
                          ...configDraft,
                          saleEndsAtIso: new Date(e.target.value).toISOString(),
                        });
                      }}
                      className="px-3 py-2 border border-[#D7D1C4] bg-white text-sm font-mono-num"
                    />
                    {[
                      [24, '+24 Hours'],
                      [72, '+3 Days'],
                      [168, '+7 Days'],
                    ].map(([hrs, lbl]) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() =>
                          setConfigDraft({
                            ...configDraft,
                            saleEndsAtIso: new Date(Date.now() + Number(hrs) * 3600 * 1000).toISOString(),
                          })
                        }
                        className="px-3 py-2 border border-[#D7D1C4] bg-[#F8F6F0] hover:border-[#172820] font-semibold"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Collection Banners, Headings & Visibility Toggles */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                4. Collection Banners, Section Headings &amp; Visibility Toggles
              </h2>
              <div className="flex flex-wrap gap-4 pb-2 border-b border-[#D7D1C4]">
                {(
                  [
                    ['showHangingRack', 'Hanging Rack'],
                    ['showNewArrivals', 'New Arrivals'],
                    ['showBestSellers', 'Best Sellers'],
                    ['showCollectionsBanner', 'Collection Banners'],
                    ['showFeaturedEditorial', 'Featured Spotlight'],
                    ['showBrandStory', 'Brand Story'],
                    ['showReviews', 'Customer Reviews'],
                    ['showLookbook', 'Social Lookbook'],
                    ['showNewsletter', 'Newsletter'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft[field] ?? true}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, [field]: e.target.checked })
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Hanging Rack Kicker</label>
                  <input
                    value={configDraft.rackKicker || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, rackKicker: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Hanging Rack Heading</label>
                  <input
                    value={configDraft.rackHeading || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, rackHeading: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">New Arrivals Heading</label>
                  <input
                    value={configDraft.newArrivalsTitle || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, newArrivalsTitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Best Sellers Heading</label>
                  <input
                    value={configDraft.bestSellersTitle || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, bestSellersTitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Collections Banner Heading</label>
                  <input
                    value={configDraft.collectionsHeading || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, collectionsHeading: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Reviews Section Heading</label>
                  <input
                    value={configDraft.reviewsHeading || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, reviewsHeading: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
              </div>

              {/* Banner 1 & Banner 2 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 border border-[#D7D1C4] bg-[#F8F6F0] space-y-2.5">
                  <p className="font-bold text-[#172820]">Collection Banner 1</p>
                  <input
                    value={configDraft.collection1Title || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, collection1Title: e.target.value })
                    }
                    placeholder="Title (e.g. Hoodies & Fleece)"
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                  />
                  <input
                    value={configDraft.collection1Kicker || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, collection1Kicker: e.target.value })
                    }
                    placeholder="Subtitle"
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                  />
                  <div className="flex gap-2">
                    <select
                      value={configDraft.collection1Image || ''}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, collection1Image: e.target.value })
                      }
                      className="flex-1 px-2.5 py-2 border border-[#D7D1C4] bg-white"
                    >
                      {STUDIO_IMAGE_OPTIONS.map((o) => (
                        <option key={o.path} value={o.path}>
                          {o.label}
                        </option>
                      ))}
                      {configDraft.collection1Image &&
                        !STUDIO_IMAGE_OPTIONS.some((o) => o.path === configDraft.collection1Image) && (
                          <option value={configDraft.collection1Image}>Uploaded Photo</option>
                        )}
                    </select>
                    <label className="px-3 py-2 border border-[#172820] text-[#172820] bg-white font-semibold cursor-pointer hover:bg-[#172820] hover:text-white transition-colors">
                      {cmsUploadingField === 'col1' ? '...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          void handleCmsImageUpload(
                            e.target.files?.[0],
                            (url) =>
                              setConfigDraft((prev) => ({ ...prev, collection1Image: url })),
                            'col1'
                          );
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="p-4 border border-[#D7D1C4] bg-[#F8F6F0] space-y-2.5">
                  <p className="font-bold text-[#172820]">Collection Banner 2</p>
                  <input
                    value={configDraft.collection2Title || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, collection2Title: e.target.value })
                    }
                    placeholder="Title (e.g. Outerwear & Cargos)"
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                  />
                  <input
                    value={configDraft.collection2Kicker || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, collection2Kicker: e.target.value })
                    }
                    placeholder="Subtitle"
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                  />
                  <div className="flex gap-2">
                    <select
                      value={configDraft.collection2Image || ''}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, collection2Image: e.target.value })
                      }
                      className="flex-1 px-2.5 py-2 border border-[#D7D1C4] bg-white"
                    >
                      {STUDIO_IMAGE_OPTIONS.map((o) => (
                        <option key={o.path} value={o.path}>
                          {o.label}
                        </option>
                      ))}
                      {configDraft.collection2Image &&
                        !STUDIO_IMAGE_OPTIONS.some((o) => o.path === configDraft.collection2Image) && (
                          <option value={configDraft.collection2Image}>Uploaded Photo</option>
                        )}
                    </select>
                    <label className="px-3 py-2 border border-[#172820] text-[#172820] bg-white font-semibold cursor-pointer hover:bg-[#172820] hover:text-white transition-colors">
                      {cmsUploadingField === 'col2' ? '...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          void handleCmsImageUpload(
                            e.target.files?.[0],
                            (url) =>
                              setConfigDraft((prev) => ({ ...prev, collection2Image: url })),
                            'col2'
                          );
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </section>

            {/* 5. Instagram Lookbook */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                5. Instagram Lookbook
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Instagram Handle</label>
                  <input
                    value={configDraft.instagramHandle || '@zevrn.in'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, instagramHandle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Instagram Profile URL</label>
                  <input
                    value={configDraft.instagramUrl || 'https://instagram.com/zevrn.in'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, instagramUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Lookbook CTA Button</label>
                  <input
                    value={configDraft.lookbookCtaText || 'Follow'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, lookbookCtaText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {[0, 1, 2, 3].map((idx) => {
                  const imgs =
                    configDraft.lookbookImages && configDraft.lookbookImages.length > 0
                      ? configDraft.lookbookImages
                      : [
                          '/src/assets/images/hero_streetwear_urban_1796141397156.jpg',
                          '/src/assets/images/product_street_cargo_1796141397504.jpg',
                          '/src/assets/images/product_street_tee_1796141397344.jpg',
                          '/src/assets/images/product_street_jacket_1796141397302.jpg',
                        ];
                  const val = imgs[idx] || imgs[0];
                  return (
                    <div key={idx} className="flex items-center gap-2 border border-[#D7D1C4] p-2 bg-[#F8F6F0]">
                      <img src={val} alt={`Lookbook ${idx + 1}`} className="w-10 h-10 object-cover shrink-0 bg-[#E8E0D1]" />
                      <select
                        value={val}
                        onChange={(e) => {
                          const updated = [...imgs];
                          updated[idx] = e.target.value;
                          setConfigDraft({ ...configDraft, lookbookImages: updated });
                        }}
                        className="flex-1 px-2 py-1.5 border border-[#D7D1C4] bg-white"
                      >
                        {STUDIO_IMAGE_OPTIONS.map((o) => (
                          <option key={o.path} value={o.path}>
                            {o.label}
                          </option>
                        ))}
                        {!STUDIO_IMAGE_OPTIONS.some((o) => o.path === val) && (
                          <option value={val}>Uploaded Photo</option>
                        )}
                      </select>
                      <label className="px-2.5 py-1.5 border border-[#172820] text-[#172820] bg-white font-semibold cursor-pointer hover:bg-[#172820] hover:text-white transition-colors">
                        {cmsUploadingField === `lb-${idx}` ? '...' : 'Upload'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            void handleCmsImageUpload(
                              e.target.files?.[0],
                              (url) =>
                                setConfigDraft((prev) => {
                                  const next = [...(prev.lookbookImages || imgs)];
                                  next[idx] = url;
                                  return { ...prev, lookbookImages: next };
                                }),
                              `lb-${idx}`
                            );
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 6. Brand Story, Atelier Stats, Newsletter & Footer */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                6. Brand Story, Stats, Newsletter &amp; Footer
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Brand Story Headline</label>
                  <input
                    value={configDraft.aboutHeadline || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, aboutHeadline: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Footer Tagline</label>
                  <input
                    value={configDraft.footerTagline || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, footerTagline: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">About Us Brand Story</label>
                  <textarea
                    rows={3}
                    value={configDraft.aboutStory || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, aboutStory: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <input
                    value={configDraft.stat1Value || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, stat1Value: e.target.value })}
                    placeholder="Stat 1 Value"
                    className="px-2.5 py-2 border border-[#D7D1C4] bg-white font-bold"
                  />
                  <input
                    value={configDraft.stat1Label || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, stat1Label: e.target.value })}
                    placeholder="Stat 1 Label"
                    className="px-2.5 py-2 border border-[#D7D1C4] bg-white"
                  />
                  <input
                    value={configDraft.stat2Value || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, stat2Value: e.target.value })}
                    placeholder="Stat 2 Value"
                    className="px-2.5 py-2 border border-[#D7D1C4] bg-white font-bold"
                  />
                  <input
                    value={configDraft.stat2Label || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, stat2Label: e.target.value })}
                    placeholder="Stat 2 Label"
                    className="px-2.5 py-2 border border-[#D7D1C4] bg-white"
                  />
                  <input
                    value={configDraft.stat3Value || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, stat3Value: e.target.value })}
                    placeholder="Stat 3 Value"
                    className="px-2.5 py-2 border border-[#D7D1C4] bg-white font-bold"
                  />
                  <input
                    value={configDraft.stat3Label || ''}
                    onChange={(e) => setConfigDraft({ ...configDraft, stat3Label: e.target.value })}
                    placeholder="Stat 3 Label"
                    className="px-2.5 py-2 border border-[#D7D1C4] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Newsletter Headline</label>
                  <input
                    value={configDraft.newsletterTitle || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, newsletterTitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Newsletter Button Label</label>
                  <input
                    value={configDraft.newsletterButtonText || ''}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, newsletterButtonText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Contact Email</label>
                  <input
                    value={configDraft.contactEmail || 'support@zevrn.in'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, contactEmail: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">WhatsApp / Phone</label>
                  <input
                    value={configDraft.contactPhone || '7838990698'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, contactPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Free Shipping Threshold (₹)</label>
                  <input
                    type="number"
                    value={configDraft.freeShippingThreshold}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        freeShippingThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Standard COD Shipping Fee (₹)</label>
                  <input
                    type="number"
                    value={configDraft.shippingFee}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, shippingFee: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm font-mono-num"
                  />
                </div>
              </div>
            </section>

            {/* 7. Checkout Security & Auto Admin Number Order Notification */}
            <section className="bg-white border border-[#D7D1C4] p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#172820] border-b border-[#D7D1C4] pb-2">
                7. Checkout Login Rule &amp; Auto Admin Phone Order Alerts
              </h2>
              <div className="flex flex-wrap gap-6">
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={configDraft.requireLoginForCheckout ?? true}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        requireLoginForCheckout: e.target.checked,
                      })
                    }
                  />
                  <span>Require Customer Login Before Checkout</span>
                </label>

                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={configDraft.autoNotifyAdminOnOrder ?? true}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        autoNotifyAdminOnOrder: e.target.checked,
                      })
                    }
                  />
                  <span>Auto-Notify Admin Mobile Number When Customer Places Order</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block font-semibold mb-1">Admin Alert Mobile Number</label>
                  <input
                    value={configDraft.adminNotificationPhone || '7838990698'}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, adminNotificationPhone: e.target.value })
                    }
                    placeholder="7838990698"
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Notification Channel</label>
                  <select
                    value={configDraft.adminNotifyChannel || 'whatsapp'}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        adminNotifyChannel: e.target.value as 'whatsapp' | 'sms' | 'webhook',
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white text-sm"
                  >
                    <option value="whatsapp">WhatsApp (Auto Dispatch + Live Queue)</option>
                    <option value="sms">SMS (Twilio / Live Queue)</option>
                    <option value="webhook">External Webhook</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={sendingTestAlert}
                  onClick={() => void handleSendTestAlert()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 border border-[#172820] text-[#172820] font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTestAlert ? 'Testing...' : 'Test Order Phone Alert'}</span>
                </button>
              </div>
            </section>

            <div className="sticky bottom-4 flex justify-end">
              <button
                type="submit"
                className="px-8 py-3.5 bg-[#172820] text-white text-xs font-semibold shadow-lg hover:bg-[#1F362B] transition-colors"
              >
                Save Website Content
              </button>
            </div>
          </form>
        )}

        {/* 9. REPORTS */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#D7D1C4] p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#172820]">Date Filter:</span>
                {(
                  [
                    ['all', 'All Time'],
                    ['7d', 'Last 7 Days'],
                    ['30d', 'Last 30 Days'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setReportWindow(k)}
                    className={`px-3 py-1.5 border transition-colors ${
                      reportWindow === k ? 'bg-[#172820] text-white border-[#172820]' : 'border-[#D7D1C4] bg-white hover:border-[#172820]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadFile('zevrn-sales-report.csv', ordersToCsv(reportOrders))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B]"
                >
                  <Download className="w-3.5 h-3.5" /> Export Sales CSV
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile('zevrn-customers-report.csv', customersToCsv(vipCustomers))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#172820] text-[#172820] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Export Customers CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D]">Filtered Orders</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-1">{reportOrders.length}</p>
              </div>
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D]">Filtered Gross Sales</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-1">
                  {formatINR(
                    reportOrders
                      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
                      .reduce((s, o) => s + o.total, 0)
                  )}
                </p>
              </div>
              <div className="bg-white border border-[#D7D1C4] p-5 shadow-xs">
                <p className="text-xs text-[#747C6D]">COD Collected in Period</p>
                <p className="font-mono-num text-2xl font-bold text-[#172820] mt-1">
                  {formatINR(
                    reportOrders
                      .filter((o) => o.codStatus === 'collected')
                      .reduce((s, o) => s + o.total, 0)
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 10. ADMIN SECURITY & PASSWORD */}
        {activeTab === 'security' && (
          <div className="max-w-2xl space-y-6">
            <div className="bg-white border border-[#D7D1C4] p-6 space-y-5 shadow-xs">
              <div className="flex items-start justify-between gap-4 border-b border-[#D7D1C4] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#172820] text-[#F8F6F0] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-[#B49A75]" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#172820]">Change Admin Password</h2>
                    <p className="text-xs text-[#747C6D] mt-0.5">
                      Update the administrator login email and console passcode for {adminEmail}.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider font-semibold bg-[#E8E0D1] text-[#172820] border border-[#D7D1C4] whitespace-nowrap shrink-0">
                  {managedByEnv
                    ? 'Env Secret'
                    : authMethod === 'firebase'
                      ? 'Google SSO'
                      : 'Passcode Auth'}
                </span>
              </div>

              {managedByEnv ? (
                <div className="p-4 border border-amber-300 bg-amber-50 text-xs text-amber-900 space-y-1.5">
                  <p className="font-semibold">Managed by Environment Variables</p>
                  <p>
                    Your admin email and passcode are currently supplied via server environment secrets
                    (<code className="font-mono-num">ADMIN_EMAIL</code> /{' '}
                    <code className="font-mono-num">ADMIN_PASSCODE</code>). Update those environment secrets
                    to change the active admin password.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleChangeAdminPassword} className="space-y-4 text-xs">
                  {authMethod === 'firebase' && (
                    <div className="p-3.5 border border-[#A5AA91] bg-[#E8E0D1]/45 text-[#172820]">
                      Signed in via verified Google Admin SSO ({adminEmail}). You can set or rotate the
                      console passcode directly below.
                    </div>
                  )}

                  <div>
                    <label htmlFor="adm-sec-email" className="block font-semibold mb-1.5">
                      Admin Login Email
                    </label>
                    <input
                      id="adm-sec-email"
                      type="email"
                      required
                      value={secEmailInput}
                      onChange={(e) => setSecEmailInput(e.target.value)}
                      placeholder="viratyadv56@gmail.com"
                      className="w-full px-3.5 py-2.5 border border-[#D7D1C4] bg-white text-[#252A26] text-sm"
                    />
                  </div>

                  {authMethod !== 'firebase' && !canClaimFirstRun && (
                    <div>
                      <label htmlFor="adm-sec-current" className="block font-semibold mb-1.5">
                        Current Admin Password
                      </label>
                      <div className="relative">
                        <input
                          id="adm-sec-current"
                          type={showSecCurrent ? 'text' : 'password'}
                          required
                          value={secCurrentPasscode}
                          onChange={(e) => setSecCurrentPasscode(e.target.value)}
                          placeholder="Enter current password"
                          className="w-full px-3.5 py-2.5 pr-10 border border-[#D7D1C4] bg-white text-[#252A26] text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecCurrent((v) => !v)}
                          aria-label={showSecCurrent ? 'Hide current password' : 'Show current password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747C6D] hover:text-[#172820]"
                        >
                          {showSecCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="adm-sec-new" className="block font-semibold mb-1.5">
                        New Admin Password (min 8 chars)
                      </label>
                      <div className="relative">
                        <input
                          id="adm-sec-new"
                          type={showSecNew ? 'text' : 'password'}
                          required
                          minLength={8}
                          maxLength={128}
                          value={secNewPasscode}
                          onChange={(e) => setSecNewPasscode(e.target.value)}
                          placeholder="At least 8 characters"
                          className="w-full px-3.5 py-2.5 pr-10 border border-[#D7D1C4] bg-white text-[#252A26] text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecNew((v) => !v)}
                          aria-label={showSecNew ? 'Hide new password' : 'Show new password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747C6D] hover:text-[#172820]"
                        >
                          {showSecNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {secNewPasscode && (
                        <p
                          className={`mt-1.5 text-[11px] font-medium ${
                            secNewPasscode.length >= 12
                              ? 'text-[#172820]'
                              : secNewPasscode.length >= 8
                                ? 'text-[#B49A75]'
                                : 'text-red-600'
                          }`}
                        >
                          {secNewPasscode.length < 8
                            ? `Need ${8 - secNewPasscode.length} more characters`
                            : secNewPasscode.length >= 12
                              ? 'Strong password length'
                              : 'Minimum length met (12+ chars recommended)'}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="adm-sec-confirm" className="block font-semibold mb-1.5">
                        Confirm New Password
                      </label>
                      <input
                        id="adm-sec-confirm"
                        type={showSecNew ? 'text' : 'password'}
                        required
                        minLength={8}
                        maxLength={128}
                        value={secConfirmPasscode}
                        onChange={(e) => setSecConfirmPasscode(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-3.5 py-2.5 border border-[#D7D1C4] bg-white text-[#252A26] text-sm"
                      />
                    </div>
                  </div>

                  {secFeedback && (
                    <div
                      role="status"
                      className={`p-3 border text-xs font-medium ${
                        secFeedback.type === 'success'
                          ? 'border-[#A5AA91] bg-[#E8E0D1]/45 text-[#172820]'
                          : 'border-red-300 bg-red-50 text-red-700'
                      }`}
                    >
                      {secFeedback.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="px-6 py-3 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] disabled:opacity-50"
                    >
                      {savingPassword ? 'Updating Password...' : 'Update Admin Password'}
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-4 py-3 border border-[#172820] text-[#172820] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                    >
                      Sign Out &amp; Test Login
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* 11. ZEVRN AI */}
        {activeTab === 'ai' && (
          <AdminAiModule
            logs={aiLogs}
            onNewLog={(log) => setAiLogs((prev) => [log, ...prev])}
          />
        )}
      </main>

      {/* Product Editor Modal */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isNewProduct ? 'Add Product' : `Edit ${editingProduct.name}`}
          className="fixed inset-0 z-50 bg-[#172820]/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-4xl bg-white border border-[#D7D1C4] max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
          >
            {/* Header */}
            <div className="flex justify-between items-center border-b border-[#D7D1C4] px-6 py-4 bg-[#F8F6F0]">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#747C6D] font-semibold">
                  ZEVRN Catalog Studio
                </p>
                <h2 className="font-display text-xl font-bold text-[#172820]">
                  {isNewProduct ? 'Add New Product' : `Edit ${editingProduct.name}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close product editor"
                className="w-8 h-8 border border-[#D7D1C4] bg-white text-[#172820] flex items-center justify-center hover:bg-[#172820] hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              {uploadError && (
                <div className="p-3 border border-red-200 bg-red-50 text-red-700 flex items-center justify-between gap-2">
                  <span>{uploadError}</span>
                  <button type="button" onClick={() => setUploadError(null)} className="underline">
                    Dismiss
                  </button>
                </div>
              )}

              {/* Section 1: Identity & Pricing */}
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#747C6D] font-semibold border-b border-[#D7D1C4] pb-1.5">
                  1. Product Details &amp; Pricing
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label htmlFor="adm-prod-name" className="block font-semibold mb-1">
                      Product Name
                    </label>
                    <input
                      id="adm-prod-name"
                      required
                      placeholder="e.g. 500gsm Washed Boxy Zip Hoodie"
                      value={editingProduct.name}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        const generated = slugifyName(nextName);
                        setEditingProduct({
                          ...editingProduct,
                          name: nextName,
                          slug:
                            isNewProduct && !slugManuallyEdited && generated
                              ? `zevrn-${generated}`
                              : editingProduct.slug,
                        });
                      }}
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-prod-slug" className="block font-semibold mb-1">
                      URL Slug
                    </label>
                    <input
                      id="adm-prod-slug"
                      required
                      value={editingProduct.slug}
                      onChange={(e) => {
                        setSlugManuallyEdited(true);
                        setEditingProduct({ ...editingProduct, slug: e.target.value });
                      }}
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white font-mono-num"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-prod-category" className="block font-semibold mb-1">
                      Category
                    </label>
                    <select
                      id="adm-prod-category"
                      value={editingProduct.category}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                    >
                      <option value="streetwear">Streetwear</option>
                      <option value="accessories">Accessories</option>
                      <option value="suits">Tailored Outerwear</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="adm-prod-collection" className="block font-semibold mb-1">
                      Collection Tag
                    </label>
                    <input
                      id="adm-prod-collection"
                      placeholder="Hoodies & Fleece"
                      value={editingProduct.collectionTag || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, collectionTag: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {COLLECTION_TAG_PRESETS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setEditingProduct({ ...editingProduct, collectionTag: tag })}
                          className={`px-2 py-0.5 border text-[11px] transition-colors ${
                            editingProduct.collectionTag === tag
                              ? 'bg-[#172820] text-white border-[#172820]'
                              : 'border-[#D7D1C4] text-[#747C6D] hover:border-[#172820] hover:text-[#172820]'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="adm-prod-price" className="block font-semibold mb-1">
                      Selling Price (₹)
                    </label>
                    <input
                      id="adm-prod-price"
                      type="number"
                      min={0}
                      required
                      value={editingProduct.price}
                      onChange={(e) => {
                        const price = Math.max(0, Number(e.target.value));
                        setEditingProduct({
                          ...editingProduct,
                          price,
                          discountPercent: computeDiscount(price, editingProduct.compareAtPrice),
                        });
                      }}
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white font-mono-num"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-prod-compare" className="block font-semibold mb-1">
                      Compare-At MRP (₹)
                    </label>
                    <input
                      id="adm-prod-compare"
                      type="number"
                      min={0}
                      value={editingProduct.compareAtPrice || ''}
                      onChange={(e) => {
                        const compare = Number(e.target.value) || undefined;
                        setEditingProduct({
                          ...editingProduct,
                          compareAtPrice: compare,
                          discountPercent: computeDiscount(editingProduct.price, compare),
                        });
                      }}
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white font-mono-num"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="adm-prod-discount" className="block font-semibold mb-1">
                        Discount (%)
                      </label>
                      <input
                        id="adm-prod-discount"
                        type="number"
                        min={0}
                        max={95}
                        value={editingProduct.discountPercent}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            discountPercent: Math.max(0, Math.min(95, Number(e.target.value))),
                          })
                        }
                        className="w-full px-3 py-2 border border-[#D7D1C4] bg-white font-mono-num"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-prod-rack" className="block font-semibold mb-1">
                        Rack Order
                      </label>
                      <input
                        id="adm-prod-rack"
                        type="number"
                        min={1}
                        value={editingProduct.rackOrder ?? products.length + 1}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            rackOrder: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-3 py-2 border border-[#D7D1C4] bg-white font-mono-num"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="adm-prod-desc" className="block font-semibold mb-1">
                    Product Description
                  </label>
                  <textarea
                    id="adm-prod-desc"
                    rows={3}
                    required
                    placeholder="Heavyweight streetwear construction, fit notes, and silhouette..."
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                  />
                </div>
              </div>

              {/* Section 2: Media Upload & Multi-Image Gallery */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7D1C4] pb-1.5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#747C6D] font-semibold flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5" /> 2. Product Images &amp; Upload
                  </p>
                  <span className="text-[11px] text-[#747C6D]">
                    JPG, PNG, WEBP up to 5MB · Set Front &amp; Back views
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label
                    htmlFor="adm-prod-file-upload"
                    className={`border border-dashed border-[#172820]/45 bg-[#F8F6F0] hover:bg-[#E8E0D1]/60 transition-colors p-4 flex flex-col items-center justify-center text-center cursor-pointer ${
                      uploadingImage ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <Upload className="w-5 h-5 mb-1.5 text-[#172820]" />
                    <span className="font-semibold text-[#172820]">
                      {uploadingImage ? 'Uploading image...' : 'Upload Streetwear Photos'}
                    </span>
                    <span className="text-[11px] text-[#747C6D] mt-0.5">
                      Select one or multiple files
                    </span>
                    <input
                      id="adm-prod-file-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => {
                        void handleProductImageUpload(e.target.files);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>

                  <div className="border border-[#D7D1C4] p-3 space-y-2">
                    <label htmlFor="adm-studio-preset" className="block font-semibold">
                      Add Studio Preset
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        id="adm-studio-preset"
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            addImageToProductGallery(e.target.value);
                            e.target.value = '';
                          }
                        }}
                        className="flex-1 px-2.5 py-2 border border-[#D7D1C4] bg-white"
                      >
                        <option value="" disabled>
                          Choose streetwear look...
                        </option>
                        {STUDIO_IMAGE_OPTIONS.map((opt) => (
                          <option key={opt.path} value={opt.path}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="text-[10px] text-[#747C6D]">Adds immediately to product gallery below.</p>
                  </div>

                  <div className="border border-[#D7D1C4] p-3 space-y-2">
                    <label htmlFor="adm-image-url-add" className="block font-semibold">
                      Add Image Path / URL
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="adm-image-url-add"
                        type="text"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        placeholder="/uploads/... or https://..."
                        className="flex-1 px-2.5 py-1.5 border border-[#D7D1C4] bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => addImageToProductGallery(imageUrlInput)}
                        className="px-3 py-1.5 bg-[#172820] text-white font-semibold hover:bg-[#1F362B]"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* Gallery cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {editingProduct.images.map((imgUrl, idx) => {
                    const isFront = editingProduct.frontImage === imgUrl || (!editingProduct.frontImage && idx === 0);
                    const isBack = editingProduct.backImage === imgUrl;
                    return (
                      <div key={imgUrl} className="border border-[#D7D1C4] bg-[#F8F6F0] flex flex-col">
                        <div className="relative aspect-[3/4] overflow-hidden bg-[#E8E0D1]">
                          <img
                            src={imgUrl}
                            alt={`Gallery asset ${idx + 1}`}
                            className="w-full h-full object-cover object-top"
                          />
                          <div className="absolute top-1.5 left-1.5 flex gap-1">
                            {isFront && (
                              <span className="px-1.5 py-0.5 bg-[#172820] text-[#F8F6F0] text-[9px] font-bold uppercase tracking-wider">
                                Front
                              </span>
                            )}
                            {isBack && (
                              <span className="px-1.5 py-0.5 bg-white text-[#172820] border border-[#172820] text-[9px] font-bold uppercase tracking-wider">
                                Back
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="p-1.5 flex items-center justify-between gap-1 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({ ...editingProduct, frontImage: imgUrl })
                            }
                            className={`px-1.5 py-0.5 border ${
                              isFront
                                ? 'bg-[#172820] text-white border-[#172820]'
                                : 'bg-white border-[#D7D1C4] hover:border-[#172820]'
                            }`}
                          >
                            Front
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({ ...editingProduct, backImage: imgUrl })
                            }
                            className={`px-1.5 py-0.5 border ${
                              isBack
                                ? 'bg-[#172820] text-white border-[#172820]'
                                : 'bg-white border-[#D7D1C4] hover:border-[#172820]'
                            }`}
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            aria-label="Remove image"
                            onClick={() => removeImageFromProductGallery(imgUrl)}
                            className="px-1.5 py-0.5 border border-red-200 text-red-600 bg-white hover:bg-red-50"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Colors & Variant Image Mapping */}
              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#747C6D] font-semibold border-b border-[#D7D1C4] pb-1.5 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" /> 3. Colors &amp; Variant Photo Mapping
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((col) => {
                    const active = editingProduct.colors.includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => toggleProductColor(col)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border transition-colors ${
                          active
                            ? 'bg-[#172820] text-white border-[#172820]'
                            : 'bg-white border-[#D7D1C4] hover:border-[#172820]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: getColorHex(col) }}
                        />
                        <span>{col}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    id="adm-custom-color"
                    type="text"
                    value={customColorInput}
                    onChange={(e) => setCustomColorInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomColor();
                      }
                    }}
                    placeholder="Add custom colorway (e.g. Moss Olive)"
                    className="px-3 py-1.5 border border-[#D7D1C4] bg-white flex-1 min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={addCustomColor}
                    className="px-4 py-1.5 border border-[#172820] text-[#172820] font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                  >
                    + Add Color
                  </button>
                </div>

                {/* Active selected colors with per-color variant photo selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {editingProduct.colors.map((col) => (
                    <div
                      key={col}
                      className="border border-[#D7D1C4] bg-[#F8F6F0] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: getColorHex(col) }}
                        />
                        <span className="font-semibold text-[#172820] truncate">{col}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`Variant image for ${col}`}
                          value={editingProduct.colorImages?.[col] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              colorImages: {
                                ...(editingProduct.colorImages || {}),
                                [col]: e.target.value,
                              },
                            })
                          }
                          className="px-2 py-1 border border-[#D7D1C4] bg-white max-w-[140px]"
                        >
                          <option value="">Default Front</option>
                          {editingProduct.images.map((u, idx) => (
                            <option key={u} value={u}>
                              Gallery #{idx + 1}
                            </option>
                          ))}
                        </select>
                        {editingProduct.colors.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove color ${col}`}
                            onClick={() => toggleProductColor(col)}
                            className="px-1.5 py-1 border border-[#D7D1C4] bg-white text-red-600 hover:bg-red-50"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 4: Sizes & Inventory Matrix */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7D1C4] pb-1.5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#747C6D] font-semibold flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5" /> 4. Sizes &amp; Stock by Size
                  </p>
                  <span className="font-mono-num text-[11px] font-semibold text-[#172820]">
                    Total Stock:{' '}
                    {editingProduct.sizes.reduce(
                      (sum, s) => sum + Math.max(0, Number(editingProduct.sizeStock?.[s] ?? 4)),
                      0
                    )}
                  </span>
                </div>

                {/* Size presets + quick toggle chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#747C6D] mr-1">Presets:</span>
                  {Object.entries(SIZE_PRESETS).map(([label, preset]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applySizePreset(preset)}
                      className="px-2.5 py-1 border border-[#D7D1C4] bg-[#F8F6F0] hover:border-[#172820] text-[11px]"
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const nextStock: Record<string, number> = {};
                      for (const s of editingProduct.sizes) nextStock[s] = 5;
                      setEditingProduct({ ...editingProduct, sizeStock: nextStock });
                    }}
                    className="ml-auto px-2.5 py-1 border border-[#172820] text-[#172820] text-[11px] font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                  >
                    Fill All = 5
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set([...QUICK_SIZE_OPTIONS, ...editingProduct.sizes])).map((sz) => {
                    const active = editingProduct.sizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => toggleProductSize(sz)}
                        className={`px-3 py-1 border font-semibold transition-colors ${
                          active
                            ? 'bg-[#172820] text-white border-[#172820]'
                            : 'bg-white border-[#D7D1C4] text-[#747C6D] hover:border-[#172820] hover:text-[#172820]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                  <div className="flex items-center gap-1 ml-1">
                    <input
                      id="adm-custom-size"
                      type="text"
                      value={customSizeInput}
                      onChange={(e) => setCustomSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomSize();
                        }
                      }}
                      placeholder="Custom size"
                      className="px-2 py-1 border border-[#D7D1C4] bg-white w-24"
                    />
                    <button
                      type="button"
                      onClick={addCustomSize}
                      className="px-2.5 py-1 border border-[#172820] text-[#172820] font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Stock per size */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {editingProduct.sizes.map((s) => {
                    const qty = editingProduct.sizeStock?.[s] ?? 4;
                    return (
                      <div key={s} className="border border-[#D7D1C4] p-2 bg-[#F8F6F0]">
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor={`adm-stock-${s}`} className="text-[11px] font-bold text-[#172820]">
                            {s}
                          </label>
                          {qty === 0 && <span className="text-[9px] text-red-600 font-semibold">OOS</span>}
                        </div>
                        <input
                          id={`adm-stock-${s}`}
                          type="number"
                          min={0}
                          value={qty}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              sizeStock: {
                                ...(editingProduct.sizeStock || {}),
                                [s]: Math.max(0, Number(e.target.value)),
                              },
                            })
                          }
                          className="w-full border border-[#D7D1C4] bg-white px-2 py-1 font-mono-num"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 5: Material, Care & Specifications */}
              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#747C6D] font-semibold border-b border-[#D7D1C4] pb-1.5">
                  5. Material, Care &amp; Specifications
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="adm-prod-material" className="block font-semibold mb-1">
                      Fabric / Material
                    </label>
                    <input
                      id="adm-prod-material"
                      placeholder="100% Combed Organic Cotton · 500gsm"
                      value={editingProduct.material || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, material: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-prod-care" className="block font-semibold mb-1">
                      Care Instructions
                    </label>
                    <input
                      id="adm-prod-care"
                      placeholder="Cold wash inside out · Do not tumble dry."
                      value={editingProduct.fabricAndCare || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, fabricAndCare: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D7D1C4] bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1.5">Key Specifications</label>
                  <div className="space-y-1.5 mb-2">
                    {(editingProduct.specifications || []).map((spec, idx) => (
                      <div
                        key={`${spec}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 border border-[#D7D1C4] bg-[#F8F6F0]"
                      >
                        <span>{spec}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              specifications: (editingProduct.specifications || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="text-red-600 font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      id="adm-new-spec"
                      type="text"
                      value={newSpecInput}
                      onChange={(e) => setNewSpecInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = newSpecInput.trim();
                          if (clean) {
                            setEditingProduct({
                              ...editingProduct,
                              specifications: [...(editingProduct.specifications || []), clean],
                            });
                            setNewSpecInput('');
                          }
                        }
                      }}
                      placeholder="Add specification (e.g. Double-layered structured hood)"
                      className="flex-1 px-3 py-1.5 border border-[#D7D1C4] bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newSpecInput.trim();
                        if (!clean) return;
                        setEditingProduct({
                          ...editingProduct,
                          specifications: [...(editingProduct.specifications || []), clean],
                        });
                        setNewSpecInput('');
                      }}
                      className="px-4 py-1.5 border border-[#172820] text-[#172820] font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                    >
                      + Add Spec
                    </button>
                  </div>
                </div>
              </div>

              {/* Section 6: Merchandising Flags */}
              <div className="flex flex-wrap gap-4 pt-1 border-t border-[#D7D1C4]">
                {(
                  [
                    ['published', 'Published'],
                    ['newArrival', 'New Arrival'],
                    ['bestSeller', 'Best Seller'],
                    ['trending', 'Trending'],
                    ['featured', 'Featured'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="inline-flex items-center gap-1.5 pt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct[field])}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, [field]: e.target.checked })
                      }
                    />
                    <span className="font-medium">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex justify-end gap-2 border-t border-[#D7D1C4] px-6 py-4 bg-[#F8F6F0]">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 border border-[#D7D1C4] bg-white text-[#252A26] text-xs font-semibold hover:border-[#172820]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingImage}
                className="px-6 py-2 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors disabled:opacity-50"
              >
                {isNewProduct ? 'Create Product' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
