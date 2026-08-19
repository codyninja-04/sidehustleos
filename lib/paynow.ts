/**
 * PayNow QR payload builder.
 *
 * PayNow QRs are EMVCo merchant presented codes: a flat list of
 * tag / two digit length / value triples, ending with a CRC over everything
 * that came before it. Banking apps in Singapore read this directly, so a
 * correctly built string is all that stands between a client and paying the
 * invoice on the spot.
 *
 * Reference tags used here:
 *   00  payload format indicator, always "01"
 *   01  point of initiation, 11 static / 12 dynamic (single use)
 *   26  merchant account information, the PayNow block
 *         00 "SG.PAYNOW"
 *         01 proxy type, 0 mobile / 2 UEN
 *         02 proxy value
 *         03 amount editable, 0 locked / 1 editable
 *         04 expiry date, YYYYMMDD
 *   52  merchant category code
 *   53  currency, 702 for SGD
 *   54  transaction amount
 *   58  country code
 *   59  merchant name
 *   60  merchant city
 *   62  additional data, 01 holds the reference shown to the payer
 *   63  CRC16
 */

export type PayNowProxyType = 'mobile' | 'uen';

export interface PayNowParams {
  proxyType: PayNowProxyType;
  proxyValue: string;
  amount?: number | null;
  merchantName: string;
  reference?: string | null;
  /** YYYY-MM-DD. Past this date the bank app will refuse the code. */
  expiryDate?: string | null;
  editableAmount?: boolean;
}

function tlv(tag: string, value: string): string {
  const length = String(value.length).padStart(2, '0');
  return `${tag}${length}${value}`;
}

/**
 * Mobile numbers must carry the country code. Accepts "91234567",
 * "+65 9123 4567" or "6591234567" and normalises all three to "+6591234567".
 * UENs are simply stripped of spacing and upper cased.
 */
export function normalisePayNowProxy(value: string, type: PayNowProxyType): string {
  const trimmed = value.trim();
  if (type === 'uen') return trimmed.replace(/\s+/g, '').toUpperCase();

  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length === 8) return `+65${digits}`;
  if (digits.length === 10 && digits.startsWith('65')) return `+${digits}`;
  return `+${digits}`;
}

/** CRC16 CCITT (0x1021, initial value 0xFFFF), as the EMVCo spec requires. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * The merchant name and reference fields are constrained by the spec, and a
 * stray comma or accent is a common reason a code scans on one bank app and
 * not another. Keep them to plain uppercase alphanumerics.
 */
function sanitise(value: string, maxLength: number): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .slice(0, maxLength)
    .toUpperCase();
}

export function buildPayNowPayload(params: PayNowParams): string {
  const proxy = normalisePayNowProxy(params.proxyValue, params.proxyType);
  const hasAmount = typeof params.amount === 'number' && params.amount > 0;
  const editable = params.editableAmount ?? !hasAmount;

  const merchantBlock =
    tlv('00', 'SG.PAYNOW') +
    tlv('01', params.proxyType === 'uen' ? '2' : '0') +
    tlv('02', proxy) +
    tlv('03', editable ? '1' : '0') +
    (params.expiryDate ? tlv('04', params.expiryDate.replace(/-/g, '')) : '');

  let payload =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    tlv('26', merchantBlock) +
    tlv('52', '0000') +
    tlv('53', '702') +
    (hasAmount ? tlv('54', Number(params.amount).toFixed(2)) : '') +
    tlv('58', 'SG') +
    tlv('59', sanitise(params.merchantName || 'NA', 25) || 'NA') +
    tlv('60', 'Singapore');

  if (params.reference) {
    payload += tlv('62', tlv('01', sanitise(params.reference, 25)));
  }

  // The CRC covers the payload plus its own tag and length, hence "6304".
  payload += '6304';
  return payload + crc16(payload);
}

/** True when the profile has enough detail to produce a scannable code. */
export function canGeneratePayNow(
  proxyValue: string | null | undefined,
  proxyType: PayNowProxyType | null | undefined
): boolean {
  if (!proxyValue?.trim()) return false;
  const normalised = normalisePayNowProxy(proxyValue, proxyType ?? 'mobile');
  return proxyType === 'uen' ? normalised.length >= 8 : /^\+65\d{8}$/.test(normalised);
}
