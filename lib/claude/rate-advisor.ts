import { anthropic, textOf, parseJson, CLAUDE_MODEL } from '@/lib/claude/client';
import type { RateAdvice } from '@/lib/types';

export interface RateAdviceParams {
  projectType: string;
  scope: string;
  deliverables: string[];
  timeline: string;
  clientType: string;
  experienceLevel: 'new' | 'intermediate' | 'experienced';
  pricingType: 'fixed' | 'hourly' | 'retainer';
  /** What the freelancer has actually charged before, if we have any history. */
  pastRates: Array<{ project_type: string | null; amount: number; hours: number | null }>;
}

const SYSTEM = `You advise Singapore freelancers on what to charge for a piece of client work. You are on the freelancer's side: most side hustlers underprice badly, so you push back on rates that are too low, but you stay realistic about the Singapore market.

Consider:
- Typical SGD rates in Singapore for this kind of work in 2025
- Whether the client is a startup, SME, MNC, agency or an individual, since budgets differ a lot
- Revision rounds, meetings and admin time that beginners forget to price in
- Scope risk: vague briefs deserve a higher number or a tighter scope

If the freelancer's own past rates are provided, weight them heavily. They tell you what this person can actually command today.

Return valid JSON only, no prose and no code fence:
{
  "suggested_low": number,     // SGD, the floor you would not go below
  "suggested_high": number,    // SGD, achievable with a confident pitch
  "recommended": number,       // SGD, the single number to quote
  "unit": "project" | "hour",
  "estimated_hours": number | null,   // realistic total hours including admin
  "reasoning": string,         // 2 to 4 sentences, direct and specific
  "scope_risks": string[]      // 2 to 4 short phrases on what could blow up the scope
}`;

export async function adviseRate(params: RateAdviceParams): Promise<RateAdvice> {
  const history = params.pastRates.length
    ? params.pastRates
        .map(
          (r) =>
            `- ${r.project_type ?? 'unspecified'}: $${r.amount}${r.hours ? ` over ${r.hours}h` : ''}`
        )
        .join('\n')
    : 'No past projects logged yet.';

  const response = await anthropic().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 900,
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Price this project.

Type: ${params.projectType}
Scope: ${params.scope}
Deliverables: ${params.deliverables.filter(Boolean).join(', ') || 'Not itemised yet'}
Timeline: ${params.timeline || 'Not specified'}
Client: ${params.clientType}
Freelancer experience: ${params.experienceLevel}
Wants to quote as: ${params.pricingType}

Their past rates:
${history}`,
      },
    ],
  });

  const parsed = parseJson<Partial<RateAdvice>>(textOf(response) || '{}');

  const low = Number(parsed.suggested_low ?? 0);
  const high = Number(parsed.suggested_high ?? 0);

  return {
    suggested_low: Math.round(low),
    suggested_high: Math.round(Math.max(high, low)),
    recommended: Math.round(Number(parsed.recommended ?? (low + high) / 2)),
    unit: parsed.unit === 'hour' ? 'hour' : 'project',
    estimated_hours:
      parsed.estimated_hours != null && Number.isFinite(Number(parsed.estimated_hours))
        ? Number(parsed.estimated_hours)
        : null,
    reasoning: parsed.reasoning?.trim() || 'No reasoning returned.',
    scope_risks: Array.isArray(parsed.scope_risks)
      ? parsed.scope_risks.map(String).slice(0, 5)
      : [],
  };
}
