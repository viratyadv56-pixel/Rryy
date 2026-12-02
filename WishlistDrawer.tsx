import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import type { Product } from '../types/zevrn';
import { formatINR } from '../utils/commerce';

interface WishlistDrawerProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onMoveToCart: (product: Product) => void;
  onRemove: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
}

export function WishlistDrawer({
  open,
  products,
  onClose,
  onMoveToCart,
  onRemove,
  onOpenProduct,
}: WishlistDrawerProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saved Wishlist"
      className="fixed inset-0 z-50 flex justify-end bg-[#172820]/65 backdrop-blur-sm"
    >
      <div className="w-full max-w-md h-full bg-[#F8F6F0] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] flex flex-col border-l border-[#D7D1C4] dark:border-[#2D4035]">
        <div className="px-6 py-4 bg-[#172820] text-[#F8F6F0] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#B49A75]" />
            <h2 className="font-display text-xl font-semibold">Saved Pieces ({products.length})</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="w-10 h-10 border border-white/20 text-[#F8F6F0] flex items-center justify-center hover:border-[#B49A75]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {products.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                No saved pieces yet
              </p>
              <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
                Tap the heart icon on any streetwear piece or outer layer to curate your wardrobe.
              </p>
            </div>
          ) : (
            products.map((product) => (
              <div
                key={product.id}
                className="flex gap-4 p-3.5 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035]"
              >
                <img
                  src={product.images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-24 object-cover object-top bg-[#E8E0D1] shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProduct(product.slug);
                        }}
                        className="text-sm font-semibold text-left text-[#172820] dark:text-[#F8F6F0] hover:text-[#B49A75] line-clamp-2"
                      >
                        {product.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        className="text-[#747C6D] hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="font-mono-num text-sm font-semibold text-[#172820] dark:text-[#F8F6F0] mt-1">
                      {formatINR(product.price)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onMoveToCart(product)}
                    className="mt-3 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold hover:bg-[#1F362B]"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Move to Bag</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
