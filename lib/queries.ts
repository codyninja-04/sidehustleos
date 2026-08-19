import { createClient } from '@/lib/supabase/server';
import { amountOutstanding, effectiveInvoiceStatus } from '@/lib/status';
import type { Invoice, Project } from '@/lib/types';
import type { ProjectOutstanding } from '@/components/projects/ProjectCard';

/** Every invoice for the signed in freelancer, newest first. */
export async function listInvoices(userId: string): Promise<Invoice[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from('invoices')
    .select('*, project:projects(id, name)')
    .eq('user_id', userId)
    .order('issue_date', { ascending: false })
    .order('created_at', { ascending: false });
  return (data ?? []) as Invoice[];
}

export async function listProjects(userId: string): Promise<Project[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, company)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  return (data ?? []) as Project[];
}

/**
 * How much each project is still waiting on, and whether any of it has gone
 * past its due date. Drives the warning line on the kanban cards.
 */
export function outstandingByProject(invoices: Invoice[]): Record<string, ProjectOutstanding> {
  const map: Record<string, ProjectOutstanding> = {};

  for (const invoice of invoices) {
    if (!invoice.project_id) continue;
    const status = effectiveInvoiceStatus(invoice);
    if (!['sent', 'viewed', 'partial', 'overdue'].includes(status)) continue;

    const entry = map[invoice.project_id] ?? { amount: 0, overdue: false };
    entry.amount += amountOutstanding(invoice);
    entry.overdue = entry.overdue || status === 'overdue';
    map[invoice.project_id] = entry;
  }

  return map;
}

export interface MoneySnapshot {
  paidThisMonth: number;
  outstanding: number;
  overdue: number;
  overdueCount: number;
  draftValue: number;
  pipelineValue: number;
}

/**
 * The numbers on the dashboard. Pipeline is what the active and proposed work
 * is worth if it all lands, which is deliberately separate from money already
 * invoiced, so nothing on this page ever double counts.
 */
export function moneySnapshot(invoices: Invoice[], projects: Project[]): MoneySnapshot {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  let paidThisMonth = 0;
  let outstanding = 0;
  let overdue = 0;
  let overdueCount = 0;
  let draftValue = 0;

  for (const invoice of invoices) {
    const status = effectiveInvoiceStatus(invoice);

    if (Number(invoice.paid_amount) > 0 && invoice.paid_at) {
      if (new Date(invoice.paid_at) >= monthStart) paidThisMonth += Number(invoice.paid_amount);
    }

    if (status === 'draft') draftValue += Number(invoice.total);

    if (['sent', 'viewed', 'partial', 'overdue'].includes(status)) {
      const owed = amountOutstanding(invoice);
      outstanding += owed;
      if (status === 'overdue') {
        overdue += owed;
        overdueCount += 1;
      }
    }
  }

  const pipelineValue = projects
    .filter((p) => ['scoping', 'proposal_sent', 'active'].includes(p.status))
    .reduce((sum, project) => {
      const expected =
        project.pricing_type === 'hourly'
          ? Number(project.hourly_rate ?? 0) * Number(project.estimated_hours ?? 0)
          : Number(project.fixed_price ?? 0);
      // Only the part not yet invoiced is still "pipeline".
      return sum + Math.max(0, expected - Number(project.total_invoiced ?? 0));
    }, 0);

  return { paidThisMonth, outstanding, overdue, overdueCount, draftValue, pipelineValue };
}
