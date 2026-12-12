import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  normalizeBedCollection,
  type BedSize,
  type CartItem,
  type MattressProduct,
  type MattressVariant,
  type Order,
  type PaymentMethod,
  type WoodBedProduct,
} from '../types/inventory.ts';
import { formatCurrency, storeApi } from '../lib/storeApi.ts';
import type { CustomerUser } from '../lib/customerAuth.ts';
import { collectRazorpayCheckout } from '../lib/payment.ts';
import {
  matchMattressVariant,
  recommendedMattressDimension,
  resolveSuggestedMattresses,
} from '../lib/mattresses.ts';
import { CouponApplyBox, type AppliedCouponState } from './CouponApplyBox.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface CartDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  products: WoodBedProduct[];
  mattresses?: MattressProduct[];
  currentUser?: CustomerUser | null;
  onClose: () => void;
  onUpdateQty: (variantId: string, nextQty: number) => void;
  onRemoveItem: (variantId: string) => void;
  onAddMattressToCart?: (
    mattress: MattressProduct,
    variant: MattressVariant,
    cotSize: BedSize
  ) => void;
  onOrderCompleted: (order: Order) => void;
  onViewOrderTracking: (orderNumber: string) => void;
  onOpenFullCart?: () => void;
}

export function CartDrawer({
  isOpen,
  cart,
  products,
  mattresses = [],
  currentUser = null,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onAddMattressToCart,
  onOrderCompleted,
  onViewOrderTracking,
  onOpenFullCart,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [editingAddress, setEditingAddress] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);

  const hasSavedDelivery = Boolean(
    currentUser?.name &&
    currentUser?.phone &&
    currentUser?.address &&
    currentUser?.postalCode
  );

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const fullAddress =
      currentUser.address &&
        currentUser.city &&
        !currentUser.address.toLowerCase().includes(currentUser.city.toLowerCase())
        ? `${currentUser.address}, ${currentUser.city}`
        : currentUser.address || '';
    setCustomerName((prev) => prev || currentUser.name || '');
    setCustomerEmail((prev) => prev || currentUser.email || '');
    setCustomerPhone((prev) => prev || currentUser.phone || '');
    setShippingAddress((prev) => prev || fullAddress);
    setPostalCode((prev) => prev || currentUser.postalCode || '');
    setEditingAddress(false);
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const getMaxStock = (item: CartItem): number => {
    if (item.itemType === 'mattress') return 20;
    for (const p of products) {
      const v = p.variants.find((vItem) => vItem.id === item.variantId);
      if (v) return v.stockQuantity;
    }
    return 0;
  };

  const firstCotItem = cart.find((c) => {
    if (c.itemType === 'mattress') return false;
    const prod = products.find((p) => p.id === c.productId);
    const col = prod ? normalizeBedCollection(prod.collection) : undefined;
    return col !== 'Recliner' && col !== 'Upholstery Sofa';
  });
  const hasMattressInCart = cart.some((c) => c.itemType === 'mattress');
  const firstCotProduct = firstCotItem
    ? products.find((p) => p.id === firstCotItem.productId)
    : undefined;
  const upsellMattresses =
    firstCotItem && !hasMattressInCart && mattresses.length > 0
      ? resolveSuggestedMattresses(firstCotProduct || {}, mattresses, 2)
      : [];

  const subtotalCents = cart.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const discountCents = appliedCoupon?.discountCents || 0;
  // Complimentary across Tamil Nadu for orders >= ₹50,000 (5,000,000 paise), else ₹1,800
  const deliveryCents = subtotalCents === 0 || subtotalCents >= 5000000 ? 0 : 180000;
  const totalCents = Math.max(0, subtotalCents - discountCents + deliveryCents);

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setErrorMsg('');
    onClose();
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const cotCart = cart.filter((c) => c.itemType !== 'mattress');
      const mattressCart = cart.filter((c) => c.itemType === 'mattress');
      const lineItems = cotCart.map((c) => ({
        variantId: c.variantId,
        quantity: c.quantity,
        ...(c.woodChoice ? { woodChoice: c.woodChoice } : {}),
        ...(c.platformChoice ? { platformChoice: c.platformChoice } : {}),
        ...(c.legChoice ? { legChoice: c.legChoice } : {}),
        ...(c.colorChoice ? { colorChoice: c.colorChoice } : {}),
      }));
      const mattressItems =
        mattressCart.length > 0
          ? mattressCart.map((m) => ({
              slug: m.mattressSlug || m.productId.replace(/^dwc-/, ''),
              variantSku: m.sku,
              sizeLabel: m.sizeLabel,
              quantity: m.quantity,
            }))
          : undefined;

      const { notes: paymentNote, razorpayPayment } = await collectRazorpayCheckout(
        paymentMethod,
        notes,
        {
          amountCents: totalCents,
          customerName,
          customerEmail,
          customerPhone,
          description: `Teak-In-Furnitures (${cart.length} item${cart.length === 1 ? '' : 's'})`,
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
          items: lineItems,
          ...(mattressItems ? { mattressItems } : {}),
        }
      );
      const order = await storeApi.placeOrder({
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        postalCode,
        paymentMethod,
        ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        notes: paymentNote,
        ...(razorpayPayment ? { razorpayPayment } : {}),
        items: lineItems,
        ...(mattressItems ? { mattressItems } : {}),
      });
      setConfirmedOrder(order);
      setStep('confirmed');
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setShippingAddress('');
      setPostalCode('');
      setNotes('');
      setAppliedCoupon(null);
      onOrderCompleted(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag and Tamil Nadu Checkout"
        className="w-full max-w-lg bg-[#FAFAF8] h-full border-l border-[#E6E4DE] flex flex-col justify-between shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-[#E6E4DE] bg-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep('bag');
                }}
                aria-label="Back to bag"
                className="p-1.5 rounded-lg hover:bg-[#F3F2EE] text-[#18181B] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              {step === 'bag'
                ? 'Your Bag'
                : step === 'checkout'
                  ? 'Tamil Nadu Delivery'
                  : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag drawer"
            className="w-9 h-9 rounded-lg border border-[#E6E4DE] flex items-center justify-center text-[#18181B] hover:bg-[#F3F2EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-6">
              <div className="p-5 bg-white border border-[#E6E4DE] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#1F3A2E]">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-semibold">
                    Order #{confirmedOrder.orderNumber} Confirmed — Preparing Timber Dispatch
                  </span>
                </div>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  Workshop stock has been reserved and deducted from our inventory ledger. Our Tamil Nadu carpenter team will reach out to{' '}
                  <span className="font-medium text-[#18181B]">{confirmedOrder.customerEmail}</span>.
                </p>
              </div>

              <div className="bg-white border border-[#E6E4DE] rounded-xl divide-y divide-[#E6E4DE]">
                <div className="px-4 py-3 text-xs font-semibold text-[#18181B]">
                  Order Summary
                </div>
                {confirmedOrder.items.map((item) => (
                  <div key={item.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#18181B]">{item.productName}</p>
                      <p className="text-[#57534E] font-mono mt-0.5">
                        {item.sizeLabel} · {item.sku} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono font-medium tabular-nums text-[#18181B]">
                      {formatCurrency(item.unitPriceCents * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="px-4 py-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#57534E]">
                    <span>Tamil Nadu Carpenter Delivery</span>
                    <span className="font-mono tabular-nums">
                      {confirmedOrder.deliveryCents === 0
                        ? 'Complimentary'
                        : formatCurrency(confirmedOrder.deliveryCents)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-[#18181B]">
                    <span>Total ({confirmedOrder.paymentMethod})</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(confirmedOrder.totalCents)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const orderNo = confirmedOrder.orderNumber;
                    handleClose();
                    onViewOrderTracking(orderNo);
                  }}
                  className="flex-1 h-11 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold hover:bg-[#162920] cursor-pointer"
                >
                  Track Order #{confirmedOrder.orderNumber}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-11 px-4 rounded-lg border border-[#E6E4DE] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F3F2EE] cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <p className="font-serif text-2xl font-medium text-[#18181B]">Your bag is empty</p>
              <p className="text-sm text-[#57534E] mt-2 max-w-xs">
                Select a solid Tamil Nadu hardwood cot frame to reserve workshop stock.
              </p>
            </div>
          ) : step === 'bag' ? (
            <div className="space-y-4">
              {cart.map((item) => {
                const maxStock = getMaxStock(item);
                const isMattress = item.itemType === 'mattress';
                return (
                  <div
                    key={item.variantId}
                    className="p-3 sm:p-3.5 bg-white border border-[#E6E4DE] rounded-xl flex gap-3 sm:gap-4"
                  >
                    <div className="w-20 h-16 sm:w-24 sm:h-20 rounded-lg overflow-hidden bg-[#F3F2EE] shrink-0 border border-[#E6E4DE]">
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.productName}
                        fallbackLabel={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#18181B] line-clamp-2 leading-snug">
                            {item.productName}
                          </h3>
                          <p className="text-xs text-[#57534E] mt-0.5">
                            {item.sizeLabel} · {item.woodChoice || item.woodSpecies}
                            {item.platformChoice ? ` · ${item.platformChoice}` : ''}
                            {item.legChoice ? ` · ${item.legChoice} (5-Yr Warranty)` : ''}
                            {item.colorChoice ? ` · ${item.colorChoice} Colour` : ''}
                          </p>
                          <p className="font-mono text-[11px] text-[#57534E] mt-0.5">
                            {isMattress
                              ? `${item.sku} · Dr. Well Care Pair`
                              : `${item.sku} · ${maxStock} available`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.variantId)}
                          aria-label={`Remove ${item.productName}`}
                          className="p-1.5 text-[#57534E] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E6E4DE] rounded-lg bg-[#FAFAF8]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.variantId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="w-8 h-8 flex items-center justify-center text-[#18181B] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={item.quantity >= maxStock}
                            onClick={() => onUpdateQty(item.variantId, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="w-8 h-8 flex items-center justify-center text-[#18181B] disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#18181B]">
                          {formatCurrency(item.unitPriceCents * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {upsellMattresses.length > 0 && firstCotItem && onAddMattressToCart && (
                <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#E2CFA8] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#143326]">
                      <Sparkles className="w-3.5 h-3.5 text-[#D4A14A]" aria-hidden="true" />
                      Add {firstCotItem.sizeLabel} Mattress Pair
                    </span>
                    <span className="text-[10px] font-mono text-[#7A6348]">Dr. Well Care</span>
                  </div>
                  <div className="space-y-2">
                    {upsellMattresses.map((m) => {
                      const v = matchMattressVariant(m, firstCotItem.sizeLabel) || m.variants[0];
                      if (!v) return null;
                      return (
                        <div
                          key={m.slug}
                          className="p-2.5 rounded-lg bg-white border border-[#E6DFD3] flex items-center gap-2.5"
                        >
                          {m.imageUrl && (
                            <img
                              src={m.imageUrl}
                              alt={m.name}
                              className="w-12 h-10 rounded-md object-cover shrink-0 bg-[#FAF6EE]"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#18181B] line-clamp-2 leading-tight">{m.name}</p>
                            <p className="text-[11px] font-mono text-[#143326] font-bold">
                              {formatCurrency(Math.round(v.priceRupees * 100))} · {v.size} ({recommendedMattressDimension(firstCotItem.sizeLabel).label})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddMattressToCart(m, v, firstCotItem.sizeLabel)}
                            className="h-7 px-2.5 rounded-full bg-[#143326] text-white text-[11px] font-semibold hover:bg-[#1D4836] cursor-pointer shrink-0"
                          >
                            + Add
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                  {errorMsg}
                </div>
              )}

              {currentUser && hasSavedDelivery && !editingAddress ? (
                <div className="rounded-xl border border-[#D4A14A]/50 bg-[#FAF6EE] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-[#143326] text-[#F5C56B] flex items-center justify-center shrink-0">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A6752A]">
                          Delivering to Saved Account
                        </p>
                        <p className="text-sm font-bold text-[#143326]">{customerName}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingAddress(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2CFA8] bg-white text-[11px] font-semibold text-[#143326] hover:bg-[#F3ECE1] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Change</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#18181B] pl-9">
                    {shippingAddress} — <span className="font-mono font-semibold">{postalCode}</span>
                  </p>
                  <p className="text-[11px] text-[#57534E] pl-9">
                    {customerPhone} · {customerEmail}
                  </p>
                </div>
              ) : (
                <>
                  {currentUser && !hasSavedDelivery && (
                    <div className="rounded-lg border border-[#E2CFA8] bg-[#FAF6EE] px-3 py-2 text-[11px] text-[#143326]">
                      Signed in as <strong>{currentUser.name}</strong> — your contact details are pre-filled. Enter your delivery address below.
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Aravindhan Natarajan"
                      className="w-full h-10 px-3 rounded-lg border border-[#E6E4DE] bg-white text-sm focus:outline-none focus:border-[#1F3A2E]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="aravind@example.com"
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E4DE] bg-white text-sm focus:outline-none focus:border-[#1F3A2E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+91 98400 12345"
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E4DE] bg-white text-sm focus:outline-none focus:border-[#1F3A2E]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                        Delivery Address (Tamil Nadu)
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="24 Anna Nagar East, Chennai, Tamil Nadu"
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E4DE] bg-white text-sm focus:outline-none focus:border-[#1F3A2E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                        PIN Code
                      </label>
                      <input
                        type="text"
                        required
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="600102"
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E4DE] bg-white text-sm font-mono focus:outline-none focus:border-[#1F3A2E]"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <span className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Payment Method
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['UPI', 'Card', 'Cash on Delivery'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`h-10 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${paymentMethod === method
                        ? 'border-[#1F3A2E] bg-[#1F3A2E]/5 text-[#18181B]'
                        : 'border-[#E6E4DE] bg-white text-[#57534E] hover:text-[#18181B]'
                        }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Carpenter Assembly Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Floor access, preferred delivery window..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E6E4DE] bg-white text-sm focus:outline-none focus:border-[#1F3A2E]"
                />
              </div>
            </form>
          )}
        </div>

        {step !== 'confirmed' && cart.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E6E4DE] bg-white space-y-4">
            <CouponApplyBox
              subtotalCents={subtotalCents}
              applied={appliedCoupon}
              onChange={setAppliedCoupon}
            />
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  {formatCurrency(subtotalCents)}
                </span>
              </div>
              {discountCents > 0 && appliedCoupon && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(discountCents)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#57534E]">
                <span>TN Carpenter Delivery (Free over ₹50,000)</span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  {deliveryCents === 0 ? 'Complimentary' : formatCurrency(deliveryCents)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#18181B] pt-2 border-t border-[#E6E4DE]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(totalCents)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full h-11 rounded-lg bg-[#1F3A2E] text-white text-sm font-semibold hover:bg-[#162920] transition-colors cursor-pointer"
                >
                  Proceed to Checkout
                </button>
                {onOpenFullCart && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenFullCart();
                    }}
                    className="w-full h-9 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs font-semibold text-[#18181B] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                  >
                    View Full Cart Page →
                  </button>
                )}
              </div>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full h-11 rounded-lg bg-[#1F3A2E] text-white text-sm font-semibold hover:bg-[#162920] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Reserving Stock...'
                  : `Place Order · ${formatCurrency(totalCents)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
