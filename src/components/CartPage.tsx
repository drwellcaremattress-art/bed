import { type FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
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
import {
  matchMattressVariant,
  recommendedMattressDimension,
  resolveSuggestedMattresses,
} from '../lib/mattresses.ts';
import { collectRazorpayCheckout } from '../lib/payment.ts';
import { saveCustomerOrder, type CustomerUser } from '../lib/customerAuth.ts';
import { CouponApplyBox, type AppliedCouponState } from './CouponApplyBox.tsx';
import { OrderInvoiceModal } from './OrderInvoiceModal.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface CartPageProps {
  cart: CartItem[];
  products: WoodBedProduct[];
  mattresses?: MattressProduct[];
  currentUser: CustomerUser | null;
  onUpdateQty: (variantId: string, nextQty: number) => void;
  onRemoveItem: (variantId: string) => void;
  onAddMattressToCart?: (
    mattress: MattressProduct,
    variant: MattressVariant,
    cotSize: BedSize
  ) => void;
  onContinueShopping: () => void;
  onOrderCompleted: (order: Order) => void;
  onViewOrderTracking: (orderNumber: string) => void;
}

const FREE_DELIVERY_THRESHOLD_CENTS = 5000000;

export function CartPage({
  cart,
  products,
  mattresses = [],
  currentUser,
  onUpdateQty,
  onRemoveItem,
  onAddMattressToCart,
  onContinueShopping,
  onOrderCompleted,
  onViewOrderTracking,
}: CartPageProps) {
  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(currentUser?.address || '');
  const [postalCode, setPostalCode] = useState(currentUser?.postalCode || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    setCustomerName((prev) => prev || currentUser.name || '');
    setCustomerEmail((prev) => prev || currentUser.email || '');
    setCustomerPhone((prev) => prev || currentUser.phone || '');
    setShippingAddress((prev) => prev || currentUser.address || '');
    setPostalCode((prev) => prev || currentUser.postalCode || '');
  }, [currentUser]);

  const getMaxStock = (item: CartItem): number => {
    if (item.itemType === 'mattress') return 20;
    for (const p of products) {
      const v = p.variants.find((vItem) => vItem.id === item.variantId);
      if (v) return v.stockQuantity;
    }
    return 10;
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
  const deliveryCents =
    subtotalCents === 0 || subtotalCents >= FREE_DELIVERY_THRESHOLD_CENTS ? 0 : 180000;
  const totalCents = Math.max(0, subtotalCents - discountCents + deliveryCents);
  const remainingForFree = Math.max(0, FREE_DELIVERY_THRESHOLD_CENTS - subtotalCents);
  const progressPct = Math.min(100, Math.round((subtotalCents / FREE_DELIVERY_THRESHOLD_CENTS) * 100));

  const handleCheckout = async (e: FormEvent) => {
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
      saveCustomerOrder(order);
      setConfirmedOrder(order);
      setAppliedCoupon(null);
      onOrderCompleted(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <section className="bg-[#FAF6EE] min-h-[75vh] py-16 px-4 flex items-center justify-center">
        <div className="max-w-lg w-full bg-white border border-[#E2CFA8] rounded-3xl p-8 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-[#ECFDF5] text-[#15803D] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <p className="text-xs font-mono tracking-[0.2em] text-[#7A6348] uppercase">
            Order Confirmed
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#18181B]">
            Thank you, {confirmedOrder.customerName}
          </h1>
          <p className="text-sm text-[#57534E]">
            Your order reference is{' '}
            <strong className="font-mono text-[#143326]">{confirmedOrder.orderNumber}</strong> for{' '}
            <strong className="text-[#18181B]">{formatCurrency(confirmedOrder.totalCents)}</strong>.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onViewOrderTracking(confirmedOrder.orderNumber)}
              className="px-6 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => setInvoiceOpen(true)}
              className="px-6 py-2.5 rounded-full border border-[#143326] bg-white text-xs font-semibold text-[#143326] hover:bg-[#FAF6EE] cursor-pointer"
            >
              View GST Invoice
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-2.5 rounded-full border border-[#E2CFA8] bg-[#FAF6EE] text-xs font-semibold text-[#18181B] hover:bg-[#F3ECE1] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
          <OrderInvoiceModal
            order={invoiceOpen ? confirmedOrder : null}
            onClose={() => setInvoiceOpen(false)}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[#FAF6EE] min-h-screen py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <button
              type="button"
              onClick={onContinueShopping}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143326] hover:text-[#C9924A] mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Continue Shopping
            </button>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#18181B]">
              Your Workshop Cart
            </h1>
          </div>
          <span className="px-4 py-1.5 rounded-full bg-white border border-[#E2CFA8] text-xs font-semibold text-[#143326] tabular-nums">
            {cart.reduce((s, i) => s + i.quantity, 0)} items
          </span>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#E2CFA8] py-16 px-6 text-center max-w-xl mx-auto space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#FDF2DF] text-[#143326] flex items-center justify-center mx-auto">
              <ShoppingBag className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              Your cart is empty
            </h2>
            <p className="text-sm text-[#57534E]">
              Browse our 15 solid Teak Wood and Mahogany Wood cot frames to add one to your cart.
            </p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
            >
              <span>Explore Collection</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Delivery Progress + Cart Items */}
            <div className="lg:col-span-7 space-y-5">
              {/* Free Delivery Progress Bar */}
              <div className="rounded-2xl bg-white border border-[#E2CFA8] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#143326]">
                    <Truck className="w-4 h-4 text-[#C9924A]" aria-hidden="true" />
                    {remainingForFree === 0
                      ? 'Complimentary white-glove delivery across Tamil Nadu unlocked!'
                      : `Add ${formatCurrency(remainingForFree)} more for complimentary Tamil Nadu delivery`}
                  </span>
                  <span className="font-mono text-[11px] text-[#57534E]">{progressPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#FAF6EE] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#143326] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Cart Items */}
              <div className="space-y-4">
                {cart.map((item) => {
                  const maxStock = getMaxStock(item);
                  return (
                    <div
                      key={item.variantId}
                      className="rounded-2xl bg-white border border-[#E2CFA8] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
                    >
                      <div className="w-full sm:w-32 aspect-[4/3] rounded-xl overflow-hidden bg-[#F3ECE1] shrink-0">
                        <ResilientImage
                          src={item.imageUrl}
                          alt={item.productName}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-mono text-[#7A6348] uppercase">
                          {item.woodChoice || item.woodSpecies} · {item.sizeLabel}
                          {item.platformChoice ? ` · ${item.platformChoice}` : ''}
                          {item.legChoice ? ` · ${item.legChoice} (5-Yr)` : ''}
                          {item.colorChoice ? ` · ${item.colorChoice} Colour` : ''}
                        </p>
                        <h3 className="font-serif text-xl font-semibold text-[#18181B]">
                          {item.productName}
                        </h3>
                        <p className="text-xs text-[#57534E] font-mono mt-0.5">SKU: {item.sku}</p>
                        <p className="text-sm font-bold text-[#143326] tabular-nums mt-2">
                          {formatCurrency(item.unitPriceCents)} each
                        </p>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <div className="inline-flex items-center rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] h-9 px-1">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.variantId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#18181B] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.variantId, Math.min(maxStock, item.quantity + 1))
                            }
                            aria-label="Increase quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#18181B] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.variantId)}
                          aria-label={`Remove ${item.productName}`}
                          className="p-2 rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {upsellMattresses.length > 0 && firstCotItem && onAddMattressToCart && (
                <div className="rounded-2xl bg-white border border-[#E2CFA8] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143326]">
                      <Sparkles className="w-4 h-4 text-[#D4A14A]" aria-hidden="true" />
                      Recommended {firstCotItem.sizeLabel} Mattresses
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {upsellMattresses.map((m) => {
                      const v = matchMattressVariant(m, firstCotItem.sizeLabel) || m.variants[0];
                      if (!v) return null;
                      return (
                        <div
                          key={m.slug}
                          className="p-3 rounded-xl bg-[#FAF6EE]/70 border border-[#E6DFD3] flex items-center gap-3"
                        >
                          {m.imageUrl && (
                            <img
                              src={m.imageUrl}
                              alt={m.name}
                              className="w-14 h-12 rounded-lg object-cover shrink-0 bg-white"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#18181B] truncate">{m.name}</p>
                            <p className="text-xs font-mono text-[#143326] font-bold">
                              {formatCurrency(Math.round(v.priceRupees * 100))} · {v.size} ({recommendedMattressDimension(firstCotItem.sizeLabel).label})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddMattressToCart(m, v, firstCotItem.sizeLabel)}
                            className="h-8 px-3 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1D4836] cursor-pointer shrink-0"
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

            {/* Right: Order Summary & Checkout Form */}
            <form
              onSubmit={handleCheckout}
              className="lg:col-span-5 rounded-3xl bg-white border border-[#E2CFA8] p-6 space-y-5 shadow-sm"
            >
              <h2 className="font-serif text-2xl font-semibold text-[#18181B] pb-3 border-b border-[#F3ECE1]">
                Order Summary &amp; Checkout
              </h2>

              <CouponApplyBox
                subtotalCents={subtotalCents}
                applied={appliedCoupon}
                onChange={setAppliedCoupon}
              />

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#18181B] tabular-nums">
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
                  <span>Guild Carpenter Delivery</span>
                  <span className="font-semibold text-[#15803D] tabular-nums">
                    {deliveryCents === 0 ? 'Complimentary' : formatCurrency(deliveryCents)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#F3ECE1] flex justify-between text-base font-bold text-[#143326]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCurrency(totalCents)}</span>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Email *"
                    className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone *"
                    className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Shipping Address (Tamil Nadu / India) *"
                  className="w-full p-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="Pincode *"
                    className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                  />
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    aria-label="Payment method"
                    className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                  >
                    <option value="Card">Card</option>
                    <option value="UPI">UPI</option>
                    <option value="Cash on Delivery">Cash on Delivery</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery or floor notes (optional)"
                  className="w-full h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-full bg-[#143326] text-white text-sm font-semibold hover:bg-[#1E4735] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? 'Confirming Order…' : `Place Order · ${formatCurrency(totalCents)}`}
              </button>

              <p className="text-[11px] text-[#57534E] flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#143326]" aria-hidden="true" />
                <span>25-year structural joint warranty included</span>
              </p>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
