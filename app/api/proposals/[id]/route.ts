import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, oneOf } from '@/lib/api';
import type { ProposalStatus } from '@/lib/types';

type Params = { params: { id: string } };

const STATUSES = [
  'draft',
  'sent',
  'accepted',
  'rejected',
  'expired',
] as const satisfies readonly ProposalStatus[];

export async function PATCH(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const updates: Record<string, unknown> = {};
  const set = (key: string, value: unknown) => {
    if (key in body) updates[key] = value;
  };

  set('project_title', text(body.project_title, 160));
  set('proposal_markdown', text(body.proposal_markdown, 20000));
  set('client_name', text(body.client_name, 120));
  set('client_email', text(body.client_email, 160));
  set('quoted_amount', num(body.quoted_amount));

  if ('status' in body) {
    const status = oneOf(body.status, STATUSES);
    if (!status) return fail('Unknown proposal status');
    updates.status = status;
    // Marking a proposal accepted is how a deal gets closed by hand, when the
    // client says yes over WhatsApp rather than on the proposal page.
    if (status === 'accepted') updates.accepted_at = new Date().toISOString();
  }

  if ('project_title' in body && !updates.project_title) return fail('A title is required');
  if (Object.keys(updates).length === 0) return fail('Nothing to update');

  const supabase = createClient();
  const { data, error } = await supabase
    .from('proposals')
    .update(updates)
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ proposal: data });
}

export async function DELETE(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { error } = await supabase
    .from('proposals')
    .delete()
    .eq('id', params.id)
    .eq('user_id', gate.session.userId);

  if (error) return fail(error.message, 500);
  return ok({ deleted: true });
}
