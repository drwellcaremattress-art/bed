import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Heart,
  LogOut,
  MapPin,
  Package,
  ShoppingBag,
  Star,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { MattressProduct, Order, WoodBedProduct } from '../types/inventory.ts';
import { formatCurrency, formatDateTime, storeApi } from '../lib/storeApi.ts';
import { resolveOrderItemImage } from '../lib/mattresses.ts';
import { OrderReceiptModal } from './OrderReceiptModal.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import {
  getCustomerOrders,
  saveCustomerOrder,
  updateCustomerProfile,
  type CustomerUser,
} from '../lib/customerAuth.ts';

type ProfileTab = 'profile' | 'orders' | 'addresses' | 'reviews' | 'wishlist';

interface UserProfilePageProps {
  user: CustomerUser;
  products: WoodBedProduct[];
  mattresses?: MattressProduct[];
  wishlistCount: number;
  cartCount: number;
  onUserUpdated: (user: CustomerUser) => void;
  onLogout: () => void;
  onNavigateWishlist: () => void;
  onNavigateCart: () => void;
  onNavigateCollection: () => void;
  onTrackOrder: (orderNumber: string) => void;
}

export function UserProfilePage({
  user,
  products,
  mattresses = [],
  wishlistCount,
  cartCount,
  onUserUpdated,
  onLogout,
  onNavigateWishlist,
  onNavigateCart,
  onNavigateCollection,
  onTrackOrder,
}: UserProfilePageProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address || '');
  const [city, setCity] = useState(user.city || '');
  const [stateName, setStateName] = useState(user.state || 'Tamil Nadu');
  const [postalCode, setPostalCode] = useState(user.postalCode || '');
  const [savedNotice, setSavedNotice] = useState(false);

  const [orders, setOrders] = useState<Order[]>(() => getCustomerOrders(user.email));
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    storeApi.listMyOrders().then((serverOrders) => {
      if (!active) return;
      const localOrders = getCustomerOrders(user.email);
      const merged = new Map<string, Order>();
      for (const o of localOrders) merged.set(o.orderNumber, o);
      for (const o of serverOrders) {
        merged.set(o.orderNumber, o);
        saveCustomerOrder(o);
      }
      const sorted = Array.from(merged.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setOrders(sorted);
    });
    return () => {
      active = false;
    };
  }, [user.email]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setToast('');
    try {
      const updated = await updateCustomerProfile(user.email, {
        name: name.trim() || user.name,
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        postalCode: postalCode.trim(),
      });
      if (updated) {
        onUserUpdated(updated);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to save profile details.');
      setTimeout(() => setToast(''), 4000);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updatedOrder =
        import.meta.env.VITE_STATIC_CATALOG === '1'
          ? { ...cancelTarget, status: 'Cancelled' as const }
          : await storeApi.cancelOrder(cancelTarget.id);
      saveCustomerOrder(updatedOrder);
      setOrders(getCustomerOrders(user.email));
      setToast(`Order ${updatedOrder.orderNumber} has been cancelled.`);
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to cancel order.');
      setTimeout(() => setToast(''), 4000);
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="bg-[#FAF6EE] min-h-screen py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Profile Header Card */}
        <div className="rounded-3xl bg-[#143326] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-md border border-[#D4A14A]/30">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#D4A14A] text-[#143326] font-serif text-2xl font-bold flex items-center justify-center shrink-0">
              {initials || <User className="w-7 h-7" />}
            </div>
            <div>
              <p className="text-[11px] font-mono tracking-[0.2em] text-[#F5C56B] uppercase">
                Customer Account
              </p>
              <h1 className="font-serif text-3xl font-semibold text-white">{user.name}</h1>
              <p className="text-xs text-white/75 mt-0.5">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateCart}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              Cart ({cartCount})
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-white/30 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {toast && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </div>
        )}

        {/* 5 Customer Tabs */}
        <div className="flex flex-wrap gap-2">
          {([
            ['profile', 'My Profile & Preferences', User],
            ['orders', `Order History & Tracking (${orders.length})`, Package],
            ['addresses', 'Saved Shipping Addresses', MapPin],
            ['reviews', 'My Verified Reviews', Star],
            ['wishlist', `Saved Wishlist Cots (${wishlistCount})`, Heart],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === id
                  ? 'bg-[#143326] text-white shadow-xs'
                  : 'bg-white border border-[#E2CFA8] text-[#57534E] hover:text-[#18181B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: Profile & Preferences */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-8 space-y-4 max-w-2xl shadow-2xs"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              Personal &amp; Timber Preferences
            </h2>
            {savedNotice && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Profile details saved.</span>
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Phone Number
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98400 00000"
                  className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
            >
              Save Profile
            </button>
          </form>
        )}

        {/* TAB 2: Order History & Live Tracking */}
        {activeTab === 'orders' && (
          <div className="rounded-3xl bg-white border border-[#E2CFA8] p-6 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#F3ECE1]">
              <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
                Order History &amp; Live Tracking
              </h2>
              <button
                type="button"
                onClick={onNavigateCollection}
                className="text-xs font-semibold text-[#143326] hover:underline cursor-pointer"
              >
                Browse Cots →
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <Package className="w-10 h-10 text-[#C9924A] mx-auto" aria-hidden="true" />
                <p className="font-serif text-xl font-semibold text-[#18181B]">No orders placed yet</p>
                <button
                  type="button"
                  onClick={onNavigateCollection}
                  className="px-6 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold cursor-pointer"
                >
                  Explore Collection
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => {
                  const canCancel = ord.status !== 'Cancelled' && ord.status !== 'Delivered';
                  return (
                    <div
                      key={ord.id}
                      className="rounded-2xl border border-[#E6DFD3] bg-[#FAF6EE]/60 p-4 space-y-3"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#143326]">
                            {ord.orderNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              ord.status === 'Cancelled'
                                ? 'bg-[#FEF2F2] text-[#B91C1C]'
                                : 'bg-[#143326]/10 text-[#143326]'
                            }`}
                          >
                            {ord.status}
                          </span>
                          <span className="text-[11px] text-[#57534E]">
                            {formatDateTime(ord.createdAt)}
                          </span>
                          {ord.trackingAwb && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-[#E6DFD3] text-[#143326]">
                              AWB: {ord.trackingAwb}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#143326] tabular-nums mr-2">
                            {formatCurrency(ord.totalCents)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(ord)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E2CFA8] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F3ECE1] cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => onTrackOrder(ord.orderNumber)}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#143326] text-xs font-semibold text-white hover:bg-[#1E4735] cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                            Track Live
                          </button>
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(ord)}
                              className="px-3 py-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Order Items with Product Images */}
                      <div className="grid sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E6DFD3]/70">
                        {ord.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-3 rounded-xl bg-white border border-[#E6DFD3] p-2.5"
                          >
                            <div className="w-16 h-12 rounded-lg overflow-hidden bg-white border border-[#F3ECE1] shrink-0">
                              <ResilientImage
                                src={resolveOrderItemImage(item, products, mattresses)}
                                alt={item.productName}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#18181B] truncate">
                                {item.productName}
                              </p>
                              <p className="text-[11px] text-[#57534E]">
                                {item.sizeLabel} · Qty {item.quantity}
                              </p>
                              {(item.woodChoice || item.platformChoice || item.specsLabel) && (
                                <p className="text-[10px] font-medium text-[#143326] truncate">
                                  {item.specsLabel || `${item.woodChoice || ''} ${item.platformChoice ? `· ${item.platformChoice}` : ''}`}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-semibold text-[#143326] tabular-nums shrink-0">
                              {formatCurrency(item.unitPriceCents * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Saved Shipping Addresses */}
        {activeTab === 'addresses' && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-8 space-y-4 max-w-2xl shadow-2xs"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              Saved Shipping Address
            </h2>
            {savedNotice && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]"
              >
                Shipping address saved.
              </div>
            )}
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Door no, street, locality"
              className="w-full p-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm"
            />
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm"
              />
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State"
                className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm"
              />
              <input
                type="text"
                maxLength={6}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="PIN Code"
                className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
            >
              Save Address
            </button>
          </form>
        )}

        {/* TAB 4: My Verified Reviews */}
        {activeTab === 'reviews' && (
          <div className="rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-8 text-center space-y-3">
            <Star className="w-8 h-8 text-[#D4A14A] mx-auto" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              Product Reviews
            </h2>
            <p className="text-xs text-[#57534E] max-w-md mx-auto">
              Visit any cot model in the collection to rate its joinery and finish and publish your verified review.
            </p>
            <button
              type="button"
              onClick={onNavigateCollection}
              className="px-6 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold cursor-pointer"
            >
              Browse Cot Models
            </button>
          </div>
        )}

        {/* TAB 5: Saved Wishlist Cots */}
        {activeTab === 'wishlist' && (
          <div className="rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-8 text-center space-y-3">
            <Heart className="w-8 h-8 text-[#B91C1C] mx-auto" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              {wishlistCount} Saved {wishlistCount === 1 ? 'Cot Frame' : 'Cot Frames'}
            </h2>
            <button
              type="button"
              onClick={onNavigateWishlist}
              className="px-6 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold cursor-pointer"
            >
              Open Full Wishlist →
            </button>
          </div>
        )}
      </div>

      {/* Cancel Order Confirmation Modal */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCancelTarget(null)}
        >
          <div
            className="max-w-md w-full bg-white rounded-2xl border border-[#E2CFA8] p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5 text-[#B91C1C]">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-serif text-xl font-semibold text-[#18181B]">
                  Cancel Order {cancelTarget.orderNumber}?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 text-[#57534E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#57534E] leading-relaxed">
              This will cancel your order for {formatCurrency(cancelTarget.totalCents)}. If timber
              milling has already begun, our Pollachi desk will contact you.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-full border border-[#E6DFD3] text-xs font-semibold text-[#18181B] cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="px-5 py-2 rounded-full bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
              >
                {cancelling ? 'Cancelling…' : 'Yes, Cancel Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      <OrderReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    </section>
  );
}
