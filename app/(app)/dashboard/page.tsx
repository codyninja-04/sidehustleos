import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { listInvoices, listProjects, moneySnapshot, outstandingByProject } from '@/lib/queries';
import { formatMoney, formatMoneyShort, formatDate, formatDuration } from '@/lib/format';
import { amountOutstanding, daysOverdue, effectiveInvoiceStatus } from '@/lib/status';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { InvoiceStatusChip } from '@/components/ui/Chips';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const [projects, invoices, recentTime] = await Promise.all([
    listProjects(session.userId),
    listInvoices(session.userId),
    supabase
      .from('time_entries')
      .select('duration_minutes, is_billable')
      .eq('user_id', session.userId)
      .gte('started_at', weekAgo)
      .not('duration_minutes', 'is', null),
  ]);

  const money = moneySnapshot(invoices, projects);
  const outstanding = outstandingByProject(invoices);

  const activeProjects = projects.filter((p) => p.status === 'active');
  const minutesThisWeek = (recentTime.data ?? []).reduce(
    (sum, entry) => sum + Number(entry.duration_minutes ?? 0),
    0
  );

  const needsChasing = invoices
    .filter((invoice) => effectiveInvoiceStatus(invoice) === 'overdue')
    .sort((a, b) => daysOverdue(b) - daysOverdue(a))
    .slice(0, 5);

  const drafts = invoices.filter((invoice) => invoice.status === 'draft').slice(0, 3);

  const firstName = session.profile.display_name.split(' ')[0];

  return (
    <div className="page">
      <div className="mb-7">
        <h1 className="page-title">
          {greeting()}, {firstName}
        </h1>
        <p className="page-subtitle">
          {money.overdueCount > 0
            ? `${money.overdueCount} invoice${
                money.overdueCount === 1 ? ' is' : 's are'
              } overdue. That is the first thing worth doing today.`
            : activeProjects.length > 0
              ? `${activeProjects.length} project${
                  activeProjects.length === 1 ? '' : 's'
                } active, ${formatDuration(minutesThisWeek)} logged this week.`
              : 'Nothing active right now. Good time to line up the next one.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Paid this month"
          value={formatMoney(money.paidThisMonth)}
          tone="positive"
          sub="Money actually in the bank"
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(money.outstanding)}
          tone={money.outstanding > 0 ? 'pending' : 'default'}
          sub="Invoiced, not yet paid"
        />
        <StatCard
          label="Overdue"
          value={formatMoney(money.overdue)}
          tone={money.overdue > 0 ? 'danger' : 'default'}
          sub={
            money.overdueCount > 0
              ? `${money.overdueCount} invoice${money.overdueCount === 1 ? '' : 's'} past due`
              : 'Nothing late'
          }
        />
        <StatCard
          label="Pipeline"
          value={formatMoney(money.pipelineValue)}
          sub="Scoped and active work not yet invoiced"
        />
      </div>

      {needsChasing.length > 0 && (
        <section className="mt-9">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight">Needs chasing</h2>
            <Link href="/invoices" className="text-sm text-muted hover:text-ink">
              All invoices
            </Link>
          </div>
          <div className="card divide-y divide-hairline">
            {needsChasing.map((invoice) => (
              <Link
                key={invoice.id}
                href={`/invoices/${invoice.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-gray-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {invoice.client_name}
                    <span className="ml-2 font-normal text-muted">{invoice.invoice_number}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-red-600">
                    {daysOverdue(invoice)} days overdue · due {formatDate(invoice.due_date)}
                    {invoice.chase_count > 0
                      ? ` · chased ${invoice.chase_count}${invoice.chase_count === 1 ? ' time' : ' times'}`
                      : ''}
                  </p>
                </div>
                <p className="tabular text-sm font-semibold">
                  {formatMoney(amountOutstanding(invoice))}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {drafts.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Drafts waiting to go out</h2>
          <div className="card divide-y divide-hairline">
            {drafts.map((invoice) => (
              <Link
                key={invoice.id}
                href={`/invoices/${invoice.id}`}
                className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-gray-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{invoice.client_name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {invoice.invoice_number} · {formatMoneyShort(invoice.total)}
                  </p>
                </div>
                <InvoiceStatusChip status="draft" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-9">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-tight">Active work</h2>
          <Link href="/projects" className="text-sm text-muted hover:text-ink">
            Open board
          </Link>
        </div>

        {activeProjects.length === 0 ? (
          <EmptyState
            icon="◎"
            title="Nothing active"
            body="Projects you move to Active show up here with their hours and revenue, so you can see what is actually in flight."
            action={{ href: '/projects/new', label: 'Add a project' }}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeProjects.slice(0, 6).map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                outstanding={outstanding[project.id]}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function greeting(): string {
  const hour = Number(
    new Date().toLocaleString('en-SG', { hour: 'numeric', hour12: false, timeZone: 'Asia/Singapore' })
  );
  if (hour < 12) return 'Morning';
  if (hour < 18) return 'Afternoon';
  return 'Evening';
}
