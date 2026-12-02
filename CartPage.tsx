import { useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem, Coupon, StoreConfig } from '../types/zevrn';
import { calculateCartTotals, formatINR } from '../utils/commerce';

interface CartPageProps {
  items: CartItem[];
  storeConfig: StoreConfig;
  activeCoupon: Coupon | null;
  referralApplied: boolean;
  requireLoginForCheckout?: boolean;
  isSignedIn?: boolean;
  onUpdateQty: (productId: string, size: string, color: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string, color: string) => void;
  onApplyCouponCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onClearCoupon: () => void;
  onContinueShopping: () => void;
  onProceedCheckout: () => void;
}

export function CartPage({
  items,
  storeConfig,
  activeCoupon,
  referralApplied,
  requireLoginForCheckout = true,
  isSignedIn = false,
  onUpdateQty,
  onRemoveItem,
  onApplyCouponCode,
  onClearCoupon,
  onContinueShopping,
  onProceedCheckout,
}: CartPageProps) {
  const [couponInput, setCouponInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const totals = calculateCartTotals(
    items,
    activeCoupon,
    storeConfig.freeShippingThreshold,
    storeConfig.shippingFee,
    referralApplied
  );

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await onApplyCouponCode(couponInput);
    setFeedback(res.message);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-24 md:pb-16 zevrn-page-enter">
      <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#D7D1C4] dark:border-[#2D4035] mb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B49A75] font-semibold">
            Shopping Cart
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
            Your Bag ({totals.itemCount})
          </h1>
        </div>
        <button
          type="button"
          onClick={onContinueShopping}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#172820] dark:text-[#E8E0D1] underline hover:text-[#B49A75]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="py-20 text-center bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-4">
          <ShoppingBag className="w-8 h-8 mx-auto text-[#B49A75]" />
          <p className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Your cart is currently empty
          </p>
          <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
            Explore Drop 04 streetwear hoodies, cargos, and architectural silhouettes.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="px-7 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold hover:bg-[#1F362B]"
          >
            Explore Shop
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex gap-4 sm:gap-6 p-4 sm:p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035]"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-24 h-32 object-cover object-top bg-[#E8E0D1] shrink-0"
                />
                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#B49A75] font-medium">
                        {item.category}
                      </p>
                      <h2 className="font-semibold text-base text-[#172820] dark:text-[#F8F6F0] mt-0.5">
                        {item.name}
                      </h2>
                      <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] bg-[#E8E0D1]/45 dark:bg-[#1D2E25] inline-block px-2 py-0.5 mt-1.5">
                        Size {item.size} · {item.color}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId, item.size, item.color)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#747C6D] hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <div className="inline-flex items-center border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813]">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => onUpdateQty(item.productId, item.size, item.color, -1)}
                        className="w-9 h-9 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono-num font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => onUpdateQty(item.productId, item.size, item.color, 1)}
                        className="w-9 h-9 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono-num font-bold text-base text-[#172820] dark:text-[#F8F6F0]">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-5 sticky top-24">
              <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                Order Summary
              </h2>

              <form onSubmit={handleCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (ZEVRN10)"
                  className="flex-1 px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-xs font-mono-num uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
                >
                  Apply
                </button>
              </form>
              {activeCoupon && (
                <div className="flex justify-between text-xs text-[#172820] dark:text-[#A5AA91]">
                  <span>Applied: {activeCoupon.code}</span>
                  <button type="button" onClick={onClearCoupon} className="underline">
                    Remove
                  </button>
                </div>
              )}
              {feedback && <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">{feedback}</p>}

              <div className="space-y-2.5 text-sm border-t border-[#D7D1C4] dark:border-[#2D4035] pt-4">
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
                  <span>Total (COD)</span>
                  <span className="font-mono-num">{formatINR(totals.total)}</span>
                </div>
              </div>

              {requireLoginForCheckout && !isSignedIn && (
                <p className="text-xs text-[#252A26] dark:text-[#E8E0D1] bg-[#E8E0D1]/55 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] px-3.5 py-2.5">
                  Please sign in or create an account before checkout — your bag items stay saved.
                </p>
              )}

              <button
                type="button"
                onClick={onProceedCheckout}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors"
              >
                <span>
                  {requireLoginForCheckout && !isSignedIn
                    ? 'Sign In to Proceed to Checkout'
                    : 'Proceed to Checkout'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
