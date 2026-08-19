import type { FreelancerProfile, Invoice } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { billingName } from '@/lib/session';

/**
 * The on screen rendering of an invoice, used on the freelancer's detail page
 * and on the public page the client opens. Deliberately mirrors the PDF layout
 * so nobody is surprised by what downloads.
 */
export function InvoicePreview({
  invoice,
  profile,
}: {
  invoice: Invoice;
  profile: FreelancerProfile;
}) {
  const outstanding = Math.max(0, Number(invoice.total) - Number(invoice.paid_amount ?? 0));

  return (
    <article className="card overflow-hidden">
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: profile.brand_color || '#111827' }}
      />

      <div className="p-6 sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-lg font-bold tracking-tight">{billingName(profile)}</p>
            {profile.uen && <p className="mt-1 text-xs text-muted">UEN {profile.uen}</p>}
            {profile.address && <p className="text-xs text-muted">{profile.address}</p>}
            <p className="text-xs text-muted">{profile.email}</p>
            {profile.phone && <p className="text-xs text-muted">{profile.phone}</p>}
          </div>
          <div className="text-right">
            <p className="text-xl font-bold tracking-[0.15em]">INVOICE</p>
            <p className="mt-1 text-sm text-muted">{invoice.invoice_number}</p>
          </div>
        </header>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="stat-label">Bill to</p>
            <p className="mt-2 text-sm font-semibold">{invoice.client_name}</p>
            {invoice.client_company && (
              <p className="text-sm text-gray-600">{invoice.client_company}</p>
            )}
            {invoice.client_address && (
              <p className="whitespace-pre-line text-sm text-gray-600">
                {invoice.client_address}
              </p>
            )}
            {invoice.client_email && (
              <p className="text-sm text-gray-600">{invoice.client_email}</p>
            )}
          </div>

          <div className="sm:text-right">
            <p className="stat-label">Details</p>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-muted">Issued</dt>
                <dd className="font-medium sm:w-32">{formatDate(invoice.issue_date)}</dd>
              </div>
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-muted">Due</dt>
                <dd className="font-medium sm:w-32">{formatDate(invoice.due_date)}</dd>
              </div>
              {invoice.project?.name && (
                <div className="flex justify-between gap-4 sm:justify-end">
                  <dt className="text-muted">Project</dt>
                  <dd className="truncate font-medium sm:w-32">{invoice.project.name}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="border-b border-ink text-left">
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                  Description
                </th>
                <th className="pb-2 text-right text-xs font-semibold uppercase tracking-wide text-muted">
                  Qty
                </th>
                <th className="pb-2 text-right text-xs font-semibold uppercase tracking-wide text-muted">
                  Unit
                </th>
                <th className="pb-2 text-right text-xs font-semibold uppercase tracking-wide text-muted">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.line_items.map((item, i) => (
                <tr key={i} className="border-b border-hairline">
                  <td className="py-3 pr-3 text-gray-700">{item.description}</td>
                  <td className="tabular py-3 text-right text-gray-700">{item.qty}</td>
                  <td className="tabular py-3 text-right text-gray-700">
                    {formatMoney(item.unit_price, invoice.currency)}
                  </td>
                  <td className="tabular py-3 text-right font-medium">
                    {formatMoney(item.total, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular">{formatMoney(invoice.subtotal, invoice.currency)}</dd>
            </div>
            {Number(invoice.discount_amount) > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">Discount</dt>
                <dd className="tabular">
                  -{formatMoney(invoice.discount_amount, invoice.currency)}
                </dd>
              </div>
            )}
            {Number(invoice.gst_amount) > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">
                  GST ({Math.round(Number(profile.gst_rate ?? 0.09) * 100)}%)
                </dt>
                <dd className="tabular">{formatMoney(invoice.gst_amount, invoice.currency)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-ink pt-2.5">
              <dt className="font-semibold">Total due</dt>
              <dd className="tabular text-xl font-bold">
                {formatMoney(invoice.total, invoice.currency)}
              </dd>
            </div>
            {Number(invoice.paid_amount) > 0 && outstanding > 0 && (
              <div className="flex justify-between text-brand">
                <dt>Received</dt>
                <dd className="tabular">
                  {formatMoney(invoice.paid_amount, invoice.currency)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="mt-8 border-t border-hairline pt-5">
          <p className="stat-label">Payment</p>
          <div className="mt-2 space-y-1 text-sm text-gray-700">
            {invoice.paynow_number && <p>PayNow: {invoice.paynow_number}</p>}
            {invoice.bank_details && <p>{invoice.bank_details}</p>}
            <p className="text-muted">
              Please quote {invoice.invoice_number} as the transfer reference.
            </p>
          </div>
        </div>

        {invoice.notes && (
          <div className="mt-6 border-t border-hairline pt-5">
            <p className="stat-label">Notes</p>
            <p className="mt-2 whitespace-pre-line text-sm text-gray-700">{invoice.notes}</p>
          </div>
        )}
      </div>
    </article>
  );
}
