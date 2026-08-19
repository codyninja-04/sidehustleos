'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Client } from '@/lib/types';

/** Edit or delete one client, from their detail page. */
export function ClientEditor({ client }: { client: Client }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: client.name,
    company: client.company ?? '',
    email: client.email ?? '',
    phone: client.phone ?? '',
    contact_person: client.contact_person ?? '',
    billing_address: client.billing_address ?? '',
    notes: client.notes ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof draft, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/clients/${client.id}`, {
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

    setOpen(false);
    setBusy(false);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/clients/${client.id}`, { method: 'DELETE' });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not delete');
      setBusy(false);
      return;
    }
    router.push('/clients');
    router.refresh();
  }

  if (!open) {
    return (
      <div className="card p-5">
        <h2 className="text-sm font-semibold">Manage</h2>
        <button onClick={() => setOpen(true)} className="btn-secondary mt-4 w-full">
          Edit details
        </button>

        <div className="mt-5 border-t border-hairline pt-4">
          {confirming ? (
            <div>
              <p className="text-sm text-gray-700">
                Delete {client.name}? Their projects and invoices stay, just without the link back.
              </p>
              <div className="mt-3 flex gap-2">
                <button onClick={remove} disabled={busy} className="btn-danger">
                  {busy ? 'Deleting...' : 'Yes, delete'}
                </button>
                <button onClick={() => setConfirming(false)} className="btn-secondary">
                  Keep
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="text-sm text-muted hover:text-red-600"
            >
              Delete client
            </button>
          )}
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={save} className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Edit client</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-sm text-muted hover:text-ink"
        >
          Cancel
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <Field id="e-name" label="Name" value={draft.name} onChange={(v) => update('name', v)} />
        <Field
          id="e-company"
          label="Company"
          value={draft.company}
          onChange={(v) => update('company', v)}
        />
        <Field
          id="e-email"
          label="Email"
          type="email"
          value={draft.email}
          onChange={(v) => update('email', v)}
        />
        <Field
          id="e-phone"
          label="Phone"
          value={draft.phone}
          onChange={(v) => update('phone', v)}
        />

        <div>
          <label htmlFor="e-address" className="field-label">
            Billing address
          </label>
          <textarea
            id="e-address"
            rows={2}
            value={draft.billing_address}
            onChange={(e) => update('billing_address', e.target.value)}
            className="field resize-y"
          />
        </div>

        <div>
          <label htmlFor="e-notes" className="field-label">
            Notes
          </label>
          <textarea
            id="e-notes"
            rows={3}
            value={draft.notes}
            onChange={(e) => update('notes', e.target.value)}
            className="field resize-y"
          />
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={busy} className="btn-primary mt-4 w-full">
        {busy ? 'Saving...' : 'Save changes'}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = 'text',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field"
      />
    </div>
  );
}
