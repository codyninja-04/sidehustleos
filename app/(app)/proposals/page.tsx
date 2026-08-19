import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ProposalRow } from '@/components/proposals/ProposalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatCard } from '@/components/ui/StatCard';
import { formatMoney } from '@/lib/format';
import type { Proposal } from '@/lib/types';

export const metadata = { title: 'Proposals' };

export default async function ProposalsPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const { data } = await supabase
    .from('proposals')
    .select('*')
    .eq('user_id', session.userId)
    .order('created_at', { ascending: false });

  const proposals = (data ?? []) as Proposal[];

  const outstanding = proposals
    .filter((p) => p.status === 'sent')
    .reduce((sum, p) => sum + Number(p.quoted_amount ?? 0), 0);
  const won = proposals.filter((p) => p.status === 'accepted');
  const decided = proposals.filter((p) =>
    ['accepted', 'rejected'].includes(p.status)
  ).length;
  const winRate = decided > 0 ? Math.round((won.length / decided) * 100) : null;

  return (
    <div className="page">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Proposals</h1>
          <p className="page-subtitle">
            {proposals.length === 0
              ? 'Send something that states the scope, so the sixth revision is a conversation and not an argument.'
              : `${proposals.length} proposal${proposals.length === 1 ? '' : 's'} written.`}
          </p>
        </div>
        <Link href="/proposals/new" className="btn-primary">
          New proposal
        </Link>
      </div>

      {proposals.length > 0 && (
        <div className="mb-7 grid gap-3 sm:grid-cols-3">
          <StatCard label="Out for decision" value={formatMoney(outstanding)} tone="pending" />
          <StatCard
            label="Won"
            value={formatMoney(won.reduce((sum, p) => sum + Number(p.quoted_amount ?? 0), 0))}
            tone="positive"
            sub={`${won.length} accepted`}
          />
          <StatCard
            label="Win rate"
            value={winRate === null ? '—' : `${winRate}%`}
            sub={decided > 0 ? `Across ${decided} decided` : 'Nothing decided yet'}
          />
        </div>
      )}

      {proposals.length === 0 ? (
        <EmptyState
          icon="✎"
          title="No proposals yet"
          body="Describe a job in a few sentences and Claude writes the proposal around it: what is included, what is not, milestones, and an expiry date."
          action={{ href: '/proposals/new', label: 'Write your first one' }}
        />
      ) : (
        <ul className="card divide-y divide-hairline">
          {proposals.map((proposal) => (
            <ProposalRow key={proposal.id} proposal={proposal} />
          ))}
        </ul>
      )}
    </div>
  );
}
