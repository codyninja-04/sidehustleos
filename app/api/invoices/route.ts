import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, stringArray } from '@/lib/api';
import { calculateTotals, normaliseLineItems } from '@/lib/invoice-calc';
import { invoicesThisMonth, limitsFor, UPGRADE_COPY } from '@/lib/plan';
import { addDays, todaySG } from '@/lib/format';

// GET /api/invoices — everything, newest first.
export async function GET() {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('user_id', gate.session.userId)
    .order('created_at', { ascending: false });

  if (error) return fail(error.message, 500);
  return ok({ invoices: data ?? [] });
}

/**
 * POST /api/invoices — raise an invoice.
 *
 * Totals are recomputed here rather than trusted from the browser, the invoice
 * number comes from an atomic counter in the database, and the client and
 * payment details are snapshotted onto the row so editing a client later never
 * rewrites an invoice that has already gone out.
 */
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile, userId } = gate.session;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const limits = limitsFor(profile.plan);
  if (Number.isFinite(limits.invoicesPerMonth)) {
    const used = await invoicesThisMonth(userId);
    if (used >= limits.invoicesPerMonth) {
      return fail(`${UPGRADE_COPY.invoicesPerMonth} Upgrade to Pro for unlimited.`, 402);
    }
  }

  const lineItems = normaliseLineItems(body.line_items);
  if (lineItems.length === 0) return fail('Add at least one line item');

  const totals = calculateTotals(lineItems, {
    discount: num(body.discount_amount) ?? 0,
    gstRate: profile.gst_rate,
    gstRegistered: profile.is_gst_registered,
  });
  if (totals.total <= 0) return fail('The invoice total has to be more than zero');

  const supabase = createClient();

  const projectId = text(body.project_id, 40);
  let clientId = text(body.client_id, 40);

  // Fall back to the project's client when the builder did not pass one.
  if (projectId && !clientId) {
    const { data: project } = await supabase
      .from('projects')
      .select('client_id')
      .eq('id', projectId)
      .eq('user_id', userId)
      .maybeSingle();
    clientId = project?.client_id ?? null;
  }

  let snapshot = {
    client_name: text(body.client_name, 120),
    client_email: text(body.client_email, 160),
    client_company: text(body.client_company, 120),
    client_address: text(body.client_address, 300),
  };

  if (clientId) {
    const { data: client } = await supabase
      .from('clients')
      .select('name, email, company, billing_address')
      .eq('id', clientId)
      .eq('user_id', userId)
      .maybeSingle();
    if (client) {
      snapshot = {
        client_name: snapshot.client_name ?? client.name,
        client_email: snapshot.client_email ?? client.email,
        client_company: snapshot.client_company ?? client.company,
        client_address: snapshot.client_address ?? client.billing_address,
      };
    }
  }

  if (!snapshot.client_name) return fail('Who is this invoice for?');

  const issueDate = text(body.issue_date, 10) ?? todaySG();
  const terms = Math.min(
    Math.max(Math.round(num(body.payment_terms_days) ?? profile.default_payment_terms_days), 0),
    180
  );

  const { data: invoiceNumber, error: numberError } = await supabase.rpc('next_invoice_number', {
    p_user_id: userId,
  });
  if (numberError || !invoiceNumber) {
    return fail(numberError?.message ?? 'Could not allocate an invoice number', 500);
  }

  const bankDetails =
    profile.bank_name && profile.bank_account_number
      ? `Bank transfer: ${profile.bank_name} ${profile.bank_account_number}`
      : null;

  const timeEntryIds = stringArray(body.time_entry_ids, 500, 40);

  const { data: invoice, error } = await supabase
    .from('invoices')
    .insert({
      user_id: userId,
      project_id: projectId,
      client_id: clientId,
      invoice_number: invoiceNumber,
      ...snapshot,
      line_items: lineItems,
      time_entry_ids: timeEntryIds,
      subtotal: totals.subtotal,
      discount_amount: totals.discount_amount,
      gst_amount: totals.gst_amount,
      total: totals.total,
      currency: profile.default_currency || 'SGD',
      issue_date: issueDate,
      due_date: addDays(issueDate, terms),
      payment_terms_days: terms,
      notes: text(body.notes, 2000),
      paynow_number: profile.paynow_number,
      paynow_type: profile.paynow_type ?? 'mobile',
      bank_details: bankDetails,
      status: 'draft',
    })
    .select('*, project:projects(id, name)')
    .single();

  if (error) return fail(error.message, 500);

  // Mark the time that went into this invoice so it is never billed twice.
  if (timeEntryIds.length > 0) {
    await supabase
      .from('time_entries')
      .update({ is_invoiced: true })
      .in('id', timeEntryIds)
      .eq('user_id', userId);
  }

  return ok({ invoice }, 201);
}
