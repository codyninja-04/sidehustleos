'use client';

import Link from 'next/link';
import type { Project } from '@/lib/types';
import { formatMoneyShort, formatDuration } from '@/lib/format';
import { projectTypeLabel } from '@/lib/status';
import { DeadlineChip } from '@/components/ui/Chips';

export interface ProjectOutstanding {
  amount: number;
  overdue: boolean;
}

/**
 * One card on the board. The revenue line changes shape with the pricing
 * model, because "12h tracked" is the meaningful number on an hourly job and
 * "$800 invoiced" is the meaningful one on a fixed price job.
 */
export function ProjectCard({
  project,
  outstanding,
  draggable = false,
  onDragStart,
}: {
  project: Project;
  outstanding?: ProjectOutstanding;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
}) {
  const hourly = project.pricing_type === 'hourly';
  const contracted = hourly
    ? Number(project.hourly_rate ?? 0) * Number(project.total_hours_tracked ?? 0)
    : Number(project.fixed_price ?? 0);

  return (
    <Link
      href={`/projects/${project.id}`}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', project.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.(project.id);
      }}
      className="card block cursor-pointer p-4 transition hover:border-gray-300 hover:shadow-sm active:cursor-grabbing"
    >
      <p className="text-[15px] font-semibold leading-snug tracking-tight">{project.name}</p>
      <p className="mt-0.5 truncate text-sm text-muted">
        {project.client?.name ?? 'No client yet'}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="chip bg-gray-100 text-gray-600">
          {projectTypeLabel(project.project_type)}
        </span>
        <DeadlineChip deadline={project.deadline} />
      </div>

      <div className="mt-3 border-t border-hairline pt-3">
        {hourly ? (
          <p className="tabular text-sm font-semibold">
            {formatDuration(Number(project.total_hours_tracked ?? 0) * 60)} tracked
            {project.hourly_rate ? (
              <span className="ml-1.5 font-normal text-muted">
                ≈ {formatMoneyShort(contracted)}
              </span>
            ) : null}
          </p>
        ) : (
          <p className="tabular text-sm font-semibold">
            {formatMoneyShort(project.total_invoiced)} invoiced
            <span className="ml-1.5 font-normal text-muted">
              {formatMoneyShort(project.total_paid)} paid
            </span>
          </p>
        )}

        {outstanding && outstanding.amount > 0 && (
          <p
            className={`mt-1.5 text-xs font-medium ${
              outstanding.overdue ? 'text-red-600' : 'text-amber-600'
            }`}
          >
            {formatMoneyShort(outstanding.amount)} outstanding
            {outstanding.overdue ? ', overdue' : ''}
          </p>
        )}
      </div>
    </Link>
  );
}
