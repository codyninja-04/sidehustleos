import { Resend } from 'resend';
import type { FreelancerProfile, Invoice, Proposal } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { billingName } from '@/lib/session';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM = process.env.RESEND_FROM_EMAIL || 'SideHustleOS <onboarding@resend.dev>';

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
}

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function shell(body: string, footer: string): string {
  return `<div style="font-family:Inter,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#111827;padding:8px">
    ${body}
    <p style="font-size:12px;color:#9CA3AF;margin-top:32px;border-top:1px solid #E5E7EB;padding-top:12px">
      ${footer}
    </p>
  </div>`;
}

function button(href: string, label: string): string {
  return `<p style="margin:26px 0">
    <a href="${href}" style="background:#059669;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;display:inline-block">${label}</a>
  </p>`;
}

/**
 * Send an invoice to the client. Returns false when Resend is not configured
 * so the caller can still move the invoice to sent during development, rather
 * than leaving it stuck in draft on a local machine with no API key.
 */
export async function sendInvoiceEmail(
  invoice: Invoice,
  profile: FreelancerProfile
): Promise<boolean> {
  if (!invoice.client_email) return false;
  const link = `${appUrl()}/invoice/${invoice.public_token}`;
  const from = billingName(profile);

  if (!resend) {
    console.warn('RESEND_API_KEY not set, skipping invoice email');
    return false;
  }

  const body = `
    <h1 style="font-size:20px;margin:0 0 16px">Invoice ${escape(invoice.invoice_number)}</h1>
    <p style="font-size:14px;line-height:1.6">Hi ${escape(invoice.client_name)},</p>
    <p style="font-size:14px;line-height:1.6">Here is the invoice from ${escape(from)}${
      invoice.project?.name ? ` for ${escape(invoice.project.name)}` : ''
    }.</p>
    <p style="font-size:26px;font-weight:700;margin:18px 0 4px">${formatMoney(
      invoice.total,
      invoice.currency
    )}</p>
    <p style="font-size:13px;color:#6B7280;margin:0">Due ${formatDate(invoice.due_date)}</p>
    ${button(link, 'View invoice and pay')}
    <p style="font-size:13px;line-height:1.6;color:#6B7280">The link has a PayNow QR code, so you can scan and pay straight from your banking app. Please quote ${escape(
      invoice.invoice_number
    )} as the reference.</p>`;

  await resend.emails.send({
    from: FROM,
    to: invoice.client_email,
    replyTo: profile.email,
    subject: `Invoice ${invoice.invoice_number} from ${from}`,
    html: shell(body, `Sent by ${escape(from)} with SideHustleOS`),
  });
  return true;
}

/** Claude drafted chase email. Subject and body come from the chaser. */
export async function sendChaseEmail(params: {
  to: string;
  replyTo: string;
  subject: string;
  body: string;
  invoice: Invoice;
  fromName: string;
}): Promise<boolean> {
  if (!resend) {
    console.warn('RESEND_API_KEY not set, skipping chase email');
    return false;
  }

  const link = `${appUrl()}/invoice/${params.invoice.public_token}`;
  const paragraphs = params.body
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="font-size:14px;line-height:1.6;white-space:pre-line">${escape(p.trim())}</p>`
    )
    .join('');

  await resend.emails.send({
    from: FROM,
    to: params.to,
    replyTo: params.replyTo,
    subject: params.subject,
    html: shell(
      `${paragraphs}${button(link, `View invoice ${escape(params.invoice.invoice_number)}`)}`,
      `Sent by ${escape(params.fromName)} with SideHustleOS`
    ),
  });
  return true;
}

/** Send a proposal link to the client. */
export async function sendProposalEmail(
  proposal: Proposal,
  profile: FreelancerProfile
): Promise<boolean> {
  if (!proposal.client_email) return false;
  if (!resend) {
    console.warn('RESEND_API_KEY not set, skipping proposal email');
    return false;
  }

  const link = `${appUrl()}/proposal/${proposal.public_token}`;
  const from = billingName(profile);

  const body = `
    <h1 style="font-size:20px;margin:0 0 16px">${escape(proposal.project_title)}</h1>
    <p style="font-size:14px;line-height:1.6">Hi ${escape(proposal.client_name || 'there')},</p>
    <p style="font-size:14px;line-height:1.6">${escape(
      from
    )} has put together a proposal for your project. It covers the scope, timeline and investment.</p>
    ${
      proposal.quoted_amount
        ? `<p style="font-size:26px;font-weight:700;margin:18px 0 4px">${formatMoney(
            proposal.quoted_amount
          )}</p>`
        : ''
    }
    ${
      proposal.expires_at
        ? `<p style="font-size:13px;color:#6B7280;margin:0">Valid until ${formatDate(
            proposal.expires_at
          )}</p>`
        : ''
    }
    ${button(link, 'Read the proposal')}`;

  await resend.emails.send({
    from: FROM,
    to: proposal.client_email,
    replyTo: profile.email,
    subject: `Proposal from ${from}: ${proposal.project_title}`,
    html: shell(body, `Sent by ${escape(from)} with SideHustleOS`),
  });
  return true;
}

/** Nudge the freelancer when a client accepts a proposal or pays an invoice. */
export async function notifyFreelancer(params: {
  to: string;
  subject: string;
  headline: string;
  detail: string;
  href: string;
  cta: string;
}): Promise<void> {
  if (!resend) return;
  try {
    await resend.emails.send({
      from: FROM,
      to: params.to,
      subject: params.subject,
      html: shell(
        `<h1 style="font-size:20px;margin:0 0 12px">${escape(params.headline)}</h1>
         <p style="font-size:14px;line-height:1.6">${escape(params.detail)}</p>
         ${button(params.href, params.cta)}`,
        'SideHustleOS'
      ),
    });
  } catch (err) {
    // A failed notification should never take down the action that caused it.
    console.error('Failed to notify freelancer', err);
  }
}
