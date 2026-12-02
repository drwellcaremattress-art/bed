import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  asSafeNumber,
  asSafeString,
  clearAuthCookie,
  extractAuthFromRequest,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireStaffOrAdmin,
  sanitizeUrl,
  setAuthCookie,
  signAuthToken,
  timingSafeCompare,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  adjustVariantStock,
  createProductRecord,
  createUnifiedOrderRecord,
  DEFAULT_OFFERS,
  deleteOrderRecord,
  deleteProductRecord,
  deleteUserRecord,
  findUserByIdentifier,
  loadStore,
  placeOrderRecord,
  sanitizePublicUser,
  saveStore,
  updateOrderAdminRecord,
  updateOrderStatusRecord,
  updateVariantPricingRecord,
  upsertUserRecord,
} from './server/store.ts';
import type { BedCollection, BedSize, OrderStatus, PaymentMethod, UserRole } from './src/types/inventory.ts';

const ALLOWED_COLLECTIONS: BedCollection[] = ['Platform', 'Canopy', 'Storage', 'Headboard'];
const ALLOWED_SIZES: BedSize[] = ['Single', 'Diwan', 'Queen', 'King', 'Super King'];
const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = ['Card', 'UPI', 'Cash on Delivery'];
const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'In Joinery',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

// Simple in-memory rate limiter for auth endpoints (10 attempts / 15 min per IP)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count += 1;
  return true;
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'teak-in-furnitures' });
  });

  // ---------------- ADMIN AUTH ----------------

  async function ensurePrimaryAdmin(): Promise<void> {
    const store = loadStore();
    const hasPrimary = (store.users || []).some(
      (u) => u.email.toLowerCase() === '2002dineshmurugan@gmail.com' && u.role === 'admin'
    );
    if (!hasPrimary) {
      const initialPass = process.env.ADMIN_DEFAULT_PASSWORD?.trim() || 'Admin@2026';
      const passwordHash = await hashPassword(initialPass);
      upsertUserRecord(store, {
        name: 'Dinesh Murugan',
        email: '2002dineshmurugan@gmail.com',
        username: '2002dineshmurugan@gmail.com',
        phone: '+91 94430 00011',
        role: 'admin',
        passwordHash,
      });
      saveStore(store);
    }
  }

  app.get('/api/auth/me', (req, res) => {
    const { payload } = extractAuthFromRequest(req);
    res.json({ authenticated: Boolean(payload?.role === 'admin') });
  });

  app.post('/api/auth/login', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
      return;
    }

    await ensurePrimaryAdmin();
    const identifier = asSafeString(req.body?.identifier || req.body?.email, 160);
    const password = asSafeString(req.body?.password, 200);
    if (!identifier || !password) {
      res.status(400).json({ error: 'Admin email/username and password are required.' });
      return;
    }

    const store = loadStore();
    const adminUser = findUserByIdentifier(store, identifier);
    if (
      !adminUser ||
      adminUser.role !== 'admin' ||
      !adminUser.isActive ||
      !(await verifyPassword(password, adminUser.passwordHash))
    ) {
      res.status(401).json({ error: 'Invalid admin username/email or password.' });
      return;
    }

    const token = signAuthToken({
      sub: adminUser.id,
      role: 'admin',
      email: adminUser.email,
      name: adminUser.name,
    });
    setAuthCookie(res, token);
    res.json({ authenticated: true, user: sanitizePublicUser(adminUser) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  // ---------------- PRODUCTS ----------------

  app.get('/api/products', (_req, res) => {
    const store = loadStore();
    res.json(store.products);
  });

  app.post('/api/products', requireAdmin, (req, res) => {
    try {
      const name = asSafeString(req.body?.name, 140);
      const collection = asSafeString(req.body?.collection, 40) as BedCollection;
      const woodSpecies = asSafeString(req.body?.woodSpecies, 100);
      const timberOrigin = asSafeString(req.body?.timberOrigin, 140);
      const joineryMethod = asSafeString(req.body?.joineryMethod, 140);
      const finishType = asSafeString(req.body?.finishType, 140);
      const leadTimeDays = asSafeNumber(req.body?.leadTimeDays, 8, 1, 90);
      const description = asSafeString(req.body?.description, 1000);
      const imageUrl = sanitizeUrl(req.body?.imageUrl);
      const rawVariants = Array.isArray(req.body?.variants) ? req.body.variants : [];

      if (!name || !woodSpecies || !imageUrl || rawVariants.length === 0) {
        res.status(400).json({ error: 'Name, wood species, valid image URL, and at least one variant are required.' });
        return;
      }

      const safeCollection = ALLOWED_COLLECTIONS.includes(collection) ? collection : 'Platform';
      const variants = rawVariants.map((v: Record<string, unknown>) => ({
        sku: asSafeString(v?.sku, 60) || 'TN-COT-01',
        sizeLabel: ALLOWED_SIZES.includes(v?.sizeLabel as BedSize)
          ? (v.sizeLabel as BedSize)
          : 'Queen',
        dimensionsIn: asSafeString(v?.dimensionsIn, 80) || '60" W × 78" L × 40" H',
        weightLbs: asSafeNumber(v?.weightLbs, 180, 20, 1000),
        priceCents: asSafeNumber(v?.priceCents, 5000000, 1000, 100000000),
        stockQuantity: asSafeNumber(v?.stockQuantity, 0, 0, 10000),
        reorderThreshold: asSafeNumber(v?.reorderThreshold, 3, 0, 500),
      }));

      const store = loadStore();
      const created = createProductRecord(store, {
        name,
        collection: safeCollection,
        woodSpecies,
        timberOrigin: timberOrigin || 'Tamil Nadu Timber Guild',
        joineryMethod: joineryMethod || 'Wedged mortise & tenon',
        finishType: finishType || 'Cold-pressed linseed & beeswax',
        leadTimeDays,
        description: description || `Solid ${woodSpecies} cot frame.`,
        imageUrl,
        specs: req.body?.specs,
        variants,
      });
      saveStore(store);
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create bed.' });
    }
  });

  app.delete('/api/products/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    const deleted = deleteProductRecord(store, asSafeString(req.params.id, 100));
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    saveStore(store);
    res.json({ ok: true });
  });

  // ---------------- INVENTORY & VARIANTS ----------------

  app.get('/api/inventory/movements', requireAdmin, (_req, res) => {
    const store = loadStore();
    res.json(store.movements.slice(0, 100));
  });

  app.post('/api/inventory/adjust', requireAdmin, (req, res) => {
    try {
      const variantId = asSafeString(req.body?.variantId, 100);
      if (!variantId) {
        res.status(400).json({ error: 'variantId is required.' });
        return;
      }
      const store = loadStore();
      const movement = adjustVariantStock(store, {
        variantId,
        delta: typeof req.body?.delta === 'number' ? req.body.delta : undefined,
        exactQuantity: typeof req.body?.exactQuantity === 'number' ? req.body.exactQuantity : undefined,
        reason: asSafeString(req.body?.reason, 160),
        referenceId: asSafeString(req.body?.referenceId, 80),
      });
      saveStore(store);
      res.json(movement);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Stock adjustment failed.' });
    }
  });

  app.patch('/api/variants/:id', requireAdmin, (req, res) => {
    try {
      const variantId = asSafeString(req.params.id, 100);
      const priceCents = asSafeNumber(req.body?.priceCents, 0, 100, 100000000);
      const reorderThreshold = asSafeNumber(req.body?.reorderThreshold, 3, 0, 500);
      const store = loadStore();
      updateVariantPricingRecord(store, variantId, priceCents, reorderThreshold);
      saveStore(store);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update variant.' });
    }
  });

  // ---------------- ORDERS ----------------

  app.get('/api/orders', (req: AuthenticatedRequest, res) => {
    const orderNumber = asSafeString(req.query?.orderNumber, 40);
    const store = loadStore();
    if (orderNumber) {
      const match = store.orders.filter(
        (o) => o.orderNumber.toUpperCase() === orderNumber.toUpperCase()
      );
      res.json(match);
      return;
    }
    // Full order list contains customer PII; require admin auth
    const { payload } = extractAuthFromRequest(req);
    if (!payload || payload.role !== 'admin') {
      res.status(401).json({ error: 'Admin authentication required to list all orders.' });
      return;
    }
    res.json(store.orders);
  });

  app.post('/api/orders', (req, res) => {
    try {
      const customerName = asSafeString(req.body?.customerName, 120);
      const customerEmail = asSafeString(req.body?.customerEmail, 160);
      const customerPhone = asSafeString(req.body?.customerPhone, 40);
      const shippingAddress = asSafeString(req.body?.shippingAddress, 300);
      const postalCode = asSafeString(req.body?.postalCode, 20);
      const paymentMethod = asSafeString(req.body?.paymentMethod, 40) as PaymentMethod;
      const notes = asSafeString(req.body?.notes, 500);
      const items = Array.isArray(req.body?.items) ? req.body.items : [];

      if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !postalCode) {
        res.status(400).json({ error: 'All customer and shipping fields are required.' });
        return;
      }
      if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
        res.status(400).json({ error: 'Unsupported payment method.' });
        return;
      }

      const store = loadStore();
      const order = placeOrderRecord(store, {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        postalCode,
        paymentMethod,
        notes,
        items: items.map((i: Record<string, unknown>) => ({
          variantId: asSafeString(i?.variantId, 100),
          quantity: asSafeNumber(i?.quantity, 1, 1, 50),
        })),
      });
      saveStore(store);
      res.status(201).json(order);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place order.' });
    }
  });

  app.patch('/api/orders/:id/status', requireAdmin, (req, res) => {
    try {
      const orderId = asSafeString(req.params.id, 100);
      const status = asSafeString(req.body?.status, 40) as OrderStatus;
      if (!ALLOWED_ORDER_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      const store = loadStore();
      const updated = updateOrderStatusRecord(store, orderId, status);
      saveStore(store);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update order.' });
    }
  });

  // ---------------- MULTI-ROLE USER AUTH & PROFILE ----------------

  app.post('/api/users/login', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
      return;
    }
    const identifier = asSafeString(req.body?.identifier || req.body?.email, 160);
    const password = asSafeString(req.body?.password, 200);
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email/username/phone and password are required.' });
      return;
    }
    const store = loadStore();
    const user = findUserByIdentifier(store, identifier);
    if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    const token = signAuthToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
    setAuthCookie(res, token);
    res.json({ user: sanitizePublicUser(user), token });
  });

  app.post('/api/users/register', async (req, res) => {
    const name = asSafeString(req.body?.name, 120);
    const email = asSafeString(req.body?.email, 160).toLowerCase();
    const phone = asSafeString(req.body?.phone, 40);
    const password = asSafeString(req.body?.password, 200);
    if (!name || !email || password.length < 6) {
      res.status(400).json({ error: 'Name, email, and password (min 6 chars) are required.' });
      return;
    }
    const store = loadStore();
    if (findUserByIdentifier(store, email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const passwordHash = await hashPassword(password);
    const user = upsertUserRecord(store, {
      name,
      email,
      phone,
      role: 'user',
      passwordHash,
    });
    saveStore(store);
    const token = signAuthToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
    setAuthCookie(res, token);
    res.status(201).json({ user: sanitizePublicUser(user), token });
  });

  app.get('/api/users/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const user = (store.users || []).find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json(sanitizePublicUser(user));
  });

  app.put('/api/users/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const user = (store.users || []).find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    if (req.body?.name) user.name = asSafeString(req.body.name, 120);
    if (typeof req.body?.phone === 'string') user.phone = asSafeString(req.body.phone, 40);
    if (typeof req.body?.address === 'string') user.address = asSafeString(req.body.address, 300);
    if (typeof req.body?.city === 'string') user.city = asSafeString(req.body.city, 80);
    if (typeof req.body?.state === 'string') user.state = asSafeString(req.body.state, 80);
    if (typeof req.body?.postalCode === 'string') user.postalCode = asSafeString(req.body.postalCode, 20);
    saveStore(store);
    res.json(sanitizePublicUser(user));
  });

  // ---------------- ADMIN: PRODUCTS, DEALERS, EMPLOYEES, ORDERS ----------------

  app.get('/api/admin/products', requireStaffOrAdmin, (_req, res) => {
    const store = loadStore();
    res.json(store.products);
  });

  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const store = loadStore();
    res.json((store.users || []).map(sanitizePublicUser));
  });

  app.post('/api/admin/users', requireAdmin, async (req, res) => {
    try {
      const role = asSafeString(req.body?.role, 20) as UserRole;
      if (!['admin', 'dealer', 'employee', 'user'].includes(role)) {
        res.status(400).json({ error: 'Invalid user role.' });
        return;
      }
      const name = asSafeString(req.body?.name, 120);
      const email = asSafeString(req.body?.email, 160).toLowerCase();
      const phone = asSafeString(req.body?.phone, 40);
      const password = asSafeString(req.body?.password, 200);
      if (!name || !email || password.length < 6) {
        res.status(400).json({ error: 'Name, email/username, and password (min 6 chars) are required.' });
        return;
      }
      const store = loadStore();
      const passwordHash = await hashPassword(password);
      const created = upsertUserRecord(store, {
        name,
        email,
        username: asSafeString(req.body?.username, 120) || email,
        phone,
        role,
        passwordHash,
        address: asSafeString(req.body?.address, 300),
        city: asSafeString(req.body?.city, 80),
        state: asSafeString(req.body?.state, 80),
        postalCode: asSafeString(req.body?.postalCode, 20),
        storeName: asSafeString(req.body?.storeName, 140),
        gstNumber: asSafeString(req.body?.gstNumber, 40),
        department: asSafeString(req.body?.department, 80),
        designation: asSafeString(req.body?.designation, 80),
        employeeCode: asSafeString(req.body?.employeeCode, 40),
      });
      saveStore(store);
      res.status(201).json(sanitizePublicUser(created));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create user.' });
    }
  });

  app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    if (!deleteUserRecord(store, asSafeString(req.params.id, 100))) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/staff/orders', requireStaffOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const store = loadStore();
      const customerName = asSafeString(req.body?.customerName, 120);
      const customerEmail = asSafeString(req.body?.customerEmail, 160).toLowerCase();
      const customerPhone = asSafeString(req.body?.customerPhone, 40);
      const customerPassword = asSafeString(req.body?.customerPassword, 200);
      const shippingAddress = asSafeString(req.body?.shippingAddress, 300);
      const postalCode = asSafeString(req.body?.postalCode, 20);
      const paymentMethod = asSafeString(req.body?.paymentMethod, 40) as PaymentMethod;

      if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !postalCode) {
        res.status(400).json({ error: 'Customer name, email, phone, address, and PIN code are required.' });
        return;
      }

      if (customerPassword) {
        const passwordHash = await hashPassword(customerPassword);
        upsertUserRecord(store, {
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          address: shippingAddress,
          postalCode,
          role: 'user',
          passwordHash,
        });
      }

      const actor = (store.users || []).find((u) => u.id === req.auth?.sub);
      const role = req.auth?.role || 'admin';
      const attribution =
        role === 'dealer' && actor
          ? {
            createdByRole: 'dealer' as UserRole,
            dealerId: actor.id,
            dealerName: actor.name,
            dealerStoreName: actor.storeName || actor.name,
            dealerPhone: actor.phone,
            dealerEmail: actor.email,
          }
          : role === 'employee' && actor
            ? {
              createdByRole: 'employee' as UserRole,
              employeeId: actor.id,
              employeeName: actor.name,
              employeeEmail: actor.email,
              employeePhone: actor.phone,
              employeeCode: actor.employeeCode,
            }
            : { createdByRole: 'admin' as UserRole };

      const order = createUnifiedOrderRecord(store, {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        postalCode,
        paymentMethod: ALLOWED_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'Cash on Delivery',
        status: ALLOWED_ORDER_STATUSES.includes(req.body?.status) ? req.body.status : 'Confirmed',
        notes: asSafeString(req.body?.notes, 500),
        discountCents: asSafeNumber(req.body?.discountCents, 0, 0, 100000000),
        advanceCents: asSafeNumber(req.body?.advanceCents, 0, 0, 100000000),
        isPaid: Boolean(req.body?.isPaid),
        items: Array.isArray(req.body?.items) ? req.body.items : [],
        customItems: Array.isArray(req.body?.customItems) ? req.body.customItems : [],
        attribution,
      });

      saveStore(store);
      res.status(201).json(order);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create order.' });
    }
  });

  app.put('/api/orders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const store = loadStore();
      const orderId = asSafeString(req.params.id, 100);
      const order = store.orders.find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (req.auth?.role === 'admin') {
        const updated = updateOrderAdminRecord(store, orderId, {
          status: ALLOWED_ORDER_STATUSES.includes(req.body?.status) ? req.body.status : undefined,
          advanceCents: typeof req.body?.advanceCents === 'number' ? req.body.advanceCents : undefined,
          courierPartner: typeof req.body?.courierPartner === 'string' ? req.body.courierPartner : undefined,
          trackingAwb: typeof req.body?.trackingAwb === 'string' ? req.body.trackingAwb : undefined,
          trackingUrl: typeof req.body?.trackingUrl === 'string' ? req.body.trackingUrl : undefined,
        });
        saveStore(store);
        res.json(updated);
        return;
      }
      // Customer self-cancellation
      if (
        req.body?.status === 'Cancelled' &&
        req.auth?.email?.toLowerCase() === order.customerEmail.toLowerCase() &&
        order.status !== 'Delivered'
      ) {
        order.status = 'Cancelled';
        saveStore(store);
        res.json(order);
        return;
      }
      res.status(403).json({ error: 'Forbidden.' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update order.' });
    }
  });

  app.delete('/api/orders/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    if (!deleteOrderRecord(store, asSafeString(req.params.id, 100))) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    saveStore(store);
    res.json({ ok: true });
  });

  app.get('/api/offers', (_req, res) => {
    const store = loadStore();
    res.json(store.offers || DEFAULT_OFFERS);
  });

  app.put('/api/offers', requireAdmin, (req, res) => {
    const store = loadStore();
    store.offers = {
      festiveBadgeText: asSafeString(req.body?.festiveBadgeText, 160) || DEFAULT_OFFERS.festiveBadgeText,
      couponCode: asSafeString(req.body?.couponCode, 40).toUpperCase(),
      discountPercent: asSafeNumber(req.body?.discountPercent, 0, 0, 80),
      heroHeadline: asSafeString(req.body?.heroHeadline, 200) || DEFAULT_OFFERS.heroHeadline,
      heroVideoUrl: sanitizeUrl(req.body?.heroVideoUrl),
      bannerActive: Boolean(req.body?.bannerActive),
    };
    saveStore(store);
    res.json(store.offers);
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Teak-In-Furnitures server running on http://0.0.0.0:${port}`);
  });
}

if (!process.env.VERCEL && process.env.VITEST_NO_LISTEN !== '1' && !process.argv.some((a) => a.includes('test'))) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
