import { runTransaction, serverTimestamp } from 'firebase/firestore';
import { longDate } from './dates';
import { db } from './firebase';
import { locale, t } from './i18n';
import { money, totals } from './money';
import { partlyPaid, partsTotal, stillOwed } from './payments';
import { applyRecord, newId, orgDoc } from './store';
import type { Org, Sale } from './types';

export type NewSale = Omit<Sale, 'id' | 'number' | 'createdAt' | 'updatedAt' | 'deleted'>;

/** A payment notice still waiting for its official invoice. A void one needs none. */
export const lacksOfficial = (s: Sale) => s.kind === 'invoice' && s.status !== 'void' && !s.officialNumber;

/** Takes the next number and writes the document in one go: two people saving at once never share one. Needs a connection. */
export async function createSale(data: NewSale): Promise<string> {
  const id = newId();
  const number = await runTransaction(db, async tx => {
    const ref = orgDoc('meta', 'counters');
    const last = (await tx.get(ref)).data() ?? {};
    const next = { quote: last.quote ?? 0, invoice: last.invoice ?? 0 };
    next[data.kind]++;
    const number = `${data.kind === 'quote' ? 'Q' : 'INV'}-${String(next[data.kind]).padStart(4, '0')}`;
    tx.set(ref, next);
    tx.set(orgDoc('sales', id), { ...data, number, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return number;
  });
  applyRecord('sales', id, { ...data, number });
  return id;
}

/** Made in the browser. The library is large, so it is fetched on the first PDF and not before. */
export async function salePdf(sale: Sale, org: Org): Promise<Blob> {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  pdfMake.addVirtualFileSystem(fonts);
  const cash = (n: number) => money(n, org.currency);
  const sum = totals(sale.lines, sale.taxRate);
  const word = sale.kind === 'quote' ? t('Quote') : t('Payment notice');
  const right = { alignment: 'right' as const };
  // Nothing here is sent to the tax authority, so a payment notice must not pass for an invoice, on any of its pages.
  const unofficial = sale.kind === 'invoice' ? t('Not an official tax document') : '';
  return pdfMake.createPdf({
    info: { title: `${word} ${sale.number}` },
    pageMargins: [48, 48, 48, 56],
    defaultStyle: { fontSize: 10, lineHeight: 1.25, color: '#16222f' },
    footer: page => (unofficial && page > 1 ? { text: `${word} ${sale.number}. ${unofficial}`, alignment: 'center', fontSize: 9, margin: [48, 16, 48, 0] } : ''),
    content: [
      { columns: [
        { stack: [{ text: org.name, fontSize: 16, bold: true, color: '#123b63' }, { text: org.details }] },
        { ...right, stack: [
          { text: `${word} ${sale.number}`, fontSize: 16, bold: true },
          ...(unofficial ? [{ text: unofficial, bold: true, color: '#a4271c' }] : []),
          `${t('Date')}: ${longDate(sale.date)}`,
          ...(sale.due ? [`${sale.kind === 'quote' ? t('Valid until') : t('Due')}: ${longDate(sale.due)}`] : []),
          ...(sale.officialNumber ? [`${t('Official invoice')}: ${sale.officialNumber}`] : []),
          ...(sale.officialMark ? [`${t('MARK')}: ${sale.officialMark}`] : []),
          ...(sale.status === 'paid' || sale.status === 'void' ? [{ text: sale.status === 'paid' ? t('Paid') : t('Void'), bold: true }] : []),
        ] },
      ] },
      { text: sale.kind === 'quote' ? t('For') : t('Bill to'), bold: true, margin: [0, 28, 0, 2] },
      { text: sale.billTo },
      { margin: [0, 24, 0, 12], layout: 'lightHorizontalLines', table: {
        headerRows: 1, widths: ['*', 50, 80, 80],
        body: [
          [{ text: t('Description'), bold: true }, { text: t('Qty'), bold: true, ...right }, { text: t('Price'), bold: true, ...right }, { text: t('Amount'), bold: true, ...right }],
          ...sale.lines.map(l => [l.text, { text: l.qty.toLocaleString(locale(), { maximumFractionDigits: 6 }), ...right }, { text: cash(l.price), ...right }, { text: cash(totals([l], 0).net), ...right }]),
        ],
      } },
      { columns: [{ text: '' }, { width: 220, layout: 'noBorders', table: { widths: ['*', 'auto'], body: [
        [t('Net'), { text: cash(sum.net), ...right }],
        [`${t('Tax')} ${sale.taxRate.toLocaleString(locale())}%`, { text: cash(sum.tax), ...right }],
        [{ text: t('Total'), bold: true, fontSize: 13 }, { text: cash(sum.total), bold: true, fontSize: 13, ...right }],
        ...(partlyPaid(sale) ? [
          [t('Paid so far'), { text: cash(partsTotal(sale)), ...right }],
          [{ text: t('Still owed'), bold: true }, { text: cash(stillOwed(sale)), bold: true, ...right }],
        ] : []),
      ] } }] },
      ...(sale.notes ? [{ text: sale.notes, margin: [0, 28, 0, 0] as [number, number, number, number] }] : []),
    ],
  }).getBlob();
}
