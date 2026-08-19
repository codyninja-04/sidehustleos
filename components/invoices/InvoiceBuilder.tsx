'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Client, FreelancerProfile, LineItem, Project, TimeEntry } from '@/lib/types';
import { calculateTotals, lineTotal, round2 } from '@/lib/invoice-calc';
import { formatMoney, formatDuration, addDays, todaySG } from '@/lib/format';

interface Props {
  profile: FreelancerProfile;
  clients: Pick<Client, 'id' | 'name' | 'company' | 'email'>[];
  project?: Project;
  unbilledEntries?: TimeEntry[];
}

const EMPTY_LINE: LineItem = { description: '', qty: 1, unit_price: 0, total: 0 };

/**
 * Builds an invoice, seeded from whatever the project already knows.
 *
 * For hourly work the unbilled time entries are grouped by description, so a
 * week of "Homepage build" sessions arrives as one clean line rather than
 * eleven. For fixed price work it seeds a single line at the agreed price.
 */
export function InvoiceBuilder({ profile, clients, project, unbilledEntries = [] }: Props) {
  const router = useRouter();

  const billableEntries = useMemo(
    () => unbilledEntries.filter((e) => e.is_billable && e.duration_minutes),
    [unbilledEntries]
  );

  const [useTimeEntries, setUseTimeEntries] = useState(
    project?.pricing_type === 'hourly' && billableEntries.length > 0
  );

  const seededLines = useMemo<LineItem[]>(() => {
    if (project?.pricing_type === 'hourly' && billableEntries.length > 0) {
      const rate = Number(project.hourly_rate ?? 0);
      const grouped = billableEntries.reduce<Record<string, number>>((acc, entry) => {
        const key = entry.description?.trim() || project.name;
        acc[key] = (acc[key] ?? 0) + Number(entry.duration_minutes ?? 0);
        return acc;
      }, {});

      return Object.entries(grouped).map(([description, minutes]) => {
        const qty = round2(minutes / 60);
        return { description, qty, unit_price: rate, total: lineTotal({ qty, unit_price: rate }) };
      });
    }

    if (project?.fixed_price) {
      const price = Number(project.fixed_price);
      return [{ description: project.name, qty: 1, unit_price: price, total: price }];
    }

    return [{ ...EMPTY_LINE }];
  }, [project, billableEntries]);

  const [lines, setLines] = useState<LineItem[]>(seededLines);
  const [clientId, setClientId] = useState(project?.client_id ?? '');
  const [issueDate, setIssueDate] = useState(todaySG());
  const [terms, setTerms] = useState(profile.default_payment_terms_days);
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = calculateTotals(lines, {
    discount: Number(discount || 0),
    gstRate: profile.gst_rate,
    gstRegistered: profile.is_gst_registered,
  });

  const unbilledMinutes = billableEntries.reduce(
    (sum, entry) => sum + Number(entry.duration_minutes ?? 0),
    0
  );

  function updateLine(index: number, patch: Partial<LineItem>) {
    setLines((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line;
        const next = { ...line, ...patch };
        return { ...next, total: lineTotal(next) };
      })
    );
  }

  function resetToTime(useIt: boolean) {
    setUseTimeEntries(useIt);
    setLines(useIt ? seededLines : [{ ...EMPTY_LINE }]);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const payload = {
      project_id: project?.id ?? null,
      client_id: clientId || null,
      line_items: lines.filter((line) => line.description.trim()),
      discount_amount: Number(discount || 0),
      issue_date: issueDate,
      payment_terms_days: terms,
      notes: notes || null,
      // Only claim the hours when they are actually what is being billed.
      time_entry_ids: useTimeEntries ? billableEntries.map((entry) => entry.id) : [],
    };

    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not create the invoice');

      router.push(`/invoices/${data.invoice.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the invoice');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        {billableEntries.length > 0 && (
          <div className="card border-brand/30 bg-emerald-50/50 p-5">
            <p className="text-sm font-semibold">
              {formatDuration(unbilledMinutes)} of unbilled time on this project
            </p>
            <p className="mt-1 text-sm text-muted">
              {useTimeEntries
                ? 'These hours are on the invoice below and will be marked as billed once it is created.'
                : 'Not being billed on this invoice. They stay available for the next one.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => resetToTime(true)}
                className={useTimeEntries ? 'btn-primary' : 'btn-secondary'}
              >
                Bill these hours
              </button>
              <button
                type="button"
                onClick={() => resetToTime(false)}
                className={useTimeEntries ? 'btn-secondary' : 'btn-primary'}
              >
                Start from blank
              </button>
            </div>
          </div>
        )}

        <div className="card p-6">
          <h2 className="text-[15px] font-semibold tracking-tight">Line items</h2>

          <div className="mt-5 space-y-3">
            {lines.map((line, index) => (
              <div key={index} className="rounded-xl border border-hairline p-3">
                <input
                  value={line.description}
                  onChange={(e) => updateLine(index, { description: e.target.value })}
                  placeholder="What are you billing for?"
                  className="field"
                />

                <div className="mt-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div>
                    <label className="field-label text-xs">Qty / hours</label>
                    <input
                      type="number"
                      min="0"
                      step="0.25"
                      inputMode="decimal"
                      value={line.qty}
                      onChange={(e) => updateLine(index, { qty: Number(e.target.value) })}
                      className="field tabular py-2"
                    />
                  </div>
                  <div>
                    <label className="field-label text-xs">Unit price</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={line.unit_price}
                      onChange={(e) => updateLine(index, { unit_price: Number(e.target.value) })}
                      className="field tabular py-2"
                    />
                  </div>
                  <div className="pb-2 text-right">
                    <p className="tabular text-sm font-semibold">{formatMoney(line.total)}</p>
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                      disabled={lines.length === 1}
                      className="text-xs text-muted hover:text-red-600 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, { ...EMPTY_LINE }])}
            className="btn-ghost mt-3 px-0"
          >
            + Add a line
          </button>
        </div>

        <div className="card p-6">
          <h2 className="text-[15px] font-semibold tracking-tight">Notes for the client</h2>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Thanks for the work. Payment by PayNow is easiest."
            className="field mt-4 resize-y"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="card p-5">
          <h2 className="text-sm font-semibold">Details</h2>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="inv-client" className="field-label">
                Bill to
              </label>
              <select
                id="inv-client"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="field"
                required
              >
                <option value="">Choose a client</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                    {client.company ? ` · ${client.company}` : ''}
                  </option>
                ))}
              </select>
              {clients.length === 0 && (
                <p className="hint">Add a client first, under Clients.</p>
              )}
            </div>

            <div>
              <label htmlFor="inv-date" className="field-label">
                Issue date
              </label>
              <input
                id="inv-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="field"
              />
            </div>

            <div>
              <label htmlFor="inv-terms" className="field-label">
                Payment terms
              </label>
              <select
                id="inv-terms"
                value={terms}
                onChange={(e) => setTerms(Number(e.target.value))}
                className="field"
              >
                <option value={0}>Due on receipt</option>
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
                <option value={30}>30 days</option>
                <option value={60}>60 days</option>
              </select>
              <p className="hint">Due {addDays(issueDate, terms)}</p>
            </div>

            <div>
              <label htmlFor="inv-discount" className="field-label">
                Discount (SGD)
              </label>
              <input
                id="inv-discount"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0"
                className="field tabular"
              />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold">Total</h2>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular">{formatMoney(totals.subtotal)}</dd>
            </div>
            {totals.discount_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">Discount</dt>
                <dd className="tabular">-{formatMoney(totals.discount_amount)}</dd>
              </div>
            )}
            {profile.is_gst_registered && (
              <div className="flex justify-between">
                <dt className="text-muted">
                  GST ({Math.round(Number(profile.gst_rate) * 100)}%)
                </dt>
                <dd className="tabular">{formatMoney(totals.gst_amount)}</dd>
              </div>
            )}
          </dl>

          <div className="mt-3 flex items-baseline justify-between border-t border-hairline pt-3">
            <span className="text-sm font-semibold">Total due</span>
            <span className="tabular text-xl font-bold">{formatMoney(totals.total)}</span>
          </div>

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={busy || totals.total <= 0 || !clientId}
            className="btn-primary mt-5 w-full"
          >
            {busy ? 'Creating...' : 'Create draft invoice'}
          </button>
          <p className="hint text-center">
            It saves as a draft. You send it on the next screen.
          </p>
        </div>
      </div>
    </form>
  );
}
