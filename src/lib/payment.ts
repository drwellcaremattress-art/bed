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

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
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
  const key = (import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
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
      name: 'Teak-In-Furnitures',
      description: params.description,
      prefill: {
        name: params.customerName,
        email: params.customerEmail,
        contact: params.customerPhone,
      },
      theme: { color: '#143326' },
      handler: (response: { razorpay_payment_id?: string }) => {
        resolve({ paid: true, paymentId: response.razorpay_payment_id });
      },
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled before completion.')),
      },
    });
    rzp.open();
  });
}
