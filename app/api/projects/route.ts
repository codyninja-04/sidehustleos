import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, oneOf, stringArray } from '@/lib/api';
import { activeProjectCount, limitsFor, UPGRADE_COPY } from '@/lib/plan';
import type { PricingType, ProjectStatus } from '@/lib/types';

const STATUSES = [
  'scoping',
  'proposal_sent',
  'active',
  'on_hold',
  'completed',
  'cancelled',
] as const satisfies readonly ProjectStatus[];

const PRICING = ['fixed', 'hourly', 'retainer'] as const satisfies readonly PricingType[];

// GET /api/projects — every project with its client, newest first.
export async function GET() {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, company)')
    .eq('user_id', gate.session.userId)
    .order('created_at', { ascending: false });

  if (error) return fail(error.message, 500);
  return ok({ projects: data ?? [] });
}

// POST /api/projects — create a project, subject to the free tier cap.
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  const name = text(body?.name, 160);
  if (!name) return fail('Give the project a name');

  const limits = limitsFor(gate.session.profile.plan);
  if (Number.isFinite(limits.activeProjects)) {
    const current = await activeProjectCount(gate.session.userId);
    if (current >= limits.activeProjects) {
      return fail(`${UPGRADE_COPY.activeProjects} Upgrade to Pro for unlimited.`, 402);
    }
  }

  const pricingType = oneOf(body?.pricing_type, PRICING);

  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: gate.session.userId,
      client_id: text(body?.client_id, 40),
      name,
      description: text(body?.description, 4000),
      project_type: text(body?.project_type, 60),
      status: oneOf(body?.status, STATUSES) ?? 'scoping',
      start_date: text(body?.start_date, 10),
      deadline: text(body?.deadline, 10),
      pricing_type: pricingType,
      fixed_price: pricingType === 'hourly' ? null : num(body?.fixed_price),
      hourly_rate: pricingType === 'fixed' ? null : num(body?.hourly_rate),
      estimated_hours: num(body?.estimated_hours),
      deliverables: stringArray(body?.deliverables),
    })
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ project: data }, 201);
}
