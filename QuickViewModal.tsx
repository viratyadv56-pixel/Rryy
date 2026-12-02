import { useEffect, useState } from 'react';
import { ArrowRight, Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { Product } from '../types/zevrn';
import { formatINR, getColorHex, isSizeAvailable } from '../utils/commerce';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number) => void;
  onOpenFullDetails: (slug: string) => void;
}

export function QuickViewModal({
  product,
  onClose,
  onAddToCart,
  onOpenFullDetails,
}: QuickViewModalProps) {
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!product) return;
    setViewSide('front');
    setSelectedSize(null);
    setSelectedColor(product.colors[0] || null);
    setQuantity(1);
    setErrorMsg(null);
    setAdded(false);
  }, [product]);

  if (!product) return null;

  const frontImg =
    (selectedColor && product.colorImages?.[selectedColor]) ||
    product.frontImage ||
    product.images[0];
  const backImg = product.backImage || product.images[1] || frontImg;
  const activeImg = viewSide === 'front' ? frontImg : backImg;

  const handleAdd = () => {
    if (!selectedSize || !selectedColor) {
      setErrorMsg('Please select both a size and colour before adding to your bag.');
      return;
    }
    setErrorMsg(null);
    onAddToCart(product, selectedSize, selectedColor, quantity);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
    }, 650);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172820]/70 backdrop-blur-sm p-4"
    >
      <div className="relative w-full max-w-3xl bg-[#F8F6F0] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 w-10 h-10 bg-white/95 dark:bg-[#0E1813]/90 border border-[#D7D1C4] dark:border-[#2D4035] text-[#172820] dark:text-[#F8F6F0] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="md:col-span-6 relative bg-[#E8E0D1] dark:bg-[#1D2E25] aspect-[3/4]">
          <img
            src={activeImg}
            alt={`${product.name} ${viewSide} view`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top transition-opacity duration-300"
          />
          <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-white/95 dark:bg-[#15231C]/95 p-1 border border-[#D7D1C4] dark:border-[#2D4035]">
            <button
              type="button"
              onClick={() => setViewSide('front')}
              className={`px-3 py-1 text-xs font-semibold ${
                viewSide === 'front'
                  ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                  : 'text-[#252A26] dark:text-[#E8E0D1]'
              }`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => setViewSide('back')}
              className={`px-3 py-1 text-xs font-semibold ${
                viewSide === 'back'
                  ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                  : 'text-[#252A26] dark:text-[#E8E0D1]'
              }`}
            >
              Back
            </button>
          </div>
        </div>

        <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-5 bg-[#FFFFFF] dark:bg-[#15231C]">
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#B49A75] font-semibold">
                {product.category}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                {product.name}
              </h2>
              <div className="flex items-baseline gap-2.5 font-mono-num mt-2">
                <span className="text-xl font-bold text-[#172820] dark:text-[#F8F6F0]">
                  {formatINR(product.price)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="text-xs text-[#747C6D] line-through">
                    {formatINR(product.compareAtPrice)}
                  </span>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91] mb-2">
                Colour: <span className="text-[#172820] dark:text-[#F8F6F0]">{selectedColor || 'Select'}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setSelectedColor(c);
                      setViewSide('front');
                      setErrorMsg(null);
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 border text-xs font-medium transition-colors ${
                      selectedColor === c
                        ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#E8E0D1]/45 dark:bg-[#1D2E25]'
                        : 'border-[#D7D1C4] dark:border-[#2D4035]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-[#172820]/20"
                      style={{ backgroundColor: getColorHex(c) }}
                    />
                    <span>{c}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91] mb-2">
                Size: <span className="text-[#172820] dark:text-[#F8F6F0]">{selectedSize || 'Required'}</span>
              </p>
              <div className="grid grid-cols-4 gap-2">
                {product.sizes.map((size) => {
                  const available = isSizeAvailable(product, size);
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!available}
                      onClick={() => {
                        setSelectedSize(size);
                        setErrorMsg(null);
                      }}
                      className={`py-2 text-xs font-semibold border transition-colors ${
                        !available
                          ? 'opacity-40 line-through cursor-not-allowed border-[#D7D1C4] dark:border-[#2D4035]'
                          : selectedSize === size
                            ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] border-[#172820] dark:border-[#F8F6F0]'
                            : 'border-[#D7D1C4] dark:border-[#2D4035] hover:border-[#172820]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91]">
                Qty
              </span>
              <div className="inline-flex items-center border border-[#D7D1C4] dark:border-[#2D4035]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 flex items-center justify-center"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 text-xs font-mono-num font-semibold">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  className="w-9 h-9 flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-red-700 dark:text-red-400">{errorMsg}</p>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={handleAdd}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 min-h-[46px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] transition-colors"
            >
              {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
              <span>{added ? 'Added to Bag' : 'Add to Bag'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullDetails(product.slug);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820] dark:hover:text-[#F8F6F0]"
            >
              <span>Open Full Product Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
