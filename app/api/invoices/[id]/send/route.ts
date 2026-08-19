import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text } from '@/lib/api';
import { sendInvoiceEmail } from '@/lib/email/resend';
import type { Invoice } from '@/lib/types';

type Params = { params: { id: string } };

/**
 * POST /api/invoices/[id]/send
 *
 * Emails the invoice link and moves it out of draft. If Resend is not
 * configured the invoice is still marked as sent and the response says the
 * mail did not go out, which is the honest outcome when you are running this
 * locally without an API key.
 */
export async function POST(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile, userId } = gate.session;

  const body = await readJson<Record<string, unknown>>(request);
  const overrideEmail = text(body?.client_email, 160);

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('id', params.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);
  if (invoice.status === 'cancelled') return fail('That invoice was cancelled', 409);
  if (invoice.status === 'paid') return fail('That invoice is already paid', 409);

  const recipient = overrideEmail ?? invoice.client_email;
  if (!recipient) return fail('Add an email address for this client first');

  const payload = { ...invoice, client_email: recipient } as Invoice;

  let emailed = false;
  try {
    emailed = await sendInvoiceEmail(payload, profile);
  } catch (err) {
    console.error('Invoice email failed', err);
    return fail('The invoice could not be emailed. Check the address and try again.', 502);
  }

  const { data: updated, error } = await supabase
    .from('invoices')
    .update({
      status: invoice.status === 'draft' ? 'sent' : invoice.status,
      client_email: recipient,
      sent_at: invoice.sent_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('user_id', userId)
    .select('*, project:projects(id, name)')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ invoice: updated, emailed });
}
