import nodemailer from 'nodemailer';

export const DEFAULT_CONTACT_RECIPIENT = 'support@drwellmattress.com';

export interface ContactMailPayload {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  createdAt: string;
}

export interface ContactMailResult {
  configured: boolean;
  sent: boolean;
  recipient: string;
  provider?: 'smtp' | 'resend';
  error?: string;
}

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

  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  if (smtpHost) {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const fromAddress = (process.env.SMTP_FROM || smtpUser || recipient).trim();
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
        to: recipient,
        replyTo: `"${enquiry.name.replace(/"/g, '')}" <${enquiry.email}>`,
        subject,
        text: textBody,
        html: htmlBody,
      });
      return { configured: true, sent: true, recipient, provider: 'smtp' };
    } catch (err) {
      return {
        configured: true,
        sent: false,
        recipient,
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
          to: [recipient],
          reply_to: enquiry.email,
          subject,
          text: textBody,
          html: htmlBody,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || `Resend returned ${res.status}`);
      }
      return { configured: true, sent: true, recipient, provider: 'resend' };
    } catch (err) {
      return {
        configured: true,
        sent: false,
        recipient,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend delivery failed.',
      };
    }
  }

  return { configured: false, sent: false, recipient };
}
