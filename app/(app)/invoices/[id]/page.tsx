import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionContext, billingName } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { InvoicePreview } from '@/components/invoices/InvoicePreview';
import { InvoiceActions } from '@/components/invoices/InvoiceActions';
import { PaymentStatus } from '@/components/invoices/PaymentStatus';
import { PayNowQR } from '@/components/invoices/PayNowQR';
import { renderPayNowQR } from '@/lib/qr';
import { amountOutstanding } from '@/lib/status';
import { can } from '@/lib/plan';
import type { Invoice } from '@/lib/types';

type Params = { params: { id: string } };

export const metadata = { title: 'Invoice' };

export default async function InvoiceDetailPage({ params }: Params) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const { data } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('id', params.id)
    .eq('user_id', session.userId)
    .maybeSingle();

  if (!data) notFound();
  const invoice = data as Invoice;

  const outstanding = amountOutstanding(invoice);
  const showQr = can(session.profile.plan, 'paynowQr');

  const qrDataUrl = showQr
    ? await renderPayNowQR({
        proxyValue: invoice.paynow_number ?? session.profile.paynow_number,
        proxyType: invoice.paynow_type ?? session.profile.paynow_type,
        amount: outstanding > 0 ? outstanding : null,
        merchantName: billingName(session.profile),
        reference: invoice.invoice_number,
      })
    : null;

  return (
    <div className="page">
      <Link href="/invoices" className="text-sm text-muted hover:text-ink">
        ← Invoices
      </Link>

      <div className="mb-7 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{invoice.invoice_number}</h1>
          <p className="page-subtitle">
            {invoice.client_name}
            {invoice.project?.name ? (
              <>
                {' · '}
                <Link
                  href={`/projects/${invoice.project.id}`}
                  className="hover:text-ink hover:underline"
                >
                  {invoice.project.name}
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <a
          href={`/invoice/${invoice.public_token}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
        >
          View as the client sees it
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <InvoicePreview invoice={invoice} profile={session.profile} />
        </div>

        <div className="space-y-4">
          <InvoiceActions
            invoice={invoice}
            canPdf={can(session.profile.plan, 'pdfDownload')}
            canChase={can(session.profile.plan, 'invoiceChaser')}
          />
          <PaymentStatus invoice={invoice} />

          {showQr && outstanding > 0 ? (
            <PayNowQR
              dataUrl={qrDataUrl}
              amount={outstanding}
              reference={invoice.invoice_number}
              payNowNumber={invoice.paynow_number}
              currency={invoice.currency}
              compact
            />
          ) : !showQr ? (
            <div className="card p-5">
              <p className="stat-label">PayNow QR</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                A scannable code locked to the exact amount owed is part of Pro. It is the single
                biggest thing that gets Singapore invoices paid faster.
              </p>
              <Link href="/settings" className="btn-secondary mt-4 w-full text-sm">
                See Pro
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
