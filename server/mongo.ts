import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { Binary, MongoClient, type Db } from 'mongodb';
import { SEED_MOVEMENTS, SEED_ORDERS, SEED_PRODUCTS } from '../src/data/seedCatalog.ts';
import { LOCAL_MATTRESS_CATALOG, normalizeLegacyMattressDim } from '../src/lib/mattresses.ts';
import type { MattressProduct, SiteOffersConfig } from '../src/types/inventory.ts';
import { DEFAULT_OFFERS, loadStore, saveStore, type StoreData } from './store.ts';

export type StoreCollectionKey =
  | 'products'
  | 'orders'
  | 'movements'
  | 'users'
  | 'offers'
  | 'mattresses'
  | 'enquiries';

const ALL_COLLECTIONS: StoreCollectionKey[] = [
  'products',
  'orders',
  'movements',
  'users',
  'offers',
  'mattresses',
  'enquiries',
];

let cachedClientPromise: Promise<MongoClient> | null = null;
let cachedUri = '';
let seedChecked = false;
let indexesEnsured = false;
let storeMutationQueue: Promise<void> = Promise.resolve();

/** Serialize load-modify-save operations in this process to prevent lost updates. */
export async function withStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = storeMutationQueue;
  let release!: () => void;
  storeMutationQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
  }
}

export function isMongoEnabled(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim()) && !process.env.STORE_PATH;
}

export async function getMongoDb(): Promise<Db> {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured.');
  }

  // Windows Node c-ares resolver can return querySrv ECONNREFUSED on mongodb+srv:// with router DNS
  if (process.platform === 'win32' && uri.startsWith('mongodb+srv://')) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  if (!cachedClientPromise || cachedUri !== uri) {
    cachedUri = uri;
    seedChecked = false;
    indexesEnsured = false;
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    cachedClientPromise = client.connect().catch((err) => {
      cachedClientPromise = null;
      throw err;
    });
  }

  const client = await cachedClientPromise;
  const dbName = (process.env.MONGODB_DB_NAME || 'teak_in_furnitures').trim() || 'teak_in_furnitures';
  const db = client.db(dbName);

  if (!indexesEnsured) {
    indexesEnsured = true;
    await Promise.all([
      db.collection('products').createIndex({ id: 1 }, { unique: true }),
      db.collection('orders').createIndex({ id: 1 }, { unique: true }),
      db.collection('orders').createIndex({ orderNumber: 1 }),
      db.collection('orders').createIndex({ customerEmail: 1 }),
      db.collection('stock_movements').createIndex({ id: 1 }, { unique: true }),
      db.collection('users').createIndex({ id: 1 }, { unique: true }),
      db.collection('users').createIndex({ email: 1 }),
      db.collection('mattresses').createIndex({ slug: 1 }, { unique: true }),
      db.collection('enquiries').createIndex({ id: 1 }, { unique: true }),
    ]).catch(() => {
      indexesEnsured = false;
    });
  }

  return db;
}

async function ensureInitialSeed(db: Db): Promise<void> {
  if (seedChecked) return;
  const [seedFlag, prodCount, orderCount, userCount] = await Promise.all([
    db.collection('settings').findOne({ _id: 'seed_done' } as Record<string, unknown>),
    db.collection('products').estimatedDocumentCount(),
    db.collection('orders').estimatedDocumentCount(),
    db.collection('users').estimatedDocumentCount(),
  ]);

  if (!seedFlag && prodCount === 0 && orderCount === 0 && userCount === 0) {
    const bundledPath = path.resolve(process.cwd(), 'data', 'store.json');
    const initial: StoreData = fs.existsSync(bundledPath)
      ? loadStore(bundledPath)
      : {
          products: structuredClone(SEED_PRODUCTS),
          orders: structuredClone(SEED_ORDERS),
          movements: structuredClone(SEED_MOVEMENTS),
          users: [],
          offers: { ...DEFAULT_OFFERS },
        };
    await syncStoreCollections(db, initial, ALL_COLLECTIONS);
  }
  await db.collection('settings').replaceOne(
    { _id: 'seed_done' } as Record<string, unknown>,
    { seededAt: new Date().toISOString() },
    { upsert: true }
  );
  seedChecked = true;
}

async function syncKeyCollection<T extends object>(
  db: Db,
  collectionName: string,
  keyField: string,
  docs: T[]
): Promise<void> {
  const col = db.collection(collectionName);
  const cleanDocs = docs.map((d) => {
    const copy = { ...d } as Record<string, unknown>;
    delete copy._id;
    return copy;
  });

  if (cleanDocs.length === 0) {
    await col.deleteMany({});
    return;
  }

  const keys = cleanDocs.map((d) => String(d[keyField]));
  await col.deleteMany({ [keyField]: { $nin: keys } });
  await col.bulkWrite(
    cleanDocs.map((doc) => ({
      replaceOne: {
        filter: { [keyField]: doc[keyField] },
        replacement: doc,
        upsert: true,
      },
    })),
    { ordered: false }
  );
}

async function syncStoreCollections(
  db: Db,
  data: StoreData,
  collections: StoreCollectionKey[]
): Promise<void> {
  const tasks: Array<Promise<unknown>> = [];
  if (collections.includes('products')) {
    tasks.push(syncKeyCollection(db, 'products', 'id', data.products));
  }
  if (collections.includes('orders')) {
    tasks.push(syncKeyCollection(db, 'orders', 'id', data.orders));
  }
  if (collections.includes('movements')) {
    tasks.push(syncKeyCollection(db, 'stock_movements', 'id', data.movements));
  }
  if (collections.includes('users')) {
    tasks.push(syncKeyCollection(db, 'users', 'id', data.users || []));
  }
  if (collections.includes('mattresses')) {
    tasks.push(
      syncKeyCollection(db, 'mattresses', 'slug', data.mattresses || []),
      db.collection('settings').replaceOne(
        { _id: 'mattresses_seed_done' } as Record<string, unknown>,
        { seededAt: new Date().toISOString() },
        { upsert: true }
      )
    );
  }
  if (collections.includes('offers') && data.offers) {
    tasks.push(
      db.collection('settings').replaceOne(
        { _id: 'offers' } as Record<string, unknown>,
        { ...data.offers },
        { upsert: true }
      )
    );
  }
  if (collections.includes('enquiries')) {
    tasks.push(syncKeyCollection(db, 'enquiries', 'id', data.enquiries || []));
  }
  await Promise.all(tasks);
}

export async function loadMattressesAsync(): Promise<MattressProduct[]> {
  if (!isMongoEnabled()) {
    return loadStore().mattresses ?? structuredClone(LOCAL_MATTRESS_CATALOG);
  }
  const db = await getMongoDb();
  const [seedFlag, count] = await Promise.all([
    db.collection('settings').findOne({ _id: 'mattresses_seed_done' } as Record<string, unknown>),
    db.collection('mattresses').estimatedDocumentCount(),
  ]);
  if (!seedFlag && count === 0) {
    const initial = structuredClone(LOCAL_MATTRESS_CATALOG);
    await syncKeyCollection(db, 'mattresses', 'slug', initial);
    await db.collection('settings').replaceOne(
      { _id: 'mattresses_seed_done' } as Record<string, unknown>,
      { seededAt: new Date().toISOString() },
      { upsert: true }
    );
  }
  const docs = (await db
    .collection('mattresses')
    .find({}, { projection: { _id: 0 } })
    .toArray()) as unknown as MattressProduct[];
  const legacyChanged: MattressProduct[] = [];
  for (const m of docs) {
    let touched = false;
    m.variants = (m.variants || []).map((v) => {
      const nextDim = normalizeLegacyMattressDim(v.size, v.dimensions);
      if (nextDim !== v.dimensions) touched = true;
      return { ...v, dimensions: nextDim };
    });
    if (touched) legacyChanged.push(m);
  }
  if (legacyChanged.length > 0) {
    await syncKeyCollection(db, 'mattresses', 'slug', docs);
  }
  return docs;
}

export async function loadProductsAsync(): Promise<StoreData['products']> {
  if (!isMongoEnabled()) {
    return loadStore().products;
  }
  const db = await getMongoDb();
  await ensureInitialSeed(db);
  const products = await db
    .collection('products')
    .find({}, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
  return products as unknown as StoreData['products'];
}

export async function loadStoreAsync(): Promise<StoreData> {
  if (!isMongoEnabled()) {
    return loadStore();
  }
  const db = await getMongoDb();
  await ensureInitialSeed(db);

  const [products, orders, movements, users, offersDoc, mattresses, enquiries] = await Promise.all([
    db.collection('products').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
    db.collection('orders').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
    db.collection('stock_movements').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
    db.collection('users').find({}, { projection: { _id: 0 } }).toArray(),
    db.collection('settings').findOne({ _id: 'offers' } as Record<string, unknown>, { projection: { _id: 0 } }),
    loadMattressesAsync(),
    db.collection('enquiries').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
  ]);

  return {
    products: products as unknown as StoreData['products'],
    orders: orders as unknown as StoreData['orders'],
    movements: movements as unknown as StoreData['movements'],
    users: users as unknown as StoreData['users'],
    offers: offersDoc ? { ...DEFAULT_OFFERS, ...(offersDoc as unknown as SiteOffersConfig) } : { ...DEFAULT_OFFERS },
    mattresses,
    enquiries: enquiries as unknown as StoreData['enquiries'],
  };
}

export async function saveStoreAsync(
  data: StoreData,
  collections: StoreCollectionKey[] = ALL_COLLECTIONS
): Promise<void> {
  if (!isMongoEnabled()) {
    saveStore(data);
    return;
  }
  const db = await getMongoDb();
  await syncStoreCollections(db, data, collections);
}

export async function saveMediaInMongo(
  filename: string,
  mimeType: string,
  buffer: Buffer
): Promise<void> {
  const db = await getMongoDb();
  await db.collection<{ _id: string }>('media').replaceOne(
    { _id: filename },
    {
      _id: filename,
      filename,
      mimeType,
      data: new Binary(buffer),
      sizeBytes: buffer.length,
      createdAt: new Date().toISOString(),
    },
    { upsert: true }
  );
}

export async function readMediaFromMongo(
  filename: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isMongoEnabled()) return null;
  const db = await getMongoDb();
  const doc = await db.collection<{ _id: string; mimeType?: string; data?: Binary | Buffer }>('media').findOne({
    _id: filename,
  });
  if (!doc || !doc.data) return null;
  const raw = doc.data instanceof Binary ? Buffer.from(doc.data.buffer) : Buffer.from(doc.data);
  return {
    buffer: raw,
    mimeType: doc.mimeType || 'application/octet-stream',
  };
}
