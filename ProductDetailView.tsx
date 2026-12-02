import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Heart,
  Minus,
  Plus,
  RotateCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Product, ProductReview } from '../types/zevrn';
import {
  formatINR,
  getColorHex,
  getSizeStockCount,
  isSizeAvailable,
} from '../utils/commerce';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  reviews: ProductReview[];
  recentlyViewedIds: string[];
  wishlistIds: string[];
  onBack: () => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number) => void;
  onBuyNow: (product: Product, size: string, color: string, quantity: number) => void;
  onAddBundleToCart: (items: { product: Product; size: string; color: string }[]) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd?: (product: Product, size: string, color: string) => void;
  onOpenSizeGuide: () => void;
  onSubmitReview: (review: Omit<ProductReview, 'id' | 'createdAt'>) => Promise<void>;
}

export function ProductDetailView({
  product,
  allProducts,
  reviews,
  recentlyViewedIds,
  wishlistIds,
  onBack,
  onAddToCart,
  onBuyNow,
  onAddBundleToCart,
  onToggleWishlist,
  onOpenProduct,
  onQuickView,
  onQuickAdd,
  onOpenSizeGuide,
  onSubmitReview,
}: ProductDetailViewProps) {
  const [selectedColor, setSelectedColor] = useState<string | null>(product.colors[0] || null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 35 });
  const [is360Mode, setIs360Mode] = useState(false);
  const [spinAngleIdx, setSpinAngleIdx] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [bundleAdded, setBundleAdded] = useState(false);
  const [detailTab, setDetailTab] = useState<'material' | 'specs' | 'shipping'>('material');

  const dragStartX = useRef<number | null>(null);
  const dragActive = useRef(false);

  const [authorName, setAuthorName] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const frontImg = useMemo(() => {
    if (selectedColor && product.colorImages?.[selectedColor]) {
      return product.colorImages[selectedColor];
    }
    return product.frontImage || product.images[0];
  }, [product, selectedColor]);

  const backImg = useMemo(
    () => product.backImage || product.images[1] || frontImg,
    [product, frontImg]
  );

  const galleryImages = useMemo(() => {
    const raw = [
      frontImg,
      backImg,
      ...product.images,
      ...(product.colorImages ? Object.values(product.colorImages) : []),
    ].filter((u): u is string => Boolean(u));
    return Array.from(new Set(raw));
  }, [frontImg, backImg, product.images, product.colorImages]);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedSize(null);
    setSelectedColor(product.colors[0] || null);
    setQuantity(1);
    setIsZoomed(false);
    setIs360Mode(false);
    setSpinAngleIdx(0);
    setValidationError(null);
    setJustAdded(false);
    setBundleAdded(false);
  }, [product.id, product.colors]);

  const activeImg = is360Mode
    ? galleryImages[spinAngleIdx % galleryImages.length] || frontImg
    : galleryImages[selectedImageIdx] || frontImg;

  const isBackActive = galleryImages[selectedImageIdx] === backImg && backImg !== frontImg;

  const productReviews = useMemo(
    () =>
      reviews.filter(
        (r) => r.productId === product.id && (r.status || 'approved') === 'approved'
      ),
    [reviews, product.id]
  );

  const completeLookProducts = useMemo(() => {
    const explicit = (product.completeTheLookIds || [])
      .map((id) => allProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p && p.id !== product.id));
    if (explicit.length >= 2) return explicit.slice(0, 2);
    return allProducts.filter((p) => p.id !== product.id).slice(0, 2);
  }, [allProducts, product]);

  const mayAlsoLike = useMemo(
    () =>
      allProducts
        .filter((p) => p.id !== product.id)
        .sort((a, b) => Number(b.trending) - Number(a.trending))
        .slice(0, 3),
    [allProducts, product.id]
  );

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .filter((id) => id !== product.id)
        .map((id) => allProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 3),
    [recentlyViewedIds, allProducts, product.id]
  );

  const isWishlisted = wishlistIds.includes(product.id);
  const activeViewers = (product.viewerSeed ?? 12) + ((product.name.length % 5) + 3);
  const selectedSizeStock = selectedSize ? getSizeStockCount(product, selectedSize) : product.stock;

  const validateSelection = (): { size: string; color: string } | null => {
    if (!selectedSize) {
      setValidationError('Please select a size before adding to bag or purchasing.');
      return null;
    }
    const color = selectedColor || product.colors[0] || 'Obsidian Black';
    if (!isSizeAvailable(product, selectedSize)) {
      setValidationError(`Size ${selectedSize} is currently out of stock.`);
      return null;
    }
    setValidationError(null);
    return { size: selectedSize, color };
  };

  const handleAdd = () => {
    if (product.stock === 0) return;
    const sel = validateSelection();
    if (!sel) return;
    onAddToCart(product, sel.size, sel.color, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  const handleBuyNow = () => {
    if (product.stock === 0) return;
    const sel = validateSelection();
    if (!sel) return;
    onBuyNow(product, sel.size, sel.color, quantity);
  };

  const handleAddBundle = () => {
    const fallbackMainSize =
      selectedSize || product.sizes.find((s) => isSizeAvailable(product, s)) || product.sizes[0] || 'M';
    const fallbackMainColor = selectedColor || product.colors[0] || 'Obsidian Black';
    const bundleItems = [product, ...completeLookProducts].map((p) => ({
      product: p,
      size:
        p.id === product.id
          ? fallbackMainSize
          : p.sizes.find((s) => isSizeAvailable(p, s)) || p.sizes[0] || 'M',
      color: p.id === product.id ? fallbackMainColor : p.colors[0] || 'Obsidian Black',
    }));
    onAddBundleToCart(bundleItems);
    setBundleAdded(true);
    window.setTimeout(() => setBundleAdded(false), 1800);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authorName.trim().length < 2 || comment.trim().length < 5) return;
    setReviewSubmitting(true);
    try {
      await onSubmitReview({
        productId: product.id,
        authorName: authorName.trim(),
        city: city.trim() || 'India',
        rating,
        comment: comment.trim(),
        verifiedPurchase: true,
      });
      setAuthorName('');
      setCity('');
      setComment('');
      setReviewSubmitted(true);
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleGalleryPointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
    dragActive.current = true;
  };

  const handleGalleryPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isZoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomOrigin({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
      return;
    }
    if (is360Mode && dragActive.current && dragStartX.current !== null && galleryImages.length > 1) {
      const diff = e.clientX - dragStartX.current;
      if (Math.abs(diff) >= 45) {
        dragStartX.current = e.clientX;
        setSpinAngleIdx((prev) =>
          (prev + (diff > 0 ? 1 : -1) + galleryImages.length) % galleryImages.length
        );
      }
    }
  };

  const handleGalleryPointerUp = (e: React.PointerEvent) => {
    if (!is360Mode && !isZoomed && dragStartX.current !== null && galleryImages.length > 1) {
      const diff = e.clientX - dragStartX.current;
      if (Math.abs(diff) > 40) {
        setSelectedImageIdx((prev) =>
          (prev + (diff < 0 ? 1 : -1) + galleryImages.length) % galleryImages.length
        );
      }
    }
    dragStartX.current = null;
    dragActive.current = false;
  };

  const bundleTotal = [product, ...completeLookProducts].reduce((acc, p) => acc + p.price, 0);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 md:pb-16 zevrn-page-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820] dark:hover:text-[#F8F6F0] mb-6 min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Shop</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left Interactive Gallery */}
        <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-20">
          <div
            onPointerDown={handleGalleryPointerDown}
            onPointerMove={handleGalleryPointerMove}
            onPointerUp={handleGalleryPointerUp}
            onPointerLeave={() => {
              dragActive.current = false;
              dragStartX.current = null;
            }}
            data-testid="pdp-gallery-stage"
            className={`relative aspect-[3/4] w-full overflow-hidden bg-[#E8E0D1] dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] select-none ${
              is360Mode ? 'cursor-ew-resize' : isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
            onClick={() => {
              if (!is360Mode) setIsZoomed((z) => !z);
            }}
          >
            <img
              key={activeImg}
              src={activeImg}
              alt={`${product.name} ${isBackActive ? 'back' : 'front'} view`}
              referrerPolicy="no-referrer"
              style={
                isZoomed
                  ? {
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      transform: 'scale(1.65)',
                    }
                  : undefined
              }
              className="w-full h-full object-cover object-top transition-all duration-300"
            />

            <div
              className="absolute top-3 right-3 flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryImages.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    setIsZoomed(false);
                    setIs360Mode((m) => !m);
                  }}
                  aria-pressed={is360Mode}
                  aria-label="Toggle 360 degree view"
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border backdrop-blur-sm transition-colors ${
                    is360Mode
                      ? 'bg-[#172820] text-white border-[#172820]'
                      : 'bg-white/95 dark:bg-[#15231C]/90 text-[#172820] dark:text-[#F8F6F0] border-[#D7D1C4] dark:border-[#2D4035]'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>360°</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIs360Mode(false);
                  setIsZoomed((z) => !z);
                }}
                aria-pressed={isZoomed}
                aria-label={isZoomed ? 'Zoom out image' : 'Zoom in image'}
                className="w-10 h-10 bg-white/95 dark:bg-[#15231C]/90 text-[#172820] dark:text-[#F8F6F0] border border-[#D7D1C4] dark:border-[#2D4035] flex items-center justify-center backdrop-blur-sm"
              >
                {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
            </div>

            <div
              className="absolute bottom-3 left-3 flex items-center gap-1 bg-white/95 dark:bg-[#15231C]/95 backdrop-blur-sm p-1 border border-[#D7D1C4] dark:border-[#2D4035]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setIs360Mode(false);
                  setSelectedImageIdx(0);
                }}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !isBackActive && !is360Mode
                    ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                    : 'text-[#252A26] dark:text-[#E8E0D1]'
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => {
                  setIs360Mode(false);
                  const backIdx = galleryImages.indexOf(backImg);
                  setSelectedImageIdx(backIdx >= 0 ? backIdx : 0);
                }}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isBackActive && !is360Mode
                    ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                    : 'text-[#252A26] dark:text-[#E8E0D1]'
                }`}
              >
                Back
              </button>
            </div>

            {is360Mode && (
              <div className="absolute bottom-3 right-3 px-3 py-1.5 bg-[#172820]/90 text-[#F8F6F0] text-xs font-medium pointer-events-none">
                Drag horizontally ({(spinAngleIdx % galleryImages.length) + 1}/{galleryImages.length})
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => {
                    setIs360Mode(false);
                    setSelectedImageIdx(idx);
                  }}
                  aria-label={`Show image ${idx + 1}`}
                  className={`w-20 aspect-[3/4] overflow-hidden border-2 bg-[#E8E0D1] dark:bg-[#1D2E25] shrink-0 transition-all ${
                    !is360Mode && selectedImageIdx === idx
                      ? 'border-[#172820] dark:border-[#B49A75]'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Module */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#747C6D] dark:text-[#A5AA91] mb-2">
              <span className="uppercase tracking-[0.14em] text-[#B49A75] font-semibold">
                {product.collectionTag || product.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {(product.ratingAvg ?? 4.8).toFixed(1)} ★ ({productReviews.length} reviews)
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#172820] dark:text-[#F8F6F0] leading-tight">
              {product.name}
            </h1>
          </div>

          <div className="flex items-baseline gap-3 font-mono-num">
            <span className="text-2xl font-bold text-[#172820] dark:text-[#F8F6F0]">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-sm text-[#747C6D] line-through">
                {formatINR(product.compareAtPrice)}
              </span>
            )}
            {product.discountPercent > 0 && (
              <span className="text-xs font-semibold uppercase tracking-wider bg-[#B49A75] text-white px-2.5 py-0.5">
                {product.discountPercent}% Off
              </span>
            )}
          </div>

          {/* Live viewers + stock */}
          <div className="flex flex-wrap items-center gap-4 text-xs border-y border-[#D7D1C4] dark:border-[#2D4035] py-3">
            <span className="inline-flex items-center gap-1.5 text-[#252A26] dark:text-[#E8E0D1]">
              <Eye className="w-3.5 h-3.5 text-[#B49A75]" />
              <span>{activeViewers} viewing right now</span>
            </span>
            <span aria-hidden="true" className="text-[#747C6D]">·</span>
            <span
              className={`font-semibold ${
                selectedSizeStock === 0
                  ? 'text-red-700 dark:text-red-400'
                  : selectedSizeStock <= 5
                    ? 'text-[#B49A75]'
                    : 'text-[#172820] dark:text-[#A5AA91]'
              }`}
            >
              {product.stock === 0
                ? 'Out of Stock'
                : selectedSize
                  ? `Size ${selectedSize}: ${selectedSizeStock} left`
                  : `In Stock (${product.stock} total)`}
            </span>
          </div>

          <p className="text-sm sm:text-base text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
            {product.description}
          </p>

          {/* Colour Selection */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91] mb-2.5">
              Colour:{' '}
              <span className="text-[#172820] dark:text-[#F8F6F0]">
                {selectedColor || product.colors[0]}
              </span>
            </p>
            <div className="flex flex-wrap gap-2.5">
              {product.colors.map((color) => {
                const isSelected = selectedColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedColor(color);
                      setSelectedImageIdx(0);
                      setIs360Mode(false);
                      setValidationError(null);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs font-medium border transition-colors ${
                      isSelected
                        ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                        : 'border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] hover:border-[#172820]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-[#172820]/25 shrink-0"
                      style={{ backgroundColor: getColorHex(color) }}
                    />
                    <span>{color}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Required Size Selector */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91]">
                Select Size:{' '}
                <span className="text-[#172820] dark:text-[#F8F6F0]">
                  {selectedSize || 'Required'}
                </span>
              </p>
              <button
                type="button"
                onClick={onOpenSizeGuide}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172820] dark:text-[#E8E0D1] underline hover:text-[#B49A75]"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Size Guide</span>
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {product.sizes.map((size) => {
                const available = isSizeAvailable(product, size);
                const isSelected = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    data-testid={`pdp-size-${size}`}
                    disabled={!available}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedSize(size);
                      setQuantity((q) => Math.min(q, Math.max(1, getSizeStockCount(product, size))));
                      setValidationError(null);
                    }}
                    className={`py-2.5 min-h-[44px] text-sm font-semibold border transition-colors ${
                      !available
                        ? 'opacity-40 line-through cursor-not-allowed border-[#D7D1C4] dark:border-[#2D4035]'
                        : isSelected
                          ? 'border-[#172820] dark:border-[#F8F6F0] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820]'
                          : 'border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] hover:border-[#172820]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Stepper */}
          <div className="flex items-center justify-between border-t border-[#D7D1C4] dark:border-[#2D4035] pt-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91]">
              Quantity
            </span>
            <div className="inline-flex items-center border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C]">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 flex items-center justify-center hover:bg-[#F8F6F0] dark:hover:bg-[#1D2E25]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span data-testid="pdp-quantity" className="px-4 text-sm font-mono-num font-semibold">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() =>
                  setQuantity((q) =>
                    Math.min(Math.max(1, Math.min(10, selectedSizeStock || 10)), q + 1)
                  )
                }
                className="w-11 h-11 flex items-center justify-center hover:bg-[#F8F6F0] dark:hover:bg-[#1D2E25]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {validationError && (
            <p
              role="alert"
              data-testid="pdp-validation-error"
              className="text-xs font-semibold text-red-700 dark:text-red-400 bg-red-500/8 border border-red-500/20 px-3.5 py-2.5"
            >
              {validationError}
            </p>
          )}

          {/* Actions */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="pdp-add-to-cart"
                disabled={product.stock === 0}
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] disabled:opacity-40 transition-colors"
              >
                {justAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{justAdded ? 'Added to Cart' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className="w-12 h-12 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] flex items-center justify-center hover:border-[#172820] dark:hover:border-[#B49A75] transition-colors"
              >
                <Heart
                  className={`w-5 h-5 ${
                    isWishlisted ? 'fill-[#172820] text-[#172820] dark:fill-[#B49A75] dark:text-[#B49A75]' : ''
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock === 0}
              onClick={handleBuyNow}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 min-h-[48px] border border-[#172820] dark:border-[#A5AA91] bg-transparent text-[#172820] dark:text-[#F8F6F0] text-sm font-semibold hover:bg-[#172820] hover:text-white dark:hover:bg-[#F8F6F0] dark:hover:text-[#172820] disabled:opacity-40 transition-colors"
            >
              <span>Buy Now (Cash on Delivery)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* COD Banner */}
          <div className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
              <ShieldCheck className="w-4 h-4 text-[#B49A75]" />
              <span>Cash on Delivery Available Across India</span>
            </div>
            <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">
              Pay when your order arrives · Free express shipping on orders above ₹2,999.
            </p>
          </div>

          {/* Material, Specifications & Shipping Info Tabs */}
          <div className="border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C]">
            <div className="grid grid-cols-3 border-b border-[#D7D1C4] dark:border-[#2D4035] text-xs font-semibold">
              {(
                [
                  ['material', 'Material & Care'],
                  ['specs', 'Specifications'],
                  ['shipping', 'Shipping & Returns'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setDetailTab(tabKey)}
                  className={`py-3 px-2 text-center border-b-2 transition-colors ${
                    detailTab === tabKey
                      ? 'border-[#172820] dark:border-[#B49A75] text-[#172820] dark:text-[#F8F6F0]'
                      : 'border-transparent text-[#747C6D] hover:text-[#172820]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="p-4 text-xs text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed space-y-1.5">
              {detailTab === 'material' && (
                <>
                  <p className="font-semibold text-[#172820] dark:text-[#F8F6F0]">
                    {product.material || 'Architectural Heavyweight Cotton & Suiting Blend'}
                  </p>
                  <p>{product.fabricAndCare || 'Cold gentle wash inside out. Steam press recommended.'}</p>
                </>
              )}
              {detailTab === 'specs' && (
                <ul className="space-y-1 list-disc list-inside">
                  {(product.specifications && product.specifications.length > 0
                    ? product.specifications
                    : ['Drop-tested silhouette engineered in India', 'Pre-shrunk finish', 'Signature tonal ZEVRN branding']
                  ).map((spec, idx) => (
                    <li key={idx}>{spec}</li>
                  ))}
                </ul>
              )}
              {detailTab === 'shipping' && (
                <>
                  <p>Dispatched within 24 hours · 2–5 business day pan-India Cash on Delivery.</p>
                  <p>7-day size exchange or doorstep pickup for unworn items with original tags.</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Complete the Look Bundle */}
      {completeLookProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#D7D1C4] dark:border-[#2D4035]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#B49A75] font-semibold">
                Curated Styling
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                Complete the Look
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddBundle}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs sm:text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1]"
            >
              {bundleAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
              <span>
                {bundleAdded
                  ? 'Full Look Added to Cart'
                  : `Add All ${completeLookProducts.length + 1} Pieces (${formatINR(bundleTotal)})`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[product, ...completeLookProducts].map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-4 p-4 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035]"
              >
                <img
                  src={item.frontImage || item.images[0]}
                  alt={item.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-20 h-24 object-cover object-top bg-[#E8E0D1] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91]">
                    {item.id === product.id ? 'Selected Piece' : item.collectionTag || item.category}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item.slug)}
                    className="text-sm font-semibold text-left text-[#172820] dark:text-[#F8F6F0] hover:text-[#B49A75] line-clamp-2 mt-0.5"
                  >
                    {item.name}
                  </button>
                  <p className="font-mono-num text-sm font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                    {formatINR(item.price)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Customer Reviews */}
      <section className="mt-16 pt-12 border-t border-[#D7D1C4] dark:border-[#2D4035] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Customer Reviews
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
              No reviews on this piece yet. Be the first to review your fit.
            </p>
          ) : (
            <div className="space-y-4">
              {productReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">
                      <span>{rev.authorName}</span>
                      {rev.city && (
                        <>
                          <span aria-hidden="true" className="text-[#747C6D]">·</span>
                          <span className="text-xs font-normal text-[#747C6D] dark:text-[#A5AA91]">
                            {rev.city}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 text-[#B49A75]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
                    {rev.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleReviewSubmit}
          className="lg:col-span-5 p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-4 h-fit"
        >
          <h3 className="text-lg font-display font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Write a Review
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rev-name" className="block text-xs font-medium mb-1">
                Your Name
              </label>
              <input
                id="rev-name"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Rohan Verma"
                className="w-full px-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
            </div>
            <div>
              <label htmlFor="rev-city" className="block text-xs font-medium mb-1">
                City
              </label>
              <input
                id="rev-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                className="w-full px-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rev-rating" className="block text-xs font-medium mb-1">
              Rating
            </label>
            <select
              id="rev-rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full px-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            >
              <option value={5}>5 Stars — Exceptional Fit &amp; Fabric</option>
              <option value={4}>4 Stars — Very Good</option>
              <option value={3}>3 Stars — Good</option>
              <option value={2}>2 Stars — Fair</option>
              <option value={1}>1 Star — Needs Improvement</option>
            </select>
          </div>

          <div>
            <label htmlFor="rev-comment" className="block text-xs font-medium mb-1">
              Fit &amp; Fabric Notes
            </label>
            <textarea
              id="rev-comment"
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the fit, GSM weight, or Cash on Delivery experience?"
              className="w-full px-3 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={reviewSubmitting}
            className="w-full py-3 min-h-[44px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B]"
          >
            {reviewSubmitting ? 'Submitting...' : 'Post Review'}
          </button>

          {reviewSubmitted && (
            <p className="text-xs text-[#172820] dark:text-[#A5AA91] font-medium">
              Thank you — your review is now live.
            </p>
          )}
        </form>
      </section>

      {/* Related Products */}
      <section className="mt-16 pt-12 border-t border-[#D7D1C4] dark:border-[#2D4035]">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0] mb-6">
          Related Products
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {mayAlsoLike.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWishlisted={wishlistIds.includes(p.id)}
              onToggleWishlist={onToggleWishlist}
              onQuickView={onQuickView}
              onQuickAdd={onQuickAdd}
              onOpenProduct={onOpenProduct}
            />
          ))}
        </div>
      </section>

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#D7D1C4] dark:border-[#2D4035]">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0] mb-6">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {recentlyViewed.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.includes(p.id)}
                onToggleWishlist={onToggleWishlist}
                onQuickView={onQuickView}
                onQuickAdd={onQuickAdd}
                onOpenProduct={onOpenProduct}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
