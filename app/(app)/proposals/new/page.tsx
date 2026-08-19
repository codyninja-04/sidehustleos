import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ProposalForm } from '@/components/proposals/ProposalForm';
import { can } from '@/lib/plan';
import { projectTypeLabel } from '@/lib/status';

export const metadata = { title: 'New proposal' };

export default async function NewProposalPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const [{ data: clients }, { data: projects }] = await Promise.all([
    supabase
      .from('clients')
      .select('id, name, company, email')
      .eq('user_id', session.userId)
      .order('name'),
    supabase
      .from('projects')
      .select(
        'id, name, description, project_type, client_id, deliverables, fixed_price, hourly_rate, pricing_type'
      )
      .eq('user_id', session.userId)
      .in('status', ['scoping', 'proposal_sent'])
      .order('created_at', { ascending: false }),
  ]);

  // A one line hint about what this person does, so the proposal does not open
  // with a generic "as a freelancer" line.
  const specialty = projectTypeLabel(projects?.[0]?.project_type ?? null);

  return (
    <div className="page max-w-6xl">
      <Link href="/proposals" className="text-sm text-muted hover:text-ink">
        ← Proposals
      </Link>

      <div className="mb-7 mt-3">
        <h1 className="page-title">New proposal</h1>
        <p className="page-subtitle">
          Describe the job once. What comes back protects your scope and has an expiry date on it.
        </p>
      </div>

      <ProposalForm
        clients={clients ?? []}
        projects={projects ?? []}
        canGenerate={can(session.profile.plan, 'aiProposals')}
        specialty={specialty}
      />
    </div>
  );
}
