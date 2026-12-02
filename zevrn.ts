export type ProductCategory = 'suits' | 'streetwear' | 'accessories';

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  collectionTag?: string;
  price: number;
  compareAtPrice?: number;
  discountPercent: number;
  description: string;
  material?: string;
  specifications?: string[];
  fabricAndCare?: string;
  images: string[];
  frontImage?: string;
  backImage?: string;
  rackImage?: string;
  colorImages?: Record<string, string>;
  sizes: string[];
  unavailableSizes?: string[];
  sizeStock?: Record<string, number>;
  colors: string[];
  stock: number;
  published?: boolean;
  trending: boolean;
  featured: boolean;
  bestSeller?: boolean;
  newArrival?: boolean;
  rackOrder?: number;
  completeTheLookIds?: string[];
  ratingAvg?: number;
  reviewCount?: number;
  viewerSeed?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  city?: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  orderRef?: string;
  status?: ReviewStatus;
  featured?: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  image: string;
  category: ProductCategory;
  size: string;
  color: string;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type CodStatus = 'pending' | 'collected' | 'refunded';

export type CodConfirmationMethod = 'whatsapp' | 'call' | 'none';

export interface OrderItem {
  productId: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export interface OrderRecord {
  orderId: string;
  customerId?: string;
  customerName: string;
  email?: string;
  phone: string;
  phoneHash: string;
  houseNo?: string;
  street?: string;
  landmark?: string;
  address: string;
  city: string;
  state?: string;
  pincode: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  couponCode?: string;
  referralCode?: string;
  paymentMethod: 'COD';
  codStatus: CodStatus;
  codConfirmationMethod: CodConfirmationMethod;
  codConfirmed: boolean;
  status: OrderStatus;
  trackingNumber?: string;
  courier?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTrackingRecord {
  orderId: string;
  customerInitials: string;
  city: string;
  status: OrderStatus;
  codStatus: CodStatus;
  codConfirmed: boolean;
  itemCount: number;
  total: number;
  itemsSummary: string[];
  trackingNumber?: string;
  courier?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  code: string;
  discountType: 'percent' | 'flat';
  value: number;
  minOrder: number;
  maxUses?: number;
  expiresAt?: string;
  active: boolean;
  usageCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreConfig {
  announcementText: string;
  showAnnouncementBar?: boolean;
  announcementScrolling?: boolean;
  showScrollerTicker?: boolean;
  scrollerText?: string;
  scrollerSpeed?: 'slow' | 'normal' | 'fast';
  heroKicker?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaText?: string;
  heroImage?: string;
  heroSlide2Kicker?: string;
  heroSlide2Title?: string;
  heroSlide2Subtitle?: string;
  heroSlide2CtaText?: string;
  heroSlide2Image?: string;
  showCountdownStrip?: boolean;
  saleBannerKicker?: string;
  saleBannerTitle: string;
  salePromoCode?: string;
  saleEndsAtIso: string;
  freeShippingThreshold: number;
  shippingFee: number;
  rackKicker?: string;
  rackHeading?: string;
  newArrivalsKicker?: string;
  newArrivalsTitle?: string;
  bestSellersKicker?: string;
  bestSellersTitle?: string;
  showCollectionsBanner?: boolean;
  collectionsKicker?: string;
  collectionsHeading?: string;
  collection1Kicker?: string;
  collection1Title?: string;
  collection1Image?: string;
  collection1Category?: 'all' | 'suits' | 'streetwear' | 'accessories';
  collection2Kicker?: string;
  collection2Title?: string;
  collection2Image?: string;
  collection2Category?: 'all' | 'suits' | 'streetwear' | 'accessories';
  featuredSpotlightKicker?: string;
  brandStoryKicker?: string;
  aboutHeadline?: string;
  aboutStory?: string;
  aboutMission?: string;
  aboutVision?: string;
  stat1Value?: string;
  stat1Label?: string;
  stat2Value?: string;
  stat2Label?: string;
  stat3Value?: string;
  stat3Label?: string;
  showReviews?: boolean;
  reviewsKicker?: string;
  reviewsHeading?: string;
  showLookbook?: boolean;
  lookbookKicker?: string;
  instagramHandle?: string;
  instagramUrl?: string;
  lookbookCtaText?: string;
  lookbookImages?: string[];
  newsletterKicker?: string;
  newsletterTitle?: string;
  newsletterSubtitle?: string;
  newsletterButtonText?: string;
  footerTagline?: string;
  footerDescription?: string;
  contactEmail?: string;
  contactPhone?: string;
  adminNotificationPhone?: string;
  autoNotifyAdminOnOrder?: boolean;
  adminNotifyChannel?: 'whatsapp' | 'sms' | 'webhook';
  requireLoginForCheckout?: boolean;
  showHangingRack?: boolean;
  showNewArrivals?: boolean;
  showBestSellers?: boolean;
  showFeaturedEditorial?: boolean;
  showBrandStory?: boolean;
  showNewsletter?: boolean;
  updatedAt?: string;
}

export interface AdminOrderNotification {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  recipientPhone: string;
  channel: 'whatsapp' | 'sms' | 'webhook';
  status: 'auto_dispatched' | 'ready_whatsapp' | 'acknowledged' | 'failed';
  total: number;
  itemsSummary: string;
  city: string;
  messageText: string;
  whatsappDispatchUrl: string;
  providerNote?: string;
  acknowledgedAt?: string;
  createdAt: string;
}

export interface CustomerNote {
  phoneHash: string;
  tags: string[];
  notes: string;
  updatedAt?: string;
}

export interface VipCustomerSummary {
  phone: string;
  phoneHash: string;
  customerName: string;
  email?: string;
  city: string;
  orderCount: number;
  totalSpend: number;
  lastOrderAt: string;
  rank: number;
  tier: 'Obsidian VIP' | 'Gold Circle' | 'Member';
  tags: string[];
  notes: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  houseNo: string;
  street: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CustomerAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  addresses: SavedAddress[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactSubmission {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'replied' | 'resolved';
  createdAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  size: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderId?: string;
  actor: string;
  createdAt: string;
}

export interface AiActivityLog {
  id: string;
  action: 'assistant' | 'description' | 'marketing' | 'insights';
  prompt: string;
  responsePreview: string;
  actorEmail: string;
  createdAt: string;
}
