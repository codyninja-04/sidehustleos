import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, bool } from '@/lib/api';
import { generateChaseMessage } from '@/lib/claude/invoice-chaser';
import { sendChaseEmail } from '@/lib/email/resend';
import { can } from '@/lib/plan';
import { amountOutstanding, daysOverdue } from '@/lib/status';
import { billingName } from '@/lib/session';
import { formatDate } from '@/lib/format';
import type { Invoice } from '@/lib/types';

type Params = { params: { id: string } };

/**
 * POST /api/invoices/[id]/chase
 *
 * Two calls behind one route, matching the flow in the spec: Claude drafts the
 * follow-up, the freelancer glances at it, then the same route sends it. The
 * chase counter only moves when something actually goes out, so a draft you
 * looked at and closed does not escalate the tone next time.
 */
export async function POST(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile, userId, email } = gate.session;

  if (!can(profile.plan, 'invoiceChaser')) {
    return fail('The invoice chaser is part of Pro', 402);
  }

  const body = await readJson<Record<string, unknown>>(request);
  const send = bool(body?.send);

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('id', params.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);
  if (invoice.status === 'paid') return fail('That invoice is already paid', 409);
  if (invoice.status === 'draft') return fail('Send the invoice before chasing it', 409);
  if (invoice.status === 'cancelled') return fail('That invoice was cancelled', 409);
  if (!invoice.client_email) return fail('Add an email address for this client first');

  const typed = invoice as Invoice;
  const nextChase = Number(invoice.chase_count ?? 0) + 1;

  const paymentDetails = [
    invoice.paynow_number ? `PayNow ${invoice.paynow_number}` : null,
    invoice.bank_details,
  ]
    .filter(Boolean)
    .join('. ') || 'Payment details are on the invoice.';

  // On send, the caller passes back the subject and body it previewed, so what
  // the client receives is exactly what the freelancer approved.
  let subject = text(body?.subject, 200);
  let messageBody = text(body?.body, 4000);

  if (!send || !subject || !messageBody) {
    try {
      const drafted = await generateChaseMessage({
        clientName: invoice.client_name,
        invoiceNumber: invoice.invoice_number,
        invoiceAmount: Number(invoice.total),
        outstanding: amountOutstanding(typed),
        dueDate: formatDate(invoice.due_date),
        daysOverdue: daysOverdue(typed),
        chaseCount: nextChase,
        projectName: typed.project?.name ?? 'your project',
        freelancerName: billingName(profile),
        paymentDetails,
      });
      subject = drafted.subject;
      messageBody = drafted.body;
    } catch (err) {
      console.error('Chase generation failed', err);
      return fail('Claude could not draft the follow-up. Try again in a moment.', 502);
    }
  }

  if (!send) {
    return ok({ draft: { subject, body: messageBody }, chase_number: nextChase });
  }

  let emailed = false;
  try {
    emailed = await sendChaseEmail({
      to: invoice.client_email,
      replyTo: profile.email || email,
      subject: subject!,
      body: messageBody!,
      invoice: typed,
      fromName: billingName(profile),
    });
  } catch (err) {
    console.error('Chase email failed', err);
    return fail('The follow-up could not be sent. Check the address and try again.', 502);
  }

  const { data: updated, error } = await supabase
    .from('invoices')
    .update({
      chase_count: nextChase,
      last_chased_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('user_id', userId)
    .select('*, project:projects(id, name)')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ invoice: updated, emailed, chase_number: nextChase });
}
