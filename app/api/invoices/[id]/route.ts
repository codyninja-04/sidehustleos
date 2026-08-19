import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, oneOf } from '@/lib/api';
import { calculateTotals, normaliseLineItems } from '@/lib/invoice-calc';
import { addDays } from '@/lib/format';

type Params = { params: { id: string } };

export async function GET(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (error) return fail(error.message, 500);
  if (!data) return fail('Invoice not found', 404);
  return ok({ invoice: data });
}

/**
 * PATCH /api/invoices/[id]
 *
 * Line items and dates may only change while the invoice is still a draft.
 * Once it has been sent the client is holding a copy, so quietly editing the
 * amounts underneath them is not something this app will do. Notes and
 * cancellation stay available at any point.
 */
export async function PATCH(request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile, userId } = gate.session;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const editsFinancials =
    'line_items' in body ||
    'discount_amount' in body ||
    'issue_date' in body ||
    'payment_terms_days' in body;

  if (editsFinancials && invoice.status !== 'draft') {
    return fail('This invoice has already been sent, so its figures are locked', 409);
  }

  if ('line_items' in body) {
    const items = normaliseLineItems(body.line_items);
    if (items.length === 0) return fail('Add at least one line item');
    const totals = calculateTotals(items, {
      discount: num(body.discount_amount) ?? Number(invoice.discount_amount ?? 0),
      gstRate: profile.gst_rate,
      gstRegistered: profile.is_gst_registered,
    });
    updates.line_items = items;
    updates.subtotal = totals.subtotal;
    updates.discount_amount = totals.discount_amount;
    updates.gst_amount = totals.gst_amount;
    updates.total = totals.total;
  }

  if ('issue_date' in body || 'payment_terms_days' in body) {
    const issueDate = text(body.issue_date, 10) ?? invoice.issue_date;
    const terms = Math.min(
      Math.max(Math.round(num(body.payment_terms_days) ?? invoice.payment_terms_days), 0),
      180
    );
    updates.issue_date = issueDate;
    updates.payment_terms_days = terms;
    updates.due_date = addDays(issueDate, terms);
  }

  if ('notes' in body) updates.notes = text(body.notes, 2000);
  if ('client_email' in body) updates.client_email = text(body.client_email, 160);

  // The only status move allowed from here is cancelling. Sending and marking
  // paid each have their own route because they do more than set a field.
  if ('status' in body) {
    const status = oneOf(body.status, ['cancelled', 'draft'] as const);
    if (!status) return fail('Use the send or mark paid actions to change status');
    if (status === 'draft' && invoice.status !== 'cancelled') {
      return fail('Only a cancelled invoice can go back to draft');
    }
    updates.status = status;
  }

  const { data, error } = await supabase
    .from('invoices')
    .update(updates)
    .eq('id', params.id)
    .eq('user_id', userId)
    .select('*, project:projects(id, name)')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ invoice: data });
}

// DELETE /api/invoices/[id] — drafts only. Anything sent gets cancelled
// instead, so the numbering stays continuous for tax purposes.
export async function DELETE(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('status, time_entry_ids')
    .eq('id', params.id)
    .eq('user_id', gate.session.userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);
  if (invoice.status !== 'draft') {
    return fail('Only drafts can be deleted. Cancel this one instead.', 409);
  }

  // Release exactly the hours this draft consumed, so they can go onto a
  // replacement invoice instead of being stranded as billed.
  const entryIds: string[] = invoice.time_entry_ids ?? [];
  if (entryIds.length > 0) {
    await supabase
      .from('time_entries')
      .update({ is_invoiced: false })
      .in('id', entryIds)
      .eq('user_id', gate.session.userId);
  }

  const { error } = await supabase
    .from('invoices')
    .delete()
    .eq('id', params.id)
    .eq('user_id', gate.session.userId);

  if (error) return fail(error.message, 500);
  return ok({ deleted: true });
}
