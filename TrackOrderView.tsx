import { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, PackageCheck, Search, Star, Truck } from 'lucide-react';
import type { OrderStatus, OrderTrackingRecord } from '../types/zevrn';
import { lookupOrderTracking } from '../services/firestoreService';
import { buildWhatsAppUrl, formatINR } from '../utils/commerce';

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

function resolveStepIndex(status: OrderStatus): number {
  if (status === 'pending' || status === 'placed') return 0;
  if (status === 'confirmed' || status === 'processing') return 1;
  if (status === 'packed') return 2;
  if (status === 'shipped' || status === 'out_for_delivery') return 3;
  if (status === 'delivered') return 4;
  return -1;
}

interface TrackOrderViewProps {
  initialQuery?: string;
  onOpenProductCatalog: () => void;
}

export function TrackOrderView({ initialQuery = '', onOpenProductCatalog }: TrackOrderViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<OrderTrackingRecord[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const runLookup = async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const found = await lookupOrderTracking(q);
      setResults(found);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      void runLookup(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(query);
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-24 md:pb-16 space-y-8 zevrn-page-enter">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-[#B49A75] font-semibold">
          Live Dispatch Status
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
          Track Your ZEVRN Order
        </h1>
        <p className="text-sm text-[#747C6D] dark:text-[#A5AA91] mt-2">
          Enter your Order ID (e.g. <span className="font-mono-num">ZEV-112489</span>) or 10-digit
          mobile number used at checkout.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#747C6D]" />
          <input
            type="text"
            aria-label="Order ID or Phone Number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Order ID (ZEV-112489) or Phone (9820456789)"
            className="w-full pl-11 pr-4 py-3.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-7 py-3.5 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] whitespace-nowrap shrink-0"
        >
          {loading ? 'Searching...' : 'Track Order'}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-[#747C6D] dark:text-[#A5AA91]">
        <span>Sample orders:</span>
        <button
          type="button"
          onClick={() => {
            setQuery('ZEV-112489');
            void runLookup('ZEV-112489');
          }}
          className="font-mono-num underline hover:text-[#172820] dark:hover:text-[#F8F6F0]"
        >
          ZEV-112489
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => {
            setQuery('ZEV-112041');
            void runLookup('ZEV-112041');
          }}
          className="font-mono-num underline hover:text-[#172820] dark:hover:text-[#F8F6F0]"
        >
          ZEV-112041
        </button>
      </div>

      {searched && results.length === 0 && (
        <div className="p-8 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] text-center space-y-3">
          <p className="font-semibold text-[#172820] dark:text-[#F8F6F0]">
            No matching orders found for &ldquo;{query}&rdquo;
          </p>
          <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
            Double check your Order ID or reach our concierge on WhatsApp 7838990698.
          </p>
        </div>
      )}

      <div className="space-y-6">
        {results.map((order) => {
          const activeStepIdx = resolveStepIndex(order.status);
          const isCancelledOrReturned =
            order.status === 'cancelled' || order.status === 'returned';

          return (
            <div
              key={order.orderId}
              className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D7D1C4] dark:border-[#2D4035] pb-4">
                <div>
                  <div className="flex items-center gap-2.5 text-xs text-[#747C6D] dark:text-[#A5AA91]">
                    <span className="font-mono-num font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      {order.orderId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{order.customerInitials}</span>
                    <span aria-hidden="true">·</span>
                    <span>{order.city}</span>
                  </div>
                  <p className="font-mono-num text-lg font-bold text-[#172820] dark:text-[#F8F6F0] mt-1">
                    {formatINR(order.total)}{' '}
                    <span className="text-xs font-sans font-medium text-[#747C6D] dark:text-[#A5AA91]">
                      (COD {order.codStatus})
                    </span>
                  </p>
                  {order.trackingNumber && (
                    <p className="text-xs font-mono-num text-[#747C6D] dark:text-[#A5AA91] mt-1">
                      {order.courier || 'Courier'}: {order.trackingNumber}
                    </p>
                  )}
                </div>

                <a
                  href={buildWhatsAppUrl(`Hi ZEVRN, checking status for order ${order.orderId}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#172820] dark:border-[#A5AA91] text-[#172820] dark:text-[#F8F6F0] text-xs font-semibold hover:bg-[#172820] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Support</span>
                </a>
              </div>

              {isCancelledOrReturned ? (
                <div className="p-4 bg-red-500/10 text-red-700 dark:text-red-300 text-sm font-semibold capitalize">
                  Order Status: {order.status}
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {STEPS.map((step, idx) => {
                    const done = idx <= activeStepIdx;
                    return (
                      <div key={step.key} className="text-center space-y-1.5">
                        <div
                          className={`mx-auto w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${
                            done
                              ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                              : 'bg-[#E8E0D1] dark:bg-[#1D2E25] text-[#747C6D]'
                          }`}
                        >
                          {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                        </div>
                        <p
                          className={`text-[11px] font-medium ${
                            done ? 'text-[#172820] dark:text-[#F8F6F0]' : 'text-[#747C6D]'
                          }`}
                        >
                          {step.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="text-xs text-[#252A26]/85 dark:text-[#E8E0D1] space-y-1">
                <p className="font-semibold text-[#172820] dark:text-[#F8F6F0]">Items in shipment:</p>
                {order.itemsSummary.map((line, i) => (
                  <p key={i}>• {line}</p>
                ))}
              </div>

              {order.status === 'delivered' && (
                <div className="p-4 bg-[#E8E0D1]/55 dark:bg-[#1D2E25] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <Star className="w-4 h-4 text-[#B49A75] shrink-0" />
                    <span>
                      Delivered smoothly? Share your fit review with the ZEVRN community.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenProductCatalog}
                    className="px-4 py-2 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Leave a Review
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
        <div className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] flex items-start gap-3">
          <PackageCheck className="w-5 h-5 text-[#B49A75] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
              Same-Day Confirmation
            </p>
            <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
              All Cash on Delivery orders are confirmed via WhatsApp or quick call before dispatch.
            </p>
          </div>
        </div>
        <div className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] flex items-start gap-3">
          <Truck className="w-5 h-5 text-[#B49A75] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
              Pan-India Insured Dispatch
            </p>
            <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
              Delivered in 2–5 business days across metros and Tier-2 cities with Cash on Delivery.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
