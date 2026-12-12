import nodemailer from 'nodemailer';
import type { Order } from '../src/types/inventory.ts';

export const DEFAULT_CONTACT_RECIPIENT = 'support@drwellmattress.com';

export interface ContactMailPayload {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  createdAt: string;
}

export interface MailDeliveryResult {
  configured: boolean;
  sent: boolean;
  recipient: string;
  provider?: 'smtp' | 'resend';
  error?: string;
}

export type ContactMailResult = MailDeliveryResult;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getContactRecipient(): string {
  return (process.env.CONTACT_RECIPIENT_EMAIL || '').trim() || DEFAULT_CONTACT_RECIPIENT;
}

async function deliverEmail(params: {
  to: string;
  bcc?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): Promise<MailDeliveryResult> {
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();

  if (smtpHost) {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const fromAddress = (process.env.SMTP_FROM || smtpUser || getContactRecipient()).trim();
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        ...(smtpUser && smtpPass ? { auth: { user: smtpUser, pass: smtpPass } } : {}),
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
        ...(process.env.SMTP_IGNORE_TLS === '1' ? { ignoreTLS: true } : {}),
      });
      await transporter.sendMail({
        from: fromAddress.includes('<') ? fromAddress : `"Teak-In-Furnitures" <${fromAddress}>`,
        to: params.to,
        ...(params.bcc && params.bcc.toLowerCase() !== params.to.toLowerCase()
          ? { bcc: params.bcc }
          : {}),
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      return { configured: true, sent: true, recipient: params.to, provider: 'smtp' };
    } catch (err) {
      return {
        configured: true,
        sent: false,
        recipient: params.to,
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP delivery failed.',
      };
    }
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const fromAddress =
      (process.env.RESEND_FROM || 'Teak-In-Furnitures <onboarding@resend.dev>').trim();
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          ...(params.bcc && params.bcc.toLowerCase() !== params.to.toLowerCase()
            ? { bcc: [params.bcc] }
            : {}),
          ...(params.replyTo ? { reply_to: params.replyTo } : {}),
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || `Resend returned ${res.status}`);
      }
      return { configured: true, sent: true, recipient: params.to, provider: 'resend' };
    } catch (err) {
      return {
        configured: true,
        sent: false,
        recipient: params.to,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend delivery failed.',
      };
    }
  }

  return { configured: false, sent: false, recipient: params.to };
}

/** Sends a Contact Page enquiry to support@drwellmattress.com via configured SMTP or Resend API. */
export async function sendContactEnquiryEmail(
  enquiry: ContactMailPayload
): Promise<ContactMailResult> {
  const recipient = getContactRecipient();
  const subject = `[Teak-In-Furnitures Enquiry ${enquiry.id}] From ${enquiry.name}`;
  const textBody = [
    `Reference: ${enquiry.id}`,
    `Submitted At: ${enquiry.createdAt}`,
    `Name: ${enquiry.name}`,
    `Email: ${enquiry.email}`,
    `Phone: ${enquiry.phone || 'Not provided'}`,
    '',
    'Message:',
    enquiry.message,
  ].join('\n');

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #E2CFA8;border-radius:12px;background:#FAF6EE;color:#18181B;">
      <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#EA580C;font-weight:700;">Teak-In-Furnitures · Website Enquiry</p>
      <h2 style="margin:0 0 16px;color:#143326;">New Customer Enquiry (${escapeHtml(enquiry.id)})</h2>
      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border-radius:8px;overflow:hidden;">
        <tr><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #F1ECE2;width:120px;">Name</td><td style="padding:10px 14px;border-bottom:1px solid #F1ECE2;">${escapeHtml(enquiry.name)}</td></tr>
        <tr><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #F1ECE2;">Email</td><td style="padding:10px 14px;border-bottom:1px solid #F1ECE2;"><a href="mailto:${escapeHtml(enquiry.email)}">${escapeHtml(enquiry.email)}</a></td></tr>
        <tr><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #F1ECE2;">Phone</td><td style="padding:10px 14px;border-bottom:1px solid #F1ECE2;">${escapeHtml(enquiry.phone || 'Not provided')}</td></tr>
        <tr><td style="padding:10px 14px;font-weight:600;vertical-align:top;">Message</td><td style="padding:10px 14px;white-space:pre-wrap;">${escapeHtml(enquiry.message)}</td></tr>
      </table>
    </div>
  `;

  return deliverEmail({
    to: recipient,
    replyTo: `"${enquiry.name.replace(/"/g, '')}" <${enquiry.email}>`,
    subject,
    text: textBody,
    html: htmlBody,
  });
}

function formatInr(cents: number): string {
  return `₹${Math.round(cents / 100).toLocaleString('en-IN')}`;
}

/** Sends customer order confirmation + BCCs support inbox when mail relay is configured. */
export async function sendOrderConfirmationEmail(order: Order): Promise<MailDeliveryResult> {
  const customerEmail = (order.customerEmail || '').trim();
  if (!customerEmail) {
    return { configured: false, sent: false, recipient: '' };
  }
  const supportEmail = getContactRecipient();
  const itemLines = order.items
    .map(
      (i) =>
        `• ${i.productName} (${i.sizeLabel}${i.specsLabel ? ` · ${i.specsLabel}` : ''}) × ${i.quantity} — ${formatInr(i.unitPriceCents * i.quantity)}`
    )
    .join('\n');

  const textBody = [
    `Thank you for your order with Teak-In-Furnitures!`,
    `Order Number: ${order.orderNumber}`,
    `Status: ${order.status}`,
    `Payment: ${order.paymentMethod}${order.isPaid ? ' (Paid)' : ''}${order.razorpayPaymentId ? ` · Ref: ${order.razorpayPaymentId}` : ''}`,
    '',
    'Items:',
    itemLines,
    '',
    `Subtotal: ${formatInr(order.subtotalCents)}`,
    ...(order.discountCents ? [`Discount (${order.couponCode || 'Coupon'}): -${formatInr(order.discountCents)}`] : []),
    `Delivery: ${order.deliveryCents === 0 ? 'Complimentary' : formatInr(order.deliveryCents)}`,
    `Total: ${formatInr(order.totalCents)}`,
    '',
    `Shipping to: ${order.customerName}, ${order.shippingAddress} - ${order.postalCode} (${order.customerPhone})`,
    `For assistance contact ${supportEmail} or 09342922044.`,
  ].join('\n');

  const itemRowsHtml = order.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #F1ECE2;">${escapeHtml(i.productName)} (${escapeHtml(i.sizeLabel)})</td><td style="padding:8px 12px;border-bottom:1px solid #F1ECE2;text-align:center;">${i.quantity}</td><td style="padding:8px 12px;border-bottom:1px solid #F1ECE2;text-align:right;">${escapeHtml(formatInr(i.unitPriceCents * i.quantity))}</td></tr>`
    )
    .join('');

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #E2CFA8;border-radius:12px;background:#FAF6EE;color:#18181B;">
      <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#EA580C;font-weight:700;">Teak-In-Furnitures · Order Confirmation</p>
      <h2 style="margin:0 0 12px;color:#143326;">Order ${escapeHtml(order.orderNumber)} Confirmed</h2>
      <p style="font-size:13px;color:#57534E;margin:0 0 16px;">Hi ${escapeHtml(order.customerName)}, your order is confirmed. Payment: <strong>${escapeHtml(order.paymentMethod)}${order.isPaid ? ' (Paid)' : ''}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border-radius:8px;overflow:hidden;font-size:13px;">
        <thead><tr style="background:#F3ECE1;text-align:left;"><th style="padding:8px 12px;">Item</th><th style="padding:8px 12px;text-align:center;">Qty</th><th style="padding:8px 12px;text-align:right;">Amount</th></tr></thead>
        <tbody>${itemRowsHtml}</tbody>
      </table>
      <p style="margin:14px 0 4px;font-size:14px;font-weight:700;color:#143326;text-align:right;">Total: ${escapeHtml(formatInr(order.totalCents))}</p>
      <p style="margin:12px 0 0;font-size:12px;color:#57534E;">Delivery Address: ${escapeHtml(order.shippingAddress)} - ${escapeHtml(order.postalCode)}</p>
    </div>
  `;

  return deliverEmail({
    to: customerEmail,
    bcc: supportEmail,
    replyTo: supportEmail,
    subject: `Order ${order.orderNumber} Confirmed — Teak-In-Furnitures`,
    text: textBody,
    html: htmlBody,
  });
}
