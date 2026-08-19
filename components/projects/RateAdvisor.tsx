'use client';

import { useState } from 'react';
import type { PricingType, RateAdvice } from '@/lib/types';
import { formatMoney } from '@/lib/format';

/**
 * "What should I charge for this?" Pulls the freelancer's own past rates in on
 * the server side, so the answer is anchored to what they have actually been
 * paid rather than a generic market range.
 */
export function RateAdvisor({
  projectType,
  scope,
  deliverables,
  timeline,
  pricingType,
  onApply,
}: {
  projectType: string;
  scope: string;
  deliverables: string[];
  timeline: string;
  pricingType: PricingType;
  onApply: (amount: number, estimatedHours: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [clientType, setClientType] = useState('small business');
  const [experience, setExperience] = useState<'new' | 'intermediate' | 'experienced'>(
    'intermediate'
  );
  const [advice, setAdvice] = useState<RateAdvice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    setBusy(true);
    setError(null);
    setAdvice(null);

    try {
      const res = await fetch('/api/rate/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_type: projectType,
          scope,
          deliverables,
          timeline,
          client_type: clientType,
          experience_level: experience,
          pricing_type: pricingType,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? 'Could not get a rate');
      setAdvice(payload.advice as RateAdvice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get a rate');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-secondary w-full text-sm sm:w-auto"
      >
        Ask Claude what to charge
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-hairline bg-gray-50 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">What should this cost?</h3>
          <p className="mt-0.5 text-xs text-muted">
            Uses the scope above plus what you have charged before.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-sm text-muted hover:text-ink"
        >
          Close
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="rate-client-type">
            Who is the client
          </label>
          <select
            id="rate-client-type"
            value={clientType}
            onChange={(e) => setClientType(e.target.value)}
            className="field"
          >
            <option value="individual">An individual</option>
            <option value="startup">A startup</option>
            <option value="small business">An SME or small business</option>
            <option value="agency">An agency</option>
            <option value="MNC or large corporate">An MNC or large corporate</option>
            <option value="non-profit">A non-profit</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="rate-experience">
            Your experience with this kind of work
          </label>
          <select
            id="rate-experience"
            value={experience}
            onChange={(e) => setExperience(e.target.value as typeof experience)}
            className="field"
          >
            <option value="new">Just starting out</option>
            <option value="intermediate">A few of these under my belt</option>
            <option value="experienced">I do this all the time</option>
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={ask}
        disabled={busy || scope.trim().length < 15}
        className="btn-primary mt-4 w-full sm:w-auto"
      >
        {busy ? 'Thinking...' : advice ? 'Ask again' : 'Get a number'}
      </button>

      {scope.trim().length < 15 && (
        <p className="hint">Write a sentence about the work in the description first.</p>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      {advice && (
        <div className="mt-5 rounded-xl border border-hairline bg-white p-5">
          <p className="stat-label">Recommended</p>
          <p className="stat-value mt-1 text-brand">
            {formatMoney(advice.recommended)}
            <span className="ml-1 text-sm font-normal text-muted">
              {advice.unit === 'hour' ? 'per hour' : 'for the project'}
            </span>
          </p>
          <p className="mt-1 text-sm text-muted">
            Range {formatMoney(advice.suggested_low)} to {formatMoney(advice.suggested_high)}
            {advice.estimated_hours ? ` · about ${advice.estimated_hours} hours of work` : ''}
          </p>

          <p className="mt-4 text-sm leading-relaxed text-gray-700">{advice.reasoning}</p>

          {advice.scope_risks.length > 0 && (
            <div className="mt-4">
              <p className="stat-label">Watch out for</p>
              <ul className="mt-2 space-y-1">
                {advice.scope_risks.map((risk, i) => (
                  <li key={i} className="flex gap-2 text-sm text-gray-700">
                    <span className="text-amber-500">·</span>
                    {risk}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={() => onApply(advice.recommended, advice.estimated_hours)}
            className="btn-primary mt-5"
          >
            Use {formatMoney(advice.recommended)}
          </button>
        </div>
      )}
    </div>
  );
}
