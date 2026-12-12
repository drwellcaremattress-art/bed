import type { PaymentMethod } from '../types/inventory.ts';

export interface RazorpayResult {
  paid: boolean;
  paymentId?: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function isRazorpayConfigured(): boolean {
  return Boolean((import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim());
}

async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Unexpected payment response type (${res.status}).`);
  }
  return (await res.json().catch(() => ({}))) as T & { error?: string };
}

async function resolveRazorpaySetup(amountCents: number): Promise<{
  keyId: string;
  orderId?: string;
}> {
  let keyId = (import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
  let serverOrdersEnabled = false;
  try {
    const cfgRes = await fetch('/api/payments/razorpay/config', {
      signal: AbortSignal.timeout(8000),
    });
    if (cfgRes.ok) {
      const cfg = await parseJsonSafe<{
        configured?: boolean;
        keyId?: string;
        serverOrdersEnabled?: boolean;
      }>(cfgRes);
      if (cfg.keyId) keyId = cfg.keyId;
      serverOrdersEnabled = Boolean(cfg.serverOrdersEnabled);
    }
  } catch {
    /* fallback to client env key if static */
  }
  if (!keyId) return { keyId: '' };

  if (serverOrdersEnabled) {
    const ordRes = await fetch('/api/payments/razorpay/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountCents }),
      signal: AbortSignal.timeout(15000),
    });
    const ordData = await parseJsonSafe<{ orderId?: string }>(ordRes);
    if (!ordRes.ok || !ordData.orderId) {
      throw new Error(ordData.error || 'Failed to create Razorpay payment order.');
    }
    return { keyId, orderId: ordData.orderId };
  }

  return { keyId };
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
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
}): Promise<RazorpayResult> {
  const { keyId: key, orderId } = await resolveRazorpaySetup(params.amountCents);
  if (!key) return { paid: false };

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Unable to load Razorpay checkout. Please try Cash on Delivery or retry.');
  }

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key,
      amount: params.amountCents,
      currency: 'INR',
      ...(orderId ? { order_id: orderId } : {}),
      name: 'Teak-In-Furnitures',
      description: params.description,
      prefill: {
        name: params.customerName,
        email: params.customerEmail,
        contact: params.customerPhone,
      },
      theme: { color: '#143326' },
      handler: async (response: {
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      }) => {
        try {
          if (orderId && response.razorpay_order_id && response.razorpay_signature && response.razorpay_payment_id) {
            const vRes = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
              signal: AbortSignal.timeout(15000),
            });
            const vData = await parseJsonSafe<{ verified?: boolean }>(vRes);
            if (!vRes.ok || !vData.verified) {
              reject(new Error(vData.error || 'Payment verification failed.'));
              return;
            }
          }
          resolve({ paid: true, paymentId: response.razorpay_payment_id });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Payment verification failed.'));
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled before completion.')),
      },
    });
    rzp.open();
  });
}

/** Run Razorpay checkout for online payment methods (Card / UPI) and append payment ref to notes. */
export async function collectRazorpayPaymentNote(
  paymentMethod: PaymentMethod,
  baseNotes: string,
  params: {
    amountCents: number;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    description: string;
  }
): Promise<string> {
  const cleanNote = baseNotes.trim();
  if (paymentMethod !== 'Card' && paymentMethod !== 'UPI') return cleanNote;
  const pay = await openRazorpayCheckout(params);
  if (!pay.paymentId) return cleanNote;
  return cleanNote ? `${cleanNote} · Razorpay ID: ${pay.paymentId}` : `Razorpay ID: ${pay.paymentId}`;
}
