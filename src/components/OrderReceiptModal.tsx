import { CheckCircle2, ExternalLink, Printer, ShieldCheck, Store, Truck, UserCheck, X } from 'lucide-react';
import type { Order } from '../types/inventory.ts';
import { formatCurrency, formatDateTime } from '../lib/storeApi.ts';

interface OrderReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

function numberToIndianWords(amountRupees: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (n: number): string =>
    n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`;
  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? `${ones[h]} Hundred${rem ? ' ' : ''}` : ''}${rem ? twoDigits(rem) : ''}`;
  };

  let n = Math.max(0, Math.round(amountRupees));
  if (n === 0) return 'Zero Rupees Only';
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return `${parts.join(' ')} Rupees Only`;
}

export function OrderReceiptModal({ order, onClose }: OrderReceiptModalProps) {
  if (!order) return null;

  const totalCents = order.totalCents;
  const taxableBaseCents = Math.round(totalCents / 1.18);
  const gstCents = totalCents - taxableBaseCents;
  const advanceCents = Math.max(0, order.advanceCents || 0);
  const balanceCents =
    typeof order.balanceCents === 'number'
      ? Math.max(0, order.balanceCents)
      : Math.max(0, totalCents - advanceCents);
  const paidInFull = Boolean(order.isPaid || advanceCents >= totalCents || balanceCents === 0 && advanceCents > 0);
  const partialPaid = !paidInFull && advanceCents > 0;
  const hasTracking = Boolean(order.trackingAwb?.trim() || order.courierPartner?.trim());

  const createdByLabel =
    order.createdByRole === 'employee'
      ? `Employee: ${order.employeeName || 'Staff'} (${order.employeeCode || 'EMP'})`
      : order.createdByRole === 'dealer'
        ? `Dealer: ${order.dealerStoreName || order.dealerName || 'Partner'}`
        : order.createdByRole === 'admin'
          ? 'Workshop Admin'
          : 'Direct Customer';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Tax Invoice ${order.orderNumber}`}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl border border-[#E2CFA8] shadow-2xl p-6 sm:p-8 space-y-5 my-8 print:shadow-none print:border-0 print:p-0 print:my-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Attribution Banners */}
        {order.createdByRole === 'employee' && (
          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#065F46]">
            <span className="inline-flex items-center gap-2 font-semibold">
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              Created by Staff: {order.employeeName} · Code: {order.employeeCode || 'EMP'}
            </span>
            {order.employeeEmail && <span className="font-mono text-[11px]">{order.employeeEmail}</span>}
          </div>
        )}

        {order.createdByRole === 'dealer' && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
              Authorized Dealer: {order.dealerStoreName || order.dealerName} · Rep: {order.dealerName}
            </span>
            {order.dealerPhone && <span className="font-mono text-[11px]">{order.dealerPhone}</span>}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E6DFD3] pb-4">
          <div className="flex items-start gap-3">
            <img
              src="/logo.png"
              alt="Teak-In-Furniture"
              className="w-14 h-14 object-contain rounded-xl border border-[#E6DFD3] bg-white p-1 shrink-0"
            />
            <div>
              <p className="text-[11px] font-mono tracking-widest text-[#7A6348] uppercase">
                Tax Invoice · HSN 9403
              </p>
              <h2 className="font-serif text-3xl font-bold text-[#143326]">Teak-In-Furnitures</h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Pollachi &amp; Karaikudi Timber Guild · No. 14, Timber Guild Road, Pollachi — 642 001, TN
              </p>
              <p className="text-xs text-[#57534E] font-mono mt-0.5">
                GSTIN: 33AABCT1234F1Z5 · Support: +91 94430 00011
              </p>
            </div>
          </div>

          <div className="text-xs sm:text-right space-y-1">
            <div className="flex sm:justify-end gap-2 print:hidden mb-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close invoice"
                className="w-8 h-8 rounded-full border border-[#E6DFD3] flex items-center justify-center text-[#18181B] hover:bg-[#FAF6EE] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-mono font-bold text-[#143326] text-sm">INV-{order.orderNumber}</p>
            <p className="text-[#57534E]">Order ID: {order.orderNumber} · {formatDateTime(order.createdAt)}</p>
            <p className="text-[#57534E]">
              Payment: <strong className="text-[#18181B]">{order.paymentMethod}</strong> ·{' '}
              <span className={paidInFull ? 'text-[#15803D] font-bold' : 'text-[#B45309] font-semibold'}>
                {paidInFull ? 'PAID' : partialPaid ? 'PARTIAL' : 'DUE / COD'}
              </span>
            </p>
            <p className="text-[11px] text-[#7A6348]">Created By: {createdByLabel}</p>
          </div>
        </div>

        {/* Customer & Conditional Tracking */}
        <div className={`grid gap-4 text-xs ${hasTracking ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
          <div className="bg-[#FAF6EE] rounded-xl p-4 border border-[#E6DFD3] space-y-1">
            <p className="font-semibold text-[#7A6348] uppercase text-[10px]">Billed &amp; Shipped To</p>
            <p className="font-bold text-[#18181B] text-sm">{order.customerName}</p>
            <p className="text-[#57534E]">{order.customerPhone} · {order.customerEmail}</p>
            <p className="text-[#57534E]">
              {order.shippingAddress} — PIN {order.postalCode}
            </p>
          </div>

          {hasTracking && (
            <div className="bg-[#FAF6EE] rounded-xl p-4 border border-[#E6DFD3] space-y-1">
              <p className="font-semibold text-[#7A6348] uppercase text-[10px] inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#143326]" aria-hidden="true" />
                Dispatch &amp; Live Tracking
              </p>
              <p className="font-bold text-[#18181B]">
                Courier: {order.courierPartner || 'Guild Timber Van'}
              </p>
              {order.trackingAwb && (
                <p className="font-mono text-[#143326]">AWB: {order.trackingAwb}</p>
              )}
              {order.trackingUrl && (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#143326] font-semibold hover:underline"
                >
                  Track Shipment <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Itemized Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E6DFD3] text-[#7A6348] text-left bg-[#FAF6EE]/60">
                <th className="py-2.5 px-2 font-semibold">#</th>
                <th className="py-2.5 px-2 font-semibold">Description &amp; SKU</th>
                <th className="py-2.5 px-2 font-semibold">Dimension / Specs</th>
                <th className="py-2.5 px-2 font-semibold">Wood</th>
                <th className="py-2.5 px-2 font-semibold text-center">Qty</th>
                <th className="py-2.5 px-2 font-semibold text-right">Price</th>
                <th className="py-2.5 px-2 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE1]">
              {order.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-2.5 px-2 font-mono text-[#57534E]">{idx + 1}</td>
                  <td className="py-2.5 px-2">
                    <p className="font-semibold text-[#18181B]">{item.productName}</p>
                    <p className="font-mono text-[10px] text-[#57534E]">{item.sku}</p>
                  </td>
                  <td className="py-2.5 px-2 text-[#57534E]">
                    {item.isCustom ? (item.specsLabel || 'Custom Item') : item.sizeLabel}
                  </td>
                  <td className="py-2.5 px-2 text-[#57534E]">
                    {item.isCustom ? '—' : item.woodSpecies || 'Solid Timber'}
                  </td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{item.quantity}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {formatCurrency(item.unitPriceCents)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold tabular-nums">
                    {formatCurrency(item.unitPriceCents * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary & Accurate Payment Breakdown */}
        <div className="grid sm:grid-cols-12 gap-5 border-t border-[#E6DFD3] pt-4 items-end">
          <div className="sm:col-span-6 space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#E6DFD3]">
              <p className="text-[10px] font-semibold text-[#7A6348] uppercase">Amount in Words</p>
              <p className="font-medium text-[#18181B] mt-0.5">
                {numberToIndianWords(totalCents / 100)}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#143326]/8 text-[#143326] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#C9924A]" aria-hidden="true" />
              <span>25-Year Structural Joinery Warranty Included</span>
            </div>
          </div>

          <div className="sm:col-span-6 space-y-1.5 text-xs">
            <div className="flex justify-between text-[#57534E]">
              <span>Taxable Base Amount</span>
              <span className="tabular-nums">{formatCurrency(taxableBaseCents)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>18% GST Included</span>
              <span className="tabular-nums">{formatCurrency(gstCents)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>Doorstep Delivery</span>
              <span className="tabular-nums font-semibold text-[#15803D]">
                {order.deliveryCents === 0 ? 'FREE (₹0)' : formatCurrency(order.deliveryCents)}
              </span>
            </div>
            {Boolean(order.discountCents && order.discountCents > 0) && (
              <div className="flex justify-between text-[#15803D]">
                <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                <span className="tabular-nums">− {formatCurrency(order.discountCents || 0)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-[#18181B] pt-2 border-t border-[#E6DFD3]">
              <span>Total Order Value</span>
              <span className="tabular-nums">{formatCurrency(totalCents)}</span>
            </div>

            {paidInFull ? (
              <>
                <div className="flex justify-between text-[#15803D] font-medium">
                  <span>Less: Amount Paid</span>
                  <span className="tabular-nums">− {formatCurrency(totalCents)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#15803D] pt-1">
                  <span>Balance Due</span>
                  <span className="tabular-nums">₹0</span>
                </div>
                <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#15803D] text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PAID IN FULL (Zero Balance)</span>
                </div>
              </>
            ) : partialPaid ? (
              <>
                <div className="flex justify-between text-[#15803D] font-medium">
                  <span>Less: Advance Paid</span>
                  <span className="tabular-nums">− {formatCurrency(advanceCents)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#B45309] pt-1">
                  <span>Balance Due (Cash / UPI on Doorstep)</span>
                  <span className="tabular-nums">{formatCurrency(balanceCents)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-base font-bold text-[#B91C1C] pt-1">
                <span>Grand Total Due (COD)</span>
                <span className="tabular-nums">{formatCurrency(totalCents)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
