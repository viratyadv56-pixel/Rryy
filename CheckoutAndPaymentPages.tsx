import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  MapPin,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { useCustomerAuth } from '../context/AuthContext';
import type {
  CartItem,
  CodConfirmationMethod,
  Coupon,
  OrderRecord,
  StoreConfig,
} from '../types/zevrn';
import {
  calculateCartTotals,
  formatINR,
  generateOrderId,
  hashPhoneSha256,
  normalizePhone,
  validateCheckoutInput,
} from '../utils/commerce';
import { createCodOrder } from '../services/firestoreService';

export interface CheckoutShippingDraft {
  customerName: string;
  email: string;
  phone: string;
  houseNo: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

interface CheckoutPageProps {
  items: CartItem[];
  storeConfig: StoreConfig;
  activeCoupon: Coupon | null;
  referralApplied: boolean;
  initialDraft: CheckoutShippingDraft | null;
  requireLogin?: boolean;
  onGoSignIn?: () => void;
  onBackToCart: () => void;
  onProceedToPayment: (draft: CheckoutShippingDraft) => void;
}

export function CheckoutPage({
  items,
  storeConfig,
  activeCoupon,
  referralApplied,
  initialDraft,
  requireLogin = true,
  onGoSignIn,
  onBackToCart,
  onProceedToPayment,
}: CheckoutPageProps) {
  const { customer } = useCustomerAuth();
  const defaultAddr = customer?.addresses.find((a) => a.isDefault) || customer?.addresses[0];

  const [customerName, setCustomerName] = useState(
    initialDraft?.customerName || defaultAddr?.fullName || customer?.fullName || ''
  );
  const [email, setEmail] = useState(initialDraft?.email || customer?.email || '');
  const [phone, setPhone] = useState(
    initialDraft?.phone || defaultAddr?.phone || customer?.phone || ''
  );
  const [houseNo, setHouseNo] = useState(initialDraft?.houseNo || defaultAddr?.houseNo || '');
  const [street, setStreet] = useState(initialDraft?.street || defaultAddr?.street || '');
  const [landmark, setLandmark] = useState(initialDraft?.landmark || defaultAddr?.landmark || '');
  const [city, setCity] = useState(initialDraft?.city || defaultAddr?.city || '');
  const [stateName, setStateName] = useState(initialDraft?.state || defaultAddr?.state || '');
  const [pincode, setPincode] = useState(initialDraft?.pincode || defaultAddr?.pincode || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!initialDraft && customer) {
      if (!customerName) setCustomerName(defaultAddr?.fullName || customer.fullName);
      if (!email) setEmail(customer.email);
      if (!phone) setPhone(defaultAddr?.phone || customer.phone);
      if (defaultAddr) {
        if (!houseNo) setHouseNo(defaultAddr.houseNo);
        if (!street) setStreet(defaultAddr.street);
        if (!city) setCity(defaultAddr.city);
        if (!stateName) setStateName(defaultAddr.state);
        if (!pincode) setPincode(defaultAddr.pincode);
      }
    }
  }, [customer, defaultAddr, initialDraft, customerName, email, phone, houseNo, street, city, stateName, pincode]);

  const totals = calculateCartTotals(
    items,
    activeCoupon,
    storeConfig.freeShippingThreshold,
    storeConfig.shippingFee,
    referralApplied
  );

  if (requireLogin && !customer) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 pb-24 zevrn-page-enter">
        <div className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-8 text-center space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-[#B49A75] font-semibold">
            Account Required
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Sign In Before Checkout
          </h1>
          <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
            For secure order tracking and instant Cash on Delivery dispatch verification, please sign in or create your ZEVRN account first. Your bag items remain saved.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
            {onGoSignIn && (
              <button
                type="button"
                onClick={onGoSignIn}
                className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold hover:bg-[#1F362B]"
              >
                Sign In / Create Account
              </button>
            )}
            <button
              type="button"
              onClick={onBackToCart}
              className="px-6 py-3 border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors"
            >
              Back to Bag
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4 zevrn-page-enter">
        <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
          Your bag is empty
        </h1>
        <button
          type="button"
          onClick={onBackToCart}
          className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
        >
          Return to Store
        </button>
      </main>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const combinedAddress = [houseNo, street, landmark].filter(Boolean).join(', ');
    const validation = validateCheckoutInput({
      customerName,
      email,
      phone,
      houseNo,
      street,
      address: combinedAddress,
      city,
      state: stateName,
      pincode,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    onProceedToPayment({
      customerName: customerName.trim(),
      email: email.trim(),
      phone: normalizePhone(phone),
      houseNo: houseNo.trim(),
      street: street.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state: stateName.trim(),
      pincode: pincode.trim(),
    });
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 md:pb-16 zevrn-page-enter">
      <button
        type="button"
        onClick={onBackToCart}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820] dark:hover:text-[#F8F6F0] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Cart</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
          <div className="border-b border-[#D7D1C4] dark:border-[#2D4035] pb-4">
            <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">
              Step 1 of 2 · Shipping Information
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
              Delivery Address
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="chk-name" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                Full Name *
              </label>
              <input
                id="chk-name"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Aarav Malhotra"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.customerName && (
                <p className="text-xs text-red-700 mt-1">{errors.customerName}</p>
              )}
            </div>

            <div>
              <label htmlFor="chk-phone" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                Mobile Number *
              </label>
              <input
                id="chk-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9811234567"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
              />
              {errors.phone && <p className="text-xs text-red-700 mt-1">{errors.phone}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="chk-email" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
              Email Address (for order updates)
            </label>
            <input
              id="chk-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
            {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="chk-house" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                House / Flat No. *
              </label>
              <input
                id="chk-house"
                required
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                placeholder="B-42"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.houseNo && <p className="text-xs text-red-700 mt-1">{errors.houseNo}</p>}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="chk-street" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                Street / Locality *
              </label>
              <input
                id="chk-street"
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Hauz Khas Enclave"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.street && <p className="text-xs text-red-700 mt-1">{errors.street}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="chk-landmark" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
              Landmark (Optional)
            </label>
            <input
              id="chk-landmark"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Near Metro Gate 2"
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="chk-city" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                City *
              </label>
              <input
                id="chk-city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="New Delhi"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.city && <p className="text-xs text-red-700 mt-1">{errors.city}</p>}
            </div>

            <div>
              <label htmlFor="chk-state" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                State *
              </label>
              <input
                id="chk-state"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Delhi"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.state && <p className="text-xs text-red-700 mt-1">{errors.state}</p>}
            </div>

            <div>
              <label htmlFor="chk-pincode" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                PIN Code (6 digits) *
              </label>
              <input
                id="chk-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="110016"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
              />
              {errors.pincode && <p className="text-xs text-red-700 mt-1">{errors.pincode}</p>}
            </div>
          </div>

          <button
            type="submit"
            data-testid="proceed-to-payment-btn"
            className="w-full inline-flex items-center justify-center gap-2 py-4 min-h-[52px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors"
          >
            <span>Proceed to Payment (Cash on Delivery)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <aside className="lg:col-span-5">
          <div className="p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-5 sticky top-24">
            <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              Order Summary
            </h2>
            <div className="space-y-3 divide-y divide-[#D7D1C4] dark:divide-[#2D4035]">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="pt-3 first:pt-0 flex items-center gap-3"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-14 h-16 object-cover object-top bg-[#E8E0D1] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0] line-clamp-1">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
                      Size {item.size} · {item.color} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#D7D1C4] dark:border-[#2D4035] space-y-2 text-sm">
              <div className="flex justify-between text-[#747C6D] dark:text-[#A5AA91]">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#172820] dark:text-[#B49A75]">
                  <span>Discount</span>
                  <span className="font-mono-num">-{formatINR(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#747C6D] dark:text-[#A5AA91]">
                <span>Shipping</span>
                <span className="font-mono-num">
                  {totals.shippingFee === 0 ? 'Free' : formatINR(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#172820] dark:text-[#F8F6F0] pt-3 border-t border-[#D7D1C4] dark:border-[#2D4035]">
                <span>Payable at Doorstep</span>
                <span className="font-mono-num">{formatINR(totals.total)}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

interface PaymentPageProps {
  items: CartItem[];
  draft: CheckoutShippingDraft | null;
  storeConfig: StoreConfig;
  activeCoupon: Coupon | null;
  referralApplied: boolean;
  requireLogin?: boolean;
  onGoSignIn?: () => void;
  onBackToCheckout: () => void;
  onOrderSuccess: (order: OrderRecord) => void;
}

export function PaymentPage({
  items,
  draft,
  storeConfig,
  activeCoupon,
  referralApplied,
  requireLogin = true,
  onGoSignIn,
  onBackToCheckout,
  onOrderSuccess,
}: PaymentPageProps) {
  const { customer } = useCustomerAuth();
  const [codConfirmationMethod, setCodConfirmationMethod] =
    useState<CodConfirmationMethod>('whatsapp');
  const [codConfirmedAck, setCodConfirmedAck] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (requireLogin && !customer) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-4 zevrn-page-enter">
        <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
          Sign In Required
        </h1>
        <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
          Please sign in before confirming your Cash on Delivery order.
        </p>
        {onGoSignIn && (
          <button
            type="button"
            onClick={onGoSignIn}
            className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
          >
            Sign In / Register
          </button>
        )}
      </main>
    );
  }

  if (!draft || items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4 zevrn-page-enter">
        <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
          Complete delivery address first
        </h1>
        <button
          type="button"
          onClick={onBackToCheckout}
          className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
        >
          Go to Checkout
        </button>
      </main>
    );
  }

  const totals = calculateCartTotals(
    items,
    activeCoupon,
    storeConfig.freeShippingThreshold,
    storeConfig.shippingFee,
    referralApplied
  );

  const fullAddress = [draft.houseNo, draft.street, draft.landmark].filter(Boolean).join(', ');

  const handleConfirmCodOrder = async () => {
    if (!codConfirmedAck) {
      setError('Please confirm Cash on Delivery terms before placing your order.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const cleanPhone = normalizePhone(draft.phone);
      const phoneHash = await hashPhoneSha256(cleanPhone);
      const orderId = generateOrderId();

      const created = await createCodOrder({
        orderId,
        customerName: draft.customerName,
        email: draft.email || undefined,
        phone: cleanPhone,
        phoneHash,
        houseNo: draft.houseNo,
        street: draft.street,
        landmark: draft.landmark || undefined,
        address: fullAddress,
        city: draft.city,
        state: draft.state,
        pincode: draft.pincode,
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
          unitPrice: i.price,
          image: i.image,
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        shippingFee: totals.shippingFee,
        total: totals.total,
        couponCode: activeCoupon?.code,
        referralCode: referralApplied ? 'ZEVRN-REF300' : undefined,
        paymentMethod: 'COD',
        codStatus: 'pending',
        codConfirmationMethod,
        codConfirmed: false,
        status: 'pending',
      });

      onOrderSuccess(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place COD order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 md:pb-16 zevrn-page-enter">
      <button
        type="button"
        onClick={onBackToCheckout}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820] dark:hover:text-[#F8F6F0] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Edit Delivery Address</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="border-b border-[#D7D1C4] dark:border-[#2D4035] pb-4">
            <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">
              Step 2 of 2 · Payment Method
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
              Cash on Delivery Only
            </h1>
          </div>

          {/* Exclusively COD Payment Card */}
          <div className="p-6 bg-[#172820] text-[#F8F6F0] border border-[#2D4035] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Banknote className="w-5 h-5 text-[#B49A75]" />
                <span className="font-semibold text-base">Cash on Delivery (Selected)</span>
              </div>
              <CheckCircle2 className="w-5 h-5 text-[#A5AA91]" />
            </div>
            <p className="text-xs text-[#E8E0D1] leading-relaxed">
              ZEVRN accepts <strong>Cash on Delivery only</strong>. Pay{' '}
              <strong className="font-mono-num text-white">{formatINR(totals.total)}</strong> when
              your order arrives at your doorstep. No online card, wallet, or bank details needed.
            </p>
          </div>

          {/* Delivery Destination Summary */}
          <div className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#B49A75] font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                Delivering To
              </span>
              <button type="button" onClick={onBackToCheckout} className="text-xs underline text-[#172820] dark:text-[#E8E0D1]">
                Change
              </button>
            </div>
            <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">{draft.customerName}</p>
            <p className="text-xs text-[#252A26]/85 dark:text-[#E8E0D1]">
              {fullAddress}, {draft.city}, {draft.state} – {draft.pincode}
            </p>
            <p className="text-xs font-mono-num text-[#747C6D] dark:text-[#A5AA91]">Mobile: {draft.phone}</p>
          </div>

          {/* COD Confirmation Preference */}
          <div className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-3">
            <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
              Dispatch Confirmation Preference
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCodConfirmationMethod('whatsapp')}
                className={`flex items-center gap-2.5 p-3.5 border text-left text-xs font-semibold transition-colors ${
                  codConfirmationMethod === 'whatsapp'
                    ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                    : 'border-[#D7D1C4] dark:border-[#2D4035] text-[#252A26] dark:text-[#E8E0D1]'
                }`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Confirm via WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setCodConfirmationMethod('call')}
                className={`flex items-center gap-2.5 p-3.5 border text-left text-xs font-semibold transition-colors ${
                  codConfirmationMethod === 'call'
                    ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                    : 'border-[#D7D1C4] dark:border-[#2D4035] text-[#252A26] dark:text-[#E8E0D1]'
                }`}
              >
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>Confirm via Quick Call</span>
              </button>
            </div>

            <label className="flex items-start gap-2.5 text-xs pt-2 cursor-pointer text-[#252A26] dark:text-[#E8E0D1]">
              <input
                type="checkbox"
                checked={codConfirmedAck}
                onChange={(e) => setCodConfirmedAck(e.target.checked)}
                className="mt-0.5 accent-[#172820]"
              />
              <span>
                I confirm my Cash on Delivery order of{' '}
                <strong className="font-mono-num">{formatINR(totals.total)}</strong> and will pay on
                delivery.
              </span>
            </label>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 font-semibold">
              {error}
            </p>
          )}

          <button
            type="button"
            data-testid="confirm-cod-order-btn"
            disabled={submitting}
            onClick={handleConfirmCodOrder}
            className="w-full py-4 min-h-[52px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Confirming COD Order...'
              : `Confirm Order · Pay ${formatINR(totals.total)} on Delivery`}
          </button>
        </div>

        <aside className="lg:col-span-5">
          <div className="p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              COD Order Total
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#747C6D] dark:text-[#A5AA91]">
                <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                <span className="font-mono-num">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#172820] dark:text-[#B49A75]">
                  <span>Discount</span>
                  <span className="font-mono-num">-{formatINR(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#747C6D] dark:text-[#A5AA91]">
                <span>Shipping</span>
                <span className="font-mono-num">
                  {totals.shippingFee === 0 ? 'Free' : formatINR(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#172820] dark:text-[#F8F6F0] pt-3 border-t border-[#D7D1C4] dark:border-[#2D4035]">
                <span>Amount Due on Arrival</span>
                <span className="font-mono-num">{formatINR(totals.total)}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 pt-2 text-xs text-[#747C6D] dark:text-[#A5AA91]">
              <ShieldCheck className="w-4 h-4 text-[#B49A75] shrink-0 mt-0.5" />
              <span>
                Stock is reserved immediately upon confirmation
                {storeConfig.autoNotifyAdminOnOrder !== false
                  ? ' and ZEVRN Admin Desk is notified automatically.'
                  : '.'}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
