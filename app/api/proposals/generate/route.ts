import { withSession, readJson, fail, ok, text, num, oneOf, stringArray } from '@/lib/api';
import { writeProposal } from '@/lib/claude/proposal-writer';
import { can } from '@/lib/plan';
import { billingName } from '@/lib/session';
import type { PricingType } from '@/lib/types';

const PRICING = ['fixed', 'hourly', 'retainer'] as const satisfies readonly PricingType[];

/**
 * POST /api/proposals/generate — draft the proposal body with Claude.
 *
 * Nothing is written to the database here. The freelancer edits the markdown
 * and saves it separately, so a draft they did not like never leaves a row
 * behind on the proposals list.
 */
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile } = gate.session;

  if (!can(profile.plan, 'aiProposals')) {
    return fail('Claude written proposals are part of Pro', 402);
  }

  const body = await readJson<Record<string, unknown>>(request);
  const projectTitle = text(body?.project_title, 160);
  const projectBrief = text(body?.project_brief, 4000);

  if (!projectTitle) return fail('Give the project a title');
  if (!projectBrief || projectBrief.length < 20) {
    return fail('Describe the job in a sentence or two so the proposal has something to work with');
  }

  try {
    const markdown = await writeProposal({
      projectTitle,
      projectType: text(body?.project_type, 60) ?? 'freelance project',
      clientName: text(body?.client_name, 120) ?? 'the client',
      clientIndustry: text(body?.client_industry, 120) ?? '',
      projectBrief,
      deliverables: stringArray(body?.deliverables),
      timeline: text(body?.timeline, 200) ?? 'To be agreed',
      pricingType: oneOf(body?.pricing_type, PRICING) ?? 'fixed',
      quotedAmount: num(body?.quoted_amount) ?? 0,
      freelancerName: billingName(profile),
      freelancerSpecialty: text(body?.freelancer_specialty, 120) ?? '',
      validDays: Math.min(Math.max(Math.round(num(body?.valid_days) ?? 14), 1), 120),
    });

    if (!markdown) return fail('Claude returned an empty proposal. Try again.', 502);
    return ok({ markdown });
  } catch (err) {
    console.error('Proposal generation failed', err);
    return fail('Claude could not write the proposal. Try again in a moment.', 502);
  }
}
