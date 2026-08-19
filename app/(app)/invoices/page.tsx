import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { listInvoices, moneySnapshot, listProjects } from '@/lib/queries';
import { formatMoney, formatDate } from '@/lib/format';
import { amountOutstanding, daysOverdue, effectiveInvoiceStatus } from '@/lib/status';
import { InvoiceStatusChip } from '@/components/ui/Chips';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';

export const metadata = { title: 'Invoices' };

export default async function InvoicesPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const [invoices, projects] = await Promise.all([
    listInvoices(session.userId),
    listProjects(session.userId),
  ]);
  const money = moneySnapshot(invoices, projects);

  // Overdue first, then everything else newest first. What is late is what
  // needs doing.
  const sorted = [...invoices].sort((a, b) => {
    const aLate = effectiveInvoiceStatus(a) === 'overdue';
    const bLate = effectiveInvoiceStatus(b) === 'overdue';
    if (aLate !== bLate) return aLate ? -1 : 1;
    if (aLate && bLate) return daysOverdue(b) - daysOverdue(a);
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <div className="page">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Invoices</h1>
          <p className="page-subtitle">
            {invoices.length === 0
              ? 'Raised from a project, so the hours and the bill never drift apart.'
              : `${invoices.length} invoice${invoices.length === 1 ? '' : 's'} in total.`}
          </p>
        </div>
        <Link href="/projects" className="btn-primary">
          New invoice
        </Link>
      </div>

      {invoices.length > 0 && (
        <div className="mb-7 grid gap-3 sm:grid-cols-3">
          <StatCard
            label="Outstanding"
            value={formatMoney(money.outstanding)}
            tone={money.outstanding > 0 ? 'pending' : 'default'}
          />
          <StatCard
            label="Overdue"
            value={formatMoney(money.overdue)}
            tone={money.overdue > 0 ? 'danger' : 'default'}
            sub={money.overdueCount > 0 ? `${money.overdueCount} invoices` : 'Nothing late'}
          />
          <StatCard
            label="Paid this month"
            value={formatMoney(money.paidThisMonth)}
            tone="positive"
          />
        </div>
      )}

      {invoices.length === 0 ? (
        <EmptyState
          icon="$"
          title="No invoices yet"
          body="Open a project and create one there. If you tracked hours against it, they come across as line items automatically."
          action={{ href: '/projects', label: 'Go to projects' }}
        />
      ) : (
        <ul className="card divide-y divide-hairline">
          {sorted.map((invoice) => {
            const status = effectiveInvoiceStatus(invoice);
            const late = daysOverdue(invoice);

            return (
              <li key={invoice.id}>
                <Link
                  href={`/invoices/${invoice.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-gray-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {invoice.client_name}
                      <span className="ml-2 font-normal text-muted">
                        {invoice.invoice_number}
                      </span>
                    </p>
                    <p
                      className={`mt-0.5 truncate text-xs ${
                        status === 'overdue' ? 'text-red-600' : 'text-muted'
                      }`}
                    >
                      {invoice.project?.name ? `${invoice.project.name} · ` : ''}
                      {status === 'overdue'
                        ? `${late} days overdue`
                        : `Due ${formatDate(invoice.due_date)}`}
                      {invoice.chase_count > 0 ? ` · chased ${invoice.chase_count}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <InvoiceStatusChip status={status} />
                    <div className="text-right">
                      <p className="tabular text-sm font-semibold">
                        {formatMoney(invoice.total, invoice.currency)}
                      </p>
                      {amountOutstanding(invoice) > 0 &&
                        Number(invoice.paid_amount) > 0 && (
                          <p className="tabular text-xs text-muted">
                            {formatMoney(amountOutstanding(invoice), invoice.currency)} left
                          </p>
                        )}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
