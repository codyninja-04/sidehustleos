/* eslint-disable @next/next/no-img-element */
import { formatMoney } from '@/lib/format';

/**
 * Presentational only. The payload and PNG are built on the server so the
 * qrcode library never ships to the browser, and so the same image can be
 * embedded in the PDF.
 *
 * Rendered with a plain img rather than next/image because the source is a
 * data URL, which the image optimiser has nothing useful to do with.
 */
export function PayNowQR({
  dataUrl,
  amount,
  reference,
  payNowNumber,
  currency = 'SGD',
  compact = false,
}: {
  dataUrl: string | null;
  amount: number;
  reference: string;
  payNowNumber: string | null;
  currency?: string;
  compact?: boolean;
}) {
  if (!dataUrl) {
    return (
      <div className="card p-5">
        <p className="stat-label">PayNow</p>
        <p className="mt-2 text-sm text-muted">
          {payNowNumber
            ? 'Could not build a QR code from the saved PayNow details.'
            : 'No PayNow number saved yet. Add one in settings and it will appear on every invoice.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`card ${compact ? 'p-5' : 'p-6'} text-center`}>
      <p className="stat-label">Scan to pay</p>
      <img
        src={dataUrl}
        alt={`PayNow QR code for ${formatMoney(amount, currency)}`}
        className={`mx-auto mt-4 rounded-xl ${compact ? 'h-40 w-40' : 'h-52 w-52'}`}
        width={compact ? 160 : 208}
        height={compact ? 160 : 208}
      />
      <p className="mt-4 tabular text-lg font-bold">{formatMoney(amount, currency)}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Any Singapore banking app. The amount is locked, so there is nothing to key in.
      </p>
      {payNowNumber && (
        <p className="mt-3 border-t border-hairline pt-3 text-xs text-muted">
          PayNow {payNowNumber} · reference {reference}
        </p>
      )}
    </div>
  );
}
