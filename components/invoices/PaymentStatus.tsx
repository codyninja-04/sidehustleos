import type { Invoice } from '@/lib/types';
import { formatDateTime, formatDate, formatMoney } from '@/lib/format';
import { effectiveInvoiceStatus, daysOverdue, amountOutstanding } from '@/lib/status';
import { InvoiceStatusChip } from '@/components/ui/Chips';

/**
 * The life of one invoice, as a short timeline. Answers the question the
 * freelancer actually has when they open this page: did they even see it?
 */
export function PaymentStatus({ invoice }: { invoice: Invoice }) {
  const status = effectiveInvoiceStatus(invoice);
  const late = daysOverdue(invoice);
  const outstanding = amountOutstanding(invoice);

  const steps = [
    { label: 'Created', at: invoice.created_at, done: true },
    { label: 'Sent to client', at: invoice.sent_at, done: Boolean(invoice.sent_at) },
    { label: 'Opened by client', at: invoice.viewed_at, done: Boolean(invoice.viewed_at) },
    {
      label: Number(invoice.paid_amount) > 0 && status !== 'paid' ? 'Part paid' : 'Paid',
      at: invoice.paid_at,
      done: status === 'paid' || Number(invoice.paid_amount) > 0,
    },
  ];

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Status</h2>
        <InvoiceStatusChip status={status} />
      </div>

      {status === 'overdue' && (
        <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {late} days overdue. {formatMoney(outstanding, invoice.currency)} still owed.
        </p>
      )}

      {status === 'partial' && (
        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          {formatMoney(invoice.paid_amount, invoice.currency)} received,{' '}
          {formatMoney(outstanding, invoice.currency)} to go.
        </p>
      )}

      <ol className="mt-5 space-y-4">
        {steps.map((step) => (
          <li key={step.label} className="flex gap-3">
            <span
              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                step.done ? 'bg-brand' : 'bg-gray-200'
              }`}
            />
            <div className="min-w-0">
              <p className={`text-sm ${step.done ? 'font-medium' : 'text-muted'}`}>
                {step.label}
              </p>
              {step.at && <p className="text-xs text-muted">{formatDateTime(step.at)}</p>}
            </div>
          </li>
        ))}
      </ol>

      <dl className="mt-5 space-y-2 border-t border-hairline pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Due</dt>
          <dd className="font-medium">{formatDate(invoice.due_date)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Terms</dt>
          <dd className="font-medium">
            {invoice.payment_terms_days === 0
              ? 'On receipt'
              : `${invoice.payment_terms_days} days`}
          </dd>
        </div>
        {invoice.chase_count > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted">Chased</dt>
            <dd className="font-medium">
              {invoice.chase_count}
              {invoice.last_chased_at ? `, last ${formatDate(invoice.last_chased_at)}` : ''}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
