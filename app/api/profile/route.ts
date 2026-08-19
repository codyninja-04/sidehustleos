import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, bool, oneOf } from '@/lib/api';

// PATCH /api/profile — update business identity, tax, payment and invoice
// defaults. Only fields present in the body are touched, so the two settings
// pages can each save their own slice without clobbering the other.
export async function PATCH(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail('Invalid request body');

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const set = (key: string, value: unknown) => {
    if (key in body) updates[key] = value;
  };

  set('display_name', text(body.display_name, 120));
  set('business_name', text(body.business_name, 120));
  set('uen', text(body.uen, 40));
  set('phone', text(body.phone, 40));
  set('address', text(body.address, 300));
  set('is_gst_registered', bool(body.is_gst_registered));
  set('paynow_number', text(body.paynow_number, 40));
  set('paynow_type', oneOf(body.paynow_type, ['mobile', 'uen'] as const) ?? 'mobile');
  set('bank_name', text(body.bank_name, 80));
  set('bank_account_number', text(body.bank_account_number, 60));
  set('invoice_prefix', text(body.invoice_prefix, 10));
  set('logo_url', text(body.logo_url, 500));
  set('brand_color', text(body.brand_color, 20));

  if ('gst_rate' in body) {
    const rate = num(body.gst_rate);
    updates.gst_rate = rate === null ? 0.09 : Math.min(Math.max(rate, 0), 1);
  }
  if ('default_payment_terms_days' in body) {
    const days = num(body.default_payment_terms_days);
    updates.default_payment_terms_days = Math.min(Math.max(Math.round(days ?? 14), 0), 180);
  }

  // display_name backs the business name on every invoice, so it may not be
  // cleared to nothing.
  if ('display_name' in body && !updates.display_name) {
    return fail('Your name cannot be empty');
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from('freelancer_profiles')
    .update(updates)
    .eq('user_id', gate.session.userId)
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok({ profile: data });
}
