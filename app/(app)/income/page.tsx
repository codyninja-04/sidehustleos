import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { listInvoices, listProjects, moneySnapshot } from '@/lib/queries';
import { formatMoney, monthKey, monthLabel, formatDate } from '@/lib/format';
import { effectiveInvoiceStatus } from '@/lib/status';
import { can } from '@/lib/plan';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { IncomeChart, type MonthPoint } from '@/components/income/IncomeChart';
import { IrasExport, type IrasRow } from '@/components/income/IrasExport';

export const metadata = { title: 'Income' };

export default async function IncomePage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const [invoices, projects] = await Promise.all([
    listInvoices(session.userId),
    listProjects(session.userId),
  ]);
  const money = moneySnapshot(invoices, projects);

  // Twelve month window, oldest first, so the chart reads left to right.
  const months: MonthPoint[] = [];
  const cursor = new Date();
  cursor.setDate(1);
  for (let i = 11; i >= 0; i--) {
    const date = new Date(cursor.getFullYear(), cursor.getMonth() - i, 1);
    const key = date.toLocaleDateString('en-CA').slice(0, 7);
    months.push({ month: key, label: monthLabel(key).split(' ')[0], paid: 0, invoiced: 0 });
  }
  const index = new Map(months.map((point) => [point.month, point]));

  for (const invoice of invoices) {
    if (invoice.status === 'cancelled') continue;

    if (invoice.paid_at && Number(invoice.paid_amount) > 0) {
      const point = index.get(monthKey(invoice.paid_at));
      if (point) point.paid += Number(invoice.paid_amount);
    }
    if (invoice.status !== 'draft') {
      const point = index.get(monthKey(invoice.issue_date));
      if (point) point.invoiced += Number(invoice.total);
    }
  }

  const paidTotal = months.reduce((sum, point) => sum + point.paid, 0);
  const monthsWithIncome = months.filter((point) => point.paid > 0).length;
  const average = monthsWithIncome > 0 ? paidTotal / monthsWithIncome : 0;

  // Revenue by client, best first.
  const byClient = new Map<string, number>();
  for (const invoice of invoices) {
    if (Number(invoice.paid_amount) <= 0) continue;
    byClient.set(
      invoice.client_name,
      (byClient.get(invoice.client_name) ?? 0) + Number(invoice.paid_amount)
    );
  }
  const clientRows = [...byClient.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const clientTotal = clientRows.reduce((sum, [, value]) => sum + value, 0);

  // Cash basis tax year.
  const year = new Date().getFullYear();
  const irasRows: IrasRow[] = invoices
    .filter(
      (invoice) =>
        invoice.paid_at &&
        Number(invoice.paid_amount) > 0 &&
        new Date(invoice.paid_at).getFullYear() === year
    )
    // Sort on the raw timestamp. Sorting the formatted dates would order them
    // alphabetically, which puts April before January.
    .sort(
      (a, b) => new Date(a.paid_at as string).getTime() - new Date(b.paid_at as string).getTime()
    )
    .map((invoice) => {
      const gross = Number(invoice.paid_amount);
      // Apportion GST when only part of the invoice has been paid.
      const gstShare =
        Number(invoice.total) > 0
          ? Number(invoice.gst_amount) * (gross / Number(invoice.total))
          : 0;
      return {
        invoice_number: invoice.invoice_number,
        client_name: invoice.client_name,
        project: invoice.project?.name ?? '',
        issue_date: invoice.issue_date,
        paid_at: formatDate(invoice.paid_at),
        gross,
        gst: Math.round(gstShare * 100) / 100,
        net: Math.round((gross - gstShare) * 100) / 100,
      };
    });

  const irasTotal = irasRows.reduce((sum, row) => sum + row.gross, 0);
  const irasGst = irasRows.reduce((sum, row) => sum + row.gst, 0);

  const hasHistory = invoices.some((invoice) => invoice.status !== 'draft');

  return (
    <div className="page">
      <div className="mb-7">
        <h1 className="page-title">Income</h1>
        <p className="page-subtitle">
          What you earned, what is still coming, and what to hand the taxman.
        </p>
      </div>

      {!hasHistory ? (
        <EmptyState
          icon="↗"
          title="Nothing to chart yet"
          body="Once you send your first invoice, this page fills in with monthly income, your best clients, and a year end summary for IRAS."
          action={{ href: '/projects', label: 'Go to projects' }}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Last 12 months"
              value={formatMoney(paidTotal)}
              tone="positive"
              sub="Received"
            />
            <StatCard
              label="Average month"
              value={formatMoney(average)}
              sub={
                monthsWithIncome > 0
                  ? `Across ${monthsWithIncome} earning month${monthsWithIncome === 1 ? '' : 's'}`
                  : 'No income yet'
              }
            />
            <StatCard
              label="Still owed"
              value={formatMoney(money.outstanding)}
              tone={money.outstanding > 0 ? 'pending' : 'default'}
              sub={money.overdue > 0 ? `${formatMoney(money.overdue)} overdue` : 'Nothing late'}
            />
            <StatCard
              label="Pipeline"
              value={formatMoney(money.pipelineValue)}
              sub="Scoped work not yet invoiced"
            />
          </div>

          <IncomeChart data={months} />

          {clientRows.length > 0 && (
            <div className="card p-5 sm:p-6">
              <h2 className="text-[15px] font-semibold tracking-tight">Where the money came from</h2>
              <p className="mt-1 text-sm text-muted">
                Paid revenue by client, all time. Worth knowing which relationship is carrying you.
              </p>

              <ul className="mt-6 space-y-3.5">
                {clientRows.map(([name, value]) => {
                  const share = clientTotal > 0 ? (value / clientTotal) * 100 : 0;
                  return (
                    <li key={name}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{name}</span>
                        <span className="tabular shrink-0 text-muted">
                          {formatMoney(value)}
                          <span className="ml-2 text-xs">{Math.round(share)}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${Math.max(share, 2)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>

              {clientRows.length > 1 && clientRows[0][1] / clientTotal > 0.5 && (
                <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  More than half your income comes from {clientRows[0][0]}. That is fine until it
                  is not, so it is worth lining up a second one.
                </p>
              )}
            </div>
          )}

          <IrasExport
            year={year}
            rows={irasRows}
            total={irasTotal}
            gst={irasGst}
            canExport={can(session.profile.plan, 'irasExport')}
          />
        </div>
      )}
    </div>
  );
}
