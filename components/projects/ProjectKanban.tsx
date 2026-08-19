'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Project, ProjectStatus } from '@/lib/types';
import { KANBAN_COLUMNS, PROJECT_STATUS } from '@/lib/status';
import { ProjectCard, type ProjectOutstanding } from '@/components/projects/ProjectCard';

/**
 * The board. Cards drag between columns on desktop, and every card has a
 * status dropdown on the detail page for touch, so drag and drop is a
 * convenience rather than the only way to move work along.
 */
export function ProjectKanban({
  projects,
  outstanding,
}: {
  projects: Project[];
  outstanding: Record<string, ProjectOutstanding>;
}) {
  const router = useRouter();
  const [dragging, setDragging] = useState<string | null>(null);
  const [hovered, setHovered] = useState<ProjectStatus | null>(null);
  // Optimistic overrides, so a dropped card lands in its new column
  // immediately instead of waiting on the round trip.
  const [moved, setMoved] = useState<Record<string, ProjectStatus>>({});
  const [error, setError] = useState<string | null>(null);

  const statusOf = (project: Project) => moved[project.id] ?? project.status;

  async function move(projectId: string, status: ProjectStatus) {
    const project = projects.find((p) => p.id === projectId);
    if (!project || statusOf(project) === status) return;

    setMoved((prev) => ({ ...prev, [projectId]: status }));
    setError(null);

    const res = await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setMoved((prev) => {
        const next = { ...prev };
        delete next[projectId];
        return next;
      });
      setError(payload.error ?? 'That move did not save');
      return;
    }
    router.refresh();
  }

  return (
    <div>
      {error && (
        <p className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
      )}

      <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8">
        {KANBAN_COLUMNS.map((status) => {
          const column = projects.filter((p) => statusOf(p) === status);
          const meta = PROJECT_STATUS[status];

          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setHovered(status);
              }}
              onDragLeave={() => setHovered((prev) => (prev === status ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || dragging;
                setHovered(null);
                setDragging(null);
                if (id) void move(id, status);
              }}
              className={`w-[264px] shrink-0 rounded-2xl p-2 transition ${
                hovered === status ? 'bg-emerald-50/70 ring-1 ring-brand/30' : 'bg-gray-100/60'
              }`}
            >
              <div className="flex items-center justify-between px-2 py-2">
                <div className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  <span className="text-sm font-semibold">{meta.label}</span>
                </div>
                <span className="tabular text-xs text-muted">{column.length}</span>
              </div>

              <div className="space-y-2">
                {column.map((project) => (
                  <div
                    key={project.id}
                    className={dragging === project.id ? 'opacity-40' : undefined}
                    onDragEnd={() => {
                      setDragging(null);
                      setHovered(null);
                    }}
                  >
                    <ProjectCard
                      project={project}
                      outstanding={outstanding[project.id]}
                      draggable
                      onDragStart={setDragging}
                    />
                  </div>
                ))}

                {column.length === 0 && (
                  <p className="px-2 py-6 text-center text-xs text-muted">Nothing here</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-1 text-xs text-muted">Drag a card to move it between columns.</p>
    </div>
  );
}
