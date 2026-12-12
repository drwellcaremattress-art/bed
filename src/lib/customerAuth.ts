import { supabase } from './supabase.ts';
import type { AppUser, Order, UserRole } from '../types/inventory.ts';

export type CustomerUser = AppUser;

interface StoredAccount extends AppUser {
  passwordHash: string;
  salt: string;
}

const ACCOUNTS_KEY = 'teak_in_customer_accounts_v2';
const SESSION_KEY = 'teak_in_customer_session_v2';
const CUSTOMER_ORDERS_KEY = 'teak_in_customer_orders_v1';

const isStaticMode = () =>
  !supabase && import.meta.env.VITE_STATIC_CATALOG === '1';

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function loadAccounts(): StoredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

export function getCurrentCustomer(): CustomerUser | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerUser;
    if (!parsed || !parsed.id || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistSessionUser(user: CustomerUser): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export async function registerCustomer(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<CustomerUser> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (!name || !email || input.password.length < 6) {
    throw new Error('Enter your name, a valid email, and a password of at least 6 characters.');
  }

  if (!isStaticMode() && !supabase) {
    const res = await fetch('/api/users/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ name, email, phone: input.phone || '', password: input.password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error || 'Registration failed.');
    const user = (data as { user: CustomerUser }).user;
    persistSessionUser(user);
    return user;
  }

  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: { data: { full_name: name, phone: input.phone || '', role: 'user' } },
    });
    if (error) throw new Error(error.message);
    const user: CustomerUser = {
      id: data.user?.id || `cust-${Date.now().toString(36)}`,
      name,
      email,
      phone: (input.phone || '').trim(),
      role: 'user',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    persistSessionUser(user);
    return user;
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === email)) {
    throw new Error('An account with this email already exists. Please sign in.');
  }
  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password, salt);
  const next: StoredAccount = {
    id: `cust-${Date.now().toString(36)}`,
    name,
    email,
    username: email,
    phone: (input.phone || '').trim(),
    role: 'user',
    address: '',
    postalCode: '',
    isActive: true,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };
  saveAccounts([next, ...accounts]);
  const { passwordHash: _ph, salt: _s, ...pub } = next;
  persistSessionUser(pub);
  return pub;
}

export async function loginCustomer(identifier: string, password: string): Promise<CustomerUser> {
  const needle = identifier.trim().toLowerCase();
  if (!isStaticMode() && !supabase) {
    const res = await fetch('/api/users/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ identifier: needle, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error || 'Invalid credentials.');
    const user = (data as { user: CustomerUser }).user;
    persistSessionUser(user);
    return user;
  }

  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: needle, password });
    if (error) throw new Error(error.message);
    const meta = (data.user?.user_metadata || {}) as Record<string, string>;
    const user: CustomerUser = {
      id: data.user?.id || `cust-${Date.now().toString(36)}`,
      name: meta.full_name || needle.split('@')[0],
      email: needle,
      phone: meta.phone || '',
      role: (meta.role as UserRole) || 'user',
      address: meta.address || '',
      postalCode: meta.postal_code || '',
      isActive: true,
      createdAt: data.user?.created_at || new Date().toISOString(),
    };
    persistSessionUser(user);
    return user;
  }

  const match = loadAccounts().find(
    (a) =>
      a.email.toLowerCase() === needle ||
      (a.username && a.username.toLowerCase() === needle) ||
      a.phone.replace(/\s+/g, '').toLowerCase() === needle.replace(/\s+/g, '')
  );
  if (!match || (await hashPassword(password, match.salt)) !== match.passwordHash) {
    throw new Error('Invalid email/username/phone or password.');
  }
  const { passwordHash: _ph, salt: _s, ...pub } = match;
  persistSessionUser(pub);
  return pub;
}

export async function resetCustomerPassword(emailInput: string, newPassword?: string): Promise<string> {
  const email = emailInput.trim().toLowerCase();
  if (supabase) {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw new Error(error.message);
    return 'Password reset link sent to your email.';
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Enter a new password of at least 6 characters.');
  }
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === email);
  if (idx === -1) throw new Error('No local account found with this email.');
  const salt = generateSalt();
  accounts[idx] = { ...accounts[idx], salt, passwordHash: await hashPassword(newPassword, salt) };
  saveAccounts(accounts);
  return 'Password updated. You can now sign in.';
}

export async function updateCustomerProfile(
  email: string,
  patch: Partial<Pick<CustomerUser, 'name' | 'phone' | 'address' | 'city' | 'state' | 'postalCode'>>
): Promise<CustomerUser | null> {
  if (!isStaticMode() && !supabase) {
    const res = await fetch('/api/users/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `Unable to save profile (${res.status}).`);
    }
    const updated = data as CustomerUser;
    persistSessionUser(updated);
    return updated;
  }
  const current = getCurrentCustomer();
  if (current && current.email.toLowerCase() === email.toLowerCase()) {
    const updated = { ...current, ...patch };
    persistSessionUser(updated);
    return updated;
  }
  return null;
}

export function logoutCustomer(): void {
  if (supabase) void supabase.auth.signOut();
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getCustomerOrders(email: string): Order[] {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Order[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((o) => o.customerEmail.toLowerCase() === email.toLowerCase());
  } catch {
    return [];
  }
}

export function saveCustomerOrder(order: Order): void {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_ORDERS_KEY);
    const existing = raw ? (JSON.parse(raw) as Order[]) : [];
    const list = Array.isArray(existing) ? existing : [];
    const filtered = list.filter((o) => o.id !== order.id);
    window.localStorage.setItem(CUSTOMER_ORDERS_KEY, JSON.stringify([order, ...filtered]));
  } catch {
    // ignore
  }
}
