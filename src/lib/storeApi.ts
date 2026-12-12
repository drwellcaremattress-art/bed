import { supabase } from './supabase.ts';
import storeFallback from '../../data/store.json';
import { LOCAL_MATTRESS_CATALOG, MATTRESS_CATEGORIES } from './mattresses.ts';
import type {
  AppUser,
  BedVariant,
  CreateBedPayload,
  MattressProduct,
  Order,
  OrderStatus,
  PaymentMethod,
  PlaceOrderPayload,
  PlatformChoice,
  SiteOffersConfig,
  StockMovement,
  UserRole,
  WoodBedProduct,
  WoodChoice,
} from '../types/inventory.ts';

async function compressImageToBase64(
  file: File,
  maxDim = 1280,
  quality = 0.82
): Promise<{ dataBase64: string; mimeType: string; ext: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file.'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(outMime, quality);
    const commaIdx = dataUrl.indexOf(',');
    return {
      dataBase64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
      mimeType: outMime,
      ext: outMime === 'image/webp' ? '.webp' : '.jpg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

const DEFAULT_API_TIMEOUT_MS = 15_000;

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const timeoutSignal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(DEFAULT_API_TIMEOUT_MS)
      : undefined;
  const signal =
    options?.signal && timeoutSignal && typeof AbortSignal.any === 'function'
      ? AbortSignal.any([options.signal, timeoutSignal])
      : options?.signal ?? timeoutSignal;

  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      ...options,
      signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(options?.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error('Request timed out. Please check your connection and retry.');
    }
    throw err;
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Unexpected response type (${res.status})`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

function mapSupabaseProduct(row: Record<string, unknown>): WoodBedProduct {
  const variantsRaw = Array.isArray(row.product_variants) ? row.product_variants : [];
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    collection: row.collection as WoodBedProduct['collection'],
    woodSpecies: String(row.wood_species),
    timberOrigin: String(row.timber_origin),
    joineryMethod: String(row.joinery_method),
    finishType: String(row.finish_type),
    leadTimeDays: Number(row.lead_time_days),
    description: String(row.description),
    imageUrl: String(row.image_url),
    isFeatured: Boolean(row.is_featured),
    createdAt: String(row.created_at),
    specs: row.specs ? (row.specs as WoodBedProduct['specs']) : undefined,
    variants: variantsRaw.map((v: Record<string, unknown>) => ({
      id: String(v.id),
      productId: String(v.product_id),
      sku: String(v.sku),
      sizeLabel: v.size_label as BedVariant['sizeLabel'],
      dimensionsIn: String(v.dimensions_in),
      weightLbs: Number(v.weight_lbs),
      priceCents: Number(v.price_cents),
      stockQuantity: Number(v.stock_quantity),
      reorderThreshold: Number(v.reorder_threshold),
    })),
  };
}

const LEGACY_PRODUCTS_CACHE_KEY = 'alder_products_cache_v1';
const PRODUCTS_CACHE_KEY = 'alder_products_cache_v2';
const PRODUCTS_CACHE_VERSION = 2;
const PRODUCTS_CACHE_TTL_MS = 30 * 60 * 1000;

interface CachedProductsPayload {
  version: number;
  cachedAt: number;
  products: WoodBedProduct[];
}

function saveCachedProducts(list: WoodBedProduct[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(LEGACY_PRODUCTS_CACHE_KEY);
    if (list.length === 0) {
      window.localStorage.removeItem(PRODUCTS_CACHE_KEY);
      return;
    }
    const payload: CachedProductsPayload = {
      version: PRODUCTS_CACHE_VERSION,
      cachedAt: Date.now(),
      products: list,
    };
    window.localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export const storeApi = {
  getCachedProducts(): WoodBedProduct[] {
    try {
      if (typeof window === 'undefined') return [];
      window.localStorage.removeItem(LEGACY_PRODUCTS_CACHE_KEY);
      const raw = window.localStorage.getItem(PRODUCTS_CACHE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Partial<CachedProductsPayload>;
      if (
        !parsed ||
        parsed.version !== PRODUCTS_CACHE_VERSION ||
        typeof parsed.cachedAt !== 'number' ||
        Date.now() - parsed.cachedAt > PRODUCTS_CACHE_TTL_MS ||
        !Array.isArray(parsed.products)
      ) {
        window.localStorage.removeItem(PRODUCTS_CACHE_KEY);
        return [];
      }
      return parsed.products;
    } catch {
      return [];
    }
  },

  async listProducts(): Promise<WoodBedProduct[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      const list = (data || []).map((row) => mapSupabaseProduct(row as Record<string, unknown>));
      saveCachedProducts(list);
      return list;
    }
    if (import.meta.env.VITE_STATIC_CATALOG === '1') {
      return storeFallback.products as WoodBedProduct[];
    }
    const data = await apiJson<WoodBedProduct[]>('/api/products');
    if (!Array.isArray(data)) {
      throw new Error('Invalid products response from server.');
    }
    saveCachedProducts(data);
    return data;
  },

  async uploadMedia(file: File): Promise<string> {
    let uploadName = file.name;
    let uploadMime = file.type;
    let dataBase64: string;

    // Resize & compress large raster photos client-side so uploads stay fast and within Vercel limits
    if (/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      const compressed = await compressImageToBase64(file);
      dataBase64 = compressed.dataBase64;
      uploadMime = compressed.mimeType;
      if (compressed.ext && !uploadName.toLowerCase().endsWith(compressed.ext)) {
        uploadName = `${uploadName.replace(/\.[^.]+$/, '')}${compressed.ext}`;
      }
    } else {
      dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
    }

    const res = await apiJson<{ url: string }>('/api/admin/upload', {
      method: 'POST',
      body: JSON.stringify({
        filename: uploadName,
        mimeType: uploadMime,
        dataBase64,
      }),
    });
    return res.url;
  },

  async updateProductImages(
    productId: string,
    payload: Partial<CreateBedPayload>
  ): Promise<WoodBedProduct> {
    return apiJson<WoodBedProduct>(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async updateProduct(
    productId: string,
    payload: CreateBedPayload
  ): Promise<WoodBedProduct> {
    return apiJson<WoodBedProduct>(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async createProduct(payload: CreateBedPayload): Promise<WoodBedProduct> {
    if (supabase) {
      const slug = `${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      const { data: prod, error: prodErr } = await supabase
        .from('products')
        .insert({
          slug,
          name: payload.name,
          collection: payload.collection,
          wood_species: payload.woodSpecies,
          timber_origin: payload.timberOrigin,
          joinery_method: payload.joineryMethod,
          finish_type: payload.finishType,
          lead_time_days: payload.leadTimeDays,
          description: payload.description,
          image_url: payload.imageUrl,
          specs: payload.specs || {
            headSideHeightIn: '40"',
            legSideHeightIn: '20"',
            sideBarSize: '5" × 2"',
            legThickness: '4" × 4"',
            baseSpec: '18 mm Solid Hardwood Slats / Deck Base',
            crossBarsCount: 4,
          },
        })
        .select()
        .single();
      if (prodErr || !prod) throw new Error(prodErr?.message || 'Failed to create bed product');

      const variantInserts = payload.variants.map((v) => ({
        product_id: prod.id,
        sku: v.sku.toUpperCase(),
        size_label: v.sizeLabel,
        dimensions_in: v.dimensionsIn,
        weight_lbs: v.weightLbs,
        price_cents: v.priceCents,
        stock_quantity: v.stockQuantity,
        reorder_threshold: v.reorderThreshold,
      }));
      const { data: vars, error: varErr } = await supabase
        .from('product_variants')
        .insert(variantInserts)
        .select();
      if (varErr) throw new Error(varErr.message);

      return mapSupabaseProduct({ ...prod, product_variants: vars || [] });
    }
    return apiJson<WoodBedProduct>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteProduct(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    await apiJson(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async adjustStock(params: {
    variantId: string;
    delta?: number;
    exactQuantity?: number;
    reason?: string;
    referenceId?: string;
  }): Promise<void> {
    if (supabase) {
      const { data: current, error: fetchErr } = await supabase
        .from('product_variants')
        .select('id, sku, size_label, stock_quantity, products(name)')
        .eq('id', params.variantId)
        .single();
      if (fetchErr || !current) throw new Error(fetchErr?.message || 'Variant not found');

      const prevStock = Number(current.stock_quantity);
      const nextStock =
        typeof params.exactQuantity === 'number'
          ? Math.max(0, Math.floor(params.exactQuantity))
          : Math.max(0, prevStock + Math.trunc(params.delta || 0));

      const { error: updErr } = await supabase
        .from('product_variants')
        .update({ stock_quantity: nextStock })
        .eq('id', params.variantId);
      if (updErr) throw new Error(updErr.message);

      const productRecord = current.products as unknown as { name: string } | null;
      await supabase.from('stock_movements').insert({
        variant_id: current.id,
        sku: current.sku,
        product_name: productRecord?.name || 'Wood Cot Frame',
        size_label: current.size_label,
        delta: nextStock - prevStock,
        previous_stock: prevStock,
        new_stock: nextStock,
        reason: params.reason || 'Manual Inventory Adjustment',
        reference_id: params.referenceId || 'ADMIN',
      });
      return;
    }
    await apiJson('/api/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async updateVariantPricing(variantId: string, priceCents: number, reorderThreshold: number): Promise<void> {
    if (supabase) {
      const { error } = await supabase
        .from('product_variants')
        .update({ price_cents: priceCents, reorder_threshold: reorderThreshold })
        .eq('id', variantId);
      if (error) throw new Error(error.message);
      return;
    }
    await apiJson(`/api/variants/${encodeURIComponent(variantId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ priceCents, reorderThreshold }),
    });
  },

  async listMovements(): Promise<StockMovement[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('stock_movements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return (data || []).map((m: Record<string, unknown>) => ({
        id: String(m.id),
        variantId: String(m.variant_id),
        sku: String(m.sku),
        productName: String(m.product_name),
        sizeLabel: m.size_label as StockMovement['sizeLabel'],
        delta: Number(m.delta),
        previousStock: Number(m.previous_stock),
        newStock: Number(m.new_stock),
        reason: String(m.reason),
        referenceId: String(m.reference_id || ''),
        createdAt: String(m.created_at),
      }));
    }
    return apiJson<StockMovement[]>('/api/inventory/movements');
  },

  async listMyOrders(): Promise<Order[]> {
    if (import.meta.env.VITE_STATIC_CATALOG === '1') return [];
    try {
      const data = await apiJson<Order[]>('/api/users/orders');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async listOrders(orderNumber?: string): Promise<Order[]> {
    if (supabase) {
      let query = supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false });
      if (orderNumber?.trim()) {
        query = query.ilike('order_number', orderNumber.trim());
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data || []).map((o: Record<string, unknown>) => ({
        id: String(o.id),
        orderNumber: String(o.order_number),
        customerName: String(o.customer_name),
        customerEmail: String(o.customer_email),
        customerPhone: String(o.customer_phone),
        shippingAddress: String(o.shipping_address),
        postalCode: String(o.postal_code),
        paymentMethod: o.payment_method as Order['paymentMethod'],
        status: o.status as Order['status'],
        subtotalCents: Number(o.subtotal_cents),
        deliveryCents: Number(o.delivery_cents),
        totalCents: Number(o.total_cents),
        notes: String(o.notes || ''),
        createdAt: String(o.created_at),
        items: (Array.isArray(o.order_items) ? o.order_items : []).map((i: Record<string, unknown>) => ({
          id: String(i.id),
          orderId: String(i.order_id),
          productId: String(i.product_id),
          variantId: String(i.variant_id),
          productName: String(i.product_name),
          sizeLabel: i.size_label as Order['items'][number]['sizeLabel'],
          sku: String(i.sku),
          quantity: Number(i.quantity),
          unitPriceCents: Number(i.unit_price_cents),
        })),
      }));
    }
    if (import.meta.env.VITE_STATIC_CATALOG === '1') {
      const orders = storeFallback.orders as Order[];
      if (orderNumber?.trim()) {
        const needle = orderNumber.trim().toLowerCase();
        return orders.filter((o) => o.orderNumber.toLowerCase() === needle);
      }
      return [];
    }
    const qs = orderNumber?.trim() ? `?orderNumber=${encodeURIComponent(orderNumber.trim())}` : '';
    const data = await apiJson<Order[]>(`/api/orders${qs}`);
    return Array.isArray(data) ? data : [];
  },

  async placeOrder(payload: PlaceOrderPayload): Promise<Order> {
    if (supabase) {
      const { data, error } = await supabase.rpc('place_bed_order', {
        p_customer_name: payload.customerName,
        p_customer_email: payload.customerEmail,
        p_customer_phone: payload.customerPhone,
        p_shipping_address: payload.shippingAddress,
        p_postal_code: payload.postalCode,
        p_payment_method: payload.paymentMethod,
        p_notes: payload.notes || '',
        p_items: payload.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
      });
      if (error) throw new Error(error.message);
      const created = data as { order_number: string };
      const orders = await storeApi.listOrders(created.order_number);
      if (orders[0]) return orders[0];
      throw new Error('Order created but could not be loaded.');
    }
    if (import.meta.env.VITE_STATIC_CATALOG === '1') {
      const allProducts = storeFallback.products as WoodBedProduct[];
      const items = payload.items.map((item, idx) => {
        for (const prod of allProducts) {
          const v = prod.variants.find((x) => x.id === item.variantId);
          if (v) {
            return {
              id: `oi-local-${Date.now()}-${idx}`,
              orderId: `ord-local-${Date.now()}`,
              productId: prod.id,
              variantId: v.id,
              productName: prod.name,
              sizeLabel: v.sizeLabel,
              sku: v.sku,
              quantity: item.quantity,
              unitPriceCents: v.priceCents,
            };
          }
        }
        throw new Error('Selected cot variant not found.');
      });
      const subtotalCents = items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0);
      const deliveryCents = subtotalCents >= 5000000 ? 0 : 180000;
      return {
        id: `ord-local-${Date.now()}`,
        orderNumber: `TIF-${Math.floor(1100 + Math.random() * 8800)}`,
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        customerPhone: payload.customerPhone,
        shippingAddress: payload.shippingAddress,
        postalCode: payload.postalCode,
        paymentMethod: payload.paymentMethod,
        status: 'Confirmed',
        subtotalCents,
        deliveryCents,
        totalCents: subtotalCents + deliveryCents,
        notes: payload.notes || '',
        createdAt: new Date().toISOString(),
        items,
      };
    }
    return apiJson<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
      if (error) throw new Error(error.message);
      return;
    }
    await apiJson(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async checkAdminAuth(): Promise<boolean> {
    if (supabase) {
      try {
        const { data } = await supabase.auth.getSession();
        return Boolean(data.session);
      } catch {
        return false;
      }
    }
    if (import.meta.env.VITE_STATIC_CATALOG === '1') {
      return false;
    }
    try {
      const res = await apiJson<{ authenticated: boolean }>('/api/auth/me');
      return Boolean(res.authenticated);
    } catch {
      return false;
    }
  },

  async loginAdmin(identifier: string, password: string): Promise<void> {
    await apiJson<{ authenticated: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  },

  async logoutAdmin(): Promise<void> {
    await apiJson('/api/auth/logout', { method: 'POST' });
  },

  async listAdminProducts(): Promise<WoodBedProduct[]> {
    try {
      const data = await apiJson<WoodBedProduct[]>('/api/admin/products');
      return Array.isArray(data) ? data : await storeApi.listProducts();
    } catch {
      return storeApi.listProducts();
    }
  },

  async listUsers(): Promise<AppUser[]> {
    const data = await apiJson<AppUser[]>('/api/admin/users');
    return Array.isArray(data) ? data : [];
  },

  async createStaffUser(payload: {
    role: UserRole;
    name: string;
    email: string;
    username?: string;
    password: string;
    phone: string;
    storeName?: string;
    city?: string;
    state?: string;
    gstNumber?: string;
    address?: string;
    department?: string;
    designation?: string;
    employeeCode?: string;
  }): Promise<AppUser> {
    return apiJson<AppUser>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteUser(userId: string): Promise<void> {
    await apiJson(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
  },

  async createUnifiedOrder(payload: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    customerPassword?: string;
    shippingAddress: string;
    postalCode: string;
    paymentMethod: PaymentMethod;
    status?: OrderStatus;
    notes?: string;
    discountCents?: number;
    advanceCents?: number;
    isPaid?: boolean;
    items: Array<{
      variantId: string;
      quantity: number;
      woodChoice?: WoodChoice;
      platformChoice?: PlatformChoice;
    }>;
    customItems?: Array<{ name: string; unitPriceCents: number; quantity: number; specsLabel?: string }>;
  }): Promise<Order> {
    return apiJson<Order>('/api/staff/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateOrderAdmin(
    orderId: string,
    patch: {
      status?: OrderStatus;
      advanceCents?: number;
      courierPartner?: string;
      trackingAwb?: string;
      trackingUrl?: string;
    }
  ): Promise<Order> {
    return apiJson<Order>(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async cancelOrder(orderId: string): Promise<Order> {
    return apiJson<Order>(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Cancelled' }),
    });
  },

  async deleteOrder(orderId: string): Promise<void> {
    await apiJson(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
  },

  async getOffers(): Promise<SiteOffersConfig> {
    try {
      return await apiJson<SiteOffersConfig>('/api/offers');
    } catch (err) {
      console.warn('[storeApi] Failed to load live offers, using default offer config:', err);
      return {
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
      };
    }
  },

  async saveOffers(offers: SiteOffersConfig): Promise<SiteOffersConfig> {
    return apiJson<SiteOffersConfig>('/api/offers', {
      method: 'PUT',
      body: JSON.stringify(offers),
    });
  },

  async validateCoupon(
    code: string,
    subtotalCents: number
  ): Promise<{ ok: boolean; coupon: import('../types/inventory.ts').CouponRule; discountCents: number }> {
    return apiJson('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotalCents }),
    });
  },

  async listMattresses(): Promise<MattressProduct[]> {
    try {
      const data = await apiJson<MattressProduct[]>('/api/mattresses');
      return Array.isArray(data) ? data : LOCAL_MATTRESS_CATALOG;
    } catch (err) {
      console.warn('[storeApi] Failed to load live mattresses, using bundled catalog:', err);
      return LOCAL_MATTRESS_CATALOG;
    }
  },

  async createMattress(payload: MattressProduct): Promise<MattressProduct> {
    return apiJson<MattressProduct>('/api/mattresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateMattress(
    slug: string,
    patch: Partial<MattressProduct>
  ): Promise<MattressProduct> {
    return apiJson<MattressProduct>(`/api/mattresses/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async deleteMattress(slug: string): Promise<void> {
    await apiJson(`/api/mattresses/${encodeURIComponent(slug)}`, { method: 'DELETE' });
  },

  async submitContactEnquiry(payload: {
    name: string;
    email: string;
    phone?: string;
    message: string;
  }): Promise<{ ok: boolean; id: string; recipient: string; emailSent: boolean }> {
    return apiJson('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listContactEnquiries(): Promise<
    Array<{
      id: string;
      name: string;
      email: string;
      phone?: string;
      message: string;
      recipient: string;
      emailSent: boolean;
      deliveryError?: string;
      createdAt: string;
    }>
  > {
    const data = await apiJson<
      Array<{
        id: string;
        name: string;
        email: string;
        phone?: string;
        message: string;
        recipient: string;
        emailSent: boolean;
        deliveryError?: string;
        createdAt: string;
      }>
    >('/api/contact/enquiries');
    return Array.isArray(data) ? data : [];
  },
};
