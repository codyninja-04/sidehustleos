import type { InvoiceStatus, ProjectStatus, ProposalStatus } from '@/lib/types';
import { INVOICE_STATUS, PROJECT_STATUS, PROPOSAL_STATUS } from '@/lib/status';
import { daysUntil } from '@/lib/format';

export function ProjectStatusChip({ status }: { status: ProjectStatus }) {
  const meta = PROJECT_STATUS[status];
  return (
    <span className={`chip ${meta.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function InvoiceStatusChip({ status }: { status: InvoiceStatus }) {
  const meta = INVOICE_STATUS[status];
  return <span className={`chip ${meta.chip}`}>{meta.label}</span>;
}

export function ProposalStatusChip({ status }: { status: ProposalStatus }) {
  const meta = PROPOSAL_STATUS[status];
  return <span className={`chip ${meta.chip}`}>{meta.label}</span>;
}

/**
 * Deadline countdown. Amber inside a week, red once it has passed, which is
 * the whole point of putting it on a card you glance at.
 */
export function DeadlineChip({ deadline }: { deadline: string | null }) {
  const days = daysUntil(deadline);
  if (days === null) return null;

  const tone =
    days < 0
      ? 'bg-red-50 text-red-700'
      : days <= 7
        ? 'bg-amber-50 text-amber-700'
        : 'bg-gray-100 text-gray-600';

  const label =
    days < 0
      ? `${Math.abs(days)}d overdue`
      : days === 0
        ? 'Due today'
        : days === 1
          ? 'Due tomorrow'
          : `${days}d left`;

  return <span className={`chip ${tone}`}>{label}</span>;
}
