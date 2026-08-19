'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TimeEntry } from '@/lib/types';
import { formatDuration, formatTimeOfDay, formatDate } from '@/lib/format';

/**
 * Entries grouped by day, with the daily total on each header. Anything
 * already rolled into an invoice is locked, since editing billed hours after
 * the fact would put the invoice and the timesheet out of step.
 */
export function TimeEntryList({ entries }: { entries: TimeEntry[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finished = entries.filter((entry) => entry.ended_at);

  const byDay = finished.reduce<Record<string, TimeEntry[]>>((acc, entry) => {
    const day = new Date(entry.started_at).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Singapore',
    });
    (acc[day] ??= []).push(entry);
    return acc;
  }, {});

  async function saveDescription(id: string) {
    setBusy(id);
    setError(null);

    const res = await fetch(`/api/time/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: draft }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not save that');
    } else {
      setEditing(null);
      router.refresh();
    }
    setBusy(null);
  }

  async function remove(id: string) {
    setBusy(id);
    setError(null);

    const res = await fetch(`/api/time/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not delete that');
    } else {
      router.refresh();
    }
    setBusy(null);
  }

  async function toggleBillable(entry: TimeEntry) {
    setBusy(entry.id);
    setError(null);

    const res = await fetch(`/api/time/${entry.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_billable: !entry.is_billable }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not update that');
    } else {
      router.refresh();
    }
    setBusy(null);
  }

  if (finished.length === 0) {
    return (
      <div className="card px-6 py-10 text-center">
        <p className="text-sm text-muted">
          No time logged on this project yet. Start the timer above, or log a past session.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
      )}

      {Object.entries(byDay).map(([day, dayEntries]) => {
        const total = dayEntries.reduce(
          (sum, entry) => sum + Number(entry.duration_minutes ?? 0),
          0
        );

        return (
          <div key={day}>
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-sm font-semibold">{formatDate(day)}</p>
              <p className="tabular text-sm text-muted">{formatDuration(total)}</p>
            </div>

            <ul className="card divide-y divide-hairline">
              {dayEntries.map((entry) => (
                <li key={entry.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {editing === entry.id ? (
                        <div className="flex gap-2">
                          <input
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            className="field py-1.5 text-sm"
                            autoFocus
                          />
                          <button
                            onClick={() => void saveDescription(entry.id)}
                            disabled={busy === entry.id}
                            className="btn-primary shrink-0 px-3 py-1.5 text-xs"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditing(null)}
                            className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="truncate text-sm font-medium">
                            {entry.description || 'No description'}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {formatTimeOfDay(entry.started_at)} to{' '}
                            {formatTimeOfDay(entry.ended_at)}
                            {!entry.is_billable && ' · not billable'}
                            {entry.is_invoiced && ' · invoiced'}
                          </p>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="tabular text-sm font-semibold">
                        {formatDuration(entry.duration_minutes)}
                      </span>

                      {!entry.is_invoiced && editing !== entry.id && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditing(entry.id);
                              setDraft(entry.description ?? '');
                            }}
                            className="btn-ghost px-2 py-1 text-xs"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => void toggleBillable(entry)}
                            disabled={busy === entry.id}
                            className="btn-ghost px-2 py-1 text-xs"
                            title={
                              entry.is_billable
                                ? 'Mark as not billable'
                                : 'Mark as billable'
                            }
                          >
                            {entry.is_billable ? 'Billable' : 'Unbilled'}
                          </button>
                          <button
                            onClick={() => void remove(entry.id)}
                            disabled={busy === entry.id}
                            className="btn-ghost px-2 py-1 text-xs hover:text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
