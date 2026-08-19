import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from '@react-pdf/renderer';
import type { FreelancerProfile, Invoice } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { renderPayNowQR } from '@/lib/qr';
import { billingName } from '@/lib/session';

const styles = StyleSheet.create({
  page: {
    paddingTop: 44,
    paddingBottom: 56,
    paddingHorizontal: 44,
    fontSize: 10,
    color: '#111827',
    fontFamily: 'Helvetica',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 28,
  },
  businessName: { fontSize: 15, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  businessLine: { fontSize: 9, color: '#6B7280', marginBottom: 1.5 },
  invoiceTitle: {
    fontSize: 22,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 1.5,
    textAlign: 'right',
  },
  invoiceNumber: { fontSize: 10, color: '#6B7280', textAlign: 'right', marginTop: 4 },
  accentBar: { height: 3, marginBottom: 24 },

  columns: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 26 },
  column: { width: '48%' },
  sectionLabel: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 1,
    color: '#6B7280',
    marginBottom: 6,
  },
  clientName: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  bodyLine: { fontSize: 9.5, color: '#374151', marginBottom: 2, lineHeight: 1.4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  metaKey: { fontSize: 9.5, color: '#6B7280' },
  metaValue: { fontSize: 9.5, fontFamily: 'Helvetica-Bold' },

  table: { marginBottom: 18 },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#111827',
    paddingBottom: 6,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#E5E7EB',
    paddingVertical: 7,
  },
  headCell: { fontSize: 8, fontFamily: 'Helvetica-Bold', letterSpacing: 0.6, color: '#6B7280' },
  cell: { fontSize: 9.5, color: '#374151' },
  descCol: { width: '52%', paddingRight: 8 },
  qtyCol: { width: '12%', textAlign: 'right' },
  priceCol: { width: '18%', textAlign: 'right' },
  totalCol: { width: '18%', textAlign: 'right' },

  totals: { alignSelf: 'flex-end', width: '48%', marginBottom: 26 },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  totalsLabel: { fontSize: 9.5, color: '#6B7280' },
  totalsValue: { fontSize: 9.5 },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#111827',
    marginTop: 6,
    paddingTop: 8,
  },
  grandLabel: { fontSize: 11, fontFamily: 'Helvetica-Bold' },
  grandValue: { fontSize: 18, fontFamily: 'Helvetica-Bold' },
  paidNote: { fontSize: 9, color: '#059669', textAlign: 'right', marginTop: 4 },

  paymentBlock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: '#E5E7EB',
    paddingTop: 16,
  },
  qrWrap: { alignItems: 'center', width: 130 },
  qr: { width: 110, height: 110 },
  qrCaption: { fontSize: 7.5, color: '#6B7280', marginTop: 5, textAlign: 'center' },

  notes: { marginTop: 20 },
  footer: {
    position: 'absolute',
    bottom: 28,
    left: 44,
    right: 44,
    textAlign: 'center',
    fontSize: 8,
    color: '#9CA3AF',
  },
  paidStamp: {
    position: 'absolute',
    top: 150,
    right: 60,
    fontSize: 40,
    fontFamily: 'Helvetica-Bold',
    color: '#DCFCE7',
    transform: 'rotate(-18deg)',
  },
});

interface InvoicePDFProps {
  invoice: Invoice;
  profile: FreelancerProfile;
  qrDataUrl: string | null;
}

export function InvoicePDF({ invoice, profile, qrDataUrl }: InvoicePDFProps) {
  const accent = profile.brand_color || '#111827';
  const outstanding = Number(invoice.total) - Number(invoice.paid_amount ?? 0);
  const isPaid = invoice.status === 'paid' || outstanding <= 0.005;

  return (
    <Document
      title={`Invoice ${invoice.invoice_number}`}
      author={billingName(profile)}
      subject={invoice.project?.name ?? undefined}
    >
      <Page size="A4" style={styles.page}>
        {isPaid && <Text style={styles.paidStamp}>PAID</Text>}

        <View style={styles.header}>
          <View>
            <Text style={styles.businessName}>{billingName(profile)}</Text>
            {profile.uen ? <Text style={styles.businessLine}>UEN {profile.uen}</Text> : null}
            {profile.address ? <Text style={styles.businessLine}>{profile.address}</Text> : null}
            <Text style={styles.businessLine}>{profile.email}</Text>
            {profile.phone ? <Text style={styles.businessLine}>{profile.phone}</Text> : null}
          </View>
          <View>
            <Text style={styles.invoiceTitle}>INVOICE</Text>
            <Text style={styles.invoiceNumber}>{invoice.invoice_number}</Text>
          </View>
        </View>

        <View style={[styles.accentBar, { backgroundColor: accent }]} />

        <View style={styles.columns}>
          <View style={styles.column}>
            <Text style={styles.sectionLabel}>BILL TO</Text>
            <Text style={styles.clientName}>{invoice.client_name}</Text>
            {invoice.client_company ? (
              <Text style={styles.bodyLine}>{invoice.client_company}</Text>
            ) : null}
            {invoice.client_address ? (
              <Text style={styles.bodyLine}>{invoice.client_address}</Text>
            ) : null}
            {invoice.client_email ? (
              <Text style={styles.bodyLine}>{invoice.client_email}</Text>
            ) : null}
          </View>

          <View style={styles.column}>
            <Text style={styles.sectionLabel}>DETAILS</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Issued</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.issue_date)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Due</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.due_date)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Terms</Text>
              <Text style={styles.metaValue}>{invoice.payment_terms_days} days</Text>
            </View>
            {invoice.project?.name ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Project</Text>
                <Text style={styles.metaValue}>{invoice.project.name}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.headCell, styles.descCol]}>DESCRIPTION</Text>
            <Text style={[styles.headCell, styles.qtyCol]}>QTY</Text>
            <Text style={[styles.headCell, styles.priceCol]}>UNIT PRICE</Text>
            <Text style={[styles.headCell, styles.totalCol]}>AMOUNT</Text>
          </View>
          {invoice.line_items.map((item, i) => (
            <View key={i} style={styles.tableRow} wrap={false}>
              <Text style={[styles.cell, styles.descCol]}>{item.description}</Text>
              <Text style={[styles.cell, styles.qtyCol]}>{item.qty}</Text>
              <Text style={[styles.cell, styles.priceCol]}>
                {formatMoney(item.unit_price, invoice.currency)}
              </Text>
              <Text style={[styles.cell, styles.totalCol]}>
                {formatMoney(item.total, invoice.currency)}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Subtotal</Text>
            <Text style={styles.totalsValue}>{formatMoney(invoice.subtotal, invoice.currency)}</Text>
          </View>
          {Number(invoice.discount_amount) > 0 ? (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Discount</Text>
              <Text style={styles.totalsValue}>
                -{formatMoney(invoice.discount_amount, invoice.currency)}
              </Text>
            </View>
          ) : null}
          {Number(invoice.gst_amount) > 0 ? (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>
                GST ({Math.round(Number(profile.gst_rate ?? 0.09) * 100)}%)
              </Text>
              <Text style={styles.totalsValue}>
                {formatMoney(invoice.gst_amount, invoice.currency)}
              </Text>
            </View>
          ) : null}
          <View style={styles.grandRow}>
            <Text style={styles.grandLabel}>TOTAL DUE</Text>
            <Text style={styles.grandValue}>{formatMoney(invoice.total, invoice.currency)}</Text>
          </View>
          {Number(invoice.paid_amount) > 0 && !isPaid ? (
            <Text style={styles.paidNote}>
              {formatMoney(invoice.paid_amount, invoice.currency)} received,{' '}
              {formatMoney(outstanding, invoice.currency)} outstanding
            </Text>
          ) : null}
        </View>

        <View style={styles.paymentBlock}>
          <View style={{ width: qrDataUrl ? '60%' : '100%' }}>
            <Text style={styles.sectionLabel}>PAYMENT</Text>
            {invoice.paynow_number ? (
              <Text style={styles.bodyLine}>PayNow: {invoice.paynow_number}</Text>
            ) : null}
            {invoice.bank_details ? (
              <Text style={styles.bodyLine}>{invoice.bank_details}</Text>
            ) : null}
            <Text style={[styles.bodyLine, { marginTop: 6, color: '#6B7280' }]}>
              Please quote {invoice.invoice_number} as the transfer reference.
            </Text>
          </View>

          {qrDataUrl ? (
            <View style={styles.qrWrap}>
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image src={qrDataUrl} style={styles.qr} />
              <Text style={styles.qrCaption}>
                Scan with any SG banking app to pay {formatMoney(outstanding, invoice.currency)}
              </Text>
            </View>
          ) : null}
        </View>

        {invoice.notes ? (
          <View style={styles.notes}>
            <Text style={styles.sectionLabel}>NOTES</Text>
            <Text style={styles.bodyLine}>{invoice.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.footer} fixed>
          {billingName(profile)} · {profile.email}
          {profile.uen ? ` · UEN ${profile.uen}` : ''}
        </Text>
      </Page>
    </Document>
  );
}

/**
 * Render an invoice to a PDF buffer on the server. The PayNow QR is generated
 * here so the amount baked into the code is always the amount still owed, not
 * whatever it was when the invoice was first raised.
 */
export async function renderInvoicePdf(
  invoice: Invoice,
  profile: FreelancerProfile
): Promise<Buffer> {
  const outstanding = Math.max(0, Number(invoice.total) - Number(invoice.paid_amount ?? 0));

  const qrDataUrl = await renderPayNowQR({
    proxyValue: invoice.paynow_number ?? profile.paynow_number,
    proxyType: invoice.paynow_type ?? profile.paynow_type,
    amount: outstanding > 0 ? outstanding : null,
    merchantName: billingName(profile),
    reference: invoice.invoice_number,
    size: 400,
  });

  return renderToBuffer(
    <InvoicePDF invoice={invoice} profile={profile} qrDataUrl={qrDataUrl} />
  );
}
