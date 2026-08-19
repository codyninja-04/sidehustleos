import type { Plan } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';

/**
 * Free tier limits. Everything here is checked server side in the route
 * handlers, the UI only mirrors it so the wall is never a surprise.
 */
export const LIMITS = {
  free: {
    activeProjects: 3,
    invoicesPerMonth: 5,
    pdfDownload: false,
    aiProposals: false,
    invoiceChaser: false,
    paynowQr: false,
    irasExport: false,
  },
  pro: {
    activeProjects: Infinity,
    invoicesPerMonth: Infinity,
    pdfDownload: true,
    aiProposals: true,
    invoiceChaser: true,
    paynowQr: true,
    irasExport: true,
  },
} as const;

export type Feature = keyof (typeof LIMITS)['free'];

export function limitsFor(plan: Plan) {
  return LIMITS[plan] ?? LIMITS.free;
}

export function can(plan: Plan, feature: Feature): boolean {
  return Boolean(limitsFor(plan)[feature]);
}

export const UPGRADE_COPY: Record<string, string> = {
  pdfDownload: 'PDF invoices with your branding are part of Pro.',
  aiProposals: 'Claude written proposals are part of Pro.',
  invoiceChaser: 'The one click invoice chaser is part of Pro.',
  paynowQr: 'PayNow QR codes on invoices are part of Pro.',
  irasExport: 'The IRAS income summary export is part of Pro.',
  activeProjects: 'The free plan covers 3 active projects at a time.',
  invoicesPerMonth: 'The free plan covers 5 invoices a month.',
};

/** Projects that count towards the free tier cap. */
const COUNTED_STATUSES = ['scoping', 'proposal_sent', 'active', 'on_hold'];

export async function activeProjectCount(userId: string): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from('projects')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .in('status', COUNTED_STATUSES);
  return count ?? 0;
}

export async function invoicesThisMonth(userId: string): Promise<number> {
  const supabase = createClient();
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);

  const { count } = await supabase
    .from('invoices')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', start.toISOString());
  return count ?? 0;
}
