import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text } from '@/lib/api';

type Params = { params: { id: string } };

// PATCH /api/clients/[id] — edit a client. RLS keeps this to your own rows.
export async function PATCH(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const updates: Record<string, unknown> = {};
  const set = (key: string, value: unknown) => {
    if (key in body) updates[key] = value;
  };

  set('name', text(body.name, 120));
  set('company', text(body.company, 120));
  set('email', text(body.email, 160));
  set('phone', text(body.phone, 40));
  set('contact_person', text(body.contact_person, 120));
  set('billing_address', text(body.billing_address, 300));
  set('notes', text(body.notes, 2000));

  if ('name' in body && !updates.name) return fail('A client name is required');

  const supabase = createClient();
  const { data, error } = await supabase
    .from('clients')
    .update(updates)
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ client: data });
}

// DELETE /api/clients/[id] — projects and invoices survive with their client
// link nulled out, since an old invoice must keep its snapshotted details.
export async function DELETE(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { error } = await supabase
    .from('clients')
    .delete()
    .eq('id', params.id)
    .eq('user_id', gate.session.userId);

  if (error) return fail(error.message, 500);
  return ok({ deleted: true });
}
