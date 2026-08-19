'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Accept or decline, from the client's side. Accepting asks for a name, which
 * is both a light confirmation step and something the freelancer can point at
 * later if the scope gets argued over.
 */
export function ProposalDecision({
  token,
  defaultName,
}: {
  token: string;
  defaultName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [state, setState] = useState<'idle' | 'confirming' | 'declining' | 'done'>('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/public/proposal/${token}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accepted_by: name }),
    });
    const payload = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(payload.error ?? 'Could not record that. Try again in a moment.');
      setBusy(false);
      return;
    }

    setState('done');
    setBusy(false);
    router.refresh();
  }

  async function decline() {
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/public/proposal/${token}/accept`, { method: 'DELETE' });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not record that.');
      setBusy(false);
      return;
    }

    setState('done');
    setBusy(false);
    router.refresh();
  }

  if (state === 'done') {
    return (
      <div className="card border-green-200 bg-green-50/60 p-6 text-center">
        <p className="text-[15px] font-semibold">Thanks, that is recorded</p>
        <p className="mt-1.5 text-sm text-muted">
          They have been notified and will be in touch.
        </p>
      </div>
    );
  }

  if (state === 'confirming') {
    return (
      <div className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Accept this proposal</h2>
        <p className="mt-1.5 text-sm text-muted">
          Confirming that the scope, timeline and price above work for you.
        </p>

        <label htmlFor="accept-name" className="field-label mt-5">
          Your name
        </label>
        <input
          id="accept-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="field"
        />

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={accept}
            disabled={busy || !name.trim()}
            className="btn-primary flex-1"
          >
            {busy ? 'Sending...' : 'Confirm and accept'}
          </button>
          <button onClick={() => setState('idle')} className="btn-secondary">
            Back
          </button>
        </div>
      </div>
    );
  }

  if (state === 'declining') {
    return (
      <div className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Not this time?</h2>
        <p className="mt-1.5 text-sm text-muted">
          No hard feelings. They will see that you passed and can follow up if it makes sense.
        </p>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={decline} disabled={busy} className="btn-secondary flex-1">
            {busy ? 'Sending...' : 'Confirm, not for now'}
          </button>
          <button onClick={() => setState('idle')} className="btn-primary">
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6">
      <h2 className="text-[15px] font-semibold tracking-tight">Happy with this?</h2>
      <p className="mt-1.5 text-sm text-muted">
        Accepting lets them start. Nothing is charged here.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => setState('confirming')} className="btn-primary flex-1">
          Accept proposal
        </button>
        <button onClick={() => setState('declining')} className="btn-secondary">
          Not right now
        </button>
      </div>
    </div>
  );
}
