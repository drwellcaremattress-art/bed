import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Mail,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Store,
  Tag,
  Trash2,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AppUser,
  CouponDiscountType,
  CouponRule,
  MattressProduct,
  Order,
  OrderStatus,
  SiteOffersConfig,
  WoodBedProduct,
} from '../types/inventory.ts';
import { formatCurrency, formatDateTime, storeApi } from '../lib/storeApi.ts';
import { resolveOrderItemImage } from '../lib/mattresses.ts';
import { formatCouponBenefit, normalizeCouponCode } from '../lib/coupons.ts';
import { HeroOfferCard } from './HeroOfferCard.tsx';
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
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${statusFilter === st ? 'bg-[#1F3A2E] text-white' : 'bg-white border border-[#E6E4DE] text-[#57534E]'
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
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${creatorFilter === key ? 'bg-[#C9924A] text-white' : 'bg-white border border-[#E6E4DE] text-[#57534E]'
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
    setError('');
    try {
      const all = await storeApi.listUsers();
      setUsers(all.filter((u) => u.role === role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load directory users.');
    }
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

/* ── 3. OFFERS, HERO CARD & COUPON MANAGEMENT TAB ───────────────────────────── */

export function OffersMediaPanel() {
  const [offers, setOffers] = useState<SiteOffersConfig>({
    festiveBadgeText: 'Tamil Nadu Heritage Guild · Free Delivery Over ₹50,000',
    couponCode: '',
    discountPercent: 0,
    heroHeadline: 'Tamil Nadu Solid Wood Cots — Pure Timber. Built to Last.',
    heroVideoUrl: '',
    bannerActive: true,
    heroOfferTopLabel: 'UP TO',
    heroOfferPercentText: '30%',
    heroOfferBottomLabel: 'OFF',
    heroOfferExtraPrefix: '+ EXTRA',
    heroOfferExtraAmountText: '₹5,000 OFF',
    heroOfferSubtitle: 'On Bedroom Sets',
    heroOfferShowCoupon: false,
    coupons: [],
  });
  const [previewEmerald, setPreviewEmerald] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Coupon form state
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<CouponDiscountType>('flat');
  const [cValue, setCValue] = useState('5000');
  const [cMinOrder, setCMinOrder] = useState('25000');
  const [cLabel, setCLabel] = useState('');
  const [cActive, setCActive] = useState(true);

  useEffect(() => {
    void storeApi.getOffers().then((data) => {
      setOffers({
        ...data,
        heroOfferTopLabel: data.heroOfferTopLabel || 'UP TO',
        heroOfferPercentText: data.heroOfferPercentText || '30%',
        heroOfferBottomLabel: data.heroOfferBottomLabel || 'OFF',
        heroOfferExtraPrefix: data.heroOfferExtraPrefix || '+ EXTRA',
        heroOfferExtraAmountText: data.heroOfferExtraAmountText || '₹5,000 OFF',
        heroOfferSubtitle: data.heroOfferSubtitle ?? 'On Bedroom Sets',
        heroOfferShowCoupon: data.heroOfferShowCoupon !== false,
        coupons: Array.isArray(data.coupons) ? data.coupons : [],
      });
    });
  }, []);

  const persistOffers = async (nextOffers: SiteOffersConfig, message: string) => {
    setSaving(true);
    setErrorMsg('');
    try {
      const updated = await storeApi.saveOffers(nextOffers);
      setOffers(updated);
      setStatusMsg(message);
      window.setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save offers.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    await persistOffers(offers, 'Hero Offer Card & banner settings saved.');
  };

  const resetCouponForm = () => {
    setEditingCode(null);
    setCCode('');
    setCType('flat');
    setCValue('5000');
    setCMinOrder('25000');
    setCLabel('');
    setCActive(true);
  };

  const startEditCoupon = (coupon: CouponRule) => {
    setEditingCode(coupon.code);
    setCCode(coupon.code);
    setCType(coupon.discountType);
    setCValue(String(coupon.discountValue));
    setCMinOrder(String(coupon.minOrderRupees || 0));
    setCLabel(coupon.label || '');
    setCActive(coupon.active);
  };

  const handleSaveCoupon = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeCouponCode(cCode);
    if (!cleanCode) {
      setErrorMsg('Coupon code cannot be empty.');
      return;
    }
    const existingList = offers.coupons || [];
    const existingMatch = existingList.find(
      (c) => c.code === (editingCode || cleanCode)
    );
    const nextCoupon: CouponRule = {
      code: cleanCode,
      discountType: cType,
      discountValue: Math.max(1, Math.round(Number(cValue) || 10)),
      ...(Number(cMinOrder) > 0 ? { minOrderRupees: Math.round(Number(cMinOrder)) } : {}),
      ...(cLabel.trim() ? { label: cLabel.trim() } : {}),
      active: cActive,
      usedCount: existingMatch?.usedCount || 0,
    };

    let nextCoupons: CouponRule[];
    if (editingCode) {
      nextCoupons = existingList.map((c) => (c.code === editingCode ? nextCoupon : c));
    } else if (existingList.some((c) => c.code === cleanCode)) {
      nextCoupons = existingList.map((c) => (c.code === cleanCode ? nextCoupon : c));
    } else {
      nextCoupons = [nextCoupon, ...existingList];
    }

    await persistOffers(
      { ...offers, coupons: nextCoupons },
      editingCode ? `Coupon "${cleanCode}" updated.` : `Coupon "${cleanCode}" created.`
    );
    resetCouponForm();
  };

  const handleToggleCoupon = async (code: string) => {
    const nextCoupons = (offers.coupons || []).map((c) =>
      c.code === code ? { ...c, active: !c.active } : c
    );
    await persistOffers({ ...offers, coupons: nextCoupons }, `Coupon "${code}" status updated.`);
  };

  const handleDeleteCoupon = async (code: string) => {
    const nextCoupons = (offers.coupons || []).filter((c) => c.code !== code);
    const nextHeroCoupon =
      offers.couponCode === code ? (nextCoupons[0]?.code || '') : offers.couponCode;
    await persistOffers(
      { ...offers, coupons: nextCoupons, couponCode: nextHeroCoupon },
      `Coupon "${code}" deleted.`
    );
  };

  const handlePinToHero = async (code: string) => {
    await persistOffers(
      { ...offers, couponCode: code, heroOfferShowCoupon: true },
      `Coupon "${code}" pinned onto Hero Offer Card.`
    );
  };

  const coupons = offers.coupons || [];

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* 1. HERO FLOATING OFFER CARD EDITOR + LIVE PREVIEW */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-[#E6E4DE] rounded-2xl p-4 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F3ECE1]">
          <div>
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#18181B] flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#1F3A2E]" aria-hidden="true" />
              Hero Floating Offer Card &amp; Banner
            </h3>
            <p className="text-xs text-[#57534E] mt-0.5">
              Customize every label, discount highlight, and coupon code shown on the Home hero card.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#143326] cursor-pointer">
            <input
              type="checkbox"
              checked={offers.bannerActive}
              onChange={(e) => setOffers({ ...offers, bannerActive: e.target.checked })}
              className="rounded border-[#E2CFA8] accent-[#143326]"
            />
            <span>Show Card on Home Hero</span>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Top Label
                </label>
                <input
                  type="text"
                  value={offers.heroOfferTopLabel || ''}
                  onChange={(e) => setOffers({ ...offers, heroOfferTopLabel: e.target.value })}
                  placeholder="UP TO"
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs uppercase font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Big Headline (e.g. 30%)
                </label>
                <input
                  type="text"
                  value={offers.heroOfferPercentText || ''}
                  onChange={(e) => setOffers({ ...offers, heroOfferPercentText: e.target.value })}
                  placeholder="30%"
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Bottom Label
                </label>
                <input
                  type="text"
                  value={offers.heroOfferBottomLabel || ''}
                  onChange={(e) => setOffers({ ...offers, heroOfferBottomLabel: e.target.value })}
                  placeholder="OFF"
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs uppercase font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Gold Tray Prefix
                </label>
                <input
                  type="text"
                  value={offers.heroOfferExtraPrefix || ''}
                  onChange={(e) => setOffers({ ...offers, heroOfferExtraPrefix: e.target.value })}
                  placeholder="+ EXTRA"
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs uppercase font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Extra Amount Highlight
                </label>
                <input
                  type="text"
                  value={offers.heroOfferExtraAmountText || ''}
                  onChange={(e) => setOffers({ ...offers, heroOfferExtraAmountText: e.target.value })}
                  placeholder="₹5,000 OFF"
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Offer Subtitle
                </label>
                <input
                  type="text"
                  value={offers.heroOfferSubtitle || ''}
                  onChange={(e) => setOffers({ ...offers, heroOfferSubtitle: e.target.value })}
                  placeholder="On Bedroom Sets"
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF6EE] border border-[#E2CFA8] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#143326] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>Featured Coupon Code on Offer Card</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#143326] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={offers.heroOfferShowCoupon !== false}
                    onChange={(e) => setOffers({ ...offers, heroOfferShowCoupon: e.target.checked })}
                    className="rounded border-[#E2CFA8] accent-[#143326]"
                  />
                  <span>Display Code Inside Card</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={offers.couponCode}
                  onChange={(e) =>
                    setOffers({ ...offers, couponCode: normalizeCouponCode(e.target.value) })
                  }
                  placeholder="e.g. FESTIVE10"
                  className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white font-mono text-xs font-bold uppercase"
                />
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setOffers({ ...offers, couponCode: e.target.value });
                  }}
                  aria-label="Pick active coupon for card"
                  className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white text-xs text-[#57534E]"
                >
                  <option value="">Pick from active coupons...</option>
                  {coupons.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {formatCouponBenefit(c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Announcement Badge Text
                </label>
                <input
                  type="text"
                  value={offers.festiveBadgeText}
                  onChange={(e) => setOffers({ ...offers, festiveBadgeText: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Hero Headline
                </label>
                <input
                  type="text"
                  value={offers.heroHeadline}
                  onChange={(e) => setOffers({ ...offers, heroHeadline: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                Showcase Video URL (Optional)
              </label>
              <input
                type="url"
                value={offers.heroVideoUrl}
                onChange={(e) => setOffers({ ...offers, heroVideoUrl: e.target.value })}
                placeholder="https://..."
                className="w-full h-9 px-3 rounded-lg border border-[#E6E4DE] text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[#1F3A2E] text-white text-xs font-semibold hover:bg-[#162920] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Hero Offer Card & Settings'}
            </button>
          </div>

          {/* Live Offer Card Visual Preview */}
          <div className="lg:col-span-5 rounded-2xl bg-[#19110C] p-5 flex flex-col items-center justify-center gap-3 border border-[#3F2A1A]">
            <div className="w-full flex items-center justify-between text-[11px] text-white/75">
              <span className="font-mono uppercase tracking-wider">Live Home Card Preview</span>
              <button
                type="button"
                onClick={() => setPreviewEmerald((p) => !p)}
                className="px-2.5 py-0.5 rounded-full border border-white/25 text-[10px] hover:bg-white/10 cursor-pointer"
              >
                Theme: {previewEmerald ? 'Emerald' : 'Mahogany'}
              </button>
            </div>
            {offers.bannerActive ? (
              <HeroOfferCard
                isEmerald={previewEmerald}
                offerSub={offers.heroOfferSubtitle || 'On Bedroom Sets'}
                offers={offers}
                reducedMotion
              />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-xs text-white/50 text-center px-4">
                Offer card is hidden (`Show Card on Home Hero` is unchecked).
              </div>
            )}
          </div>
        </div>
      </form>

      {/* 2. FULL COUPON CODE MANAGEMENT */}
      <div className="bg-white border border-[#E6E4DE] rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F3ECE1]">
          <div>
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#18181B] flex items-center gap-2">
              <Tag className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
              Coupon Code Management ({coupons.length})
            </h3>
            <p className="text-xs text-[#57534E] mt-0.5">
              Create, edit, activate/pause, or delete discount codes usable in Checkout &amp; Hero Card.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveCoupon}
          className="rounded-xl bg-[#FAF6EE] border border-[#E2CFA8] p-3.5 sm:p-4 space-y-3"
        >
          <p className="text-xs font-bold text-[#143326]">
            {editingCode ? `Edit Coupon: ${editingCode}` : 'Create New Coupon Code'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
            <div>
              <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Code *</label>
              <input
                type="text"
                required
                value={cCode}
                onChange={(e) => setCCode(normalizeCouponCode(e.target.value))}
                placeholder="TEAK5000"
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white font-mono text-xs font-bold uppercase"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Type</label>
              <select
                value={cType}
                onChange={(e) => setCType(e.target.value as CouponDiscountType)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white text-xs"
              >
                <option value="flat">Flat ₹ OFF</option>
                <option value="percent">% Percentage OFF</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                {cType === 'flat' ? 'Amount (₹) *' : 'Percent (%) *'}
              </label>
              <input
                type="number"
                required
                min={1}
                max={cType === 'percent' ? 80 : 200000}
                value={cValue}
                onChange={(e) => setCValue(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                Min Order (₹)
              </label>
              <input
                type="number"
                min={0}
                value={cMinOrder}
                onChange={(e) => setCMinOrder(e.target.value)}
                placeholder="0"
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                Offer Note / Label
              </label>
              <input
                type="text"
                value={cLabel}
                onChange={(e) => setCLabel(e.target.value)}
                placeholder="₹5,000 OFF on Bedroom Sets"
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#143326] cursor-pointer">
              <input
                type="checkbox"
                checked={cActive}
                onChange={(e) => setCActive(e.target.checked)}
                className="rounded border-[#E2CFA8] accent-[#143326]"
              />
              <span>Coupon Active</span>
            </label>
            <div className="flex items-center gap-2">
              {editingCode && (
                <button
                  type="button"
                  onClick={resetCouponForm}
                  className="h-9 px-3.5 rounded-lg border border-[#E2CFA8] bg-white text-xs font-semibold cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{editingCode ? 'Update Coupon' : 'Add Coupon'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Saved Coupons Table / List */}
        <div className="border border-[#E6E4DE] rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAFAF8] border-b border-[#E6E4DE] text-[#57534E]">
              <tr>
                <th className="py-2.5 px-3.5">Coupon Code</th>
                <th className="py-2.5 px-3.5">Discount</th>
                <th className="py-2.5 px-3.5">Min Order</th>
                <th className="py-2.5 px-3.5">Uses</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F2EE]">
              {coupons.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#57534E]">
                    No coupon codes configured yet. Create your first coupon above.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => {
                  const isPinned = offers.couponCode === c.code;
                  return (
                    <tr key={c.code} className="hover:bg-[#FAFAF8]">
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#143326] px-2 py-0.5 rounded bg-[#FAF6EE] border border-[#E2CFA8]">
                            {c.code}
                          </span>
                          {isPinned && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#EA580C]/10 text-[#EA580C] text-[10px] font-bold">
                              Hero Card
                            </span>
                          )}
                        </div>
                        {c.label && (
                          <p className="text-[11px] text-[#57534E] mt-0.5">{c.label}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 font-semibold text-[#15803D] tabular-nums">
                        {formatCouponBenefit(c)}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[#57534E] tabular-nums">
                        {c.minOrderRupees ? `₹${c.minOrderRupees.toLocaleString('en-IN')}` : 'None'}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono tabular-nums text-[#57534E]">
                        {c.usedCount || 0}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleCoupon(c.code)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${c.active
                            ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                            : 'bg-[#F3F2EE] text-[#78716C] border border-[#E6E4DE]'
                            }`}
                        >
                          {c.active ? 'Active' : 'Paused'}
                        </button>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap space-x-1.5">
                        {!isPinned && (
                          <button
                            type="button"
                            onClick={() => void handlePinToHero(c.code)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2CFA8] bg-white text-[10px] font-semibold text-[#143326] hover:bg-[#FAF6EE] cursor-pointer"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Pin to Card</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditCoupon(c)}
                          aria-label={`Edit coupon ${c.code}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E6E4DE] bg-white text-[10px] font-semibold text-[#18181B] hover:bg-[#F3F2EE] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCoupon(c.code)}
                          aria-label={`Delete coupon ${c.code}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#FECACA] bg-white text-[10px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ── 4. CUSTOMER CONTACT ENQUIRIES TAB ──────────────────────────────────────── */

export function EnquiriesPanel() {
  const [enquiries, setEnquiries] = useState<
    Awaited<ReturnType<typeof storeApi.listContactEnquiries>>
  >([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const load = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await storeApi.listContactEnquiries();
      setEnquiries(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load enquiries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#57534E]">
          Customer enquiries submitted via the Contact page (also routed to support@drwellmattress.com).
        </p>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E6E4DE] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F3F2EE] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {!loading && enquiries.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E4DE] bg-[#FAFAF8] py-12 text-center text-xs text-[#57534E]">
          No customer enquiries logged yet.
        </div>
      ) : (
        <div className="space-y-3">
          {enquiries.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl border border-[#E6E4DE] bg-white p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-sm text-[#18181B]">{q.name}</span>
                  <span className="text-[11px] font-mono text-[#78716C]">{q.id}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    q.emailSent
                      ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                      : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                  }`}
                >
                  {q.emailSent ? `Emailed (${q.recipient})` : 'Saved locally (Email pending)'}
                </span>
              </div>
              <p className="text-xs text-[#57534E]">
                <a href={`mailto:${q.email}`} className="text-[#143326] font-medium hover:underline">
                  {q.email}
                </a>
                {q.phone ? ` · ${q.phone}` : ''}
                {` · ${formatDateTime(q.createdAt)}`}
              </p>
              <p className="text-xs text-[#18181B] bg-[#FAFAF8] border border-[#F1ECE2] rounded-xl p-3 whitespace-pre-wrap">
                {q.message}
              </p>
              {q.deliveryError && (
                <p className="text-[11px] text-[#B45309]">Relay note: {q.deliveryError}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
