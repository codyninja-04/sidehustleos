import { createServiceClient } from '@/lib/supabase/server';
import { readJson, fail, ok, text } from '@/lib/api';
import { notifyFreelancer, appUrl } from '@/lib/email/resend';
import { formatMoney } from '@/lib/format';

type Params = { params: { token: string } };

/**
 * POST /api/public/proposal/[token]/accept
 *
 * The client accepting from the public page. No session exists here, so the
 * token is the credential and every query is scoped to it. Accepting is
 * idempotent: a second click returns the same answer rather than erroring at
 * someone who just double tapped.
 */
export async function POST(request: Request, { params }: Params) {
  const token = params.token;
  if (!/^[a-f0-9]{16,48}$/.test(token)) return fail('Not found', 404);

  const body = await readJson<Record<string, unknown>>(request);
  const acceptedBy = text(body?.accepted_by, 120);

  const supabase = createServiceClient();
  const { data: proposal } = await supabase
    .from('proposals')
    .select('*')
    .eq('public_token', token)
    .maybeSingle();

  if (!proposal || proposal.status === 'draft') return fail('Not found', 404);
  if (proposal.status === 'accepted') return ok({ accepted: true, already: true });
  if (proposal.status === 'rejected') return fail('This proposal was already declined', 409);

  if (proposal.expires_at && new Date(proposal.expires_at) < new Date()) {
    await supabase.from('proposals').update({ status: 'expired' }).eq('id', proposal.id);
    return fail('This proposal has expired. Please get in touch for a fresh one.', 410);
  }

  const { error } = await supabase
    .from('proposals')
    .update({
      status: 'accepted',
      accepted_at: new Date().toISOString(),
      client_name: acceptedBy ?? proposal.client_name,
    })
    .eq('id', proposal.id);

  if (error) return fail(error.message, 500);

  // Move the linked project along, since accepted work is active work.
  if (proposal.project_id) {
    await supabase
      .from('projects')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', proposal.project_id)
      .in('status', ['scoping', 'proposal_sent']);
  }

  const { data: profile } = await supabase
    .from('freelancer_profiles')
    .select('email')
    .eq('user_id', proposal.user_id)
    .maybeSingle();

  if (profile?.email) {
    await notifyFreelancer({
      to: profile.email,
      subject: `Proposal accepted: ${proposal.project_title}`,
      headline: 'Your proposal was accepted',
      detail: `${acceptedBy || proposal.client_name || 'The client'} accepted "${
        proposal.project_title
      }"${proposal.quoted_amount ? ` at ${formatMoney(proposal.quoted_amount)}` : ''}. Time to get started.`,
      href: `${appUrl()}/proposals`,
      cta: 'Open SideHustleOS',
    });
  }

  return ok({ accepted: true });
}

/** The client declining. Kept separate so the copy can stay gracious. */
export async function DELETE(_request: Request, { params }: Params) {
  const token = params.token;
  if (!/^[a-f0-9]{16,48}$/.test(token)) return fail('Not found', 404);

  const supabase = createServiceClient();
  const { data: proposal } = await supabase
    .from('proposals')
    .select('id, status')
    .eq('public_token', token)
    .maybeSingle();

  if (!proposal || proposal.status === 'draft') return fail('Not found', 404);
  if (proposal.status === 'accepted') return fail('This proposal was already accepted', 409);

  const { error } = await supabase
    .from('proposals')
    .update({ status: 'rejected' })
    .eq('id', proposal.id);

  if (error) return fail(error.message, 500);
  return ok({ declined: true });
}
