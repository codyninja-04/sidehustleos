import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, oneOf, stringArray } from '@/lib/api';
import { adviseRate } from '@/lib/claude/rate-advisor';
import type { PricingType } from '@/lib/types';

const PRICING = ['fixed', 'hourly', 'retainer'] as const satisfies readonly PricingType[];
const EXPERIENCE = ['new', 'intermediate', 'experienced'] as const;

/**
 * POST /api/rate/advise — what should this job cost.
 *
 * The freelancer's own completed projects are pulled in as context, since what
 * they have actually been paid is a far better anchor than a generic market
 * range. Available on the free plan, because underpricing is the expensive
 * mistake this app exists to stop.
 */
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { userId } = gate.session;

  const body = await readJson<Record<string, unknown>>(request);
  const scope = text(body?.scope, 4000);
  if (!scope || scope.length < 15) {
    return fail('Describe the work in a sentence or two first');
  }

  const supabase = createClient();
  const { data: past } = await supabase
    .from('projects')
    .select('project_type, fixed_price, hourly_rate, total_hours_tracked, total_invoiced')
    .eq('user_id', userId)
    .in('status', ['active', 'completed'])
    .order('created_at', { ascending: false })
    .limit(12);

  const pastRates = (past ?? [])
    .map((project) => ({
      project_type: project.project_type,
      amount: Number(project.fixed_price ?? project.total_invoiced ?? 0),
      hours: project.total_hours_tracked ? Number(project.total_hours_tracked) : null,
    }))
    .filter((row) => row.amount > 0);

  try {
    const advice = await adviseRate({
      projectType: text(body?.project_type, 60) ?? 'freelance project',
      scope,
      deliverables: stringArray(body?.deliverables),
      timeline: text(body?.timeline, 200) ?? '',
      clientType: text(body?.client_type, 80) ?? 'small business',
      experienceLevel: oneOf(body?.experience_level, EXPERIENCE) ?? 'intermediate',
      pricingType: oneOf(body?.pricing_type, PRICING) ?? 'fixed',
      pastRates,
    });
    return ok({ advice });
  } catch (err) {
    console.error('Rate advice failed', err);
    return fail('Claude could not price this one. Try again in a moment.', 502);
  }
}
