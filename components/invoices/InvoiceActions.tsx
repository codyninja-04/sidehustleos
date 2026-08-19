'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Invoice } from '@/lib/types';
import { formatMoney } from '@/lib/format';
import { amountOutstanding, daysOverdue, effectiveInvoiceStatus } from '@/lib/status';

interface Props {
  invoice: Invoice;
  canPdf: boolean;
  canChase: boolean;
}

/**
 * Everything you can do to an invoice from its detail page.
 *
 * The chase flow is deliberately two steps and no more: Claude drafts, you
 * glance at it, you send. Editing is possible but not required, because the
 * whole point is not spending ten minutes wording a polite reminder.
 */
export function InvoiceActions({ invoice, canPdf, canChase }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [chase, setChase] = useState<{ subject: string; body: string; number: number } | null>(
    null
  );
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');

  const status = effectiveInvoiceStatus(invoice);
  const outstanding = amountOutstanding(invoice);
  const isDraft = invoice.status === 'draft';
  const settled = invoice.status === 'paid' || invoice.status === 'cancelled';
  const chaseable = ['sent', 'viewed', 'partial', 'overdue'].includes(status);

  async function call(path: string, init: RequestInit, key: string) {
    setBusy(key);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(path, init);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? 'That did not work');
      return payload;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work');
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    const payload = await call(
      `/api/invoices/${invoice.id}/send`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      'send'
    );
    if (!payload) return;
    setNotice(
      payload.emailed
        ? `Sent to ${invoice.client_email}.`
        : 'Marked as sent. Email is not configured, so share the link yourself.'
    );
    router.refresh();
  }

  async function draftChase() {
    const payload = await call(
      `/api/invoices/${invoice.id}/chase`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ send: false }),
      },
      'chase'
    );
    if (!payload) return;
    setChase({
      subject: payload.draft.subject,
      body: payload.draft.body,
      number: payload.chase_number,
    });
  }

  async function sendChase() {
    if (!chase) return;
    const payload = await call(
      `/api/invoices/${invoice.id}/chase`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ send: true, subject: chase.subject, body: chase.body }),
      },
      'send-chase'
    );
    if (!payload) return;
    setChase(null);
    setNotice(
      payload.emailed
        ? `Follow-up ${payload.chase_number} sent to ${invoice.client_email}.`
        : 'Recorded the chase. Email is not configured, so nothing went out.'
    );
    router.refresh();
  }

  async function markPaid(full: boolean) {
    const payload = await call(
      `/api/invoices/${invoice.id}/mark-paid`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(full ? {} : { amount: Number(payAmount) }),
      },
      'paid'
    );
    if (!payload) return;
    setPayOpen(false);
    setPayAmount('');
    setNotice(payload.settled ? 'Marked as paid. Nice.' : 'Part payment recorded.');
    router.refresh();
  }

  async function undoPayment() {
    const payload = await call(
      `/api/invoices/${invoice.id}/mark-paid`,
      { method: 'DELETE' },
      'undo'
    );
    if (!payload) return;
    setNotice('Payment cleared.');
    router.refresh();
  }

  async function cancel() {
    const payload = await call(
      `/api/invoices/${invoice.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      },
      'cancel'
    );
    if (!payload) return;
    setNotice('Invoice cancelled.');
    router.refresh();
  }

  async function remove() {
    const payload = await call(`/api/invoices/${invoice.id}`, { method: 'DELETE' }, 'delete');
    if (!payload) return;
    router.push('/invoices');
    router.refresh();
  }

  function copyLink() {
    const link = `${window.location.origin}/invoice/${invoice.public_token}`;
    void navigator.clipboard.writeText(link);
    setNotice('Client link copied.');
  }

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-sm font-semibold">Actions</h2>

        <div className="mt-4 space-y-2">
          {isDraft && (
            <button onClick={send} disabled={busy !== null} className="btn-primary w-full">
              {busy === 'send' ? 'Sending...' : 'Send to client'}
            </button>
          )}

          {!isDraft && !settled && (
            <button onClick={send} disabled={busy !== null} className="btn-secondary w-full">
              {busy === 'send' ? 'Sending...' : 'Resend invoice'}
            </button>
          )}

          {chaseable && (
            <button
              onClick={canChase ? draftChase : undefined}
              disabled={busy !== null || !canChase}
              className="btn-primary w-full"
              title={canChase ? undefined : 'The invoice chaser is part of Pro'}
            >
              {busy === 'chase'
                ? 'Drafting...'
                : invoice.chase_count > 0
                  ? `Chase again (${invoice.chase_count} sent)`
                  : 'Chase payment'}
            </button>
          )}

          {!settled && (
            <button
              onClick={() => setPayOpen((v) => !v)}
              disabled={busy !== null}
              className="btn-secondary w-full"
            >
              Mark as paid
            </button>
          )}

          {payOpen && !settled && (
            <div className="rounded-xl border border-hairline bg-gray-50 p-4">
              <p className="text-sm text-gray-700">
                Outstanding {formatMoney(outstanding, invoice.currency)}
              </p>
              <button
                onClick={() => void markPaid(true)}
                disabled={busy !== null}
                className="btn-primary mt-3 w-full"
              >
                {busy === 'paid' ? 'Saving...' : 'Paid in full'}
              </button>

              <div className="mt-3 flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Part payment"
                  className="field tabular py-2"
                />
                <button
                  onClick={() => void markPaid(false)}
                  disabled={busy !== null || !payAmount}
                  className="btn-secondary shrink-0 px-4 py-2"
                >
                  Record
                </button>
              </div>
            </div>
          )}

          <button onClick={copyLink} className="btn-secondary w-full">
            Copy client link
          </button>

          {canPdf ? (
            <a
              href={`/api/invoices/${invoice.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary w-full"
            >
              Download PDF
            </a>
          ) : (
            <p className="rounded-xl bg-gray-50 px-4 py-3 text-xs text-muted">
              PDF invoices with your branding are part of Pro.
            </p>
          )}
        </div>

        {notice && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
        )}

        <div className="mt-5 space-y-2 border-t border-hairline pt-4">
          {Number(invoice.paid_amount) > 0 && (
            <button
              onClick={undoPayment}
              disabled={busy !== null}
              className="text-sm text-muted hover:text-ink"
            >
              Undo payment
            </button>
          )}
          {isDraft ? (
            <button
              onClick={remove}
              disabled={busy !== null}
              className="block text-sm text-muted hover:text-red-600"
            >
              Delete draft
            </button>
          ) : (
            invoice.status !== 'cancelled' && (
              <button
                onClick={cancel}
                disabled={busy !== null}
                className="block text-sm text-muted hover:text-red-600"
              >
                Cancel invoice
              </button>
            )
          )}
        </div>
      </div>

      {chase && (
        <ChaseModal
          chase={chase}
          onChange={setChase}
          onClose={() => setChase(null)}
          onSend={sendChase}
          sending={busy === 'send-chase'}
          recipient={invoice.client_email ?? ''}
          daysLate={daysOverdue(invoice)}
        />
      )}
    </div>
  );
}

function ChaseModal({
  chase,
  onChange,
  onClose,
  onSend,
  sending,
  recipient,
  daysLate,
}: {
  chase: { subject: string; body: string; number: number };
  onChange: (chase: { subject: string; body: string; number: number }) => void;
  onClose: () => void;
  onSend: () => void;
  sending: boolean;
  recipient: string;
  daysLate: number;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              Follow-up {chase.number}
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              To {recipient}
              {daysLate > 0 ? ` · ${daysLate} days overdue` : ''}
            </p>
          </div>
          <button onClick={onClose} className="text-sm text-muted hover:text-ink">
            Close
          </button>
        </div>

        <label htmlFor="chase-subject" className="field-label mt-5">
          Subject
        </label>
        <input
          id="chase-subject"
          value={chase.subject}
          onChange={(e) => onChange({ ...chase, subject: e.target.value })}
          className="field"
        />

        <label htmlFor="chase-body" className="field-label mt-4">
          Message
        </label>
        <textarea
          id="chase-body"
          rows={9}
          value={chase.body}
          onChange={(e) => onChange({ ...chase, body: e.target.value })}
          className="field resize-y leading-relaxed"
        />
        <p className="hint">
          A link to the invoice is added underneath automatically. Edit if you want, or just send.
        </p>

        <div className="mt-5 flex gap-2">
          <button onClick={onSend} disabled={sending} className="btn-primary flex-1">
            {sending ? 'Sending...' : 'Send it'}
          </button>
          <button onClick={onClose} className="btn-secondary">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
