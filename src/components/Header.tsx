import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Menu,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import type { BedCollection, BedVariant, WoodBedProduct } from '../types/inventory.ts';

export type ActivePage =
  | 'home'
  | 'storefront'
  | 'craft'
  | 'about'
  | 'contact'
  | 'track'
  | 'inventory'
  | 'wishlist'
  | 'admin'
  | 'profile'
  | 'cart'
  | 'dealer'
  | 'privacy'
  | 'terms'
  | 'warranty';

export interface LowStockAlertItem {
  product: WoodBedProduct;
  variant: BedVariant;
}

interface HeaderProps {
  activePage: ActivePage;
  cartCount: number;
  wishlistCount: number;
  currentUserName?: string | null;
  products?: WoodBedProduct[];
  lowStockAlerts: LowStockAlertItem[];
  onNavigate: (page: ActivePage) => void;
  onNavigateCollection?: (collection: 'All' | BedCollection) => void;
  onSelectProduct: (product: WoodBedProduct) => void;
  onOpenCart: () => void;
}

const COLLECTION_MENU_ITEMS: Array<{ value: 'All' | BedCollection; label: string }> = [
  { value: 'All', label: 'All Collections' },
  { value: 'Hybrid', label: 'Hybrid Wood Cots' },
  { value: 'Solid', label: 'Solid Wood Cots' },
  { value: 'Upholstery Cot', label: 'Upholstery Cots' },
  { value: 'Upholstery Sofa', label: 'Upholstery Sofas' },
  { value: 'Recliner', label: 'Signature Recliners' },
];

export function Header({
  activePage,
  cartCount,
  wishlistCount,
  currentUserName,
  onNavigate,
  onNavigateCollection,
  onOpenCart,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [mobileCollectionOpen, setMobileCollectionOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const collectionRef = useRef<HTMLDivElement | null>(null);

  const navItems: Array<{ id: ActivePage; label: string; anchorId?: string; isDropdown?: boolean }> =
    [
      { id: 'home', label: 'Home' },
      { id: 'storefront', label: 'Collection', isDropdown: true },
      { id: 'home', label: 'Hybrid & Solid', anchorId: 'wood-craft-accordion' },
      { id: 'about', label: 'About' },
      { id: 'contact', label: 'Contact' },
    ];

  useEffect(() => {
    if (!collectionOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (collectionRef.current && !collectionRef.current.contains(target)) {
        setCollectionOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCollectionOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [collectionOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleEsc);
    };
  }, [mobileOpen]);

  const handleNavClick = (page: ActivePage, anchorId?: string) => {
    setMobileOpen(false);
    setCollectionOpen(false);
    onNavigate(page);
    if (anchorId) {
      window.setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleCollectionSelect = (col: 'All' | BedCollection) => {
    setMobileOpen(false);
    setCollectionOpen(false);
    if (onNavigateCollection) {
      onNavigateCollection(col);
    } else {
      onNavigate('storefront');
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#121212] text-white border-b-2 border-[#EA580C] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.65)]">
      {/* Subtle curved left orange rim accent matching sleek obsidian ribbon */}
      <svg
        viewBox="0 0 64 68"
        aria-hidden="true"
        className="hidden sm:block pointer-events-none absolute left-0 bottom-0 h-full w-10 text-[#EA580C]"
        fill="none"
        preserveAspectRatio="none"
      >
        <path d="M 1,0 C 2,40 16,66 64,66" stroke="currentColor" strokeWidth="3.5" />
      </svg>

      <div className="relative max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* ZONE 1: Brand Lotus Emblem + Bold Uppercase Wordmark + Tagline */}
        <div className="flex items-center gap-4 lg:gap-6 min-w-0 shrink">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="inline-flex items-center gap-2 sm:gap-3 text-left min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F97316]"
          >
            <img
              src="/logo-mark.png"
              alt="Teak-In-Furniture"
              className="w-7 h-7 sm:w-11 sm:h-11 object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(249,115,22,0.35)]"
            />
            <div className="min-w-0">
              <p className="font-sans text-[11px] sm:text-base lg:text-[18px] font-extrabold tracking-[0.02em] sm:tracking-[0.04em] text-white leading-none uppercase whitespace-nowrap">
                TEAK-IN-FURNITURE
              </p>
              <p className="text-[6px] sm:text-[9px] font-medium tracking-[0.04em] sm:tracking-[0.14em] text-[#D4D4D8] uppercase mt-1 leading-none whitespace-nowrap">
                FURNISH YOUR HOME | FURNISH YOUR LIFE
              </p>
            </div>
          </button>

          <span
            aria-hidden="true"
            className="hidden lg:block h-7 w-px bg-white/20 shrink-0"
          />
        </div>

        {/* ZONE 2: Single-Line Navigation Links with Orange Active Pill */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-2 xl:gap-4 text-sm">
          {navItems.map((item) => {
            const isActive = !item.anchorId && activePage === item.id;
            if (item.isDropdown) {
              return (
                <div key={item.label} ref={collectionRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={collectionOpen}
                    aria-haspopup="true"
                    onClick={() => {
                      setCollectionOpen((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1 px-4 py-1.5 rounded-full whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${isActive
                        ? 'bg-[#EA580C] text-white font-semibold shadow-[0_4px_14px_rgba(234,88,12,0.45)]'
                        : 'text-white/90 hover:text-[#FB923C] font-semibold'
                      }`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${collectionOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {collectionOpen && (
                    <div
                      role="menu"
                      aria-label="Browse collections"
                      className="absolute left-0 mt-2.5 w-56 rounded-2xl bg-[#18181B] border border-white/15 shadow-2xl py-2 z-50"
                    >
                      {COLLECTION_MENU_ITEMS.map((entry) => (
                        <button
                          key={entry.value}
                          type="button"
                          role="menuitem"
                          onClick={() => handleCollectionSelect(entry.value)}
                          className="w-full px-4 py-2 text-left text-xs font-medium text-white/90 hover:bg-[#EA580C] hover:text-white transition-colors cursor-pointer"
                        >
                          {entry.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.id, item.anchorId)}
                className={`px-4 py-1.5 rounded-full whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] ${isActive
                    ? 'bg-[#EA580C] text-white font-semibold shadow-[0_4px_14px_rgba(234,88,12,0.45)]'
                    : 'text-white/90 hover:text-[#FB923C] font-semibold'
                  }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* ZONE 3: Vertical Divider + Circular Icon Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <span
            aria-hidden="true"
            className="hidden lg:block h-7 w-px bg-white/20 mr-1 shrink-0"
          />

          {/* Circular Profile Button */}
          <button
            type="button"
            onClick={() => handleNavClick('profile')}
            aria-label={currentUserName ? `Profile (${currentUserName})` : 'Sign in to profile'}
            title={currentUserName ? `Signed in as ${currentUserName}` : 'Profile / Sign In'}
            className={`relative w-7 h-7 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${activePage === 'profile'
                ? 'border-[#F97316] bg-[#EA580C]/20 text-white'
                : 'border-white/25 bg-white/[0.03] text-white hover:border-[#F97316]'
              }`}
          >
            <User className="w-4 h-4" aria-hidden="true" />
            {currentUserName && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border border-[#121212]"
              />
            )}
          </button>

          {/* Circular Wishlist Button with Top-Right Orange Count Badge */}
          <button
            type="button"
            onClick={() => handleNavClick('wishlist')}
            aria-label={`Open wishlist (${wishlistCount} saved)`}
            className={`relative w-7 h-7 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${activePage === 'wishlist'
                ? 'border-[#F97316] bg-[#EA580C]/20 text-white'
                : 'border-white/25 bg-white/[0.03] text-white hover:border-[#F97316]'
              }`}
          >
            <Heart
              className={`w-4 h-4 ${wishlistCount > 0 ? 'fill-[#F97316] text-[#F97316]' : 'text-white'}`}
              aria-hidden="true"
            />
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold tabular-nums flex items-center justify-center border border-[#121212]">
              {wishlistCount}
            </span>
          </button>

          {/* Circular Bag/Cart Button with Top-Right Orange Count Badge */}
          <button
            type="button"
            onClick={() => {
              setCollectionOpen(false);
              onOpenCart();
            }}
            aria-label={`Open bag (${cartCount} items)`}
            className="relative w-7 h-7 sm:w-9 sm:h-9 rounded-full border border-white/25 bg-white/[0.03] hover:border-[#F97316] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold tabular-nums flex items-center justify-center border border-[#121212]">
              {cartCount}
            </span>
          </button>

          {/* Mobile Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => {
              setCollectionOpen(false);
              setMobileOpen((prev) => !prev);
            }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-white/25 bg-white/[0.03] text-white flex items-center justify-center hover:border-[#F97316] cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Obsidian Sidebar Drawer (Slides in from Left) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.button
              type="button"
              aria-label="Close navigation sidebar"
              onClick={() => setMobileOpen(false)}
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
            />

            <motion.aside
              aria-label="Mobile Navigation Sidebar"
              initial={shouldReduceMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? undefined : { x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[285px] max-w-[85vw] h-full bg-[#121212] text-white border-r-2 border-[#EA580C] shadow-2xl flex flex-col justify-between overflow-y-auto"
            >
              <div>
                {/* Sidebar Header with Brand & Close */}
                <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleNavClick('home')}
                    className="inline-flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                  >
                    <img
                      src="/logo-mark.png"
                      alt="Teak-In-Furniture"
                      className="w-8 h-8 object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(249,115,22,0.35)]"
                    />
                    <div className="min-w-0">
                      <p className="font-sans text-xs font-extrabold tracking-[0.04em] text-white leading-none uppercase truncate">
                        TEAK-IN-FURNITURE
                      </p>
                      <p className="text-[7px] font-medium tracking-[0.08em] text-[#D4D4D8] uppercase mt-1 leading-none truncate">
                        SOLID TIMBER ATELIER
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close sidebar menu"
                    className="w-8 h-8 rounded-full border border-white/25 bg-white/[0.04] hover:border-[#F97316] text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Sidebar Navigation Links */}
                <nav aria-label="Mobile Navigation" className="p-3.5 space-y-1">
                  {navItems.map((item) => {
                    const isActive = !item.anchorId && activePage === item.id;
                    if (item.isDropdown) {
                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleNavClick(item.id)}
                              className={`flex-1 text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-[#EA580C] text-white shadow-[0_4px_14px_rgba(234,88,12,0.4)]'
                                  : 'text-white/90 hover:bg-white/8 hover:text-white'
                              }`}
                            >
                              {item.label}
                            </button>
                            <button
                              type="button"
                              aria-label="Toggle collection categories"
                              aria-expanded={mobileCollectionOpen}
                              onClick={() => setMobileCollectionOpen((p) => !p)}
                              className="w-9 h-9 rounded-xl border border-white/15 bg-white/[0.04] hover:border-[#F97316] flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <ChevronDown
                                className={`w-4 h-4 transition-transform ${
                                  mobileCollectionOpen ? 'rotate-180 text-[#F97316]' : 'text-white/75'
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          {mobileCollectionOpen && (
                            <div className="pl-3 space-y-0.5 border-l border-[#EA580C]/40 ml-3">
                              {COLLECTION_MENU_ITEMS.map((entry) => (
                                <button
                                  key={entry.value}
                                  type="button"
                                  onClick={() => handleCollectionSelect(entry.value)}
                                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-white/80 hover:bg-[#EA580C]/20 hover:text-white flex items-center justify-between cursor-pointer"
                                >
                                  <span>{entry.label}</span>
                                  <ChevronRight className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleNavClick(item.id, item.anchorId)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#EA580C] text-white shadow-[0_4px_14px_rgba(234,88,12,0.4)]'
                            : 'text-white/90 hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Sidebar Footer Quick Actions */}
              <div className="p-3.5 border-t border-white/10 bg-[#18181B]/70 space-y-2">
                <button
                  type="button"
                  onClick={() => handleNavClick('profile')}
                  className="w-full px-3 py-2 rounded-xl border border-white/15 bg-white/[0.04] hover:border-[#F97316] text-xs font-semibold text-white/90 flex items-center justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                    <span>{currentUserName ? currentUserName : 'Account / Sign In'}</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-white/50" aria-hidden="true" />
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleNavClick('wishlist')}
                    className="px-3 py-2 rounded-xl border border-white/15 bg-white/[0.04] hover:border-[#F97316] text-xs font-semibold text-white/90 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                    <span>Saved ({wishlistCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenCart();
                    }}
                    className="px-3 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bag ({cartCount})</span>
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </header>
  );
}
