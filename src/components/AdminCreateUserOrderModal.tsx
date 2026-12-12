import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, FileText, Plus, RefreshCw, Share2, Trash2, X } from 'lucide-react';
import {
  normalizeBedCollection,
  type HybridLegChoice,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PlatformChoice,
  type WoodBedProduct,
  type WoodChoice,
} from '../types/inventory.ts';
import { formatCurrency, storeApi } from '../lib/storeApi.ts';
import {
  computeHybridLegPriceCents,
  computeProductVariantPriceCents,
  defaultWoodForProduct,
  getFullWoodExtraCents,
  getVariantsForWood,
  HYBRID_LEG_OPTIONS,
} from '../lib/woodPricing.ts';
import { OrderReceiptModal } from './OrderReceiptModal.tsx';

interface AdminCreateUserOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (order: Order) => void;
}

interface CustomLineDraft {
  id: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
}

interface CatalogLineDraft {
  id: string;
  productId: string;
  productName: string;
  variantId: string;
  sizeLabel: string;
  woodChoice?: WoodChoice;
  platformChoice?: PlatformChoice;
  legChoice?: HybridLegChoice;
  unitPriceCents: number;
  quantity: number;
}

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export function AdminCreateUserOrderModal({
  isOpen,
  onClose,
  onCreated,
}: AdminCreateUserOrderModalProps) {
  const [products, setProducts] = useState<WoodBedProduct[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [postalCode, setPostalCode] = useState('');

  // Catalog picker
  const [selectedModelName, setSelectedModelName] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [selectedWood, setSelectedWood] = useState<WoodChoice>('Teak Wood');
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformChoice>('Plywood Platform');
  const [selectedLeg, setSelectedLeg] = useState<HybridLegChoice>('4x4 Leg (PH Top)');
  const [catalogQty, setCatalogQty] = useState(1);
  const [catalogLines, setCatalogLines] = useState<CatalogLineDraft[]>([]);

  // Custom accessory entry (empty by default)
  const [customName, setCustomName] = useState('');
  const [customPriceRupees, setCustomPriceRupees] = useState('');
  const [customQty, setCustomQty] = useState('');
  const [customLines, setCustomLines] = useState<CustomLineDraft[]>([]);

  // Payment & status
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [status, setStatus] = useState<OrderStatus>('Confirmed');
  const [discountRupees, setDiscountRupees] = useState('0');
  const [advanceRupees, setAdvanceRupees] = useState('0');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    storeApi.listAdminProducts().then((list) => {
      setProducts(list);
      if (list.length > 0 && !selectedModelName) {
        setSelectedModelName(list[0].name);
        setSelectedVariantId(list[0].variants[0]?.id || '');
        setSelectedWood(defaultWoodForProduct(list[0].woodSpecies));
      }
    });
  }, [isOpen]);

  // Deduplicate product names by model name
  const uniqueModels = useMemo(() => {
    const seen = new Map<string, WoodBedProduct>();
    for (const p of products) {
      if (!seen.has(p.name)) seen.set(p.name, p);
    }
    return Array.from(seen.values());
  }, [products]);

  const activeModel = useMemo(
    () => uniqueModels.find((p) => p.name === selectedModelName) || uniqueModels[0],
    [uniqueModels, selectedModelName]
  );

  const activeWoodVariants = useMemo(
    () => (activeModel ? getVariantsForWood(activeModel, selectedWood) : []),
    [activeModel, selectedWood]
  );

  const activeVariant = useMemo(
    () =>
      activeWoodVariants.find((v) => v.id === selectedVariantId) ||
      activeWoodVariants[0] ||
      activeModel?.variants[0],
    [activeWoodVariants, activeModel, selectedVariantId]
  );

  if (!isOpen) return null;

  const handleModelChange = (modelName: string) => {
    setSelectedModelName(modelName);
    const model = uniqueModels.find((p) => p.name === modelName);
    if (model) {
      const nextWood = defaultWoodForProduct(model.woodSpecies);
      setSelectedWood(nextWood);
      const nextVars = getVariantsForWood(model, nextWood);
      setSelectedVariantId((nextVars[0] || model.variants[0])?.id || '');
    } else {
      setSelectedVariantId('');
    }
  };

  const activeCol = activeModel ? normalizeBedCollection(activeModel.collection) : 'Hybrid';
  const isSolidActive = activeCol === 'Solid';
  const isHybridActive = activeCol === 'Hybrid';

  const activeCatalogUnitCents =
    activeModel && activeVariant
      ? isSolidActive
        ? computeProductVariantPriceCents(activeModel, activeVariant, selectedWood, selectedPlatform)
        : isHybridActive
          ? computeHybridLegPriceCents(
              activeVariant.sizeLabel,
              selectedLeg,
              activeVariant.priceCents,
              activeModel
            )
          : activeVariant.priceCents
      : 0;

  const handleAddCatalogLine = () => {
    if (!activeModel || !activeVariant) return;
    setCatalogLines((prev) => [
      ...prev,
      {
        id: `cat-${Date.now()}-${Math.random()}`,
        productId: activeModel.id,
        productName: activeModel.name,
        variantId: activeVariant.id,
        sizeLabel: activeVariant.sizeLabel,
        ...(isSolidActive ? { woodChoice: selectedWood, platformChoice: selectedPlatform } : {}),
        ...(isHybridActive ? { legChoice: selectedLeg } : {}),
        unitPriceCents: activeCatalogUnitCents,
        quantity: Math.max(1, catalogQty),
      },
    ]);
    setCatalogQty(1);
  };

  const handleAddCustomLine = () => {
    const price = Number(customPriceRupees);
    const qty = Number(customQty || 1);
    if (!customName.trim() || !Number.isFinite(price) || price <= 0) return;
    setCustomLines((prev) => [
      ...prev,
      {
        id: `cust-${Date.now()}-${Math.random()}`,
        name: customName.trim(),
        unitPriceRupees: price,
        quantity: Math.max(1, Math.floor(qty)),
      },
    ]);
    setCustomName('');
    setCustomPriceRupees('');
    setCustomQty('');
  };

  // Auto-include pending custom inputs in preview & submit
  const pendingCustomPrice = Number(customPriceRupees);
  const pendingCustomQty = Math.max(1, Math.floor(Number(customQty || 1)));
  const hasPendingCustom = Boolean(
    customName.trim() && Number.isFinite(pendingCustomPrice) && pendingCustomPrice > 0
  );

  const allCustomForTotal = hasPendingCustom
    ? [
        ...customLines,
        {
          id: 'pending',
          name: customName.trim(),
          unitPriceRupees: pendingCustomPrice,
          quantity: pendingCustomQty,
        },
      ]
    : customLines;

  const catalogSubtotalCents = catalogLines.reduce(
    (s, l) => s + l.unitPriceCents * l.quantity,
    0
  );
  const customSubtotalCents = allCustomForTotal.reduce(
    (s, l) => s + Math.round(l.unitPriceRupees * 100) * l.quantity,
    0
  );
  const subtotalCents = catalogSubtotalCents + customSubtotalCents;
  const deliveryCents = subtotalCents === 0 || subtotalCents >= 5000000 ? 0 : 180000;
  const discountCents = Math.max(0, Math.round((Number(discountRupees) || 0) * 100));
  const totalPayableCents = Math.max(0, subtotalCents + deliveryCents - discountCents);
  const advanceCents = Math.max(0, Math.min(totalPayableCents, Math.round((Number(advanceRupees) || 0) * 100)));
  const balanceDueCents = Math.max(0, totalPayableCents - advanceCents);

  const handleResetAndClose = () => {
    setCreatedOrder(null);
    setError('');
    setCatalogLines([]);
    setCustomLines([]);
    setCustomerName('');
    setCustomerEmail('');
    setCustomerPassword('');
    setCustomerPhone('');
    setStreet('');
    setCity('');
    setPostalCode('');
    setDiscountRupees('0');
    setAdvanceRupees('0');
    setNotes('');
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const finalCustom = allCustomForTotal;
    if (catalogLines.length === 0 && finalCustom.length === 0) {
      setError('Add at least one cot model or custom item to the order.');
      return;
    }
    setSubmitting(true);
    try {
      const order = await storeApi.createUnifiedOrder({
        customerName,
        customerEmail,
        customerPhone,
        customerPassword,
        shippingAddress: [street, city, stateName].filter(Boolean).join(', '),
        postalCode,
        paymentMethod,
        status,
        notes,
        discountCents,
        advanceCents,
        isPaid: balanceDueCents === 0 && totalPayableCents > 0,
        items: catalogLines.map((l) => ({
          variantId: l.variantId,
          quantity: l.quantity,
          ...(l.woodChoice ? { woodChoice: l.woodChoice } : {}),
          ...(l.platformChoice ? { platformChoice: l.platformChoice } : {}),
          ...(l.legChoice ? { legChoice: l.legChoice } : {}),
        })),
        customItems: finalCustom.map((c) => ({
          name: c.name,
          unitPriceCents: Math.round(c.unitPriceRupees * 100),
          quantity: c.quantity,
          specsLabel: 'Custom Item',
        })),
      });
      setCreatedOrder(order);
      onCreated(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create order.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentialsText = () => {
    if (!createdOrder) return;
    const text = `Teak-In-Furnitures Order ${createdOrder.orderNumber}\nLogin: ${customerEmail}\nPassword: ${customerPassword || '(existing account)'}\nTotal: ${formatCurrency(createdOrder.totalCents)}`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const whatsappShareUrl = createdOrder
    ? `https://wa.me/${customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
        `Namaste ${createdOrder.customerName}! Your Teak-In-Furnitures order ${createdOrder.orderNumber} (${formatCurrency(createdOrder.totalCents)}) is confirmed. Login with ${customerEmail} to track your cot.`
      )}`
    : '#';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create Customer Order & Account"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-3xl border border-[#E2CFA8] shadow-2xl p-6 sm:p-8 my-8 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6DFD3] pb-4 mb-6">
          <div>
            <p className="text-[11px] font-mono tracking-widest text-[#7A6348] uppercase">
              Unified Billing &amp; Account Desk
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#143326]">
              {createdOrder ? 'Order & Account Created' : 'Create Customer Order & Invoice'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border border-[#E6DFD3] flex items-center justify-center hover:bg-[#FAF6EE] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {createdOrder ? (
          <div className="space-y-6">
            <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-[#065F46] space-y-1">
                <p className="font-bold text-sm">
                  Order {createdOrder.orderNumber} confirmed for {createdOrder.customerName}
                </p>
                <p>
                  Customer Login: <strong className="font-mono">{customerEmail}</strong>{' '}
                  {customerPassword && (
                    <>
                      · Password: <strong className="font-mono">{customerPassword}</strong>
                    </>
                  )}
                </p>
                <p>
                  Total: <strong>{formatCurrency(createdOrder.totalCents)}</strong> · Balance Due:{' '}
                  <strong>{formatCurrency(createdOrder.balanceCents ?? createdOrder.totalCents)}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={copyCredentialsText}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#E2CFA8] bg-[#FAF6EE] text-xs font-semibold text-[#18181B] hover:bg-[#F3ECE1] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copied ? 'Copied!' : '1-Click Copy Credentials'}</span>
              </button>

              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534]"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share via WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => setReceiptOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>View / Print Tax Invoice</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            {/* Step 1: Customer Account Details */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono tracking-wider text-[#7A6348] uppercase font-semibold">
                Step 1 — Customer Account Details
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Full Name *"
                  className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Customer Phone *"
                  className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Login Email / Username *"
                  className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customerPassword}
                    onChange={(e) => setCustomerPassword(e.target.value)}
                    placeholder="Account Password (min 6 chars)"
                    className="flex-1 h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs font-mono focus:outline-none focus:border-[#143326]"
                  />
                  <button
                    type="button"
                    onClick={() => setCustomerPassword(generateStrongPassword())}
                    title="Generate strong password"
                    className="px-3 h-10 rounded-xl border border-[#E2CFA8] bg-[#FAF6EE] text-xs font-semibold text-[#143326] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Gen
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Shipping Address */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono tracking-wider text-[#7A6348] uppercase font-semibold">
                Step 2 — Shipping Address
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Street / Door No. *"
                  className="sm:col-span-2 h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City *"
                  className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State *"
                    className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                  />
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="PIN Code *"
                    className="h-10 px-3 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-xs focus:outline-none focus:border-[#143326]"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Add Products & Custom Accessories */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono tracking-wider text-[#7A6348] uppercase font-semibold">
                Step 3 — Add Cots &amp; Custom Items
              </h3>

              {/* Catalog Cot Picker */}
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DFD3] p-4 space-y-3">
                <div className="grid sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                      Choose Cot Model
                    </label>
                    <select
                      value={selectedModelName}
                      onChange={(e) => handleModelChange(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-white text-xs"
                    >
                      {uniqueModels.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name} ({m.woodSpecies.includes('Teak') ? 'Teak' : 'Mahogany'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                      Size &amp; Dimensions
                    </label>
                    <select
                      value={selectedVariantId}
                      onChange={(e) => setSelectedVariantId(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-white text-xs"
                    >
                      {activeWoodVariants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.sizeLabel} ·{' '}
                          {activeModel
                            ? formatCurrency(
                                isSolidActive
                                  ? computeProductVariantPriceCents(
                                      activeModel,
                                      v,
                                      selectedWood,
                                      selectedPlatform
                                    )
                                  : isHybridActive
                                    ? computeHybridLegPriceCents(
                                        v.sizeLabel,
                                        selectedLeg,
                                        v.priceCents,
                                        activeModel
                                      )
                                    : v.priceCents
                              )
                            : formatCurrency(v.priceCents)}{' '}
                          ({v.stockQuantity} left)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-semibold text-[#57534E] mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={catalogQty}
                      onChange={(e) => setCatalogQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full h-9 px-2 rounded-lg border border-[#E6E4DE] bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddCatalogLine}
                      className="w-full h-9 rounded-lg bg-[#143326] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Cot
                    </button>
                  </div>
                </div>

                {isHybridActive && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                      Hybrid Leg Option (5-Year Warranty)
                    </label>
                    <select
                      value={selectedLeg}
                      onChange={(e) => setSelectedLeg(e.target.value as HybridLegChoice)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-white text-xs font-medium"
                    >
                      {(['4x4 Leg (PH Top)', '4x3 Leg'] as HybridLegChoice[]).map((leg) => (
                        <option key={leg} value={leg}>
                          {HYBRID_LEG_OPTIONS[leg].label} (5-Yr Warranty)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {isSolidActive && (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                        Wood Type
                      </label>
                      <select
                        value={selectedWood}
                        onChange={(e) => {
                          const nextWood = e.target.value as WoodChoice;
                          setSelectedWood(nextWood);
                          if (activeModel) {
                            const nextVars = getVariantsForWood(activeModel, nextWood);
                            if (nextVars[0]) setSelectedVariantId(nextVars[0].id);
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-white text-xs font-medium"
                      >
                        <option value="Teak Wood">Teak Wood</option>
                        <option value="Mahogany Wood">Mahogany Wood</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                        Platform Base
                      </label>
                      <select
                        value={selectedPlatform}
                        onChange={(e) => setSelectedPlatform(e.target.value as PlatformChoice)}
                        className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-white text-xs font-medium"
                      >
                        <option value="Plywood Platform">Plywood Platform (Standard)</option>
                        <option value="Full Solid Wood">
                          Full Solid Wood (+
                          {activeModel
                            ? formatCurrency(getFullWoodExtraCents(activeModel, selectedWood))
                            : selectedWood === 'Teak Wood'
                              ? '₹12,000'
                              : '₹10,000'}
                          )
                        </option>
                      </select>
                    </div>
                  </div>
                )}

                {activeVariant && (
                  <p className="text-[11px] text-[#57534E]">
                    Preview: {activeVariant.dimensionsIn} ·{' '}
                    {isSolidActive
                      ? `${selectedWood} · ${selectedPlatform}`
                      : isHybridActive
                        ? `${HYBRID_LEG_OPTIONS[selectedLeg].label} · 5-Yr Warranty`
                        : activeCol}{' '}
                    ·{' '}
                    <strong className="text-[#143326]">
                      {formatCurrency(activeCatalogUnitCents * catalogQty)}
                    </strong>
                  </p>
                )}

                {catalogLines.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#E6DFD3] text-xs"
                  >
                    <span>
                      <strong>{l.productName}</strong> ({l.sizeLabel} · {l.woodChoice} · {l.platformChoice}) × {l.quantity}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(l.unitPriceCents * l.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCatalogLines((p) => p.filter((x) => x.id !== l.id))}
                        className="text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Custom Product / Accessory Entry (Empty by default) */}
              <div className="rounded-2xl bg-white border border-[#E6DFD3] p-4 space-y-3">
                <p className="text-[11px] font-semibold text-[#57534E]">
                  Custom Product / Accessory (Optional)
                </p>
                <div className="grid sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Custom item name (e.g., Bedside Table)"
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      min={1}
                      value={customPriceRupees}
                      onChange={(e) => setCustomPriceRupees(e.target.value)}
                      placeholder="Price (₹)"
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min={1}
                      value={customQty}
                      onChange={(e) => setCustomQty(e.target.value)}
                      placeholder="Qty"
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddCustomLine}
                      className="w-full h-9 rounded-lg border border-[#143326] text-[#143326] text-xs font-semibold hover:bg-[#FAF6EE] cursor-pointer"
                    >
                      + Add Custom
                    </button>
                  </div>
                </div>

                {customLines.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between bg-[#FAF6EE] px-3 py-2 rounded-lg text-xs"
                  >
                    <span>
                      <strong>{c.name}</strong> (Custom Item) × {c.quantity}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(Math.round(c.unitPriceRupees * 100) * c.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomLines((p) => p.filter((x) => x.id !== c.id))}
                        className="text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Step 4: Payment, Advance & Status */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono tracking-wider text-[#7A6348] uppercase font-semibold">
                Step 4 — Payment, Advance &amp; Status
              </h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                  >
                    <option value="Cash on Delivery">Cash on Delivery</option>
                    <option value="Card">Card</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                    Discount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={discountRupees}
                    onChange={(e) => setDiscountRupees(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                    Advance Paid (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={advanceRupees}
                    onChange={(e) => setAdvanceRupees(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                    Order Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs"
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="In Joinery">In Joinery</option>
                    <option value="Dispatched">Dispatched</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-[#143326] text-white p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <span className="text-white/70">Total Payable:</span>{' '}
                  <strong className="text-base font-bold text-[#F5C56B] tabular-nums ml-1">
                    {formatCurrency(totalPayableCents)}
                  </strong>
                </div>
                <div>
                  <span className="text-white/70">Balance Due:</span>{' '}
                  <strong className="text-base font-bold text-white tabular-nums ml-1">
                    {formatCurrency(balanceDueCents)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-5 py-2.5 rounded-full border border-[#E6DFD3] text-xs font-semibold text-[#57534E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-7 py-2.5 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Creating Order…' : 'Create Order & Customer Account'}
              </button>
            </div>
          </form>
        )}
      </div>

      <OrderReceiptModal order={receiptOpen ? createdOrder : null} onClose={() => setReceiptOpen(false)} />
    </div>
  );
}
