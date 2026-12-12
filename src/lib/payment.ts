import type { PaymentMethod, PlaceOrderPayload } from '../types/inventory.ts';

export interface RazorpayResult {
  paid: boolean;
  paymentId?: string;
  razorpayPayment?: PlaceOrderPayload['razorpayPayment'];
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: string, cb: (resp: { error?: { description?: string; reason?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

export function isRazorpayConfigured(): boolean {
  return Boolean((import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim());
}

/** Normalize Indian phone numbers (+91 / 0-prefixed / spaced) for Razorpay prefill. */
export function normalizeRazorpayContact(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return phone.trim();
}

async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Unexpected payment response type (${res.status}).`);
  }
  return (await res.json().catch(() => ({}))) as T & { error?: string };
}

async function resolveRazorpaySetup(params: {
  amountCents: number;
  customerEmail: string;
  couponCode?: string;
  items?: PlaceOrderPayload['items'];
  mattressItems?: PlaceOrderPayload['mattressItems'];
}): Promise<{
  keyId: string;
  orderId: string;
  amountCents: number;
  orderToken: string;
}> {
  const cfgRes = await fetch('/api/payments/razorpay/config', {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!cfgRes.ok) {
    throw new Error('Unable to reach payment gateway configuration. Please retry or use Cash on Delivery.');
  }
  const cfg = await parseJsonSafe<{
    configured?: boolean;
    keyId?: string;
    serverOrdersEnabled?: boolean;
  }>(cfgRes);

  const keyId = (cfg.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
  if (!cfg.configured || !keyId || !cfg.serverOrdersEnabled) {
    throw new Error('Online Card/UPI checkout is currently unavailable. Please choose Cash on Delivery or call +91 93429 22044.');
  }

  const ordRes = await fetch('/api/payments/razorpay/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({
      amountCents: params.amountCents,
      customerEmail: params.customerEmail,
      ...(params.couponCode ? { couponCode: params.couponCode } : {}),
      ...(params.items && params.items.length > 0 ? { items: params.items } : {}),
      ...(params.mattressItems && params.mattressItems.length > 0
        ? { mattressItems: params.mattressItems }
        : {}),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const ordData = await parseJsonSafe<{
    orderId?: string;
    amount?: number;
    keyId?: string;
    orderToken?: string;
  }>(ordRes);
  if (!ordRes.ok || !ordData.orderId || !ordData.orderToken) {
    throw new Error(ordData.error || 'Failed to create Razorpay payment order.');
  }
  return {
    keyId: ordData.keyId || keyId,
    orderId: ordData.orderId,
    amountCents: ordData.amount ?? params.amountCents,
    orderToken: ordData.orderToken,
  };
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!ok) script.remove();
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), 12000);
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  });
}

export async function openRazorpayCheckout(params: {
  amountCents: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  paymentMethod?: PaymentMethod;
  couponCode?: string;
  items?: PlaceOrderPayload['items'];
  mattressItems?: PlaceOrderPayload['mattressItems'];
}): Promise<RazorpayResult> {
  const setup = await resolveRazorpaySetup({
    amountCents: params.amountCents,
    customerEmail: params.customerEmail,
    couponCode: params.couponCode,
    items: params.items,
    mattressItems: params.mattressItems,
  });

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Unable to load Razorpay checkout. Please try Cash on Delivery or retry.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let lastFailureReason = '';
    const rzp = new window.Razorpay!({
      key: setup.keyId,
      amount: setup.amountCents,
      currency: 'INR',
      order_id: setup.orderId,
      name: 'Teak-In-Furnitures',
      description: params.description,
      prefill: {
        name: params.customerName.trim(),
        email: params.customerEmail.trim(),
        contact: normalizeRazorpayContact(params.customerPhone),
        ...(params.paymentMethod === 'UPI'
          ? { method: 'upi' }
          : params.paymentMethod === 'Card'
            ? { method: 'card' }
            : {}),
      },
      theme: { color: '#143326' },
      handler: async (response: {
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      }) => {
        if (settled) return;
        try {
          if (
            !response.razorpay_order_id ||
            !response.razorpay_signature ||
            !response.razorpay_payment_id
          ) {
            throw new Error('Incomplete Razorpay payment response.');
          }
          const vRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            body: JSON.stringify(response),
            signal: AbortSignal.timeout(15000),
          });
          const vData = await parseJsonSafe<{ verified?: boolean }>(vRes);
          if (!vRes.ok || !vData.verified) {
            throw new Error(vData.error || 'Payment signature verification failed.');
          }
          settled = true;
          resolve({
            paid: true,
            paymentId: response.razorpay_payment_id,
            razorpayPayment: {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderToken: setup.orderToken,
            },
          });
        } catch (err) {
          settled = true;
          reject(err instanceof Error ? err : new Error('Payment verification failed.'));
        }
      },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (settled) return;
          settled = true;
          reject(
            new Error(lastFailureReason || 'Payment cancelled before completion.')
          );
        },
      },
    });

    rzp.on?.('payment.failed', (resp) => {
      const desc = resp?.error?.description || resp?.error?.reason;
      if (desc) lastFailureReason = `Payment failed: ${desc}`;
    });

    rzp.open();
  });
}

/** Run Razorpay checkout for online payment methods (Card / UPI) and return verified proof + note. */
export async function collectRazorpayCheckout(
  paymentMethod: PaymentMethod,
  baseNotes: string,
  params: {
    amountCents: number;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    description: string;
    couponCode?: string;
    items?: PlaceOrderPayload['items'];
    mattressItems?: PlaceOrderPayload['mattressItems'];
  }
): Promise<{ notes: string; razorpayPayment?: PlaceOrderPayload['razorpayPayment'] }> {
  const cleanNote = baseNotes.trim();
  if (paymentMethod !== 'Card' && paymentMethod !== 'UPI') {
    return { notes: cleanNote };
  }
  const pay = await openRazorpayCheckout({ ...params, paymentMethod });
  const notes = pay.paymentId
    ? cleanNote
      ? `${cleanNote} · Razorpay ID: ${pay.paymentId}`
      : `Razorpay ID: ${pay.paymentId}`
    : cleanNote;
  return {
    notes,
    razorpayPayment: pay.razorpayPayment,
  };
}
