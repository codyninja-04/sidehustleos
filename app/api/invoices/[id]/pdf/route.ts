import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { withSession, fail } from '@/lib/api';
import { renderInvoicePdf } from '@/lib/pdf/invoice-pdf';
import { can } from '@/lib/plan';
import type { Invoice } from '@/lib/types';

type Params = { params: { id: string } };

// GET /api/invoices/[id]/pdf — stream the branded invoice PDF.
export async function GET(_request: Request, { params }: Params) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;
  const { profile, userId } = gate.session;

  if (!can(profile.plan, 'pdfDownload')) {
    return fail('PDF invoices are part of Pro', 402);
  }

  const supabase = createClient();
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('id', params.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!invoice) return fail('Invoice not found', 404);

  const pdf = await renderInvoicePdf(invoice as Invoice, profile);
  const filename = `${invoice.invoice_number}.pdf`.replace(/[^a-z0-9.\-]/gi, '-');

  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
