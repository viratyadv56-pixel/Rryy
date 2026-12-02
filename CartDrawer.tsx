import { useState } from 'react';
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Coupon, StoreConfig } from '../types/zevrn';
import {
  buildAbandonedCartWhatsAppMessage,
  buildWhatsAppUrl,
  calculateCartTotals,
  formatINR,
} from '../utils/commerce';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  storeConfig: StoreConfig;
  activeCoupon: Coupon | null;
  referralApplied: boolean;
  requireLoginForCheckout?: boolean;
  isSignedIn?: boolean;
  onClose: () => void;
  onUpdateQty: (productId: string, size: string, color: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string, color: string) => void;
  onApplyCouponCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onClearCoupon: () => void;
  onToggleReferral: (referralCode: string) => void;
  onViewCartPage: () => void;
  onProceedCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  storeConfig,
  activeCoupon,
  referralApplied,
  requireLoginForCheckout = true,
  isSignedIn = false,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyCouponCode,
  onClearCoupon,
  onToggleReferral,
  onViewCartPage,
  onProceedCheckout,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [referralInput, setReferralInput] = useState('');

  if (!open) return null;

  const totals = calculateCartTotals(
    items,
    activeCoupon,
    storeConfig.freeShippingThreshold,
    storeConfig.shippingFee,
    referralApplied
  );

  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await onApplyCouponCode(couponInput);
    setCouponFeedback(res.message);
  };

  const whatsappFollowupUrl = buildWhatsAppUrl(
    buildAbandonedCartWhatsAppMessage(items, totals.total)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end bg-[#172820]/65 backdrop-blur-sm"
    >
      <div className="w-full max-w-md h-full bg-[#F8F6F0] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] flex flex-col border-l border-[#D7D1C4] dark:border-[#2D4035]">
        <div className="px-6 py-4 bg-[#172820] text-[#F8F6F0] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#B49A75]" />
            <h2 className="font-display text-xl font-semibold">Your Bag ({totals.itemCount})</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-10 h-10 border border-white/20 text-[#F8F6F0] flex items-center justify-center hover:border-[#B49A75]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Shipping Progress Bar */}
        <div className="px-6 py-3 bg-[#E8E0D1]/65 dark:bg-[#15231C] border-b border-[#D7D1C4] dark:border-[#2D4035]">
          <p className="text-xs font-medium text-[#172820] dark:text-[#E8E0D1] mb-1.5">
            {totals.freeShippingRemaining === 0 && items.length > 0
              ? 'Complimentary Express Shipping unlocked.'
              : items.length === 0
                ? `Free Express Shipping on orders above ${formatINR(storeConfig.freeShippingThreshold)}`
                : `Add ${formatINR(totals.freeShippingRemaining)} more for Free Express Shipping`}
          </p>
          <div className="h-1 w-full bg-[#D7D1C4] dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#172820] dark:bg-[#B49A75] transition-all duration-300"
              style={{ width: `${totals.freeShippingProgressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                Your bag is empty
              </p>
              <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
                Explore ZEVRN heavyweight streetwear and architectural outerwear.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex gap-4 p-3.5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035]"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-24 object-cover object-top bg-[#E8E0D1] shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0] line-clamp-1">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.size, item.color)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#747C6D] hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-0.5">
                      Size {item.size} · {item.color}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813]">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => onUpdateQty(item.productId, item.size, item.color, -1)}
                        className="w-8 h-8 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-mono-num font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => onUpdateQty(item.productId, item.size, item.color, 1)}
                        className="w-8 h-8 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono-num text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}

          {items.length > 0 && (
            <div className="space-y-3 pt-2">
              <form onSubmit={handleCouponSubmit} className="flex gap-2">
                <input
                  type="text"
                  aria-label="Coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. ZEVRN10)"
                  className="flex-1 px-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-xs font-mono-num uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
                >
                  Apply
                </button>
              </form>
              {activeCoupon && (
                <div className="flex items-center justify-between text-xs text-[#172820] dark:text-[#A5AA91]">
                  <span>
                    Code <strong>{activeCoupon.code}</strong> active
                  </span>
                  <button type="button" onClick={onClearCoupon} className="underline">
                    Remove
                  </button>
                </div>
              )}
              {couponFeedback && (
                <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">{couponFeedback}</p>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Referral code"
                  value={referralInput}
                  onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                  placeholder="Friend referral code (₹300 off)"
                  className="flex-1 px-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-xs font-mono-num uppercase"
                />
                <button
                  type="button"
                  onClick={() => onToggleReferral(referralInput || 'ZEVRN-FRIEND')}
                  className="px-4 py-2.5 border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors"
                >
                  {referralApplied ? 'Applied' : 'Redeem'}
                </button>
              </div>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] space-y-3">
            <div className="space-y-1.5 text-sm">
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
                <span>COD Shipping</span>
                <span className="font-mono-num">
                  {totals.shippingFee === 0 ? 'Free' : formatINR(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#172820] dark:text-[#F8F6F0] pt-2 border-t border-[#D7D1C4] dark:border-[#2D4035]">
                <span>Pay on Delivery</span>
                <span className="font-mono-num">{formatINR(totals.total)}</span>
              </div>
            </div>

            {requireLoginForCheckout && !isSignedIn && (
              <p className="text-[11px] text-[#252A26] dark:text-[#E8E0D1] bg-[#E8E0D1]/55 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] px-3 py-2">
                Sign in required before checkout — your bag stays saved.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onViewCartPage}
                className="py-3 min-h-[44px] border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors"
              >
                View Full Cart
              </button>
              <button
                type="button"
                onClick={onProceedCheckout}
                className="py-3 min-h-[44px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold hover:bg-[#1F362B]"
              >
                {requireLoginForCheckout && !isSignedIn ? 'Sign In to Checkout' : 'Checkout (COD)'}
              </button>
            </div>

            <a
              href={whatsappFollowupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[40px] border border-[#D7D1C4] dark:border-[#2D4035] text-xs font-semibold text-[#172820] dark:text-[#E8E0D1] hover:border-[#172820] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#B49A75]" />
              <span>Save Bag on WhatsApp (7838990698)</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
