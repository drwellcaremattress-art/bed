/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Leaf, LogOut, MapPin, Phone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Header, type ActivePage, type LowStockAlertItem } from './components/Header.tsx';
import { HomePage } from './components/HomePage.tsx';
import { OrangeRibbonBackdrop } from './components/OrangeRibbonBackdrop.tsx';
import { ProductsPage } from './components/ProductsPage.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FloatingContactButtons } from './components/FloatingContactButtons.tsx';
import { getCurrentCustomer, logoutCustomer, saveCustomerOrder, type CustomerUser } from './lib/customerAuth.ts';
import { storeApi } from './lib/storeApi.ts';
import { isSupabaseConfigured } from './lib/supabase.ts';

const AboutPage = lazy(() => import('./components/AboutPage.tsx').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./components/ContactPage.tsx').then((m) => ({ default: m.ContactPage })));
const OrderTrackerView = lazy(() => import('./components/OrderTrackerView.tsx').then((m) => ({ default: m.OrderTrackerView })));
const InventoryWorkspace = lazy(() => import('./components/InventoryWorkspace.tsx').then((m) => ({ default: m.InventoryWorkspace })));
const ProductFullPage = lazy(() => import('./components/ProductFullPage.tsx').then((m) => ({ default: m.ProductFullPage })));
const WishlistView = lazy(() => import('./components/WishlistView.tsx').then((m) => ({ default: m.WishlistView })));
const CartPage = lazy(() => import('./components/CartPage.tsx').then((m) => ({ default: m.CartPage })));
const CustomerAuthPage = lazy(() => import('./components/CustomerAuthPage.tsx').then((m) => ({ default: m.CustomerAuthPage })));
const UserProfilePage = lazy(() => import('./components/UserProfilePage.tsx').then((m) => ({ default: m.UserProfilePage })));
const DealerPortalView = lazy(() => import('./components/DealerPortalView.tsx').then((m) => ({ default: m.DealerPortalView })));
const EmployeePortalView = lazy(() => import('./components/EmployeePortalView.tsx').then((m) => ({ default: m.EmployeePortalView })));
const AdminLoginPage = lazy(() => import('./components/AdminLoginPage.tsx').then((m) => ({ default: m.AdminLoginPage })));
const LegalPage = lazy(() => import('./components/LegalPage.tsx').then((m) => ({ default: m.LegalPage })));
import {
  normalizeBedCollection,
  type BedSize,
  type BedVariant,
  type CartItem,
  type HybridLegChoice,
  type MattressProduct,
  type MattressVariant,
  type Order,
  type PlatformChoice,
  type SofaColorChoice,
  type StockMovement,
  type WoodBedProduct,
  type WoodChoice,
} from './types/inventory.ts';
import {
  computeHybridLegPriceCents,
  computeProductVariantPriceCents,
  defaultWoodForProduct,
  resolveHybridLegImageUrl,
  resolveSolidPlatformImageUrl,
  resolveWoodImageUrl,
} from './lib/woodPricing.ts';

const WISHLIST_STORAGE_KEY = 'alder_mortise_wishlist_ids';
const CART_STORAGE_KEY = 'alder_mortise_cart_items';

function loadInitialWishlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
        (i): i is CartItem =>
          Boolean(i && typeof i.variantId === 'string' && typeof i.quantity === 'number')
      )
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const shouldReduceMotion = useReducedMotion();
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [storefrontCollection, setStorefrontCollection] = useState<'All' | import('./types/inventory.ts').BedCollection>('All');
  const [products, setProducts] = useState<WoodBedProduct[]>(() => storeApi.getCachedProducts());
  const [mattresses, setMattresses] = useState<MattressProduct[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(() => storeApi.getCachedProducts().length === 0);
  const [error, setError] = useState('');
  const [isAdmin, setIsAdmin] = useState<boolean>(isSupabaseConfigured);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>(loadInitialWishlist);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackingOrderNumber, setTrackingOrderNumber] = useState('');
  const [currentUser, setCurrentUser] = useState<CustomerUser | null>(() => getCurrentCustomer());

  const loadAllData = useCallback(async (adminOverride?: boolean) => {
    setError('');
    try {
      const authed = adminOverride ?? (await storeApi.checkAdminAuth());
      setIsAdmin(authed);
      const [prodData, mattressData] = await Promise.all([
        storeApi.listProducts(),
        storeApi.listMattresses(),
      ]);
      setProducts(prodData);
      setMattresses(mattressData);
      // Reconcile persisted localStorage cart prices & stock limits against live catalog
      setCart((prev) => {
        if (prev.length === 0) return prev;
        let changed = false;
        const next = prev.map((item) => {
          if (item.itemType === 'mattress') return item;
          const product = prodData.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId);
          if (!product || !variant) return item;
          const col = normalizeBedCollection(product.collection);
          const freshPrice =
            col === 'Solid' && item.woodChoice && item.platformChoice
              ? computeProductVariantPriceCents(product, variant, item.woodChoice, item.platformChoice)
              : col === 'Hybrid' && item.legChoice
                ? computeHybridLegPriceCents(variant.sizeLabel, item.legChoice, variant.priceCents, product)
                : variant.priceCents;
          const clampedQty =
            variant.stockQuantity > 0 ? Math.min(item.quantity, variant.stockQuantity) : item.quantity;
          if (freshPrice !== item.unitPriceCents || clampedQty !== item.quantity) {
            changed = true;
            return { ...item, unitPriceCents: freshPrice, quantity: clampedQty };
          }
          return item;
        });
        return changed ? next : prev;
      });
      if (authed) {
        const [orderData, movData] = await Promise.all([
          storeApi.listOrders(),
          storeApi.listMovements(),
        ]);
        setOrders(orderData);
        setMovements(movData);
      } else {
        setOrders([]);
        setMovements([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load storefront catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAllData(); }, [loadAllData]);

  useEffect(() => {
    try { window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds)); } catch { /* ignore */ }
  }, [wishlistIds]);

  useEffect(() => {
    try { window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch { /* ignore */ }
  }, [cart]);

  const handleAdminLogin = async (identifier: string, password: string) => {
    await storeApi.loginAdmin(identifier, password);
    await loadAllData(true);
    setActivePage('inventory');
    window.history.pushState(null, '', '#inventory');
  };

  const handleAdminLogout = async () => {
    await storeApi.logoutAdmin();
    setIsAdmin(false);
    setOrders([]);
    setMovements([]);
  };

  const savedProducts = useMemo(() => {
    const savedSet = new Set(wishlistIds);
    return products.filter((p) => savedSet.has(p.id));
  }, [products, wishlistIds]);

  const lowStockAlerts = useMemo<LowStockAlertItem[]>(() => {
    const items: LowStockAlertItem[] = [];
    for (const product of products) {
      for (const variant of product.variants) {
        if (variant.stockQuantity < 5) items.push({ product, variant });
      }
    }
    return items.sort((a, b) => a.variant.stockQuantity - b.variant.stockQuantity);
  }, [products]);

  const handleToggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const handleClearWishlist = useCallback(() => { setWishlistIds([]); }, []);

  const selectedProduct = useMemo(
    () => (selectedProductId ? products.find((p) => p.id === selectedProductId) || null : null),
    [products, selectedProductId]
  );

  // Sync URL hash
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#product/')) {
        const slug = decodeURIComponent(hash.slice('#product/'.length));
        const match = products.find((p) => p.slug === slug || p.id === slug);
        if (match) { setActivePage('storefront'); setSelectedProductId(match.id); }
      } else if (hash === '#wishlist') { setSelectedProductId(null); setActivePage('wishlist'); }
      else if (hash === '#track') { setSelectedProductId(null); setActivePage('track'); }
      else if (hash === '#profile' || hash === '#account') { setSelectedProductId(null); setActivePage('profile'); }
      else if (hash === '#dealer') { setSelectedProductId(null); setActivePage('dealer'); }
      else if (hash === '#cart') { setSelectedProductId(null); setActivePage('cart'); }
      else if (hash === '#admin') { setSelectedProductId(null); setActivePage('admin'); }
      else if (hash === '#privacy') { setSelectedProductId(null); setActivePage('privacy'); }
      else if (hash === '#terms') { setSelectedProductId(null); setActivePage('terms'); }
      else if (hash === '#warranty' || hash === '#policy') { setSelectedProductId(null); setActivePage('warranty'); }
      else if (hash === '#inventory') { setSelectedProductId(null); setActivePage('inventory'); }
      else if (hash === '#about') { setSelectedProductId(null); setActivePage('about'); }
      else if (hash === '#contact') { setSelectedProductId(null); setActivePage('contact'); }
      else if (hash === '#collection') { setSelectedProductId(null); setActivePage('storefront'); }
      else if (!hash || hash === '#home' || hash === '#') { setSelectedProductId(null); setActivePage('home'); }
    };
    if (products.length > 0) syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, [products]);

  const handleOpenProduct = (product: WoodBedProduct) => {
    setActivePage('storefront');
    setSelectedProductId(product.id);
    window.history.pushState(null, '', `#product/${encodeURIComponent(product.slug)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseProduct = () => {
    setSelectedProductId(null);
    window.history.pushState(null, '', '#collection');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (page: ActivePage) => {
    setSelectedProductId(null);
    if (page === 'craft') {
      setActivePage('storefront');
      window.history.pushState(null, '', '#timber-craft');
      setTimeout(() => { document.getElementById('timber-craft')?.scrollIntoView({ behavior: 'smooth' }); }, 60);
      return;
    }
    setActivePage(page);
    const hashMap: Partial<Record<ActivePage, string>> = {
      home: '#home',
      storefront: '#collection',
      about: '#about',
      contact: '#contact',
      track: '#track',
      profile: '#profile',
      dealer: '#dealer',
      cart: '#cart',
      admin: '#admin',
      privacy: '#privacy',
      terms: '#terms',
      warranty: '#warranty',
      inventory: '#inventory',
      wishlist: '#wishlist',
    };
    window.history.pushState(null, '', hashMap[page] ?? `#${page}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cartQuantitiesByVariant = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) { map[item.variantId] = (map[item.variantId] || 0) + item.quantity; }
    return map;
  }, [cart]);

  const totalBagCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const handleAddToCart = (
    product: WoodBedProduct,
    variant: BedVariant,
    quantity: number,
    options?: {
      woodChoice?: WoodChoice;
      platformChoice?: PlatformChoice;
      legChoice?: HybridLegChoice;
      colorChoice?: SofaColorChoice;
    }
  ) => {
    const col = normalizeBedCollection(product.collection);
    const isSolidWood = col === 'Solid';
    const isHybridWood = col === 'Hybrid';
    const isSofa = col === 'Upholstery Sofa';
    const woodChoice = isSolidWood
      ? options?.woodChoice ?? defaultWoodForProduct(product.woodSpecies)
      : undefined;
    const platformChoice = isSolidWood
      ? options?.platformChoice ?? 'Plywood Platform'
      : undefined;
    const legChoice = isHybridWood ? options?.legChoice ?? '4x4 Leg (PH Top)' : undefined;
    const colorChoice = isSofa ? options?.colorChoice ?? (product.colorOptions?.[0]?.name || 'White') : undefined;
    const colorImageUrl = isSofa && colorChoice
      ? product.colorOptions?.find((c) => c.name === colorChoice)?.imageUrl
      : undefined;
    const unitPriceCents =
      isSolidWood && woodChoice && platformChoice
        ? computeProductVariantPriceCents(
            product,
            variant,
            woodChoice,
            platformChoice
          )
        : isHybridWood && legChoice
          ? computeHybridLegPriceCents(variant.sizeLabel, legChoice, variant.priceCents, product)
          : variant.priceCents;
    const woodImageUrl =
      colorImageUrl ||
      variant.imageUrl ||
      (isHybridWood && legChoice
        ? resolveHybridLegImageUrl(product, legChoice)
        : isSolidWood && platformChoice
          ? resolveSolidPlatformImageUrl(product, platformChoice)
          : isSolidWood && woodChoice
            ? resolveWoodImageUrl(product, woodChoice)
            : product.imageUrl);
    const displayWoodSpecies = woodChoice ?? product.woodSpecies;
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        const clamped = Math.min(variant.stockQuantity, existing.quantity + quantity);
        return prev.map((i) =>
          i.variantId === variant.id
            ? {
              ...i,
              quantity: clamped,
              woodChoice,
              platformChoice,
              legChoice,
              colorChoice,
              woodSpecies: displayWoodSpecies,
              imageUrl: woodImageUrl,
              unitPriceCents,
            }
            : i
        );
      }
      return [...prev, {
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        woodSpecies: displayWoodSpecies,
        woodChoice,
        platformChoice,
        legChoice,
        colorChoice,
        sizeLabel: variant.sizeLabel,
        sku: variant.sku,
        imageUrl: woodImageUrl,
        unitPriceCents,
        quantity: Math.min(variant.stockQuantity, quantity),
      }];
    });
    setCartOpen(true);
  };

  const handleAddMattressToCart = (
    mattress: MattressProduct,
    variant: MattressVariant,
    cotSize: BedSize
  ) => {
    const variantId = `dwc-${mattress.slug}-${variant.sku}`;
    const unitPriceCents = Math.round(variant.priceRupees * 100);
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === variantId ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [
        ...prev,
        {
          productId: `dwc-${mattress.slug}`,
          variantId,
          productName: `${mattress.name} Mattress`,
          woodSpecies: `Dr. Well Care · ${variant.dimensions}`,
          sizeLabel: cotSize,
          sku: variant.sku,
          imageUrl: mattress.imageUrl || '',
          unitPriceCents,
          quantity: 1,
          itemType: 'mattress',
          mattressSlug: mattress.slug,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQty = (variantId: string, nextQty: number) => {
    if (nextQty <= 0) { setCart((prev) => prev.filter((i) => i.variantId !== variantId)); return; }
    setCart((prev) => prev.map((i) => i.variantId === variantId ? { ...i, quantity: nextQty } : i));
  };

  const handleRemoveCartItem = (variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const handleOrderCompleted = (order?: Order) => {
    if (order) saveCustomerOrder(order);
    setCart([]);
    loadAllData();
  };

  const handleViewOrderTracking = (orderNumber: string) => {
    setSelectedProductId(null);
    setTrackingOrderNumber(orderNumber);
    setActivePage('track');
    window.history.pushState(null, '', '#track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if ((activePage === 'admin' || activePage === 'inventory') && !isAdmin) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#FAF6EE]" />}>
        <AdminLoginPage
          onLogin={handleAdminLogin}
          onBack={() => handleNavigate('home')}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#18181B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#1F3A2E] focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      <Header
        activePage={activePage}
        cartCount={totalBagCount}
        wishlistCount={savedProducts.length}
        currentUserName={currentUser?.name}
        products={products}
        lowStockAlerts={lowStockAlerts}
        onNavigate={(page) => {
          if (page === 'storefront') setStorefrontCollection('All');
          handleNavigate(page);
        }}
        onNavigateCollection={(col) => {
          setStorefrontCollection(col);
          handleNavigate('storefront');
        }}
        onSelectProduct={handleOpenProduct}
        onOpenCart={() => setCartOpen(true)}
      />

      <main id="main-content" className="flex-1">
        <ErrorBoundary resetKey={`${activePage}:${selectedProductId || ''}`}>
          <Suspense
            fallback={
              <div className="min-h-[60vh] flex items-center justify-center text-xs text-[#57534E]">
                Loading…
              </div>
            }
          >
          {/* HOME */}
          {activePage === 'home' && (
            <HomePage
              products={products}
              mattresses={mattresses}
              loading={loading}
              wishlistIds={wishlistIds}
              currentUserName={currentUser?.name}
              currentUserPhone={currentUser?.phone}
              onToggleWishlist={handleToggleWishlist}
              onNavigateProducts={() => handleNavigate('storefront')}
              onNavigateCollection={(col) => {
                setStorefrontCollection(col);
                handleNavigate('storefront');
              }}
              onNavigateAbout={() => handleNavigate('about')}
              onNavigateContact={() => handleNavigate('contact')}
              onSelectProduct={handleOpenProduct}
              onAddComboToCart={({
                product,
                variant,
                mattress,
                mattressVariant,
                size,
                woodChoice,
                platformChoice,
                legChoice,
              }) => {
                handleAddToCart(
                  product,
                  variant,
                  1,
                  woodChoice && platformChoice
                    ? { woodChoice, platformChoice }
                    : legChoice
                      ? { legChoice }
                      : undefined
                );
                handleAddMattressToCart(mattress, mattressVariant, size);
              }}
            />
          )}

          {/* PRODUCTS / COLLECTION */}
          {activePage === 'storefront' && selectedProduct && (
            <ProductFullPage
              product={selectedProduct}
              allProducts={products}
              wishlistIds={wishlistIds}
              cartQuantitiesByVariant={cartQuantitiesByVariant}
              mattresses={mattresses}
              onBack={handleCloseProduct}
              onSelectProduct={handleOpenProduct}
              onToggleWishlist={handleToggleWishlist}
              onAddToCart={handleAddToCart}
              onAddMattressToCart={handleAddMattressToCart}
            />
          )}
          {activePage === 'storefront' && !selectedProduct && (
            <ProductsPage
              products={products}
              loading={loading}
              error={error}
              wishlistIds={wishlistIds}
              initialCollection={storefrontCollection}
              onToggleWishlist={handleToggleWishlist}
              onSelectProduct={handleOpenProduct}
              onRetry={loadAllData}
            />
          )}

          {/* ABOUT */}
          {activePage === 'about' && <AboutPage />}

          {/* CONTACT */}
          {activePage === 'contact' && <ContactPage />}

          {/* WISHLIST */}
          {activePage === 'wishlist' && (
            <WishlistView
              savedProducts={savedProducts}
              onBack={() => handleNavigate('storefront')}
              onSelectProduct={handleOpenProduct}
              onToggleWishlist={handleToggleWishlist}
              onClearWishlist={handleClearWishlist}
              onQuickAddToCart={handleAddToCart}
            />
          )}

          {/* TRACK ORDER */}
          {activePage === 'track' && (
            <OrderTrackerView initialOrders={orders} initialLookupNumber={trackingOrderNumber} />
          )}

          {/* CART SECTION */}
          {activePage === 'cart' && (
            <CartPage
              cart={cart}
              products={products}
              mattresses={mattresses}
              currentUser={currentUser}
              onUpdateQty={handleUpdateCartQty}
              onRemoveItem={handleRemoveCartItem}
              onAddMattressToCart={handleAddMattressToCart}
              onContinueShopping={() => handleNavigate('storefront')}
              onOrderCompleted={handleOrderCompleted}
              onViewOrderTracking={handleViewOrderTracking}
            />
          )}

          {/* USER / DEALER / EMPLOYEE PROFILE (Auth Guarded — without login, show CustomerAuthPage) */}
          {(activePage === 'profile' || activePage === 'dealer') && !currentUser && (
            <CustomerAuthPage
              onAuthenticated={(user) => setCurrentUser(user)}
              onBack={() => handleNavigate('home')}
            />
          )}
          {(activePage === 'profile' || activePage === 'dealer') &&
            currentUser &&
            currentUser.role === 'dealer' && (
              <DealerPortalView
                dealer={currentUser}
                orders={orders}
                onRefresh={loadAllData}
                onLogout={() => {
                  logoutCustomer();
                  setCurrentUser(null);
                  handleNavigate('home');
                }}
              />
            )}
          {activePage === 'profile' && currentUser && currentUser.role === 'employee' && (
            <EmployeePortalView
              employee={currentUser}
              orders={orders}
              onRefresh={loadAllData}
              onLogout={() => {
                logoutCustomer();
                setCurrentUser(null);
                handleNavigate('home');
              }}
            />
          )}
          {activePage === 'profile' &&
            currentUser &&
            (currentUser.role === 'user' || currentUser.role === 'admin') && (
              <UserProfilePage
                user={currentUser}
                products={products}
                mattresses={mattresses}
                wishlistCount={savedProducts.length}
                cartCount={totalBagCount}
                onUserUpdated={(user) => setCurrentUser(user)}
                onLogout={() => {
                  logoutCustomer();
                  setCurrentUser(null);
                  handleNavigate('home');
                }}
                onNavigateWishlist={() => handleNavigate('wishlist')}
                onNavigateCart={() => handleNavigate('cart')}
                onNavigateCollection={() => handleNavigate('storefront')}
                onTrackOrder={handleViewOrderTracking}
              />
            )}

          {/* LEGAL & WARRANTY POLICIES */}
          {(activePage === 'privacy' || activePage === 'terms' || activePage === 'warranty') && (
            <LegalPage doc={activePage} onBack={() => handleNavigate('home')} />
          )}

          {/* ADMIN / INVENTORY */}
          {(activePage === 'inventory' || activePage === 'admin') && isAdmin && (
            <div>
              {!isSupabaseConfigured && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6E4DE] bg-white text-xs font-medium text-[#57534E] hover:text-[#18181B] hover:bg-[#F3F2EE] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    Sign out of Workshop Admin
                  </button>
                </div>
              )}
              <InventoryWorkspace
                products={products}
                mattresses={mattresses}
                orders={orders}
                movements={movements}
                loading={loading}
                onRefresh={loadAllData}
              />
            </div>
          )}
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* FOOTER */}
      <footer className="relative overflow-hidden bg-white text-[#18181B] border-t border-[#F3E5D4]">
        <OrangeRibbonBackdrop variant="flipped" />

        {/* Subtle bottom-left solid wood cot watermark */}
        <img
          src="/src/assets/images/tn_mahogany_diwan_1795072558300.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute -left-8 bottom-0 w-72 h-44 object-cover opacity-10 mix-blend-multiply [mask-image:linear-gradient(to_right,black,transparent)]"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-6 lg:gap-0 items-start">
            {/* Left Column: 3D Animated Logo & Brand */}
            <div className="md:col-span-5 lg:pr-10 flex flex-col items-center text-center md:items-start md:text-left">
              <div className="inline-flex flex-col items-center md:items-start">
                <div className="mb-4 [perspective:950px]">
                  <motion.div
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : {
                            rotateY: [-7, 7, -7],
                            rotateX: [4, -4, 4],
                            y: [0, -5, 0],
                          }
                    }
                    transition={
                      shouldReduceMotion
                        ? undefined
                        : {
                            duration: 5.5,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }
                    }
                    whileHover={
                      shouldReduceMotion
                        ? undefined
                        : { scale: 1.07, rotateY: 14, rotateX: -6 }
                    }
                    className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-white via-[#FFFDFB] to-[#FFF4E8] border-2 border-[#EA580C]/45 p-2.5 shadow-[0_22px_45px_-14px_rgba(234,88,12,0.42),0_4px_12px_rgba(0,0,0,0.06)] [transform-style:preserve-3d]"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-[20px] bg-gradient-to-tr from-[#EA580C]/20 via-transparent to-[#FDBA74]/30 blur-md -z-10"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 top-1.5 h-px bg-gradient-to-r from-transparent via-white to-transparent"
                    />
                    <img
                      src="/logo.png"
                      alt="Teak-In-Furniture logo"
                      className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(234,88,12,0.18)]"
                    />
                  </motion.div>
                </div>
                <p className="font-serif text-3xl sm:text-4xl font-semibold text-[#EA580C] tracking-tight">
                  Teak-In-Furnitures
                </p>
                <div className="w-28 h-px bg-gradient-to-r from-[#EA580C] to-transparent my-3 mx-auto md:mx-0" aria-hidden="true" />
              </div>
            </div>

            {/* Middle Column: Navigate */}
            <div className="md:col-span-3 lg:border-l lg:border-[#F3E5D4] lg:px-10 text-center md:text-left">
              <p className="text-xs font-serif font-semibold tracking-[0.22em] text-[#EA580C] uppercase">
                Navigate
              </p>
              <div className="w-8 h-px bg-[#EA580C] mt-2 mb-5 mx-auto md:mx-0" aria-hidden="true" />
              <div className="w-fit mx-auto md:w-full md:mx-0 grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-col gap-x-6 gap-y-2.5 sm:gap-x-8 text-sm text-[#3F3F46] justify-items-start">
                {([
                  ['home', 'Home'],
                  ['storefront', 'Collection'],
                  ['about', 'About Us'],
                  ['contact', 'Contact'],
                  ['admin', 'Workshop Admin'],
                ] as const).map(([page, label]) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => handleNavigate(page)}
                    className="group inline-flex items-center gap-2 text-left whitespace-nowrap hover:text-[#EA580C] transition-colors cursor-pointer"
                  >
                    <ChevronRight
                      className="w-3.5 h-3.5 text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Column: Address */}
            <div className="md:col-span-4 lg:border-l lg:border-[#F3E5D4] lg:pl-10">
              <p className="text-xs font-serif font-semibold tracking-[0.22em] text-[#EA580C] uppercase text-center md:text-left">
                Address
              </p>
              <div className="w-8 h-px bg-[#EA580C] mt-2 mb-5 mx-auto md:mx-0" aria-hidden="true" />
              <div className="space-y-3">
                <div className="rounded-xl border border-[#FED7AA] bg-[#FFF9F2]/90 backdrop-blur-xs px-4 py-3.5 flex items-start gap-3 hover:border-[#EA580C] transition-colors shadow-2xs text-left">
                  <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs sm:text-sm space-y-1.5">
                    <p className="font-semibold text-[#18181B] tracking-wide">VKS ENTERPRISES</p>
                    <p className="text-[#57534E] leading-relaxed">
                      No:551, sivapragasam nagar, surapet, Chennai-600066
                    </p>
                    <a
                      href="tel:+919443000011"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] transition-colors pt-0.5"
                    >
                      <Phone className="w-3 h-3 text-[#EA580C]" aria-hidden="true" />
                      <span>+91 94430 00011</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Ornamented Orange Divider */}
          <div className="mt-10 mb-5 flex items-center gap-4">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#EA580C]/40 to-[#EA580C]/70" />
            <div className="flex items-center gap-2 text-[#EA580C]">
              <span className="w-1 h-1 rounded-full bg-[#EA580C]" />
              <Leaf className="w-4 h-4" aria-hidden="true" />
              <span className="w-1 h-1 rounded-full bg-[#EA580C]" />
            </div>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#EA580C]/40 to-[#EA580C]/70" />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#57534E] text-center sm:text-left">
            <p>© 2026 Teak-In-Furnitures. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button type="button" onClick={() => handleNavigate('privacy')} className="hover:text-[#EA580C] transition-colors cursor-pointer">
                Privacy Policy
              </button>
              <button type="button" onClick={() => handleNavigate('terms')} className="hover:text-[#EA580C] transition-colors cursor-pointer">
                Terms of Service
              </button>
              <button type="button" onClick={() => handleNavigate('warranty')} className="hover:text-[#EA580C] transition-colors cursor-pointer">
                Policy
              </button>
            </div>
          </div>

          {/* Merged Kinetic Brand Wordmark */}
          <div
            aria-label="Teak-In-Furniture brand wordmark"
            className="mt-8 py-4 select-none overflow-x-clip text-center"
          >
            <div
              className="flex items-baseline justify-center flex-nowrap whitespace-nowrap font-sans font-semibold tracking-[-0.04em] leading-none text-[#EA580C]"
              style={{ fontSize: 'clamp(1.65rem, 8.2vw, 7.75rem)' }}
            >
              {Array.from('Teak-In-Furniture').map((char, idx) => {
                const baseY = idx % 3 === 0 ? -4 : idx % 3 === 1 ? 3 : -1;
                const baseRotate = idx % 2 === 0 ? -1.5 : 1.5;
                const isAccent = char === '-';
                const baseColor = isAccent ? '#F97316' : '#EA580C';
                return (
                  <motion.span
                    key={`${char}-${idx}`}
                    initial={{ opacity: 1, y: baseY, rotate: baseRotate, color: baseColor }}
                    animate={{ opacity: 1, y: baseY, rotate: baseRotate, color: baseColor }}
                    whileHover={{
                      y: -14,
                      rotate: idx % 2 === 0 ? -6 : 6,
                      scale: 1.08,
                      color: '#C2410C',
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 320,
                      damping: 18,
                    }}
                    className={`inline-block cursor-default ${isAccent ? 'mx-[0.02em]' : ''}`}
                    style={{ color: baseColor }}
                  >
                    {char}
                  </motion.span>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-[#57534E]">
            Design by <span className="font-semibold text-[#EA580C]">bnytechnologies</span>
          </p>
        </div>
      </footer>

      <FloatingContactButtons />

      <CartDrawer
        isOpen={cartOpen}
        cart={cart}
        products={products}
        mattresses={mattresses}
        currentUser={currentUser}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onAddMattressToCart={handleAddMattressToCart}
        onOrderCompleted={handleOrderCompleted}
        onViewOrderTracking={handleViewOrderTracking}
        onOpenFullCart={() => handleNavigate('cart')}
      />
    </div>
  );
}
