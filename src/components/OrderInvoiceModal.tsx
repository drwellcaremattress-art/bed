import { Printer, X } from 'lucide-react';
import type { Order } from '../types/inventory.ts';
import { formatCurrency, formatDateTime } from '../lib/storeApi.ts';

interface OrderInvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export function OrderInvoiceModal({ order, onClose }: OrderInvoiceModalProps) {
  if (!order) return null;

  // Prices in India furniture retail are GST-inclusive (18% HSN 9403)
  const taxableValueCents = Math.round(order.totalCents / 1.18);
  const gstCents = order.totalCents - taxableValueCents;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Tax Invoice ${order.orderNumber}`}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#E2CFA8] shadow-2xl p-6 sm:p-8 space-y-6 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6DFD3] pb-4">
          <div>
            <p className="text-[11px] font-mono tracking-widest text-[#7A6348] uppercase">
              GST Tax Invoice (HSN 9403)
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#143326]">
              Teak-In-Furnitures
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              No. 14, Timber Guild Road, Pollachi — 642 001, Tamil Nadu
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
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
              className="w-9 h-9 rounded-full border border-[#E6DFD3] flex items-center justify-center text-[#18181B] hover:bg-[#FAF6EE] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-xs bg-[#FAF6EE] rounded-xl p-4 border border-[#E6DFD3]">
          <div className="space-y-1">
            <p className="font-semibold text-[#7A6348] uppercase text-[10px]">Billed &amp; Shipped To</p>
            <p className="font-bold text-[#18181B]">{order.customerName}</p>
            <p className="text-[#57534E]">{order.shippingAddress}</p>
            <p className="text-[#57534E]">
              Pincode: {order.postalCode} · {order.customerPhone}
            </p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="font-semibold text-[#7A6348] uppercase text-[10px]">Invoice Details</p>
            <p className="font-mono font-bold text-[#143326]">{order.orderNumber}</p>
            <p className="text-[#57534E]">{formatDateTime(order.createdAt)}</p>
            <p className="text-[#57534E]">Payment: {order.paymentMethod}</p>
          </div>
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E6DFD3] text-[#7A6348] text-left">
              <th className="py-2 font-semibold">Cot Frame &amp; Size</th>
              <th className="py-2 font-semibold">SKU</th>
              <th className="py-2 font-semibold text-center">Qty</th>
              <th className="py-2 font-semibold text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3ECE1]">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 font-medium text-[#18181B]">
                  {item.productName} ({item.sizeLabel})
                </td>
                <td className="py-2.5 font-mono text-[#57534E]">{item.sku}</td>
                <td className="py-2.5 text-center tabular-nums">{item.quantity}</td>
                <td className="py-2.5 text-right font-semibold tabular-nums">
                  {formatCurrency(item.unitPriceCents * item.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t border-[#E6DFD3] pt-4 space-y-1.5 text-xs max-w-xs ml-auto">
          <div className="flex justify-between text-[#57534E]">
            <span>Taxable Value</span>
            <span className="tabular-nums">{formatCurrency(taxableValueCents)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>Included GST (18%)</span>
            <span className="tabular-nums">{formatCurrency(gstCents)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>Guild Delivery</span>
            <span className="tabular-nums">
              {order.deliveryCents === 0 ? 'Complimentary' : formatCurrency(order.deliveryCents)}
            </span>
          </div>
          <div className="flex justify-between text-base font-bold text-[#143326] pt-2 border-t border-[#E6DFD3]">
            <span>Total Paid / Due</span>
            <span className="tabular-nums">{formatCurrency(order.totalCents)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
