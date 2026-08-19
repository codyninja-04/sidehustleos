import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { formatMoney, formatDate, formatDuration, hoursFromMinutes } from '@/lib/format';
import { amountOutstanding, effectiveInvoiceStatus, projectTypeLabel } from '@/lib/status';
import { ProjectStatusChip, DeadlineChip, InvoiceStatusChip } from '@/components/ui/Chips';
import { ProjectActions } from '@/components/projects/ProjectActions';
import type { Invoice, Project, TimeEntry } from '@/lib/types';

type Params = { params: { id: string } };

export const metadata = { title: 'Project' };

export default async function ProjectDetailPage({ params }: Params) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, company)')
    .eq('id', params.id)
    .eq('user_id', session.userId)
    .maybeSingle();

  if (!project) notFound();
  const typed = project as Project;

  const [{ data: entries }, { data: invoices }] = await Promise.all([
    supabase
      .from('time_entries')
      .select('*')
      .eq('project_id', params.id)
      .eq('user_id', session.userId)
      .order('started_at', { ascending: false }),
    supabase
      .from('invoices')
      .select('*, project:projects(id, name)')
      .eq('project_id', params.id)
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false }),
  ]);

  const timeEntries = (entries ?? []) as TimeEntry[];
  const projectInvoices = (invoices ?? []) as Invoice[];

  const loggedMinutes = timeEntries.reduce(
    (sum, entry) => sum + Number(entry.duration_minutes ?? 0),
    0
  );
  const unbilledMinutes = timeEntries
    .filter((entry) => entry.is_billable && !entry.is_invoiced && entry.duration_minutes)
    .reduce((sum, entry) => sum + Number(entry.duration_minutes ?? 0), 0);

  const outstanding = projectInvoices.reduce(
    (sum, invoice) =>
      ['sent', 'viewed', 'partial', 'overdue'].includes(effectiveInvoiceStatus(invoice))
        ? sum + amountOutstanding(invoice)
        : sum,
    0
  );

  // The number that actually matters on a fixed price job: what the hours you
  // put in worked out to per hour.
  const effectiveHourly =
    typed.pricing_type !== 'hourly' && loggedMinutes > 0 && Number(typed.total_invoiced) > 0
      ? Number(typed.total_invoiced) / (loggedMinutes / 60)
      : null;

  return (
    <div className="page">
      <Link href="/projects" className="text-sm text-muted hover:text-ink">
        ← Projects
      </Link>

      <div className="mb-7 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title">{typed.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ProjectStatusChip status={typed.status} />
            <span className="chip bg-gray-100 text-gray-600">
              {projectTypeLabel(typed.project_type)}
            </span>
            <DeadlineChip deadline={typed.deadline} />
            {typed.client && (
              <Link
                href={`/clients/${typed.client.id}`}
                className="chip bg-gray-100 text-gray-600 hover:bg-gray-200"
              >
                {typed.client.name}
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/projects/${typed.id}/time`} className="btn-secondary">
            Time
          </Link>
          <Link href={`/projects/${typed.id}/invoice`} className="btn-primary">
            Create invoice
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card p-5">
              <p className="stat-label">Invoiced</p>
              <p className="stat-value mt-2">{formatMoney(typed.total_invoiced)}</p>
              <p className="mt-1 text-xs text-muted">
                {formatMoney(typed.total_paid)} paid
                {outstanding > 0 ? `, ${formatMoney(outstanding)} outstanding` : ''}
              </p>
            </div>
            <div className="card p-5">
              <p className="stat-label">Time logged</p>
              <p className="stat-value mt-2">{formatDuration(loggedMinutes)}</p>
              <p className="mt-1 text-xs text-muted">
                {typed.estimated_hours
                  ? `of ${typed.estimated_hours}h estimated`
                  : 'No estimate set'}
              </p>
            </div>
            <div className="card p-5">
              <p className="stat-label">
                {typed.pricing_type === 'hourly' ? 'Rate' : 'Effective rate'}
              </p>
              <p className="stat-value mt-2">
                {typed.pricing_type === 'hourly'
                  ? typed.hourly_rate
                    ? `${formatMoney(typed.hourly_rate)}/h`
                    : 'Not set'
                  : effectiveHourly
                    ? `${formatMoney(effectiveHourly)}/h`
                    : '—'}
              </p>
              <p className="mt-1 text-xs text-muted">
                {typed.pricing_type === 'hourly'
                  ? 'Billed by the hour'
                  : typed.fixed_price
                    ? `${formatMoney(typed.fixed_price)} agreed`
                    : 'No price agreed yet'}
              </p>
            </div>
          </div>

          {unbilledMinutes > 0 && (
            <div className="card flex flex-wrap items-center justify-between gap-3 border-brand/30 bg-emerald-50/50 p-5">
              <div>
                <p className="text-sm font-semibold">
                  {formatDuration(unbilledMinutes)} of billable time is not on an invoice yet
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {hoursFromMinutes(unbilledMinutes)} hours
                  {typed.hourly_rate
                    ? `, worth ${formatMoney(
                        (unbilledMinutes / 60) * Number(typed.hourly_rate)
                      )}`
                    : ''}
                </p>
              </div>
              <Link href={`/projects/${typed.id}/invoice`} className="btn-primary">
                Invoice it
              </Link>
            </div>
          )}

          {typed.description && (
            <div className="card p-6">
              <h2 className="text-[15px] font-semibold tracking-tight">The brief</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">
                {typed.description}
              </p>
            </div>
          )}

          {typed.deliverables.length > 0 && (
            <div className="card p-6">
              <h2 className="text-[15px] font-semibold tracking-tight">Deliverables</h2>
              <ul className="mt-3 space-y-2">
                {typed.deliverables.map((item, i) => (
                  <li key={i} className="flex gap-2.5 text-sm text-gray-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold tracking-tight">Invoices</h2>
              <Link
                href={`/projects/${typed.id}/invoice`}
                className="text-sm text-muted hover:text-ink"
              >
                New invoice
              </Link>
            </div>

            {projectInvoices.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                Nothing invoiced on this project yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {projectInvoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Link
                      href={`/invoices/${invoice.id}`}
                      className="-mx-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-3 transition hover:bg-gray-50"
                    >
                      <div>
                        <p className="text-sm font-medium">{invoice.invoice_number}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          Issued {formatDate(invoice.issue_date)} · due{' '}
                          {formatDate(invoice.due_date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <InvoiceStatusChip status={effectiveInvoiceStatus(invoice)} />
                        <span className="tabular text-sm font-semibold">
                          {formatMoney(invoice.total, invoice.currency)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <ProjectActions
            projectId={typed.id}
            projectName={typed.name}
            status={typed.status}
          />

          <div className="card p-5">
            <h2 className="text-sm font-semibold">Details</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <Row label="Started" value={formatDate(typed.start_date) || 'Not set'} />
              <Row label="Deadline" value={formatDate(typed.deadline) || 'Not set'} />
              <Row
                label="Pricing"
                value={
                  typed.pricing_type === 'hourly'
                    ? 'Hourly'
                    : typed.pricing_type === 'retainer'
                      ? 'Retainer'
                      : typed.pricing_type === 'fixed'
                        ? 'Fixed price'
                        : 'Not set'
                }
              />
              <Row label="Created" value={formatDate(typed.created_at)} />
            </dl>
            <Link
              href={`/projects/${typed.id}/edit`}
              className="btn-secondary mt-4 w-full text-sm"
            >
              Edit details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
