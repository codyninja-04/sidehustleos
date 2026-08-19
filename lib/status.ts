import type { Invoice, InvoiceStatus, ProjectStatus, ProposalStatus } from '@/lib/types';
import { daysUntil } from '@/lib/format';

/**
 * Status presentation lives in one place so a chip looks the same on the
 * kanban, the invoice list and the client page. Tailwind needs literal class
 * names at build time, so these are spelled out rather than interpolated.
 */

export const PROJECT_STATUS: Record<
  ProjectStatus,
  { label: string; chip: string; dot: string }
> = {
  scoping: { label: 'Scoping', chip: 'bg-gray-100 text-gray-700', dot: 'bg-gray-500' },
  proposal_sent: { label: 'Proposal sent', chip: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' },
  active: { label: 'Active', chip: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  on_hold: { label: 'On hold', chip: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  completed: { label: 'Completed', chip: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  cancelled: { label: 'Cancelled', chip: 'bg-red-50 text-red-700', dot: 'bg-red-400' },
};

/** The five columns shown on the board. Cancelled projects are filtered out. */
export const KANBAN_COLUMNS: ProjectStatus[] = [
  'scoping',
  'proposal_sent',
  'active',
  'on_hold',
  'completed',
];

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; chip: string }> = {
  draft: { label: 'Draft', chip: 'bg-gray-100 text-gray-700' },
  sent: { label: 'Sent', chip: 'bg-blue-50 text-blue-700' },
  viewed: { label: 'Viewed', chip: 'bg-violet-50 text-violet-700' },
  partial: { label: 'Part paid', chip: 'bg-amber-50 text-amber-700' },
  paid: { label: 'Paid', chip: 'bg-green-50 text-green-700' },
  overdue: { label: 'Overdue', chip: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', chip: 'bg-gray-100 text-gray-500' },
};

export const PROPOSAL_STATUS: Record<ProposalStatus, { label: string; chip: string }> = {
  draft: { label: 'Draft', chip: 'bg-gray-100 text-gray-700' },
  sent: { label: 'Sent', chip: 'bg-blue-50 text-blue-700' },
  accepted: { label: 'Accepted', chip: 'bg-green-50 text-green-700' },
  rejected: { label: 'Declined', chip: 'bg-red-50 text-red-700' },
  expired: { label: 'Expired', chip: 'bg-gray-100 text-gray-500' },
};

/**
 * Overdue is a fact about the calendar, not something worth writing back to
 * the row every night. Anything still awaiting payment past its due date reads
 * as overdue everywhere in the UI while keeping its stored status intact.
 */
export function effectiveInvoiceStatus(invoice: Pick<Invoice, 'status' | 'due_date'>): InvoiceStatus {
  if (!['sent', 'viewed', 'partial'].includes(invoice.status)) return invoice.status;
  const days = daysUntil(invoice.due_date);
  return days !== null && days < 0 ? 'overdue' : invoice.status;
}

export function daysOverdue(invoice: Pick<Invoice, 'due_date'>): number {
  const days = daysUntil(invoice.due_date);
  return days !== null && days < 0 ? Math.abs(days) : 0;
}

/** Money still owed on an invoice, after any partial payment. */
export function amountOutstanding(invoice: Pick<Invoice, 'total' | 'paid_amount' | 'status'>): number {
  if (invoice.status === 'cancelled') return 0;
  return Math.max(0, Number(invoice.total) - Number(invoice.paid_amount ?? 0));
}

export function isAwaitingPayment(invoice: Pick<Invoice, 'status'>): boolean {
  return ['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status);
}

export const PROJECT_TYPES = [
  { value: 'web_design', label: 'Web design' },
  { value: 'development', label: 'Development' },
  { value: 'consulting', label: 'Consulting' },
  { value: 'tutoring', label: 'Tutoring' },
  { value: 'photography', label: 'Photography' },
  { value: 'videography', label: 'Videography' },
  { value: 'content_writing', label: 'Content writing' },
  { value: 'design', label: 'Graphic design' },
  { value: 'social_media', label: 'Social media' },
  { value: 'translation', label: 'Translation' },
  { value: 'other', label: 'Other' },
];

export function projectTypeLabel(value: string | null | undefined): string {
  if (!value) return 'Uncategorised';
  return PROJECT_TYPES.find((t) => t.value === value)?.label ?? value;
}
