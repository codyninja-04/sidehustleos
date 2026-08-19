import { anthropic, textOf, CLAUDE_MODEL } from '@/lib/claude/client';

export interface ProposalParams {
  projectTitle: string;
  projectType: string;
  clientName: string;
  clientIndustry: string;
  projectBrief: string;
  deliverables: string[];
  timeline: string;
  pricingType: 'fixed' | 'hourly' | 'retainer';
  quotedAmount: number;
  freelancerName: string;
  freelancerSpecialty: string;
  validDays: number;
}

const SYSTEM = `You write professional freelance project proposals for Singapore freelancers. Your proposals are confident, clear, and protect the freelancer's scope while being friendly and client-focused.

A strong proposal:
- Opens with what you understand about the client's need (shows you listened)
- States clearly what's included and what's NOT included (protects against scope creep)
- Shows timeline with milestones, not just an end date
- Explains the investment clearly, what they get for the money
- Closes with a clear call to action and expiry

Singapore business context: many SG clients are used to direct, professional proposals. Don't be overly casual but don't be stiff either. Be warm and direct. Use SGD for all money. Never invent credentials, past clients or case studies for the freelancer.

Format as clean Markdown that will render on a proposal page. Use ## for section headings, never a top level # since the page already shows the title. Do not wrap the output in a code fence.`;

function pricingLine(params: ProposalParams): string {
  if (params.pricingType === 'fixed') return `Fixed price: SGD $${params.quotedAmount}`;
  if (params.pricingType === 'retainer') return `Monthly retainer: SGD $${params.quotedAmount}/month`;
  return `Hourly rate: SGD $${params.quotedAmount}/hour`;
}

export async function writeProposal(params: ProposalParams): Promise<string> {
  const response = await anthropic().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1600,
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Write a proposal for:

Project: ${params.projectTitle} (${params.projectType})
Client: ${params.clientName}${params.clientIndustry ? ` (${params.clientIndustry})` : ''}
Brief: ${params.projectBrief}
Deliverables: ${params.deliverables.filter(Boolean).join(', ') || 'To be confirmed with the client'}
Timeline: ${params.timeline}
Pricing: ${pricingLine(params)}
Freelancer: ${params.freelancerName}${
          params.freelancerSpecialty ? ` (${params.freelancerSpecialty})` : ''
        }
This proposal is valid for ${params.validDays} days.`,
      },
    ],
  });

  return textOf(response);
}
