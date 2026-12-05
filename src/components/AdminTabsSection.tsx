import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Copy,
  FileText,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Store,
  Trash2,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AppUser,
  MattressProduct,
  Order,
  OrderStatus,
  SiteOffersConfig,
  WoodBedProduct,
} from '../types/inventory.ts';
import { formatCurrency, formatDateTime, storeApi } from '../lib/storeApi.ts';
import { resolveOrderItemImage } from '../lib/mattresses.ts';
import { OrderReceiptModal } from './OrderReceiptModal.tsx';
import { ResilientImage } from './ResilientImage.tsx';

function genPass(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
  return Array.from({ length: 10 }, () => c[Math.floor(Math.random() * c.length)]).join('');
}

/* ── 1. ENHANCED ORDERS & DISPATCH TAB ──────────────────────────────────────── */

interface AdminOrdersPanelProps {
  orders: Order[];
  products: WoodBedProduct[];
  mattresses?: MattressProduct[];
  onRefresh: () => Promise<void>;
  onOpenCreateModal: () => void;
}

export function AdminOrdersPanel({
  orders,
  products,
  mattresses = [],
  onRefresh,
  onOpenCreateModal,
}: AdminOrdersPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [creatorFilter, setCreatorFilter] = useState<'All' | 'employee' | 'dealer' | 'direct'>('All');
  const [search, setSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [advRupees, setAdvRupees] = useState('');
  const [courier, setCourier] = useState('');
  const [awb, setAwb] = useState('');
  const [trackUrl, setTrackUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (creatorFilter === 'employee' && o.createdByRole !== 'employee') return false;
      if (creatorFilter === 'dealer' && o.createdByRole !== 'dealer') return false;
      if (creatorFilter === 'direct' && (o.createdByRole === 'employee' || o.createdByRole === 'dealer')) {
        return false;
      }
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.trackingAwb || ''} ${o.courierPartner || ''} ${o.employeeName || ''} ${o.employeeCode || ''} ${o.dealerName || ''} ${o.dealerStoreName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, creatorFilter, search]);

  const startEdit = (o: Order) => {
    setEditingId(o.id);
    setAdvRupees(String(Math.round((o.advanceCents || 0) / 100)));
    setCourier(o.courierPartner || '');
    setAwb(o.trackingAwb || '');
    setTrackUrl(o.trackingUrl || '');
  };

  const saveDispatchEdit = async (o: Order) => {
    setBusy(true);
    try {
      await storeApi.updateOrderAdmin(o.id, {
        advanceCents: Math.max(0, Math.round((Number(advRupees) || 0) * 100)),
        courierPartner: courier,
        trackingAwb: awb,
        trackingUrl: trackUrl,
      });
      setEditingId(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, customer, AWB, dealer, EMP..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E6E4DE] bg-white text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E6E4DE] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F3F2EE] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold hover:bg-[#162920] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Create Customer Order &amp; Account
          </button>
        </div>
      </div>

      {/* Status + Creator Source Filter Pills */}
      <div className="flex flex-wrap gap-2 items-center">
        {(['All', 'Confirmed', 'In Joinery', 'Dispatched', 'Delivered', 'Cancelled'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
              statusFilter === st ? 'bg-[#1F3A2E] text-white' : 'bg-white border border-[#E6E4DE] text-[#57534E]'
            }`}
          >
            {st}
          </button>
        ))}
        <span className="text-[#D6D3CE]">|</span>
        {([
          ['All', 'All Creators'],
          ['employee', 'By Employee'],
          ['dealer', 'By Dealer'],
          ['direct', 'Direct / Admin'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setCreatorFilter(key)}
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
              creatorFilter === key ? 'bg-[#C9924A] text-white' : 'bg-white border border-[#E6E4DE] text-[#57534E]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Order Cards */}
      <div className="space-y-4">
        {filtered.map((ord) => {
          const isEditing = editingId === ord.id;
          const waUrl = `https://wa.me/${ord.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
            `Hello ${ord.customerName}, your Teak-In-Furnitures order ${ord.orderNumber} status is now: ${ord.status}.${ord.trackingAwb ? ` AWB: ${ord.trackingAwb}` : ''}`
          )}`;
          return (
            <div key={ord.id} className="bg-white border border-[#E6E4DE] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#18181B]">{ord.orderNumber}</span>
                    <span className="text-xs text-[#57534E]">{formatDateTime(ord.createdAt)}</span>
                    {ord.createdByRole === 'employee' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] text-[11px] font-semibold">
                        <UserCheck className="w-3 h-3" />
                        Created by Employee ({ord.employeeName} · {ord.employeeCode || 'EMP'})
                      </span>
                    )}
                    {ord.createdByRole === 'dealer' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] text-[11px] font-semibold">
                        <Store className="w-3 h-3" />
                        Created by Dealer ({ord.dealerStoreName} · {ord.dealerName})
                      </span>
                    )}
                    {ord.createdByRole === 'admin' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F3F2EE] text-[#18181B] text-[11px] font-semibold">
                        Created by Admin
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#18181B] mt-1">
                    {ord.customerName} · {ord.customerPhone} · {ord.customerEmail}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {ord.shippingAddress} — PIN {ord.postalCode}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={ord.status}
                    onChange={async (e) => {
                      await storeApi.updateOrderStatus(ord.id, e.target.value as OrderStatus);
                      await onRefresh();
                    }}
                    className="h-8 px-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] text-xs font-semibold"
                  >
                    {(['Confirmed', 'In Joinery', 'Dispatched', 'Delivered', 'Cancelled'] as OrderStatus[]).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingId(null) : startEdit(ord))}
                    className="px-3 h-8 rounded-lg border border-[#E6E4DE] text-xs font-semibold hover:bg-[#F3F2EE] cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5 inline mr-1" />
                    Advance / Track
                  </button>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 h-8 rounded-lg bg-[#ECFDF5] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Share2 className="w-3 h-3" />
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(ord)}
                    className="px-3 h-8 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" />
                    Receipt
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await storeApi.deleteOrder(ord.id);
                      await onRefresh();
                    }}
                    aria-label="Delete order"
                    className="p-2 rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#F3F2EE] space-y-2.5">
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {ord.items.map((item) => {
                    const imgSrc = resolveOrderItemImage(item, products, mattresses);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 rounded-lg border border-[#E6E4DE] bg-[#FAFAF8] p-2"
                      >
                        <div className="w-12 h-10 rounded-md overflow-hidden bg-white border border-[#E6E4DE] shrink-0">
                          <ResilientImage
                            src={imgSrc}
                            alt={item.productName}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#18181B] truncate">
                            {item.productName}
                          </p>
                          <p className="text-[11px] text-[#57534E]">
                            {item.sizeLabel} × {item.quantity} · {formatCurrency(item.unitPriceCents * item.quantity)}
                          </p>
                          {(item.woodChoice || item.platformChoice || item.specsLabel) && (
                            <p className="text-[10px] font-medium text-[#143326] truncate">
                              {item.specsLabel || `${item.woodChoice || ''} ${item.platformChoice ? `· ${item.platformChoice}` : ''}`}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="text-xs text-[#57534E] flex flex-wrap justify-end gap-2">
                  <span className="font-mono text-[#18181B]">
                    Total: <strong>{formatCurrency(ord.totalCents)}</strong> · Advance:{' '}
                    <strong>{formatCurrency(ord.advanceCents || 0)}</strong> · Balance:{' '}
                    <strong>{formatCurrency(ord.balanceCents ?? ord.totalCents)}</strong>
                  </span>
                </div>
              </div>

              {isEditing && (
                <div className="pt-3 border-t border-[#E6E4DE] grid sm:grid-cols-5 gap-2.5 items-end">
                  <div>
                    <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                      Advance Paid (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={advRupees}
                      onChange={(e) => setAdvRupees(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-[#E6E4DE] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                      Courier Partner
                    </label>
                    <input
                      type="text"
                      value={courier}
                      onChange={(e) => setCourier(e.target.value)}
                      placeholder="e.g., TN Timber Van"
                      className="w-full h-8 px-2.5 rounded-lg border border-[#E6E4DE] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                      Tracking AWB
                    </label>
                    <input
                      type="text"
                      value={awb}
                      onChange={(e) => setAwb(e.target.value)}
                      placeholder="AWB number"
                      className="w-full h-8 px-2.5 rounded-lg border border-[#E6E4DE] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                      Tracking URL (optional)
                    </label>
                    <input
                      type="url"
                      value={trackUrl}
                      onChange={(e) => setTrackUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full h-8 px-2.5 rounded-lg border border-[#E6E4DE] text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveDispatchEdit(ord)}
                    className="h-8 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold cursor-pointer"
                  >
                    {busy ? 'Saving…' : 'Save Dispatch'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <OrderReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    </div>
  );
}

/* ── 2. DEALERS & EMPLOYEES MANAGEMENT TAB ─────────────────────────────────── */

interface StaffDirectoryPanelProps {
  role: 'admin' | 'dealer' | 'employee';
  orders: Order[];
}

export function StaffDirectoryPanel({ role, orders }: StaffDirectoryPanelProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState(genPass());
  const [phone, setPhone] = useState('');
  const [storeName, setStoreName] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [department, setDepartment] = useState('Showroom Billing');
  const [designation, setDesignation] = useState('Sales Executive');
  const [handover, setHandover] = useState<{ user: AppUser; password: string } | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    const all = await storeApi.listUsers();
    setUsers(all.filter((u) => u.role === role));
  };

  useEffect(() => {
    void load();
  }, [role]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = await storeApi.createStaffUser({
        role,
        name,
        email,
        username: username.trim() || email.trim().toLowerCase(),
        password,
        phone,
        storeName,
        city,
        state: stateName,
        gstNumber,
        address,
        department,
        designation,
      });
      setHandover({ user: created, password });
      setName('');
      setEmail('');
      setUsername('');
      setPhone('');
      setStoreName('');
      setCity('');
      setGstNumber('');
      setAddress('');
      setPassword(genPass());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    }
  };

  return (
    <div className="space-y-6">
      {handover && (
        <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#065F46] space-y-1">
            <p className="font-bold text-sm">
              {role === 'admin'
                ? 'Admin User'
                : role === 'dealer'
                  ? 'Authorized Dealer'
                  : 'Staff Employee'}{' '}
              Account Ready — {handover.user.name}
            </p>
            <p className="font-mono">
              Login: {handover.user.username || handover.user.email} · Password: {handover.password}
              {handover.user.employeeCode ? ` · Code: ${handover.user.employeeCode}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard?.writeText(
                `Login: ${handover.user.email}\nPassword: ${handover.password}`
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#143326] text-white text-xs font-semibold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            1-Click Copy Credentials
          </button>
        </div>
      )}

      <form onSubmit={handleCreate} className="bg-white border border-[#E6E4DE] rounded-xl p-5 space-y-4">
        <h3 className="font-serif text-xl font-semibold text-[#18181B] flex items-center gap-2">
          <Users className="w-4 h-4 text-[#1F3A2E]" />
          Create{' '}
          {role === 'admin'
            ? 'Admin User'
            : role === 'dealer'
              ? 'Authorized Dealer'
              : 'Staff / Employee'}{' '}
          Account
        </h3>
        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={role === 'dealer' ? 'Partner Name *' : 'Full Name *'}
            className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address *"
            className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username (optional, defaults to email)"
            className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password *"
              className="flex-1 h-9 px-3 rounded-lg border border-[#E6E4DE] font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setPassword(genPass())}
              className="px-2.5 h-9 rounded-lg border border-[#E6E4DE] text-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone *"
            className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
          {role === 'dealer' ? (
            <>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Store Name *"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                placeholder="GST Number"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Store Address"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
            </>
          ) : role === 'employee' ? (
            <>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Department"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="Designation"
                className="h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
            </>
          ) : null}
        </div>
        <button
          type="submit"
          className="px-5 py-2 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold cursor-pointer"
        >
          Create {role === 'admin' ? 'Admin' : role === 'dealer' ? 'Dealer' : 'Employee'} Account
        </button>
      </form>

      {/* Directory Table */}
      <div className="bg-white border border-[#E6E4DE] rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAFAF8] border-b border-[#E6E4DE] text-[#57534E]">
            <tr>
              <th className="py-3 px-4">{role === 'dealer' ? 'Store / Partner' : 'Name / Code'}</th>
              <th className="py-3 px-4">Login &amp; Phone</th>
              <th className="py-3 px-4">Invoices</th>
              <th className="py-3 px-4">Billed Revenue</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F2EE]">
            {users.map((u) => {
              const userOrders = orders.filter((o) =>
                role === 'dealer' ? o.dealerId === u.id : o.employeeId === u.id
              );
              const rev = userOrders.reduce((s, o) => s + o.totalCents, 0);
              return (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-semibold text-[#18181B]">
                    {role === 'dealer' ? `${u.storeName || u.name} (${u.name})` : `${u.name} · ${u.employeeCode || 'EMP'}`}
                  </td>
                  <td className="py-3 px-4 text-[#57534E]">
                    {u.email} · {u.phone}
                  </td>
                  <td className="py-3 px-4 tabular-nums">{userOrders.length}</td>
                  <td className="py-3 px-4 font-semibold tabular-nums">{formatCurrency(rev)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await storeApi.deleteUser(u.id);
                        await load();
                      }}
                      className="text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#57534E]">
                  No {role} accounts created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── 3. OFFERS & HERO MEDIA TAB ────────────────────────────────────────────── */

export function OffersMediaPanel() {
  const [offers, setOffers] = useState<SiteOffersConfig>({
    festiveBadgeText: '',
    couponCode: '',
    discountPercent: 0,
    heroHeadline: '',
    heroVideoUrl: '',
    bannerActive: true,
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    storeApi.getOffers().then(setOffers);
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await storeApi.saveOffers(offers);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="bg-white border border-[#E6E4DE] rounded-xl p-6 space-y-4 max-w-2xl">
      <h3 className="font-serif text-2xl font-semibold text-[#18181B] flex items-center gap-2">
        <Megaphone className="w-5 h-5 text-[#1F3A2E]" />
        Offers &amp; Hero Media
      </h3>
      {saved && <p className="text-xs font-semibold text-[#15803D]">Offers &amp; hero settings saved.</p>}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold mb-1">Festive Sale / Announcement Badge</label>
          <input
            type="text"
            value={offers.festiveBadgeText}
            onChange={(e) => setOffers({ ...offers, festiveBadgeText: e.target.value })}
            className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Coupon Code</label>
            <input
              type="text"
              value={offers.couponCode}
              onChange={(e) => setOffers({ ...offers, couponCode: e.target.value.toUpperCase() })}
              className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Discount (%)</label>
            <input
              type="number"
              min={0}
              max={80}
              value={offers.discountPercent}
              onChange={(e) => setOffers({ ...offers, discountPercent: Number(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Hero Headline</label>
          <input
            type="text"
            value={offers.heroHeadline}
            onChange={(e) => setOffers({ ...offers, heroHeadline: e.target.value })}
            className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Showcase Video URL (optional)</label>
          <input
            type="url"
            value={offers.heroVideoUrl}
            onChange={(e) => setOffers({ ...offers, heroVideoUrl: e.target.value })}
            placeholder="https://..."
            className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
          />
        </div>
      </div>
      <button
        type="submit"
        className="px-6 py-2.5 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold cursor-pointer"
      >
        Save Offers &amp; Media
      </button>
    </form>
  );
}
