'use client';

import { useEffect, useState } from 'react';
import { useTimer } from '@/components/time/TimerProvider';
import { formatStopwatch } from '@/lib/format';

/**
 * The big start/stop control on a project's time page.
 *
 * The description field stays editable while the timer runs and is written on
 * stop, which matches how people actually work: you start the clock first and
 * only afterwards can say what the session was.
 */
export function TimeTracker({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const { running, elapsed, busy, error, start, stop } = useTimer();
  const [description, setDescription] = useState('');
  const [manualOpen, setManualOpen] = useState(false);

  const runningHere = running?.project_id === projectId;
  const runningElsewhere = Boolean(running) && !runningHere;

  useEffect(() => {
    if (runningHere && running?.description) setDescription(running.description);
  }, [runningHere, running?.description]);

  return (
    <div className="card p-6">
      <div className="flex flex-col items-center py-4">
        <p
          className={`tabular font-mono text-[40px] font-bold leading-none tracking-tight ${
            runningHere ? 'text-brand' : 'text-gray-300'
          }`}
        >
          {formatStopwatch(runningHere ? elapsed : 0)}
        </p>
        <p className="mt-2 text-sm text-muted">
          {runningHere
            ? `Running on ${projectName}`
            : runningElsewhere
              ? `A timer is running on ${running?.project_name}`
              : 'Ready when you are'}
        </p>
      </div>

      <label htmlFor="what" className="field-label mt-2">
        What are you working on?
      </label>
      <input
        id="what"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Homepage wireframes"
        className="field"
      />

      <div className="mt-4">
        {runningHere ? (
          <button
            onClick={() => {
              void stop(description);
              setDescription('');
            }}
            disabled={busy}
            className="btn-primary w-full py-3 text-base"
          >
            {busy ? 'Saving...' : 'Stop and log'}
          </button>
        ) : (
          <button
            onClick={() => void start(projectId, description || undefined)}
            disabled={busy || runningElsewhere}
            className="btn-primary w-full py-3 text-base"
          >
            {busy ? 'Starting...' : runningElsewhere ? 'Stop the other timer first' : 'Start timer'}
          </button>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-5 border-t border-hairline pt-4">
        {manualOpen ? (
          <ManualEntry projectId={projectId} onDone={() => setManualOpen(false)} />
        ) : (
          <button onClick={() => setManualOpen(true)} className="text-sm text-muted hover:text-ink">
            Forgot to start it? Log time manually
          </button>
        )}
      </div>
    </div>
  );
}

/** After the fact entry, for the session you only remembered at 11pm. */
function ManualEntry({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const { refresh } = useTimer();
  const [date, setDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [from, setFrom] = useState('19:00');
  const [to, setTo] = useState('21:00');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);

    try {
      const res = await fetch('/api/time', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          started_at: new Date(`${date}T${from}`).toISOString(),
          ended_at: new Date(`${date}T${to}`).toISOString(),
          description: description || null,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? 'Could not log that');

      await refresh();
      onDone();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log that');
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-sm font-medium">Log time manually</p>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="m-date" className="field-label">
            Date
          </label>
          <input
            id="m-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="m-from" className="field-label">
            From
          </label>
          <input
            id="m-from"
            type="time"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="m-to" className="field-label">
            To
          </label>
          <input
            id="m-to"
            type="time"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="field"
          />
        </div>
      </div>

      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What did you do?"
        className="field mt-3"
      />

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-3 flex gap-2">
        <button onClick={save} disabled={busy} className="btn-primary">
          {busy ? 'Saving...' : 'Log it'}
        </button>
        <button onClick={onDone} className="btn-secondary">
          Cancel
        </button>
      </div>
    </div>
  );
}
