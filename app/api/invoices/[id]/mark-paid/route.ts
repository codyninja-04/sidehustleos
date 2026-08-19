import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, num, text } from '@/lib/api';
import { round2 } from '@/lib/invoice-calc';

type Params = { params: { id: string } };

/**
 * POST /api/invoices/[id]/mark-paid
 *
 * Records a payment. Sending no amount means "paid in full", which is the
 * common case: the client PayNows the exact figure and you tap the button.
 * A smaller amount lands the invoice on partial instead.
 */
export async function POST(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);
  if (invoice.status === 'cancelled') return fail('That invoice was cancelled', 409);

  const total = Number(invoice.total);
  const alreadyPaid = Number(invoice.paid_amount ?? 0);

  const requested = num(body?.amount);
  const payment = requested === null ? total - alreadyPaid : round2(requested);
  if (payment <= 0) return fail('Enter an amount greater than zero');

  const paidAmount = round2(Math.min(alreadyPaid + payment, total));
  const settled = paidAmount >= total - 0.005;
  const paidAt = text(body?.paid_at, 40) ?? new Date().toISOString();

  const { data, error } = await supabase
    .from('invoices')
    .update({
      paid_amount: paidAmount,
      status: settled ? 'paid' : 'partial',
      paid_at: settled ? paidAt : invoice.paid_at,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .select('*, project:projects(id, name)')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ invoice: data, settled });
}

// DELETE — undo a payment recorded by mistake, back to whatever it was before.
export async function DELETE(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('sent_at')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);

  const { data, error } = await supabase
    .from('invoices')
    .update({
      paid_amount: 0,
      paid_at: null,
      status: invoice.sent_at ? 'sent' : 'draft',
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .select('*, project:projects(id, name)')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ invoice: data });
}
