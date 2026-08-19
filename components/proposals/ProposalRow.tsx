'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Proposal } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { markdownExcerpt } from '@/lib/markdown';
import { ProposalStatusChip } from '@/components/ui/Chips';

/**
 * One proposal in the list, with its actions inline. Sending, copying the
 * link and marking it accepted are all one tap from here, since a proposal
 * rarely needs a page of its own once it has been written.
 */
export function ProposalRow({ proposal }: { proposal: Proposal }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const expired =
    proposal.status === 'sent' &&
    proposal.expires_at != null &&
    new Date(proposal.expires_at) < new Date();

  async function send() {
    setBusy('send');
    setError(null);

    const res = await fetch(`/api/proposals/${proposal.id}/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const payload = await res.json().catch(() => ({}));

    if (!res.ok) setError(payload.error ?? 'Could not send it');
    else {
      setNotice(payload.emailed ? 'Sent.' : 'Marked as sent, email is not configured.');
      router.refresh();
    }
    setBusy(null);
  }

  async function setStatus(status: 'accepted' | 'rejected') {
    setBusy(status);
    setError(null);

    const res = await fetch(`/api/proposals/${proposal.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not update it');
    } else {
      router.refresh();
    }
    setBusy(null);
  }

  async function remove() {
    setBusy('delete');
    const res = await fetch(`/api/proposals/${proposal.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error ?? 'Could not delete it');
      setBusy(null);
      return;
    }
    router.refresh();
  }

  function copyLink() {
    void navigator.clipboard.writeText(
      `${window.location.origin}/proposal/${proposal.public_token}`
    );
    setNotice('Link copied.');
  }

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <button onClick={() => setOpen((v) => !v)} className="min-w-0 flex-1 text-left">
          <p className="truncate text-sm font-medium">{proposal.project_title}</p>
          <p className="mt-0.5 truncate text-xs text-muted">
            {proposal.client_name ?? 'No client'}
            {proposal.quoted_amount ? ` · ${formatMoney(proposal.quoted_amount)}` : ''}
            {proposal.expires_at
              ? ` · ${expired ? 'expired' : 'valid until'} ${formatDate(proposal.expires_at)}`
              : ''}
          </p>
        </button>

        <div className="flex shrink-0 items-center gap-3">
          <ProposalStatusChip status={expired ? 'expired' : proposal.status} />
        </div>
      </div>

      {open && (
        <div className="mt-4 rounded-xl bg-gray-50 p-4">
          <p className="text-sm leading-relaxed text-gray-700">
            {markdownExcerpt(proposal.proposal_markdown, 240)}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`/proposal/${proposal.public_token}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary px-4 py-2 text-sm"
            >
              Read it
            </a>
            <button onClick={copyLink} className="btn-secondary px-4 py-2 text-sm">
              Copy link
            </button>
            {proposal.status === 'draft' && (
              <button
                onClick={send}
                disabled={busy !== null || !proposal.client_email}
                className="btn-primary px-4 py-2 text-sm"
                title={proposal.client_email ? undefined : 'No client email saved'}
              >
                {busy === 'send' ? 'Sending...' : 'Send'}
              </button>
            )}
            {proposal.status === 'sent' && (
              <>
                <button
                  onClick={() => void setStatus('accepted')}
                  disabled={busy !== null}
                  className="btn-primary px-4 py-2 text-sm"
                >
                  Mark accepted
                </button>
                <button
                  onClick={() => void setStatus('rejected')}
                  disabled={busy !== null}
                  className="btn-secondary px-4 py-2 text-sm"
                >
                  Mark declined
                </button>
              </>
            )}
            <button
              onClick={remove}
              disabled={busy !== null}
              className="btn-ghost px-3 py-2 text-sm hover:text-red-600"
            >
              Delete
            </button>
          </div>

          {notice && <p className="mt-3 text-sm text-emerald-700">{notice}</p>}
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>
      )}
    </li>
  );
}
