import { anthropic, textOf, parseJson, CLAUDE_MODEL } from '@/lib/claude/client';

export interface ChaseParams {
  clientName: string;
  invoiceNumber: string;
  invoiceAmount: number;
  outstanding: number;
  dueDate: string;
  daysOverdue: number;
  chaseCount: number;
  projectName: string;
  freelancerName: string;
  paymentDetails: string;
}

export interface ChaseMessage {
  subject: string;
  body: string;
}

const SYSTEM = `You write invoice follow-up emails for Singapore freelancers. Tone escalates with each chase but never becomes aggressive or rude.

Chase 1 (friendly): Assume they forgot. Light, no pressure.
Chase 2 (firmer): Note that it's been X days, reiterate payment details, ask for an update.
Chase 3 and beyond (formal): Reference the outstanding amount and days overdue, request payment or an explicit response by a specific date. Mention that you may need to escalate.

Always:
- Keep the body under 100 words
- Include payment details at the bottom
- Do not apologise for chasing, you are owed money
- Do not invent late fees, legal threats or contract clauses you were not given
- Plain text body, no markdown, use \\n for line breaks

Return valid JSON only: { "subject": string, "body": string }`;

export async function generateChaseMessage(params: ChaseParams): Promise<ChaseMessage> {
  const tone =
    params.chaseCount <= 1
      ? 'friendly reminder'
      : params.chaseCount === 2
        ? 'firmer, slightly more formal'
        : 'formal and serious, mentioning next steps if not resolved';

  const response = await anthropic().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 600,
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Chase #${params.chaseCount} (${tone})
Client: ${params.clientName}
Invoice: ${params.invoiceNumber}, total SGD $${params.invoiceAmount.toFixed(2)}
Outstanding: SGD $${params.outstanding.toFixed(2)}
Due: ${params.dueDate} (${params.daysOverdue} days overdue)
Project: ${params.projectName}
From: ${params.freelancerName}
Payment: ${params.paymentDetails}

Write the follow-up email.`,
      },
    ],
  });

  const parsed = parseJson<Partial<ChaseMessage>>(textOf(response) || '{}');
  return {
    subject: parsed.subject?.trim() || `Invoice ${params.invoiceNumber}`,
    body: parsed.body?.trim() || '',
  };
}
