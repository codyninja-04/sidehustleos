import Link from 'next/link';
import type { Project, TimeEntry } from '@/lib/types';
import { formatDuration, formatMoney, hoursFromMinutes } from '@/lib/format';

/** Sits beside the tracker: totals, and the nudge to bill the unbilled hours. */
export function TimeSummary({
  project,
  entries,
}: {
  project: Project;
  entries: TimeEntry[];
}) {
  const total = entries.reduce((sum, e) => sum + Number(e.duration_minutes ?? 0), 0);
  const billable = entries
    .filter((e) => e.is_billable)
    .reduce((sum, e) => sum + Number(e.duration_minutes ?? 0), 0);
  const unbilled = entries
    .filter((e) => e.is_billable && !e.is_invoiced)
    .reduce((sum, e) => sum + Number(e.duration_minutes ?? 0), 0);

  const rate = Number(project.hourly_rate ?? 0);
  const unbilledValue = rate > 0 ? (unbilled / 60) * rate : null;

  return (
    <div className="card p-5">
      <h2 className="text-sm font-semibold">This project</h2>

      <dl className="mt-4 space-y-3">
        <Row label="Total logged" value={formatDuration(total)} />
        <Row label="Billable" value={formatDuration(billable)} />
        <Row
          label="Not yet invoiced"
          value={formatDuration(unbilled)}
          emphasis={unbilled > 0}
        />
        {project.estimated_hours ? (
          <Row
            label="Against estimate"
            value={`${hoursFromMinutes(total)}h of ${project.estimated_hours}h`}
          />
        ) : null}
      </dl>

      {unbilled > 0 && (
        <div className="mt-5 border-t border-hairline pt-4">
          <p className="text-sm text-gray-700">
            {formatDuration(unbilled)} waiting to be billed
            {unbilledValue ? `, worth ${formatMoney(unbilledValue)}` : ''}.
          </p>
          <Link href={`/projects/${project.id}/invoice`} className="btn-primary mt-3 w-full">
            Generate invoice
          </Link>
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className={`tabular font-medium ${emphasis ? 'text-brand' : ''}`}>{value}</dd>
    </div>
  );
}
