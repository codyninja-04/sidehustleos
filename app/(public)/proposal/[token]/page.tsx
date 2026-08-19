import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { ProposalPreview } from '@/components/proposals/ProposalPreview';
import { ProposalDecision } from '@/components/proposals/ProposalDecision';
import { formatMoney, formatDate } from '@/lib/format';
import { billingName } from '@/lib/session';
import type { FreelancerProfile, Proposal } from '@/lib/types';

type Params = { params: { token: string } };

export const metadata = {
  title: 'Proposal',
  robots: { index: false, follow: false },
};

export default async function PublicProposalPage({ params }: Params) {
  if (!/^[a-f0-9]{16,48}$/.test(params.token)) notFound();

  const supabase = createServiceClient();
  const { data } = await supabase
    .from('proposals')
    .select('*')
    .eq('public_token', params.token)
    .maybeSingle();

  if (!data || data.status === 'draft') notFound();
  const proposal = data as Proposal;

  const { data: profileRow } = await supabase
    .from('freelancer_profiles')
    .select('*')
    .eq('user_id', proposal.user_id)
    .maybeSingle();

  if (!profileRow) notFound();
  const profile = profileRow as FreelancerProfile;

  if (!proposal.viewed_at) {
    await supabase
      .from('proposals')
      .update({ viewed_at: new Date().toISOString() })
      .eq('id', proposal.id);
  }

  const expired =
    proposal.expires_at != null && new Date(proposal.expires_at) < new Date();
  const decided = ['accepted', 'rejected'].includes(proposal.status);
  const openForDecision = proposal.status === 'sent' && !expired;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
        <header className="mb-8">
          <p className="text-sm text-muted">Proposal from {billingName(profile)}</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight">
            {proposal.project_title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {proposal.quoted_amount ? (
              <span className="tabular text-lg font-bold">
                {formatMoney(proposal.quoted_amount)}
                {proposal.pricing_type === 'hourly' && (
                  <span className="ml-1 text-sm font-normal text-muted">per hour</span>
                )}
                {proposal.pricing_type === 'retainer' && (
                  <span className="ml-1 text-sm font-normal text-muted">per month</span>
                )}
              </span>
            ) : null}
            {proposal.expires_at && (
              <span className={expired ? 'text-red-600' : 'text-muted'}>
                {expired ? 'Expired' : 'Valid until'} {formatDate(proposal.expires_at)}
              </span>
            )}
          </div>
        </header>

        {proposal.status === 'accepted' && (
          <div className="card mb-6 border-green-200 bg-green-50/60 p-5">
            <p className="text-sm font-semibold text-green-800">Accepted</p>
            <p className="mt-1 text-sm text-green-700">
              Confirmed on {formatDate(proposal.accepted_at)}. Nothing else to do here.
            </p>
          </div>
        )}

        {proposal.status === 'rejected' && (
          <div className="card mb-6 p-5">
            <p className="text-sm font-semibold">Declined</p>
            <p className="mt-1 text-sm text-muted">
              Recorded as not going ahead. Get in touch if that changes.
            </p>
          </div>
        )}

        {expired && !decided && (
          <div className="card mb-6 border-amber-200 bg-amber-50/60 p-5">
            <p className="text-sm font-semibold text-amber-800">This proposal has expired</p>
            <p className="mt-1 text-sm text-amber-700">
              Reach out to {profile.email} and they can send an updated one.
            </p>
          </div>
        )}

        <article className="card p-6 sm:p-8">
          <ProposalPreview markdown={proposal.proposal_markdown} />
        </article>

        {openForDecision && (
          <div className="mt-6">
            <ProposalDecision
              token={params.token}
              defaultName={proposal.client_name ?? ''}
            />
          </div>
        )}

        <footer className="mt-10 text-center">
          <p className="text-sm text-muted">
            Questions? Email{' '}
            <a href={`mailto:${profile.email}`} className="font-medium text-ink hover:underline">
              {profile.email}
            </a>
          </p>
          <p className="mt-4 text-xs text-muted">Sent with SideHustleOS</p>
        </footer>
      </div>
    </div>
  );
}
