import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text } from '@/lib/api';
import { sendProposalEmail } from '@/lib/email/resend';
import type { Proposal } from '@/lib/types';

type Params = { params: { id: string } };

/**
 * POST /api/proposals/[id]/send
 *
 * Emails the proposal link and marks it sent. If the proposal is tied to a
 * project, that project moves to "proposal sent" too, so the kanban reflects
 * reality without a second click.
 */
export async function POST(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile, userId } = gate.session;

  const body = await readJson<Record<string, unknown>>(request);
  const overrideEmail = text(body?.client_email, 160);

  const supabase = createClient();
  const { data: proposal } = await supabase
    .from('proposals')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!proposal) return fail('Proposal not found', 404);

  const recipient = overrideEmail ?? proposal.client_email;
  if (!recipient) return fail('Add an email address for this client first');

  let emailed = false;
  try {
    emailed = await sendProposalEmail({ ...proposal, client_email: recipient } as Proposal, profile);
  } catch (err) {
    console.error('Proposal email failed', err);
    return fail('The proposal could not be emailed. Check the address and try again.', 502);
  }

  const { data: updated, error } = await supabase
    .from('proposals')
    .update({
      status: proposal.status === 'draft' ? 'sent' : proposal.status,
      client_email: recipient,
      sent_at: proposal.sent_at ?? new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) return fail(error.message, 500);

  if (proposal.project_id) {
    await supabase
      .from('projects')
      .update({ status: 'proposal_sent', updated_at: new Date().toISOString() })
      .eq('id', proposal.project_id)
      .eq('user_id', userId)
      .eq('status', 'scoping');
  }

  return ok({ proposal: updated, emailed });
}
