'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ProjectStatus } from '@/lib/types';
import { PROJECT_STATUS } from '@/lib/status';
import { useTimer } from '@/components/time/TimerProvider';

/**
 * Status control, timer toggle and delete for a single project. The timer
 * button here is the same shared timer as the one in the top bar, so starting
 * from either place is the same action.
 */
export function ProjectActions({
  projectId,
  projectName,
  status,
}: {
  projectId: string;
  projectName: string;
  status: ProjectStatus;
}) {
  const router = useRouter();
  const { running, busy: timerBusy, start, stop } = useTimer();
  const [current, setCurrent] = useState<ProjectStatus>(status);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runningHere = running?.project_id === projectId;

  async function changeStatus(next: ProjectStatus) {
    const previous = current;
    setCurrent(next);
    setError(null);

    const res = await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setCurrent(previous);
      setError(payload.error ?? 'Could not change the status');
      return;
    }
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not delete the project');
      setBusy(false);
      return;
    }
    router.push('/projects');
    router.refresh();
  }

  return (
    <div className="card p-5">
      <label htmlFor="project-status" className="field-label">
        Status
      </label>
      <select
        id="project-status"
        value={current}
        onChange={(e) => void changeStatus(e.target.value as ProjectStatus)}
        className="field"
      >
        {(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((key) => (
          <option key={key} value={key}>
            {PROJECT_STATUS[key].label}
          </option>
        ))}
      </select>

      <div className="mt-4 space-y-2">
        {runningHere ? (
          <button
            onClick={() => void stop()}
            disabled={timerBusy}
            className="btn-primary w-full"
          >
            {timerBusy ? 'Stopping...' : 'Stop timer'}
          </button>
        ) : (
          <button
            onClick={() => void start(projectId)}
            disabled={timerBusy || Boolean(running)}
            className="btn-primary w-full"
          >
            {running ? 'Another timer is running' : 'Start timer'}
          </button>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-5 border-t border-hairline pt-4">
        {confirming ? (
          <div>
            <p className="text-sm text-gray-700">
              Delete <strong>{projectName}</strong> and its time entries? Invoices already raised
              stay in your records.
            </p>
            <div className="mt-3 flex gap-2">
              <button onClick={remove} disabled={busy} className="btn-danger">
                {busy ? 'Deleting...' : 'Yes, delete'}
              </button>
              <button onClick={() => setConfirming(false)} className="btn-secondary">
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            className="text-sm text-muted hover:text-red-600"
          >
            Delete project
          </button>
        )}
      </div>
    </div>
  );
}
