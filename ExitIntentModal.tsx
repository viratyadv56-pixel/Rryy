import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ExitIntentModalProps {
  onApplyFirstOrderCode: (code: string) => void;
}

export function ExitIntentModal({ onApplyFirstOrderCode }: ExitIntentModalProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const alreadyShown = sessionStorage.getItem('zevrn_exit_offer_shown');
    if (alreadyShown) return;

    let dwellReady = false;
    const dwellTimer = window.setTimeout(() => {
      dwellReady = true;
    }, 10000);

    const handleMouseLeave = (e: MouseEvent) => {
      if (dwellReady && e.clientY <= 12 && !sessionStorage.getItem('zevrn_exit_offer_shown')) {
        sessionStorage.setItem('zevrn_exit_offer_shown', '1');
        setOpen(true);
      }
    };

    document.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      window.clearTimeout(dwellTimer);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="First Order Private Offer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172820]/70 backdrop-blur-sm p-4"
    >
      <div className="relative w-full max-w-md bg-[#172820] text-[#F8F6F0] border border-[#B49A75]/50 p-7 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close offer popup"
          className="absolute top-4 right-4 w-10 h-10 border border-white/20 flex items-center justify-center text-[#E8E0D1] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold mb-2">
          First Drop Privilege
        </p>
        <h2 className="font-display text-3xl font-semibold text-white mb-3">
          Take 10% Off Your First Order.
        </h2>
        <p className="text-sm text-[#E8E0D1] leading-relaxed mb-6">
          Experience ZEVRN tailoring or 500gsm streetwear with Cash on Delivery across India. Use
          code <span className="font-mono-num text-[#B49A75] font-semibold">ZEVRN10</span> at
          checkout.
        </p>

        <button
          type="button"
          onClick={() => {
            onApplyFirstOrderCode('ZEVRN10');
            setOpen(false);
          }}
          className="w-full py-3.5 min-h-[48px] bg-[#F8F6F0] text-[#172820] text-sm font-semibold hover:bg-[#E8E0D1] transition-colors"
        >
          Apply ZEVRN10 (10% Off)
        </button>
      </div>
    </div>
  );
}
