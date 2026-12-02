import { Heart, Home, Menu, Search, ShoppingBag, Store, Truck, User, X } from 'lucide-react';
import { useState } from 'react';
import { useCustomerAuth } from '../context/AuthContext';

export type AppRoute =
  | { name: 'home' }
  | { name: 'shop'; category?: 'all' | 'suits' | 'streetwear' | 'accessories'; filter?: 'new' | 'bestsellers' }
  | { name: 'product'; slug: string }
  | { name: 'about' }
  | { name: 'contact' }
  | { name: 'signin' }
  | { name: 'register' }
  | { name: 'cart' }
  | { name: 'checkout' }
  | { name: 'payment' }
  | { name: 'confirmation'; orderId: string }
  | { name: 'track'; initialQuery?: string }
  | { name: 'account' }
  | { name: 'policy'; slug: 'faq' | 'shipping-policy' | 'return-policy' | 'privacy-policy' | 'terms' }
  | { name: 'admin' };

interface HeaderProps {
  route: AppRoute;
  announcementText: string;
  showAnnouncementBar?: boolean;
  announcementScrolling?: boolean;
  cartCount: number;
  wishlistCount: number;
  onNavigate: (route: AppRoute) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onFocusSearch: () => void;
}

export function Header({
  route,
  announcementText,
  showAnnouncementBar = true,
  announcementScrolling = false,
  cartCount,
  wishlistCount,
  onNavigate,
  onOpenCart,
  onOpenWishlist,
  onFocusSearch,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { customer } = useCustomerAuth();

  const navLinkClass = (active: boolean) =>
    `transition-colors whitespace-nowrap shrink-0 text-sm font-medium tracking-[0.02em] ${
      active
        ? 'text-[#FFFFFF] underline underline-offset-8 decoration-[#B49A75] decoration-2'
        : 'text-[#E8E0D1]/85 hover:text-[#FFFFFF]'
    }`;

  return (
    <>
      {route.name !== 'admin' && showAnnouncementBar && (
        <div className="bg-[#111E18] text-[#E8E0D1] text-[11px] sm:text-xs tracking-[0.14em] uppercase py-2 border-b border-white/10 overflow-hidden">
          {announcementScrolling ? (
            <div className="zevrn-marquee-wrap">
              <div className="zevrn-marquee-track animate-zevrn-marquee-normal gap-10 pr-10">
                {[0, 1, 2, 3].map((idx) => (
                  <span key={idx} className="inline-flex items-center gap-6 shrink-0">
                    <span>{announcementText}</span>
                    <span aria-hidden="true" className="text-[#B49A75]">◆</span>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center px-4">{announcementText}</div>
          )}
        </div>
      )}

      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#172820]/98 backdrop-blur-md text-[#F8F6F0] border-b border-white/12">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-10 h-10 -ml-2 flex items-center justify-center text-[#F8F6F0] hover:text-[#E8E0D1]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ name: 'home' });
              }}
              className="font-display text-2xl md:text-[26px] font-semibold uppercase tracking-[0.22em] text-[#F8F6F0] whitespace-nowrap shrink-0"
            >
              ZEVRN
            </a>
          </div>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ name: 'home' });
              }}
              className={navLinkClass(route.name === 'home')}
            >
              Home
            </a>
            <a
              href="/shop"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ name: 'shop', category: 'all' });
              }}
              className={navLinkClass(route.name === 'shop')}
            >
              Shop
            </a>
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ name: 'about' });
              }}
              className={navLinkClass(route.name === 'about')}
            >
              About
            </a>
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ name: 'contact' });
              }}
              className={navLinkClass(route.name === 'contact')}
            >
              Contact
            </a>
            <a
              href="/track"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ name: 'track' });
              }}
              className={navLinkClass(route.name === 'track')}
            >
              Track
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onFocusSearch}
              aria-label="Search garments"
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 text-[#E8E0D1] hover:text-[#FFFFFF] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={`Open wishlist with ${wishlistCount} items`}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-10 text-[#E8E0D1] hover:text-[#FFFFFF] text-xs font-medium transition-colors"
            >
              <Heart className="w-4 h-4" />
              <span className="font-mono-num">({wishlistCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ name: customer ? 'account' : 'signin' })}
              aria-label={customer ? 'My Account' : 'Sign In'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-10 border border-[#E8E0D1]/25 text-xs font-medium text-[#F8F6F0] hover:border-[#B49A75] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              <span>{customer ? customer.fullName.split(' ')[0] : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8F6F0] text-[#172820] text-xs md:text-sm font-semibold hover:bg-[#E8E0D1] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Bag</span>
              <span className="font-mono-num" data-testid="header-bag-count">
                ({cartCount})
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          className="fixed inset-0 z-50 bg-[#172820]/70 backdrop-blur-sm md:hidden"
        >
          <div className="w-72 h-full bg-[#172820] text-[#F8F6F0] p-6 flex flex-col justify-between border-r border-white/15">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-semibold uppercase tracking-[0.22em]">
                  ZEVRN
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-10 h-10 border border-white/20 flex items-center justify-center text-[#F8F6F0]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1 text-base font-medium">
                {(
                  [
                    ['Home', { name: 'home' }],
                    ['Shop Catalog', { name: 'shop', category: 'all' }],
                    ['About ZEVRN', { name: 'about' }],
                    ['Contact Us', { name: 'contact' }],
                    ['Track Order', { name: 'track' }],
                    ['Shopping Cart', { name: 'cart' }],
                    [customer ? 'My Account' : 'Sign In / Register', { name: customer ? 'account' : 'signin' }],
                    ['Admin Console', { name: 'admin' }],
                  ] as [string, AppRoute][]
                ).map(([label, target]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate(target);
                    }}
                    className="text-left py-3 border-b border-white/12 text-sm text-[#E8E0D1] hover:text-white transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-[#A5AA91]">WEAR THE VIBE · Cash on Delivery · @zevrn.in</p>
          </div>
        </div>
      )}

      {/* Mobile Thumb-Zone Bottom Bar (<= 48px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-12 bg-[#172820]/98 backdrop-blur-md border-t border-white/12 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium ${
            route.name === 'home' ? 'text-[#FFFFFF]' : 'text-[#A5AA91]'
          }`}
        >
          <Home className="w-4 h-4 mb-0.5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'shop', category: 'all' })}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium ${
            route.name === 'shop' ? 'text-[#FFFFFF]' : 'text-[#A5AA91]'
          }`}
        >
          <Store className="w-4 h-4 mb-0.5" />
          <span>Shop</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: customer ? 'account' : 'signin' })}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium ${
            route.name === 'account' || route.name === 'signin'
              ? 'text-[#FFFFFF]'
              : 'text-[#A5AA91]'
          }`}
        >
          <User className="w-4 h-4 mb-0.5" />
          <span>{customer ? 'Account' : 'Sign In'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'track' })}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium ${
            route.name === 'track' ? 'text-[#FFFFFF]' : 'text-[#A5AA91]'
          }`}
        >
          <Truck className="w-4 h-4 mb-0.5" />
          <span>Track</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'cart' })}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium ${
            route.name === 'cart' ? 'text-[#FFFFFF]' : 'text-[#A5AA91]'
          }`}
        >
          <ShoppingBag className="w-4 h-4 mb-0.5" />
          <span>Bag ({cartCount})</span>
        </button>
      </nav>
    </>
  );
}
