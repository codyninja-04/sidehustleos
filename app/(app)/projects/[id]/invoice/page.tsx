import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { InvoiceBuilder } from '@/components/invoices/InvoiceBuilder';
import { invoicesThisMonth, limitsFor } from '@/lib/plan';
import type { Project, TimeEntry } from '@/lib/types';

type Params = { params: { id: string } };

export const metadata = { title: 'New invoice' };

export default async function ProjectInvoicePage({ params }: Params) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const [{ data: project }, { data: clients }, { data: entries }, used] = await Promise.all([
    supabase
      .from('projects')
      .select('*, client:clients(id, name, company)')
      .eq('id', params.id)
      .eq('user_id', session.userId)
      .maybeSingle(),
    supabase
      .from('clients')
      .select('id, name, company, email')
      .eq('user_id', session.userId)
      .order('name'),
    supabase
      .from('time_entries')
      .select('*')
      .eq('project_id', params.id)
      .eq('user_id', session.userId)
      .eq('is_invoiced', false)
      .not('duration_minutes', 'is', null)
      .order('started_at'),
    invoicesThisMonth(session.userId),
  ]);

  if (!project) notFound();

  const limits = limitsFor(session.profile.plan);
  const atLimit = used >= limits.invoicesPerMonth;

  return (
    <div className="page">
      <Link href={`/projects/${params.id}`} className="text-sm text-muted hover:text-ink">
        ← {project.name}
      </Link>

      <div className="mb-7 mt-3">
        <h1 className="page-title">New invoice</h1>
        <p className="page-subtitle">For {project.name}</p>
      </div>

      {atLimit ? (
        <div className="card max-w-lg p-6">
          <h2 className="text-[15px] font-semibold">You have used this month&apos;s invoices</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The free plan covers {limits.invoicesPerMonth} invoices a month. The counter resets on
            the first, or you can move to Pro for unlimited invoices, PDFs and PayNow QR codes.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/invoices" className="btn-secondary">
              Back to invoices
            </Link>
            <Link href="/settings" className="btn-primary">
              See Pro
            </Link>
          </div>
        </div>
      ) : (
        <InvoiceBuilder
          profile={session.profile}
          clients={clients ?? []}
          project={project as Project}
          unbilledEntries={(entries ?? []) as TimeEntry[]}
        />
      )}
    </div>
  );
}
