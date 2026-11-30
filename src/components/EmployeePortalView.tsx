import { useMemo, useState } from 'react';
import { FileText, LogOut, Plus, Search, UserCheck } from 'lucide-react';
import type { AppUser, Order, OrderStatus } from '../types/inventory.ts';
import { formatCurrency, formatDateTime } from '../lib/storeApi.ts';
import { AdminCreateUserOrderModal } from './AdminCreateUserOrderModal.tsx';
import { OrderReceiptModal } from './OrderReceiptModal.tsx';

interface EmployeePortalViewProps {
  employee: AppUser;
  orders: Order[];
  onRefresh: () => void;
  onLogout: () => void;
}

const STATUS_FILTERS: Array<'All' | OrderStatus> = [
  'All',
  'Confirmed',
  'In Joinery',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

export function EmployeePortalView({
  employee,
  orders,
  onRefresh,
  onLogout,
}: EmployeePortalViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  const staffOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.createdByRole === 'employee' &&
          (o.employeeId === employee.id ||
            o.employeeEmail?.toLowerCase() === employee.email.toLowerCase())
      ),
    [orders, employee]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffOrders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staffOrders, search, statusFilter]);

  const totalBilledCents = staffOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((s, o) => s + o.totalCents, 0);
  const inTransitCount = staffOrders.filter(
    (o) => o.status === 'In Joinery' || o.status === 'Dispatched'
  ).length;
  const deliveredCount = staffOrders.filter((o) => o.status === 'Delivered').length;

  return (
    <section className="bg-[#FAF6EE] min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Employee Official Staff Billing Banner */}
        <div className="rounded-3xl bg-[#143326] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-[#D4A14A]/30">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#D4A14A] text-[#143326] flex items-center justify-center shrink-0">
              <UserCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-mono tracking-[0.2em] text-[#F5C56B] uppercase">
                Official Staff Billing &amp; Invoice Desk
              </p>
              <h1 className="font-serif text-3xl font-semibold">{employee.name}</h1>
              <p className="text-xs text-white/75 mt-1">
                {employee.designation || 'Sales Executive'} · {employee.department || 'Showroom'} ·
                Code: <strong className="font-mono text-[#F5C56B]">{employee.employeeCode || 'EMP'}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D4A14A] text-[#143326] text-xs font-bold hover:bg-[#e3b55f] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Create Customer Invoice
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-white/30 text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Invoices', value: String(staffOrders.length) },
            { label: 'Total Billed', value: formatCurrency(totalBilledCents) },
            { label: 'In Transit / Joinery', value: String(inTransitCount) },
            { label: 'Delivered', value: String(deliveredCount) },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-2xl bg-white border border-[#E2CFA8] p-5">
              <p className="text-xs text-[#57534E]">{kpi.label}</p>
              <p className="text-2xl font-bold text-[#143326] tabular-nums mt-1">{kpi.value}</p>
            </div>
          ))}
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order # or customer..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#E2CFA8] bg-white text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#143326] text-white'
                    : 'bg-white border border-[#E6DFD3] text-[#57534E]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Staff Invoices */}
        <div className="rounded-3xl bg-white border border-[#E2CFA8] p-6 space-y-3">
          {filtered.length === 0 ? (
            <p className="text-sm text-[#57534E] text-center py-10">
              No staff invoices created yet. Click &ldquo;Create Customer Invoice&rdquo; to bill a customer.
            </p>
          ) : (
            filtered.map((ord) => (
              <div
                key={ord.id}
                className="rounded-2xl border border-[#E6DFD3] bg-[#FAF6EE]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#143326]">{ord.orderNumber}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#143326]/10 text-[#143326] text-[10px] font-semibold">
                      {ord.status}
                    </span>
                    <span className="text-[11px] text-[#57534E]">{formatDateTime(ord.createdAt)}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#18181B] mt-1">
                    {ord.customerName} · {ord.customerPhone}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {ord.items.map((i) => `${i.productName} × ${i.quantity}`).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-sm text-[#143326] tabular-nums">
                    {formatCurrency(ord.totalCents)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(ord)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    View / Print
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <AdminCreateUserOrderModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => onRefresh()}
      />
      <OrderReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    </section>
  );
}
