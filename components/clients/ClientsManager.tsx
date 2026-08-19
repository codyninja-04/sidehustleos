'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Client } from '@/lib/types';
import { formatMoney, initials } from '@/lib/format';

const BLANK = {
  name: '',
  company: '',
  email: '',
  phone: '',
  contact_person: '',
  billing_address: '',
  notes: '',
};

type Draft = typeof BLANK;

/**
 * Client list with an inline add form. Deliberately not a separate page: at
 * two to five projects a month, adding a client is a thirty second job that
 * should not cost you a navigation.
 */
export function ClientsManager({ clients }: { clients: Client[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(clients.length === 0);
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof Draft, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? 'Could not save the client');

      setDraft(BLANK);
      setAdding(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the client');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {adding ? (
        <form onSubmit={save} className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight">Add a client</h2>
            {clients.length > 0 && (
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="text-sm text-muted hover:text-ink"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="field-label">
                Name
              </label>
              <input
                id="c-name"
                required
                value={draft.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="Tan Wei Ling"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="c-company" className="field-label">
                Company
              </label>
              <input
                id="c-company"
                value={draft.company}
                onChange={(e) => update('company', e.target.value)}
                placeholder="Kopi Roasters Pte Ltd"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="c-email" className="field-label">
                Email
              </label>
              <input
                id="c-email"
                type="email"
                value={draft.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="weiling@example.com"
                className="field"
              />
              <p className="hint">Invoices and proposals go here.</p>
            </div>
            <div>
              <label htmlFor="c-phone" className="field-label">
                Phone
              </label>
              <input
                id="c-phone"
                value={draft.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="9123 4567"
                className="field"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="c-address" className="field-label">
                Billing address
              </label>
              <textarea
                id="c-address"
                rows={2}
                value={draft.billing_address}
                onChange={(e) => update('billing_address', e.target.value)}
                className="field resize-y"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="c-notes" className="field-label">
                Notes
              </label>
              <textarea
                id="c-notes"
                rows={2}
                value={draft.notes}
                onChange={(e) => update('notes', e.target.value)}
                placeholder="Pays fast. Prefers WhatsApp over email."
                className="field resize-y"
              />
            </div>
          </div>

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          <button type="submit" disabled={busy} className="btn-primary mt-5">
            {busy ? 'Saving...' : 'Save client'}
          </button>
        </form>
      ) : (
        <button onClick={() => setAdding(true)} className="btn-primary">
          Add a client
        </button>
      )}

      {clients.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((client) => (
            <li key={client.id}>
              <Link
                href={`/clients/${client.id}`}
                className="card block p-5 transition hover:border-gray-300 hover:shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">
                    {initials(client.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{client.name}</p>
                    <p className="truncate text-xs text-muted">
                      {client.company || client.email || 'No company'}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-xs">
                  <div>
                    <dt className="text-muted">Billed</dt>
                    <dd className="tabular mt-0.5 font-semibold">
                      {formatMoney(client.total_billed)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Projects</dt>
                    <dd className="tabular mt-0.5 font-semibold">{client.total_projects}</dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
