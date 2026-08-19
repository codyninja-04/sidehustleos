import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { fail } from '@/lib/api';
import { renderInvoicePdf } from '@/lib/pdf/invoice-pdf';
import type { FreelancerProfile, Invoice } from '@/lib/types';

type Params = { params: { token: string } };

/**
 * GET /api/public/invoice/[token]/pdf
 *
 * Lets the client download their own copy from the public invoice page. The
 * token is the only credential, so the lookup is scoped to it exactly and the
 * profile is fetched by the invoice's owner rather than anything user supplied.
 */
export async function GET(_request: Request, { params }: Params) {
  const token = params.token;
  if (!/^[a-f0-9]{16,48}$/.test(token)) return fail('Not found', 404);

  const supabase = createServiceClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('public_token', token)
    .maybeSingle();

  if (!invoice || invoice.status === 'draft' || invoice.status === 'cancelled') {
    return fail('Not found', 404);
  }

  const { data: profile } = await supabase
    .from('freelancer_profiles')
    .select('*')
    .eq('user_id', invoice.user_id)
    .maybeSingle();

  if (!profile) return fail('Not found', 404);

  const pdf = await renderInvoicePdf(invoice as Invoice, profile as FreelancerProfile);
  const filename = `${invoice.invoice_number}.pdf`.replace(/[^a-z0-9.\-]/gi, '-');

  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
