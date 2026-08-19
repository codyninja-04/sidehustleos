'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FreelancerProfile } from '@/lib/types';

const SWATCHES = ['#111827', '#059669', '#2563EB', '#7C3AED', '#DC2626', '#D97706'];

/** Invoice defaults, GST registration and the accent colour on the PDF. */
export function PreferencesForm({ profile }: { profile: FreelancerProfile }) {
  const router = useRouter();
  const [draft, setDraft] = useState({
    invoice_prefix: profile.invoice_prefix ?? 'INV',
    default_payment_terms_days: profile.default_payment_terms_days ?? 14,
    is_gst_registered: profile.is_gst_registered,
    gst_rate: profile.gst_rate ?? 0.09,
    brand_color: profile.brand_color ?? '#111827',
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof draft>(field: K, value: (typeof draft)[K]) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not save');
      setBusy(false);
      return;
    }

    setSaved(true);
    setBusy(false);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Invoice defaults</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="p-prefix" className="field-label">
              Invoice number prefix
            </label>
            <input
              id="p-prefix"
              value={draft.invoice_prefix}
              onChange={(e) => update('invoice_prefix', e.target.value.toUpperCase())}
              maxLength={10}
              className="field"
            />
            <p className="hint">
              Next one will be {draft.invoice_prefix || 'INV'}-{new Date().getFullYear()}-
              {String(profile.invoice_counter).padStart(3, '0')}
            </p>
          </div>

          <div>
            <label htmlFor="p-terms" className="field-label">
              Default payment terms
            </label>
            <select
              id="p-terms"
              value={draft.default_payment_terms_days}
              onChange={(e) => update('default_payment_terms_days', Number(e.target.value))}
              className="field"
            >
              <option value={0}>Due on receipt</option>
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
              <option value={60}>60 days</option>
            </select>
            <p className="hint">Shorter terms get paid sooner. 14 days is normal here.</p>
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">GST</h2>
        <p className="mt-1 text-sm text-muted">
          Only turn this on if you are GST registered. Registration is compulsory past $1M in
          turnover, and voluntary below that.
        </p>

        <label className="mt-5 flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={draft.is_gst_registered}
            onChange={(e) => update('is_gst_registered', e.target.checked)}
            className="h-4 w-4 rounded border-hairline text-brand focus:ring-brand"
          />
          <span className="text-sm font-medium">I am GST registered</span>
        </label>

        {draft.is_gst_registered && (
          <div className="mt-4 max-w-[200px]">
            <label htmlFor="p-gst" className="field-label">
              GST rate
            </label>
            <select
              id="p-gst"
              value={draft.gst_rate}
              onChange={(e) => update('gst_rate', Number(e.target.value))}
              className="field"
            >
              <option value={0.09}>9%</option>
              <option value={0.08}>8%</option>
              <option value={0.07}>7%</option>
            </select>
          </div>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Accent colour</h2>
        <p className="mt-1 text-sm text-muted">
          The band across the top of your invoices, on screen and in the PDF.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => update('brand_color', color)}
              style={{ backgroundColor: color }}
              className={`h-9 w-9 rounded-full transition ${
                draft.brand_color === color
                  ? 'ring-2 ring-ink ring-offset-2'
                  : 'ring-1 ring-hairline'
              }`}
              aria-label={`Use ${color}`}
            />
          ))}
          <input
            type="color"
            value={draft.brand_color}
            onChange={(e) => update('brand_color', e.target.value)}
            className="h-9 w-9 cursor-pointer rounded-full border border-hairline bg-white p-0.5"
            aria-label="Custom colour"
          />
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? 'Saving...' : 'Save'}
        </button>
        {saved && <span className="text-sm text-brand">Saved</span>}
      </div>
    </form>
  );
}
