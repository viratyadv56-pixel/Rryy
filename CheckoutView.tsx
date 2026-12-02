import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type {
  CartItem,
  CodConfirmationMethod,
  Coupon,
  OrderRecord,
  StoreConfig,
} from '../types/zevrn';
import {
  buildCodConfirmationMessage,
  buildWhatsAppUrl,
  calculateCartTotals,
  formatINR,
  generateOrderId,
  hashPhoneSha256,
  normalizePhone,
  validateCheckoutInput,
} from '../utils/commerce';
import { createCodOrder } from '../services/firestoreService';

interface CheckoutViewProps {
  items: CartItem[];
  storeConfig: StoreConfig;
  activeCoupon: Coupon | null;
  referralApplied: boolean;
  onBack: () => void;
  onOrderSuccess: (order: OrderRecord) => void;
}

export function CheckoutView({
  items,
  storeConfig,
  activeCoupon,
  referralApplied,
  onBack,
  onOrderSuccess,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [codConfirmationMethod, setCodConfirmationMethod] =
    useState<CodConfirmationMethod>('whatsapp');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const totals = calculateCartTotals(
    items,
    activeCoupon,
    storeConfig.freeShippingThreshold,
    storeConfig.shippingFee,
    referralApplied
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutInput({
      customerName,
      phone,
      address,
      city,
      pincode,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const cleanPhone = normalizePhone(phone);
      const phoneHash = await hashPhoneSha256(cleanPhone);
      const orderId = generateOrderId();

      const created = await createCodOrder({
        orderId,
        customerName: customerName.trim(),
        phone: cleanPhone,
        phoneHash,
        address: address.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
          unitPrice: i.price,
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
        status: 'placed',
      });

      onOrderSuccess(created);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4 zevrn-page-enter">
        <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
          Your bag is empty
        </h1>
        <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
          Add a streetwear piece before checking out.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold"
        >
          Return to Catalog
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 md:pb-16 zevrn-page-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820] dark:hover:text-[#F8F6F0] mb-6 min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Store</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#B49A75] font-semibold">
              Express COD Checkout
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
              Delivery Details
            </h1>
          </div>

          <div className="bg-[#172820] text-[#F8F6F0] border border-[#2D4035] p-5 flex items-start gap-3.5">
            <ShieldCheck className="w-5 h-5 text-[#B49A75] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">
                Cash on Delivery Only — Pay when your order arrives
              </p>
              <p className="text-xs text-[#E8E0D1] mt-1 leading-relaxed">
                No online payment or card required today. Inspect your package and pay{' '}
                <strong className="text-white font-mono-num">{formatINR(totals.total)}</strong>{' '}
                in cash at your doorstep upon delivery.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="chk-name" className="block text-xs font-semibold mb-1.5">
                Full Name
              </label>
              <input
                id="chk-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Aarav Malhotra"
                className="w-full px-4 py-3 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.customerName && (
                <p className="text-xs text-red-700 mt-1">{errors.customerName}</p>
              )}
            </div>

            <div>
              <label htmlFor="chk-phone" className="block text-xs font-semibold mb-1.5">
                Mobile Number (WhatsApp / Call)
              </label>
              <input
                id="chk-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9811234567"
                className="w-full px-4 py-3 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
              />
              {errors.phone && (
                <p className="text-xs text-red-700 mt-1">{errors.phone}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="chk-address" className="block text-xs font-semibold mb-1.5">
              Complete Delivery Address
            </label>
            <textarea
              id="chk-address"
              rows={3}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House/Flat No., Building, Street, Nearby Landmark"
              className="w-full px-4 py-3 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
            {errors.address && (
              <p className="text-xs text-red-700 mt-1">{errors.address}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="chk-city" className="block text-xs font-semibold mb-1.5">
                City
              </label>
              <input
                id="chk-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="New Delhi"
                className="w-full px-4 py-3 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              {errors.city && (
                <p className="text-xs text-red-700 mt-1">{errors.city}</p>
              )}
            </div>

            <div>
              <label htmlFor="chk-pincode" className="block text-xs font-semibold mb-1.5">
                Pincode (6 digits)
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
                className="w-full px-4 py-3 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
              />
              {errors.pincode && (
                <p className="text-xs text-red-700 mt-1">{errors.pincode}</p>
              )}
            </div>
          </div>

          <div className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-3">
            <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
              COD Dispatch Verification
            </p>
            <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
              To ensure fast dispatch and avoid fake orders, choose how you prefer to verify your
              Cash on Delivery order:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCodConfirmationMethod('whatsapp')}
                className={`flex items-center gap-2.5 p-3.5 border text-left text-xs font-semibold transition-colors ${
                  codConfirmationMethod === 'whatsapp'
                    ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                    : 'border-[#D7D1C4] dark:border-[#2D4035]'
                }`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Confirm via WhatsApp (Fastest)</span>
              </button>

              <button
                type="button"
                onClick={() => setCodConfirmationMethod('call')}
                className={`flex items-center gap-2.5 p-3.5 border text-left text-xs font-semibold transition-colors ${
                  codConfirmationMethod === 'call'
                    ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                    : 'border-[#D7D1C4] dark:border-[#2D4035]'
                }`}
              >
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>Confirm via Verification Call</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 min-h-[52px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Placing COD Order...'
              : `Place COD Order · Pay ${formatINR(totals.total)} on Delivery`}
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
                    referrerPolicy="no-referrer"
                    className="w-14 h-16 object-cover object-top bg-[#E8E0D1] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold line-clamp-1">{item.name}</p>
                    <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
                      Size {item.size} · {item.color} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-semibold">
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
                  <span>Promo / Referral Discount</span>
                  <span className="font-mono-num">-{formatINR(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#747C6D] dark:text-[#A5AA91]">
                <span>Express COD Delivery</span>
                <span className="font-mono-num">
                  {totals.shippingFee === 0 ? 'Free' : formatINR(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#172820] dark:text-[#F8F6F0] pt-3 border-t border-[#D7D1C4] dark:border-[#2D4035]">
                <span>Total Due on Arrival</span>
                <span className="font-mono-num">{formatINR(totals.total)}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

interface OrderConfirmationViewProps {
  order: OrderRecord;
  onTrackOrder: (orderId: string) => void;
  onContinueShopping: () => void;
}

export function OrderConfirmationView({
  order,
  onTrackOrder,
  onContinueShopping,
}: OrderConfirmationViewProps) {
  const [copiedRef, setCopiedRef] = useState(false);
  const referralShareCode = `ZEVRN-${order.orderId.slice(-4)}`;
  const whatsappConfirmUrl = buildWhatsAppUrl(buildCodConfirmationMessage(order));

  const copyReferral = () => {
    navigator.clipboard?.writeText(referralShareCode).catch(() => {});
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 pb-24 md:pb-16 space-y-8 zevrn-page-enter">
      <div className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 sm:p-10 space-y-6">
        <div className="flex items-start gap-4">
          <CheckCircle2 className="w-8 h-8 text-[#172820] dark:text-[#A5AA91] shrink-0 mt-1" />
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#B49A75] font-semibold">
              Order Placed · Cash on Delivery
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
              Order {order.orderId} Confirmed
            </h1>
            <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] mt-2">
              Thank you, <strong>{order.customerName}</strong>. Pay{' '}
              <strong className="font-mono-num text-[#172820] dark:text-white">
                {formatINR(order.total)}
              </strong>{' '}
              when your order arrives at {order.address}, {order.city} – {order.pincode}.
            </p>
          </div>
        </div>

        {/* COD Verification Step */}
        <div className="bg-[#172820] text-[#F8F6F0] border border-[#2D4035] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">Fast-Track Your COD Dispatch</p>
            <p className="text-xs text-[#E8E0D1] mt-0.5">
              ZEVRN Admin Desk has been notified automatically for priority processing. You can also tap to send a WhatsApp confirmation to 7838990698.
            </p>
          </div>
          <a
            href={whatsappConfirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-[#F8F6F0] text-[#172820] text-xs font-semibold hover:bg-[#E8E0D1] whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Confirm COD on WhatsApp</span>
          </a>
        </div>

        {/* Itemized Receipt */}
        <div className="space-y-3 border-t border-[#D7D1C4] dark:border-[#2D4035] pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91]">
            Receipt Summary
          </p>
          {order.items.map((item, idx) => (
            <div key={idx} className="flex justify-between text-sm">
              <span>
                {item.name} ({item.size}, {item.color}) × {item.quantity}
              </span>
              <span className="font-mono-num font-semibold">
                {formatINR(item.unitPrice * item.quantity)}
              </span>
            </div>
          ))}
          <div className="flex justify-between text-sm font-bold text-[#172820] dark:text-[#F8F6F0] pt-3 border-t border-[#D7D1C4] dark:border-[#2D4035]">
            <span>Cash on Delivery Due</span>
            <span className="font-mono-num">{formatINR(order.total)}</span>
          </div>
        </div>

        {/* Referral Reward */}
        <div className="bg-[#E8E0D1]/55 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#B49A75] font-semibold">
              Referral Reward
            </p>
            <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0] mt-0.5">
              Give friends ₹300 off their first drop, earn ₹300 credit on delivery.
            </p>
          </div>
          <button
            type="button"
            onClick={copyReferral}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#172820] dark:border-[#A5AA91] bg-[#FFFFFF] dark:bg-[#0E1813] text-xs font-mono-num font-semibold shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copiedRef ? 'Copied!' : referralShareCode}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={() => onTrackOrder(order.orderId)}
            className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B]"
          >
            <Truck className="w-4 h-4" />
            <span>Track Order Status</span>
          </button>
          <button
            type="button"
            onClick={onContinueShopping}
            className="flex-1 py-3.5 min-h-[48px] border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-sm font-semibold hover:bg-[#172820] hover:text-white transition-colors"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </main>
  );
}
