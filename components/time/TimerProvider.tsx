'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export interface RunningTimer {
  id: string;
  project_id: string;
  project_name: string;
  started_at: string;
  description: string | null;
}

interface TimerContextValue {
  running: RunningTimer | null;
  /** Seconds since the running timer started, ticking once a second. */
  elapsed: number;
  loading: boolean;
  busy: boolean;
  error: string | null;
  start: (projectId: string, description?: string) => Promise<void>;
  stop: (description?: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const TimerContext = createContext<TimerContextValue | null>(null);

/**
 * Holds the one running timer for the whole app.
 *
 * The database enforces a single open entry per user with a partial unique
 * index, so this is a mirror of that fact rather than the source of truth. It
 * refetches on mount and whenever the tab regains focus, which keeps a timer
 * started on a phone visible on a laptop opened an hour later.
 */
export function TimerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [running, setRunning] = useState<RunningTimer | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAtRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('time_entries')
      .select('id, project_id, started_at, description, projects(name)')
      .is('ended_at', null)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      const project = data.projects as unknown as { name: string } | null;
      setRunning({
        id: data.id,
        project_id: data.project_id,
        project_name: project?.name ?? 'Untitled project',
        started_at: data.started_at,
        description: data.description,
      });
      startedAtRef.current = new Date(data.started_at).getTime();
    } else {
      setRunning(null);
      startedAtRef.current = null;
      setElapsed(0);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Come back to a tab that has been asleep and the count should be right,
  // so the elapsed value is always derived from the start time, never summed.
  useEffect(() => {
    function onFocus() {
      void refresh();
    }
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      if (startedAtRef.current === null) return;
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const start = useCallback(
    async (projectId: string, description?: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/time', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ project_id: projectId, description: description ?? null }),
        });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error ?? 'Could not start the timer');
        await refresh();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not start the timer');
      } finally {
        setBusy(false);
      }
    },
    [refresh, router]
  );

  const stop = useCallback(
    async (description?: string) => {
      if (!running) return;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/time/${running.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stop: true,
            ...(description !== undefined ? { description } : {}),
          }),
        });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error ?? 'Could not stop the timer');
        setRunning(null);
        startedAtRef.current = null;
        setElapsed(0);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not stop the timer');
      } finally {
        setBusy(false);
      }
    },
    [running, router]
  );

  const value = useMemo(
    () => ({ running, elapsed, loading, busy, error, start, stop, refresh }),
    [running, elapsed, loading, busy, error, start, stop, refresh]
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used inside a TimerProvider');
  return ctx;
}
