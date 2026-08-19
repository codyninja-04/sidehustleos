import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text } from '@/lib/api';

// GET /api/clients — list, newest first. Used by the project and invoice forms.
export async function GET() {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', gate.session.userId)
    .order('name');

  if (error) return fail(error.message, 500);
  return ok({ clients: data ?? [] });
}

// POST /api/clients — create a client.
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  const name = text(body?.name, 120);
  if (!name) return fail('A client name is required');

  const supabase = createClient();
  const { data, error } = await supabase
    .from('clients')
    .insert({
      user_id: gate.session.userId,
      name,
      company: text(body?.company, 120),
      email: text(body?.email, 160),
      phone: text(body?.phone, 40),
      contact_person: text(body?.contact_person, 120),
      billing_address: text(body?.billing_address, 300),
      notes: text(body?.notes, 2000),
    })
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ client: data }, 201);
}
