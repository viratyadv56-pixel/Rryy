import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { StoreConfig } from '../types/zevrn';
import { getRemainingCountdown } from '../utils/commerce';

interface OfferCountdownStripProps {
  storeConfig: StoreConfig;
  onApplyCode: (code: string) => void;
}

export function OfferCountdownStrip({ storeConfig, onApplyCode }: OfferCountdownStripProps) {
  const [countdown, setCountdown] = useState(() =>
    getRemainingCountdown(storeConfig.saleEndsAtIso)
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCountdown(getRemainingCountdown(storeConfig.saleEndsAtIso));
    const timer = window.setInterval(() => {
      setCountdown(getRemainingCountdown(storeConfig.saleEndsAtIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [storeConfig.saleEndsAtIso]);

  if (storeConfig.showCountdownStrip === false) {
    return null;
  }

  const promoCode = (storeConfig.salePromoCode || 'ZEVRN10').trim().toUpperCase();
  const kicker = storeConfig.saleBannerKicker || 'Limited Drop Offer';

  const handleCopy = () => {
    navigator.clipboard?.writeText(promoCode).catch(() => {});
    onApplyCode(promoCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      aria-label="Limited drop offer"
      className="bg-[#172820] text-[#F8F6F0] border-y border-white/12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">
            {kicker}
          </p>
          <p className="font-display text-xl sm:text-2xl font-semibold text-[#FFFFFF] mt-0.5">
            {storeConfig.saleBannerTitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 font-mono-num text-sm">
            <div className="px-2.5 py-1.5 bg-[#21362C] border border-white/12 text-center min-w-[46px]">
              <span className="font-semibold text-[#FFFFFF]">
                {String(countdown.days).padStart(2, '0')}
              </span>
              <span className="block text-[10px] text-[#A5AA91]">Days</span>
            </div>
            <span className="text-[#A5AA91]">:</span>
            <div className="px-2.5 py-1.5 bg-[#21362C] border border-white/12 text-center min-w-[46px]">
              <span className="font-semibold text-[#FFFFFF]">
                {String(countdown.hours).padStart(2, '0')}
              </span>
              <span className="block text-[10px] text-[#A5AA91]">Hrs</span>
            </div>
            <span className="text-[#A5AA91]">:</span>
            <div className="px-2.5 py-1.5 bg-[#21362C] border border-white/12 text-center min-w-[46px]">
              <span className="font-semibold text-[#FFFFFF]">
                {String(countdown.minutes).padStart(2, '0')}
              </span>
              <span className="block text-[10px] text-[#A5AA91]">Min</span>
            </div>
            <span className="text-[#A5AA91]">:</span>
            <div className="px-2.5 py-1.5 bg-[#21362C] border border-[#B49A75]/40 text-center min-w-[46px]">
              <span className="font-semibold text-[#E8E0D1]">
                {String(countdown.seconds).padStart(2, '0')}
              </span>
              <span className="block text-[10px] text-[#A5AA91]">Sec</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#B49A75] text-[#F8F6F0] text-xs font-semibold hover:bg-[#B49A75] hover:text-[#172820] transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? `Applied ${promoCode}` : `Apply Code ${promoCode}`}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
