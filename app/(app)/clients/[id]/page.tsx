import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { formatMoney, formatDate, formatDuration } from '@/lib/format';
import { amountOutstanding, effectiveInvoiceStatus } from '@/lib/status';
import { ClientEditor } from '@/components/clients/ClientEditor';
import { ProjectStatusChip, InvoiceStatusChip } from '@/components/ui/Chips';
import type { Client, Invoice, Project } from '@/lib/types';

type Params = { params: { id: string } };

export const metadata = { title: 'Client' };

export default async function ClientDetailPage({ params }: Params) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const { data: client } = await supabase
    .from('clients')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', session.userId)
    .maybeSingle();

  if (!client) notFound();

  const [{ data: projectRows }, { data: invoiceRows }] = await Promise.all([
    supabase
      .from('projects')
      .select('*, client:clients(id, name, company)')
      .eq('client_id', params.id)
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('invoices')
      .select('*, project:projects(id, name)')
      .eq('client_id', params.id)
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false }),
  ]);

  const projects = (projectRows ?? []) as Project[];
  const invoices = (invoiceRows ?? []) as Invoice[];

  const outstanding = invoices.reduce(
    (sum, invoice) =>
      ['sent', 'viewed', 'partial', 'overdue'].includes(effectiveInvoiceStatus(invoice))
        ? sum + amountOutstanding(invoice)
        : sum,
    0
  );
  const totalMinutes = projects.reduce(
    (sum, project) => sum + Number(project.total_hours_tracked ?? 0) * 60,
    0
  );

  const typed = client as Client;

  return (
    <div className="page">
      <Link href="/clients" className="text-sm text-muted hover:text-ink">
        ← Clients
      </Link>

      <div className="mb-7 mt-3">
        <h1 className="page-title">{typed.name}</h1>
        <p className="page-subtitle">
          {[typed.company, typed.email, typed.phone].filter(Boolean).join(' · ') ||
            'No contact details saved'}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card p-5">
              <p className="stat-label">Billed</p>
              <p className="stat-value mt-2">{formatMoney(typed.total_billed)}</p>
              <p className="mt-1 text-xs text-muted">{formatMoney(typed.total_paid)} paid</p>
            </div>
            <div className="card p-5">
              <p className="stat-label">Outstanding</p>
              <p
                className={`stat-value mt-2 ${outstanding > 0 ? 'text-amber-600' : ''}`}
              >
                {formatMoney(outstanding)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {outstanding > 0 ? 'Still waiting' : 'All settled'}
              </p>
            </div>
            <div className="card p-5">
              <p className="stat-label">Time given</p>
              <p className="stat-value mt-2">{formatDuration(totalMinutes)}</p>
              <p className="mt-1 text-xs text-muted">
                Across {projects.length} project{projects.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {typed.notes && (
            <div className="card p-6">
              <h2 className="text-[15px] font-semibold tracking-tight">Notes</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">
                {typed.notes}
              </p>
            </div>
          )}

          <div className="card p-6">
            <h2 className="text-[15px] font-semibold tracking-tight">Projects</h2>
            {projects.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No projects for this client yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {projects.map((project) => (
                  <li key={project.id}>
                    <Link
                      href={`/projects/${project.id}`}
                      className="-mx-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-3 transition hover:bg-gray-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{project.name}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatMoney(project.total_invoiced)} invoiced
                        </p>
                      </div>
                      <ProjectStatusChip status={project.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-6">
            <h2 className="text-[15px] font-semibold tracking-tight">Invoices</h2>
            {invoices.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nothing invoiced to this client yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Link
                      href={`/invoices/${invoice.id}`}
                      className="-mx-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-3 transition hover:bg-gray-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{invoice.invoice_number}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          Due {formatDate(invoice.due_date)}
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

        <div>
          <ClientEditor client={typed} />
        </div>
      </div>
    </div>
  );
}
