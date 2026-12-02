import { X } from 'lucide-react';

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SizeGuideModal({ open, onClose }: SizeGuideModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zevrn Size Guide"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172820]/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl bg-[#F8F6F0] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              Zevrn Fit &amp; Size Guide
            </h2>
            <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1">
              Measurements in inches. Need custom sizing? WhatsApp 7838990698.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="w-10 h-10 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#172820] dark:text-[#F8F6F0] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-8">
          <div className="bg-[#FFFFFF] dark:bg-[#0E1813] border border-[#D7D1C4] dark:border-[#2D4035] p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B49A75] mb-3">
              Architectural Outerwear &amp; Utility Jackets
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[#D7D1C4] dark:border-[#2D4035] text-xs text-[#747C6D] dark:text-[#A5AA91]">
                    <th className="py-2 pr-4">Size</th>
                    <th className="py-2 pr-4">Chest</th>
                    <th className="py-2 pr-4">Shoulder</th>
                    <th className="py-2 pr-4">Sleeve</th>
                    <th className="py-2">Jacket Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D7D1C4]/60 dark:divide-[#2D4035]">
                  <tr><td className="py-2.5 pr-4 font-semibold">S</td><td className="py-2.5 pr-4">44&quot;</td><td className="py-2.5 pr-4">20.5&quot;</td><td className="py-2.5 pr-4">24.5&quot;</td><td className="py-2.5">26.5&quot;</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold">M</td><td className="py-2.5 pr-4">46&quot;</td><td className="py-2.5 pr-4">21.5&quot;</td><td className="py-2.5 pr-4">25.2&quot;</td><td className="py-2.5">27.5&quot;</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold">L</td><td className="py-2.5 pr-4">48&quot;</td><td className="py-2.5 pr-4">22.5&quot;</td><td className="py-2.5 pr-4">25.8&quot;</td><td className="py-2.5">28.5&quot;</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold">XL</td><td className="py-2.5 pr-4">50&quot;</td><td className="py-2.5 pr-4">23.5&quot;</td><td className="py-2.5 pr-4">26.5&quot;</td><td className="py-2.5">29.5&quot;</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#0E1813] border border-[#D7D1C4] dark:border-[#2D4035] p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B49A75] mb-3">
              Heavyweight Streetwear (Boxy Architectural Fit)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[#D7D1C4] dark:border-[#2D4035] text-xs text-[#747C6D] dark:text-[#A5AA91]">
                    <th className="py-2 pr-4">Size</th>
                    <th className="py-2 pr-4">Chest</th>
                    <th className="py-2 pr-4">Drop Shoulder</th>
                    <th className="py-2">Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D7D1C4]/60 dark:divide-[#2D4035]">
                  <tr><td className="py-2.5 pr-4 font-semibold">S</td><td className="py-2.5 pr-4">44&quot;</td><td className="py-2.5 pr-4">21.5&quot;</td><td className="py-2.5">26.5&quot;</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold">M</td><td className="py-2.5 pr-4">46&quot;</td><td className="py-2.5 pr-4">22.5&quot;</td><td className="py-2.5">27.5&quot;</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold">L</td><td className="py-2.5 pr-4">48&quot;</td><td className="py-2.5 pr-4">23.5&quot;</td><td className="py-2.5">28.5&quot;</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold">XL</td><td className="py-2.5 pr-4">51&quot;</td><td className="py-2.5 pr-4">24.5&quot;</td><td className="py-2.5">29.5&quot;</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
