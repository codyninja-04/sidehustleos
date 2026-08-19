import QRCode from 'qrcode';
import { buildPayNowPayload, canGeneratePayNow, type PayNowProxyType } from '@/lib/paynow';

/**
 * Renders a PayNow payload to a PNG data URL. It runs on both the server (for
 * the invoice PDF, where react-pdf needs an embeddable image) and in the
 * browser (for the public invoice page), so it stays free of node specifics.
 * Returns null when the freelancer has not set up PayNow yet, which callers
 * treat as "just show the bank transfer details instead".
 */
export async function renderPayNowQR(params: {
  proxyValue: string | null | undefined;
  proxyType: PayNowProxyType | null | undefined;
  amount?: number | null;
  merchantName: string;
  reference?: string | null;
  expiryDate?: string | null;
  size?: number;
}): Promise<string | null> {
  if (!canGeneratePayNow(params.proxyValue, params.proxyType)) return null;

  const payload = buildPayNowPayload({
    proxyType: params.proxyType ?? 'mobile',
    proxyValue: params.proxyValue as string,
    amount: params.amount,
    merchantName: params.merchantName,
    reference: params.reference,
    expiryDate: params.expiryDate,
    // Locking the amount removes one more chance for a client to fat finger
    // the payment and leave the invoice sitting at part paid.
    editableAmount: false,
  });

  try {
    return await QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: params.size ?? 320,
      color: { dark: '#111827', light: '#FFFFFF' },
    });
  } catch (err) {
    console.error('Failed to render PayNow QR', err);
    return null;
  }
}
