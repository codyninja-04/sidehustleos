'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FreelancerProfile } from '@/lib/types';
import { canGeneratePayNow, normalisePayNowProxy } from '@/lib/paynow';

/**
 * Business identity and how you get paid. The PayNow field validates as you
 * type, because a QR built from a wrong number fails silently in the client's
 * banking app and you would never find out why the invoice went unpaid.
 */
export function BusinessForm({ profile }: { profile: FreelancerProfile }) {
  const router = useRouter();
  const [draft, setDraft] = useState({
    display_name: profile.display_name,
    business_name: profile.business_name ?? '',
    uen: profile.uen ?? '',
    phone: profile.phone ?? '',
    address: profile.address ?? '',
    paynow_type: profile.paynow_type ?? 'mobile',
    paynow_number: profile.paynow_number ?? '',
    bank_name: profile.bank_name ?? '',
    bank_account_number: profile.bank_account_number ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof draft>(field: K, value: (typeof draft)[K]) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  }

  const payNowValid =
    !draft.paynow_number.trim() ||
    canGeneratePayNow(draft.paynow_number, draft.paynow_type as 'mobile' | 'uen');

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
        <h2 className="text-[15px] font-semibold tracking-tight">Who you are</h2>
        <p className="mt-1 text-sm text-muted">
          This is the name that appears at the top of every invoice and proposal.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="s-name" className="field-label">
              Your name
            </label>
            <input
              id="s-name"
              required
              value={draft.display_name}
              onChange={(e) => update('display_name', e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-business" className="field-label">
              Business name
            </label>
            <input
              id="s-business"
              value={draft.business_name}
              onChange={(e) => update('business_name', e.target.value)}
              placeholder="Optional, if you registered one"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-uen" className="field-label">
              UEN
            </label>
            <input
              id="s-uen"
              value={draft.uen}
              onChange={(e) => update('uen', e.target.value)}
              placeholder="53XXXXXXX"
              className="field"
            />
            <p className="hint">Shown on invoices if you have one. Leave blank if not.</p>
          </div>
          <div>
            <label htmlFor="s-phone" className="field-label">
              Phone
            </label>
            <input
              id="s-phone"
              value={draft.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="9123 4567"
              className="field"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="s-address" className="field-label">
              Address
            </label>
            <textarea
              id="s-address"
              rows={2}
              value={draft.address}
              onChange={(e) => update('address', e.target.value)}
              className="field resize-y"
            />
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">How you get paid</h2>
        <p className="mt-1 text-sm text-muted">
          PayNow is the fastest route in Singapore. Fill this in and every invoice gets a QR code
          locked to the exact amount owed.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <span className="field-label">PayNow linked to</span>
            <div className="flex gap-2">
              {(['mobile', 'uen'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => update('paynow_type', type)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    draft.paynow_type === type
                      ? 'bg-ink text-white'
                      : 'border border-hairline bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {type === 'mobile' ? 'Mobile number' : 'UEN'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="s-paynow" className="field-label">
              {draft.paynow_type === 'uen' ? 'PayNow UEN' : 'PayNow mobile number'}
            </label>
            <input
              id="s-paynow"
              value={draft.paynow_number}
              onChange={(e) => update('paynow_number', e.target.value)}
              placeholder={draft.paynow_type === 'uen' ? '53XXXXXXX' : '9123 4567'}
              className={`field ${!payNowValid ? 'border-red-300' : ''}`}
            />
            {draft.paynow_number.trim() ? (
              payNowValid ? (
                <p className="hint text-brand">
                  Codes will be generated for{' '}
                  {normalisePayNowProxy(
                    draft.paynow_number,
                    draft.paynow_type as 'mobile' | 'uen'
                  )}
                </p>
              ) : (
                <p className="hint text-red-600">
                  {draft.paynow_type === 'uen'
                    ? 'That does not look like a UEN.'
                    : 'Use a Singapore mobile number, 8 digits.'}
                </p>
              )
            ) : (
              <p className="hint">Without this, invoices fall back to bank transfer details.</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="s-bank" className="field-label">
                Bank
              </label>
              <input
                id="s-bank"
                value={draft.bank_name}
                onChange={(e) => update('bank_name', e.target.value)}
                placeholder="DBS"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="s-account" className="field-label">
                Account number
              </label>
              <input
                id="s-account"
                value={draft.bank_account_number}
                onChange={(e) => update('bank_account_number', e.target.value)}
                placeholder="123-45678-9"
                className="field"
              />
            </div>
          </div>
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={busy || !payNowValid} className="btn-primary">
          {busy ? 'Saving...' : 'Save'}
        </button>
        {saved && <span className="text-sm text-brand">Saved</span>}
      </div>
    </form>
  );
}
