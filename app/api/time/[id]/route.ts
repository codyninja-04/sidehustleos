import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, bool } from '@/lib/api';

type Params = { params: { id: string } };

/**
 * PATCH /api/time/[id]
 *
 * `stop: true` closes a running timer and computes its duration server side,
 * so the logged minutes never depend on a browser clock. Everything else is an
 * ordinary edit to an already logged entry.
 */
export async function PATCH(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const supabase = createClient();
  const { data: entry } = await supabase
    .from('time_entries')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (!entry) return fail('Time entry not found', 404);
  if (entry.is_invoiced) return fail('That entry is already on an invoice', 409);

  const updates: Record<string, unknown> = {};

  if (body.stop === true) {
    if (entry.ended_at) return fail('That timer has already been stopped', 409);
    const end = new Date();
    const start = new Date(entry.started_at);
    updates.ended_at = end.toISOString();
    updates.duration_minutes = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / 60_000)
    );
  }

  if ('description' in body) updates.description = text(body.description, 500);
  if ('is_billable' in body) updates.is_billable = bool(body.is_billable, true);

  // Editing the times on a finished entry, for a timer left running overnight.
  const newStart = text(body.started_at, 40);
  const newEnd = text(body.ended_at, 40);
  if (newStart || newEnd) {
    const start = new Date(newStart ?? entry.started_at);
    const end = new Date(newEnd ?? entry.ended_at ?? new Date().toISOString());
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return fail('Those times are not valid');
    }
    if (end <= start) return fail('The end time has to be after the start time');
    updates.started_at = start.toISOString();
    updates.ended_at = end.toISOString();
    updates.duration_minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  }

  if (Object.keys(updates).length === 0) return fail('Nothing to update');

  const { data, error } = await supabase
    .from('time_entries')
    .update(updates)
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ entry: data });
}

// DELETE /api/time/[id] — also the way to discard a timer you started by
// mistake, since a running entry has no duration to keep.
export async function DELETE(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data: entry } = await supabase
    .from('time_entries')
    .select('is_invoiced')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (!entry) return fail('Time entry not found', 404);
  if (entry.is_invoiced) return fail('That entry is already on an invoice', 409);

  const { error } = await supabase
    .from('time_entries')
    .delete()
    .eq('id', params.id)
    .eq('user_id', gate.session.userId);

  if (error) return fail(error.message, 500);
  return ok({ deleted: true });
}
