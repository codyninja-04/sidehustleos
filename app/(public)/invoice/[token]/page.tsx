import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { InvoicePreview } from '@/components/invoices/InvoicePreview';
import { PayNowQR } from '@/components/invoices/PayNowQR';
import { renderPayNowQR } from '@/lib/qr';
import { amountOutstanding, effectiveInvoiceStatus, daysOverdue } from '@/lib/status';
import { formatMoney, formatDate } from '@/lib/format';
import { billingName } from '@/lib/session';
import type { FreelancerProfile, Invoice } from '@/lib/types';

type Params = { params: { token: string } };

export const metadata = {
  title: 'Invoice',
  robots: { index: false, follow: false },
};

/**
 * What the client opens. No account, no login: the token in the URL is the
 * only credential, so everything is read with the service client and scoped to
 * that token exactly.
 */
export default async function PublicInvoicePage({ params }: Params) {
  if (!/^[a-f0-9]{16,48}$/.test(params.token)) notFound();

  const supabase = createServiceClient();
  const { data } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('public_token', params.token)
    .maybeSingle();

  if (!data || data.status === 'draft' || data.status === 'cancelled') notFound();
  const invoice = data as Invoice;

  const { data: profileRow } = await supabase
    .from('freelancer_profiles')
    .select('*')
    .eq('user_id', invoice.user_id)
    .maybeSingle();

  if (!profileRow) notFound();
  const profile = profileRow as FreelancerProfile;

  // Record the first open. This is what turns "sent" into "viewed" on the
  // freelancer's side, which is the difference between "they are ignoring me"
  // and "it went to spam".
  if (!invoice.viewed_at && invoice.status === 'sent') {
    await supabase
      .from('invoices')
      .update({ viewed_at: new Date().toISOString(), status: 'viewed' })
      .eq('id', invoice.id);
  }

  const outstanding = amountOutstanding(invoice);
  const status = effectiveInvoiceStatus(invoice);
  const late = daysOverdue(invoice);
  const settled = outstanding <= 0.005;

  const qrDataUrl = settled
    ? null
    : await renderPayNowQR({
        proxyValue: invoice.paynow_number ?? profile.paynow_number,
        proxyType: invoice.paynow_type ?? profile.paynow_type,
        amount: outstanding,
        merchantName: billingName(profile),
        reference: invoice.invoice_number,
      });

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <header className="mb-7">
          <p className="text-sm text-muted">Invoice from</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{billingName(profile)}</h1>
        </header>

        <div
          className={`card mb-6 p-6 ${
            settled
              ? 'border-green-200 bg-green-50/60'
              : status === 'overdue'
                ? 'border-red-200 bg-red-50/60'
                : ''
          }`}
        >
          <p className="stat-label">{settled ? 'Paid in full' : 'Amount due'}</p>
          <p
            className={`mt-2 text-3xl font-bold tabular tracking-tight ${
              settled ? 'text-green-700' : status === 'overdue' ? 'text-red-700' : ''
            }`}
          >
            {formatMoney(settled ? invoice.total : outstanding, invoice.currency)}
          </p>
          <p className="mt-1.5 text-sm text-muted">
            {settled
              ? `Received ${formatDate(invoice.paid_at)}. Thank you.`
              : status === 'overdue'
                ? `Was due ${formatDate(invoice.due_date)}, ${late} days ago.`
                : `Due ${formatDate(invoice.due_date)}.`}
          </p>

          {!settled && Number(invoice.paid_amount) > 0 && (
            <p className="mt-2 text-sm text-muted">
              {formatMoney(invoice.paid_amount, invoice.currency)} of{' '}
              {formatMoney(invoice.total, invoice.currency)} already received.
            </p>
          )}
        </div>

        {!settled && (
          <div className="mb-6">
            <PayNowQR
              dataUrl={qrDataUrl}
              amount={outstanding}
              reference={invoice.invoice_number}
              payNowNumber={invoice.paynow_number}
              currency={invoice.currency}
            />
          </div>
        )}

        <InvoicePreview invoice={invoice} profile={profile} />

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={`/api/public/invoice/${params.token}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            Download PDF
          </a>
          {profile.email && (
            <a href={`mailto:${profile.email}?subject=${invoice.invoice_number}`} className="btn-secondary">
              Question about this invoice
            </a>
          )}
        </div>

        <p className="mt-10 text-center text-xs text-muted">
          Sent with SideHustleOS
        </p>
      </div>
    </div>
  );
}
