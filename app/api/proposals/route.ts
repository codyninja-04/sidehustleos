import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, oneOf } from '@/lib/api';
import { addDays, todaySG } from '@/lib/format';
import type { PricingType } from '@/lib/types';

const PRICING = ['fixed', 'hourly', 'retainer'] as const satisfies readonly PricingType[];

export async function GET() {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .eq('user_id', gate.session.userId)
    .order('created_at', { ascending: false });

  if (error) return fail(error.message, 500);
  return ok({ proposals: data ?? [] });
}

/**
 * POST /api/proposals — save a proposal.
 *
 * Optionally spins up the matching project at the same time, so accepting the
 * work later does not mean retyping everything you already described here.
 */
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { userId } = gate.session;

  const body = await readJson<Record<string, unknown>>(request);
  const title = text(body?.project_title, 160);
  const markdown = text(body?.proposal_markdown, 20000);

  if (!title) return fail('Give the proposal a title');
  if (!markdown) return fail('The proposal has no content yet');

  const validDays = Math.min(Math.max(Math.round(num(body?.valid_days) ?? 14), 1), 120);

  const supabase = createClient();
  const { data, error } = await supabase
    .from('proposals')
    .insert({
      user_id: userId,
      client_id: text(body?.client_id, 40),
      project_id: text(body?.project_id, 40),
      project_title: title,
      project_type: text(body?.project_type, 60),
      proposal_markdown: markdown,
      quoted_amount: num(body?.quoted_amount),
      pricing_type: oneOf(body?.pricing_type, PRICING),
      client_name: text(body?.client_name, 120),
      client_email: text(body?.client_email, 160),
      expires_at: `${addDays(todaySG(), validDays)}T23:59:59+08:00`,
      status: 'draft',
    })
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ proposal: data }, 201);
}
