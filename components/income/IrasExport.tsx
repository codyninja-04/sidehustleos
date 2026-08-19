'use client';

import { useState } from 'react';
import { formatMoney } from '@/lib/format';

export interface IrasRow {
  invoice_number: string;
  client_name: string;
  project: string;
  issue_date: string;
  paid_at: string;
  gross: number;
  gst: number;
  net: number;
}

/**
 * Year end summary for the IRAS filing. Cash basis: an invoice counts in the
 * year it was paid, not the year it was raised, which is what a sole
 * proprietor reports. Downloads as CSV so it can go straight into whatever the
 * accountant asked for.
 */
export function IrasExport({
  year,
  rows,
  total,
  gst,
  canExport,
}: {
  year: number;
  rows: IrasRow[];
  total: number;
  gst: number;
  canExport: boolean;
}) {
  const [open, setOpen] = useState(false);

  function download() {
    const header = [
      'Invoice',
      'Client',
      'Project',
      'Issued',
      'Paid on',
      'Gross (SGD)',
      'GST (SGD)',
      'Net of GST (SGD)',
    ];

    const escape = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
    const lines = [
      header.map(escape).join(','),
      ...rows.map((row) =>
        [
          row.invoice_number,
          row.client_name,
          row.project,
          row.issue_date,
          row.paid_at,
          row.gross.toFixed(2),
          row.gst.toFixed(2),
          row.net.toFixed(2),
        ]
          .map(escape)
          .join(',')
      ),
      '',
      [escape('TOTAL'), '', '', '', '', total.toFixed(2), gst.toFixed(2), (total - gst).toFixed(2)]
        .join(','),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sidehustleos-income-${year}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{year} income summary</h2>
          <p className="mt-1 text-sm text-muted">
            Counted on the date each invoice was paid, which is how sole proprietors report it.
          </p>
        </div>
        {canExport ? (
          <button onClick={download} disabled={rows.length === 0} className="btn-secondary">
            Download CSV
          </button>
        ) : (
          <span className="chip bg-gray-100 text-gray-600">Pro</span>
        )}
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="stat-label">Gross received</dt>
          <dd className="stat-value mt-1.5 text-green-600">{formatMoney(total)}</dd>
        </div>
        <div>
          <dt className="stat-label">GST collected</dt>
          <dd className="stat-value mt-1.5">{formatMoney(gst)}</dd>
        </div>
        <div>
          <dt className="stat-label">Net of GST</dt>
          <dd className="stat-value mt-1.5">{formatMoney(total - gst)}</dd>
        </div>
      </dl>

      {rows.length > 0 && (
        <>
          <button
            onClick={() => setOpen((v) => !v)}
            className="btn-ghost mt-5 px-0 text-sm"
          >
            {open ? 'Hide' : 'Show'} the {rows.length} payment
            {rows.length === 1 ? '' : 's'}
          </button>

          {open && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-hairline text-left">
                    <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Invoice
                    </th>
                    <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Client
                    </th>
                    <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Paid
                    </th>
                    <th className="pb-2 text-right text-xs font-semibold uppercase tracking-wide text-muted">
                      Gross
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.invoice_number} className="border-b border-hairline">
                      <td className="py-2.5 pr-3 text-gray-700">{row.invoice_number}</td>
                      <td className="py-2.5 pr-3 text-gray-700">{row.client_name}</td>
                      <td className="py-2.5 pr-3 text-muted">{row.paid_at}</td>
                      <td className="tabular py-2.5 text-right font-medium">
                        {formatMoney(row.gross)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {rows.length === 0 && (
        <p className="mt-5 text-sm text-muted">Nothing was paid in {year} yet.</p>
      )}

      <p className="mt-6 border-t border-hairline pt-4 text-xs leading-relaxed text-muted">
        This is a summary of what this app has recorded, not tax advice. Check it against your bank
        statements before you file.
      </p>
    </div>
  );
}
