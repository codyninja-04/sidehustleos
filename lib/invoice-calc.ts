import type { LineItem } from '@/lib/types';

/** Money is rounded to cents at every step so totals always reconcile. */
export function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export interface InvoiceTotals {
  subtotal: number;
  discount_amount: number;
  gst_amount: number;
  total: number;
}

/**
 * Single source of truth for invoice arithmetic, used by the builder in the
 * browser and again on the server before anything is written. GST applies to
 * the discounted subtotal, which is how IRAS expects it to be computed.
 */
export function calculateTotals(
  items: LineItem[],
  opts: { discount?: number; gstRate?: number; gstRegistered?: boolean }
): InvoiceTotals {
  const subtotal = round2(
    items.reduce((sum, item) => sum + lineTotal(item), 0)
  );
  const discount = round2(Math.min(Math.max(0, Number(opts.discount ?? 0)), subtotal));
  const taxable = round2(subtotal - discount);
  const gst = opts.gstRegistered ? round2(taxable * Number(opts.gstRate ?? 0.09)) : 0;

  return {
    subtotal,
    discount_amount: discount,
    gst_amount: gst,
    total: round2(taxable + gst),
  };
}

export function lineTotal(item: Pick<LineItem, 'qty' | 'unit_price'>): number {
  return round2(Number(item.qty || 0) * Number(item.unit_price || 0));
}

/** Recompute each line total rather than trusting whatever the client sent. */
export function normaliseLineItems(raw: unknown): LineItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = item as Partial<LineItem>;
      const qty = Number(row.qty ?? 0);
      const unit_price = Number(row.unit_price ?? 0);
      return {
        description: String(row.description ?? '').slice(0, 300),
        qty: Number.isFinite(qty) ? round2(qty) : 0,
        unit_price: Number.isFinite(unit_price) ? round2(unit_price) : 0,
        total: lineTotal({ qty, unit_price }),
      };
    })
    .filter((item) => item.description.trim().length > 0);
}
