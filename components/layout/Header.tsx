'use client';

import Link from 'next/link';
import { useTimer } from '@/components/time/TimerProvider';
import { formatStopwatch } from '@/lib/format';

/**
 * Sticky top bar. Its only real job is the running timer indicator: the spec
 * is that you can stop a timer from anywhere in the app without first
 * navigating back to the project you started it on.
 */
export function Header() {
  const { running, elapsed, busy, stop } = useTimer();

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/85 backdrop-blur">
      <div className="flex h-14 items-center justify-between gap-3 px-5 sm:px-8">
        {running ? (
          <div className="flex min-w-0 items-center gap-3">
            <span className="timer-dot h-2 w-2 shrink-0 rounded-full bg-brand" />
            <Link
              href={`/projects/${running.project_id}/time`}
              className="min-w-0 truncate text-sm font-medium hover:underline"
            >
              {running.project_name}
            </Link>
            <span className="tabular font-mono text-sm font-semibold text-brand">
              {formatStopwatch(elapsed)}
            </span>
          </div>
        ) : (
          <p className="truncate text-sm text-muted">No timer running</p>
        )}

        <div className="flex shrink-0 items-center gap-2">
          {running ? (
            <button onClick={() => stop()} disabled={busy} className="btn-primary px-4 py-2">
              {busy ? 'Stopping...' : 'Stop and log'}
            </button>
          ) : (
            <Link href="/projects" className="btn-secondary px-4 py-2">
              Start a timer
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
