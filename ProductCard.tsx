import { useState } from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import type { Product } from '../types/zevrn';
import { formatINR, isSizeAvailable } from '../utils/commerce';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd?: (product: Product, size: string, color: string) => void;
  onOpenProduct: (slug: string) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
  onOpenProduct,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const [quickAdded, setQuickAdded] = useState(false);

  const primaryImg = product.frontImage || product.images[0];
  const secondaryImg = product.backImage || product.images[1];

  const availableSizes = product.sizes.filter((s) => isSizeAvailable(product, s));
  const defaultSize = availableSizes[0];
  const defaultColor = product.colors[0] || 'Obsidian Black';

  const badgeText =
    product.stock === 0
      ? 'Sold Out'
      : product.compareAtPrice && product.compareAtPrice > product.price
        ? 'Archive Offer'
        : product.newArrival
          ? 'New Arrival'
          : null;

  const handleQuickAddClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!defaultSize || product.stock === 0) return;
    if (onQuickAdd) {
      onQuickAdd(product, defaultSize, defaultColor);
      setQuickAdded(true);
      window.setTimeout(() => setQuickAdded(false), 1200);
    } else {
      onQuickView(product);
    }
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      className="group flex flex-col bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4]/80 dark:border-[#2D4035] shadow-[0_2px_10px_-6px_rgba(23,40,32,0.08)] hover:shadow-[0_14px_30px_-16px_rgba(23,40,32,0.22)] hover:-translate-y-0.5 transition-all duration-200"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#E8E0D1] dark:bg-[#1D2E25]">
        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          aria-label={`View ${product.name}`}
          className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172820]"
        >
          {!imgError && primaryImg ? (
            <>
              <img
                src={primaryImg}
                alt={product.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
              />
              {secondaryImg && secondaryImg !== primaryImg && (
                <img
                  src={secondaryImg}
                  alt={`${product.name} alternate view`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="hidden md:block absolute inset-0 w-full h-full object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#172820] text-[#F8F6F0]">
              <span className="font-display text-2xl font-semibold uppercase tracking-[0.2em] mb-2">
                ZEVRN
              </span>
              <span className="text-xs text-[#E8E0D1]">{product.name}</span>
            </div>
          )}
        </button>

        {badgeText && (
          <span
            className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
              badgeText === 'Sold Out'
                ? 'bg-[#252A26] text-[#F8F6F0]'
                : badgeText === 'Archive Offer'
                  ? 'bg-[#B49A75] text-[#FFFFFF]'
                  : 'bg-[#A5AA91] text-[#172820]'
            }`}
          >
            {badgeText}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          className="absolute top-2.5 right-2.5 w-9 h-9 bg-[#FFFFFF]/95 dark:bg-[#15231C]/95 flex items-center justify-center text-[#172820] dark:text-[#F8F6F0] border border-[#D7D1C4] dark:border-[#2D4035] hover:scale-105 transition-transform"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#172820] dark:fill-[#B49A75]' : ''}`} />
        </button>

        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-1.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="flex-1 py-2 px-2.5 bg-[#FFFFFF]/95 dark:bg-[#15231C]/95 border border-[#172820]/35 dark:border-[#E8E0D1]/25 text-[#172820] dark:text-[#F8F6F0] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#F8F6F0] dark:hover:bg-[#1D2E25] transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Quick View</span>
          </button>

          {defaultSize && product.stock > 0 && (
            <button
              type="button"
              onClick={handleQuickAddClick}
              aria-label={`Quick add ${product.name} size ${defaultSize} to cart`}
              className="flex-1 py-2 px-2.5 bg-[#172820] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#1F362B] transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{quickAdded ? 'Added' : `Add (${defaultSize})`}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#747C6D] dark:text-[#A5AA91] mb-1">
            <span className="uppercase tracking-[0.12em]">
              {product.collectionTag || product.category}
            </span>
            {product.stock > 0 && product.stock <= 5 ? (
              <span className="text-[#172820] dark:text-[#B49A75] font-medium">
                Only {product.stock} left
              </span>
            ) : (
              <span className="font-mono-num">{availableSizes.slice(0, 4).join(' · ')}</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenProduct(product.slug)}
            className="text-left font-display text-lg leading-snug font-semibold text-[#252A26] dark:text-[#F8F6F0] hover:text-[#172820] dark:hover:text-[#E8E0D1] transition-colors line-clamp-2"
          >
            {product.name}
          </button>
        </div>

        <div className="flex items-baseline gap-2 font-mono-num pt-1">
          <span className="text-sm sm:text-[15px] font-semibold text-[#172820] dark:text-[#F8F6F0]">
            {formatINR(product.price)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-[11px] text-[#747C6D] line-through">
              {formatINR(product.compareAtPrice)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
