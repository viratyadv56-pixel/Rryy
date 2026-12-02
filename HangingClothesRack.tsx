import { useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../types/zevrn';
import { formatINR, getColorHex, getOrderedRackProducts } from '../utils/commerce';

interface HangingClothesRackProps {
  products: Product[];
  kicker?: string;
  heading?: string;
  onOpenProduct: (slug: string) => void;
}

export function HangingClothesRack({
  products,
  kicker,
  heading,
  onOpenProduct,
}: HangingClothesRackProps) {
  const rackProducts = useMemo(() => getOrderedRackProducts(products), [products]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedColorById, setSelectedColorById] = useState<Record<string, string>>({});
  const dragStartX = useRef<number | null>(null);

  if (rackProducts.length === 0) return null;

  const safeIdx = Math.min(activeIndex, rackProducts.length - 1);
  const activeProduct = rackProducts[safeIdx];
  const activeColor =
    selectedColorById[activeProduct.id] || activeProduct.colors[0] || 'Obsidian Black';

  const stepRack = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + rackProducts.length) % rackProducts.length);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const diff = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(diff) > 36) {
      stepRack(diff < 0 ? 1 : -1);
    }
  };

  const visibleSlots = rackProducts.map((product, idx) => {
    let offset = idx - safeIdx;
    const half = Math.floor(rackProducts.length / 2);
    if (offset > half) offset -= rackProducts.length;
    if (offset < -half) offset += rackProducts.length;
    return { product, idx, offset };
  });

  return (
    <section
      id="hanging-rack"
      aria-label="Interactive Hanging Clothes Rack"
      className="py-14 sm:py-20 bg-[#F8F6F0] dark:bg-[#0E1813] border-b border-[#D7D1C4] dark:border-[#2D4035] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">
              {kicker || 'Atelier Rail · Interactive Rack'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#252A26] dark:text-[#F8F6F0] mt-1">
              {heading || 'Browse the Hanging Rack'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#747C6D] dark:text-[#A5AA91] mr-2 font-mono-num">
              {String(safeIdx + 1).padStart(2, '0')} /{' '}
              {String(rackProducts.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => stepRack(-1)}
              aria-label="Previous garment on rack"
              className="w-11 h-11 rounded-full border border-[#172820]/30 dark:border-[#E8E0D1]/25 bg-[#FFFFFF] dark:bg-[#15231C] text-[#172820] dark:text-[#F8F6F0] flex items-center justify-center hover:bg-[#172820] hover:text-white transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepRack(1)}
              aria-label="Next garment on rack"
              className="w-11 h-11 rounded-full border border-[#172820]/30 dark:border-[#E8E0D1]/25 bg-[#FFFFFF] dark:bg-[#15231C] text-[#172820] dark:text-[#F8F6F0] flex items-center justify-center hover:bg-[#172820] hover:text-white transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Metallic Clothing Rail + Hanging Garments */}
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          data-testid="hanging-rack-stage"
          className="relative select-none cursor-grab active:cursor-grabbing pt-4 pb-8"
        >
          {/* Wall Mounts & Horizontal Brushed Brass/Forest Rail */}
          <div className="relative w-full h-3 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-gradient-to-b from-[#B49A75] via-[#252A26] to-[#172820] shadow-sm" />
            <div className="absolute left-2 w-2.5 h-4 rounded-sm bg-[#172820] dark:bg-[#B49A75]" />
            <div className="absolute right-2 w-2.5 h-4 rounded-sm bg-[#172820] dark:bg-[#B49A75]" />
          </div>

          {/* 3D Perspective Rack Stage */}
          <div
            className="relative h-[380px] sm:h-[440px] w-full flex items-start justify-center"
            style={{ perspective: '1400px' }}
          >
            {visibleSlots.map(({ product, idx, offset }) => {
              const abs = Math.abs(offset);
              if (abs > 2) return null;

              const isActive = offset === 0;
              const translateX = offset * 215;
              const scale = isActive ? 1.02 : abs === 1 ? 0.84 : 0.7;
              const rotateY = offset * -10;
              const zIndex = isActive ? 30 : 20 - abs * 5;
              const opacity = isActive ? 1 : abs === 1 ? 0.86 : 0.54;

              const chosenColor =
                selectedColorById[product.id] || product.colors[0] || 'Obsidian Black';
              const displayImg =
                product.rackImage ||
                product.colorImages?.[chosenColor] ||
                product.frontImage ||
                product.images[0];

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Select ${product.name} on rack`}
                  aria-pressed={isActive}
                  style={{
                    transform: `translate3d(${translateX}px, 0px, 0) scale(${scale}) rotateY(${rotateY}deg)`,
                    zIndex,
                    opacity,
                  }}
                  className="absolute top-0 origin-top w-[210px] sm:w-[245px] flex flex-col items-center transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none"
                >
                  {/* Realistic Architectural Hanger SVG Hooked Onto Rail */}
                  <svg
                    viewBox="0 0 180 54"
                    className="w-36 sm:w-44 h-11 -mt-2 shrink-0 drop-shadow-sm"
                    aria-hidden="true"
                  >
                    <path
                      d="M90 2 C90 -1, 97 2, 96 8 C95 13, 90 15, 90 22"
                      fill="none"
                      stroke="#B49A75"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M90 22 L14 45 C9 47, 10 52, 17 52 L163 52 C170 52, 171 47, 166 45 Z"
                      fill="#172820"
                      stroke="#252A26"
                      strokeWidth="1.5"
                    />
                    <rect x="34" y="48" width="112" height="2" rx="1" fill="#B49A75" opacity="0.8" />
                  </svg>

                  {/* Garment Frame */}
                  <div
                    className={`w-full aspect-[3/4] -mt-1.5 overflow-hidden transition-all duration-300 ${
                      product.rackImage
                        ? 'bg-transparent'
                        : 'bg-[#E8E0D1] dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035]'
                    } ${isActive ? 'ring-1 ring-[#B49A75] shadow-xl' : 'shadow-sm'}`}
                  >
                    <img
                      src={displayImg}
                      alt={product.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full ${
                        product.rackImage ? 'object-contain' : 'object-cover object-top'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Garment Details Card */}
        <div
          data-testid="rack-selected-info"
          className="max-w-3xl mx-auto bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-[0_6px_20px_-10px_rgba(23,40,32,0.12)]"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#747C6D] dark:text-[#A5AA91] uppercase tracking-wider">
              <span>{activeProduct.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activeProduct.stock > 0 ? `${activeProduct.stock} in stock` : 'Sold out'}</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#252A26] dark:text-[#F8F6F0]">
              {activeProduct.name}
            </h3>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="flex items-baseline gap-2 font-mono-num">
                <span className="text-lg font-semibold text-[#172820] dark:text-[#F8F6F0]">
                  {formatINR(activeProduct.price)}
                </span>
                {activeProduct.compareAtPrice && activeProduct.compareAtPrice > activeProduct.price && (
                  <span className="text-xs text-[#747C6D] line-through">
                    {formatINR(activeProduct.compareAtPrice)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2" aria-label="Available colours">
                {activeProduct.colors.map((color) => {
                  const selected = activeColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      title={color}
                      aria-label={`Select colour ${color}`}
                      onClick={() =>
                        setSelectedColorById((prev) => ({
                          ...prev,
                          [activeProduct.id]: color,
                        }))
                      }
                      className={`w-6 h-6 rounded-full border transition-transform ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-[#172820] dark:ring-[#B49A75] scale-110'
                          : 'border-[#D7D1C4] dark:border-white/25'
                      }`}
                      style={{ backgroundColor: getColorHex(color) }}
                    />
                  );
                })}
                <span className="text-xs text-[#747C6D] dark:text-[#A5AA91] ml-1">
                  {activeColor}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenProduct(activeProduct.slug)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] bg-[#172820] text-[#FFFFFF] text-sm font-semibold hover:bg-[#1F362B] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View Details</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
