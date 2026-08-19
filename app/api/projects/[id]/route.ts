import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, oneOf, stringArray } from '@/lib/api';
import type { PricingType, ProjectStatus } from '@/lib/types';

type Params = { params: { id: string } };

const STATUSES = [
  'scoping',
  'proposal_sent',
  'active',
  'on_hold',
  'completed',
  'cancelled',
] as const satisfies readonly ProjectStatus[];

const PRICING = ['fixed', 'hourly', 'retainer'] as const satisfies readonly PricingType[];

export async function GET(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, company)')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (error) return fail(error.message, 500);
  if (!data) return fail('Project not found', 404);
  return ok({ project: data });
}

/**
 * PATCH /api/projects/[id] — also the endpoint the kanban uses to move a card
 * between columns, which is why a status only payload is valid on its own.
 */
export async function PATCH(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const set = (key: string, value: unknown) => {
    if (key in body) updates[key] = value;
  };

  set('name', text(body.name, 160));
  set('client_id', text(body.client_id, 40));
  set('description', text(body.description, 4000));
  set('project_type', text(body.project_type, 60));
  set('start_date', text(body.start_date, 10));
  set('deadline', text(body.deadline, 10));
  set('fixed_price', num(body.fixed_price));
  set('hourly_rate', num(body.hourly_rate));
  set('estimated_hours', num(body.estimated_hours));
  if ('deliverables' in body) updates.deliverables = stringArray(body.deliverables);

  if ('status' in body) {
    const status = oneOf(body.status, STATUSES);
    if (!status) return fail('Unknown project status');
    updates.status = status;
  }

  if ('pricing_type' in body) {
    const pricing = oneOf(body.pricing_type, PRICING);
    updates.pricing_type = pricing;
    // Switching model should not leave a stale rate behind on the invoice
    // builder, so clear whichever number no longer applies.
    if (pricing === 'fixed') updates.hourly_rate = null;
    if (pricing === 'hourly') updates.fixed_price = null;
  }

  if ('name' in body && !updates.name) return fail('Give the project a name');

  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .update(updates)
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .select('*, client:clients(id, name, company)')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ project: data });
}

// DELETE /api/projects/[id] — time entries go with it, invoices survive with
// their project link nulled so paid history is never lost.
export async function DELETE(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', params.id)
    .eq('user_id', gate.session.userId);

  if (error) return fail(error.message, 500);
  return ok({ deleted: true });
}
