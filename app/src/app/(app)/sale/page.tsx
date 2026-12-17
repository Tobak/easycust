'use client';
import { FileDown, Mail, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type KeyboardEvent } from 'react';
import { SaleTag } from '@/components/bits';
import { DateField } from '@/components/date';
import { ContactPicker } from '@/components/forms';
import { useSession } from '@/components/session';
import { confirm, Field, Panel, toast, useForm } from '@/components/ui';
import { logActivity, recordPayment, removePayment } from '@/lib/actions';
import { download } from '@/lib/csv';
import { addDays, isYmd, longDate, today } from '@/lib/dates';
import { money, totals } from '@/lib/money';
import { MAX_PAYMENTS, partlyPaid, parts, partsTotal, received, stillOwed } from '@/lib/payments';
import { useQuery } from '@/lib/query';
import { createSale, salePdf, type NewSale } from '@/lib/sales';
import { remove, update, useRecords } from '@/lib/store';
import { mailto } from '@/lib/text';
import type { Payment, Sale, SaleStatus } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function SalePage() {
  useLang();
  const { get } = useQuery();
  const { byId, ready } = useRecords('sales');
  const contactsReady = useRecords('contacts').ready;
  const id = get('id');
  const sale = byId.get(id);
  if (!contactsReady || !ready) return <p className="empty">{t('Loading…')}</p>;
  if (id && !sale) return <p className="empty">{t('This document is not here any more.')} <Link href="/sales">{t('All quotes and payment notices')}</Link></p>;
  return <Editor key={id || get('new')} sale={sale} kind={get('new') === 'invoice' ? 'invoice' : 'quote'} contactId={get('contact') || null} />;
}

const offline = () => toast(t('Documents are numbered by the server, so a new one needs a connection.'), 'bad');

/** Money that came in bit by bit. The last bit settles the notice, the same as Mark paid. */
function Payments({ sale }: { sale: Sale }) {
  const { org, canEdit } = useSession();
  const { f, put, bind } = useForm({ amount: '', date: today() });
  const cash = (n: number) => money(n, org.currency);
  const open = sale.status === 'unpaid';
  const left = stillOwed(sale);
  const list = parts(sale);
  const rest = open ? undefined : received(sale)[list.length]; // what settled it
  const save = () => {
    const amount = Math.round(Number(f.amount) * 100) / 100;
    if (!(amount > 0)) return toast(t('Enter the amount that was paid.'), 'bad');
    if (amount > left) return toast(t('That is more than the {sum} still owed.', { sum: cash(left) }), 'bad');
    if (!isYmd(f.date) || f.date > today()) return toast(t('Enter the day it was paid, not a later one.'), 'bad');
    if (amount < left && list.length >= MAX_PAYMENTS) return toast(t('No more payments fit on this notice.'), 'bad');
    const now = recordPayment(sale, amount, f.date);
    put({ amount: '', date: today() });
    toast(now > 0 ? t('Payment recorded. Still owed: {sum}', { sum: cash(now) }) : t('{number} marked paid', { number: sale.number }));
  };
  const drop = async (p: Payment) => {
    if (await confirm({ title: t('Remove the payment of {sum}?', { sum: cash(p.amount) }), text: t('The amount counts as owed again.'), yes: t('Remove'), danger: true })) removePayment(sale, p);
  };
  // Inside the form of the notice, so Enter has to be kept from saving that instead.
  const enter = (e: KeyboardEvent) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); save(); } };
  if (!list.length && !(open && canEdit && left > 0)) return null;
  return (
    <div style={{ marginBottom: '1rem' }}><Panel title={t('Payments')} action={open && list.length > 0 && <span className="num">{t('Still owed')}: <strong>{cash(left)}</strong></span>}>
      {list.length > 0 && <ul className="list">
        {list.map(p => <li key={p.id}><span className="grow">{longDate(p.date)}</span><span className="num">{cash(p.amount)}</span>
          {open && canEdit && <button type="button" className="icon" aria-label={t('Remove the payment of {sum}', { sum: cash(p.amount) })} onClick={() => void drop(p)}><Trash2 size={15} /></button>}</li>)}
        {rest && <li><span className="grow">{longDate(rest.date)}</span><span className="num">{cash(rest.amount)}</span></li>}
      </ul>}
      {open && canEdit && left > 0 && <div className="body stack" onKeyDown={enter} style={list.length ? { borderTop: '1px solid var(--line)' } : undefined}>
        <div className="two">
          <Field label={t('Amount paid')}><input type="number" min="0" step="0.01" inputMode="decimal" {...bind('amount')} /></Field>
          <DateField label={t('Payment date')} value={f.date} onChange={date => put({ date })} />
        </div>
        <div><button type="button" className="btn" disabled={!f.amount} onClick={save}>{t('Record payment')}</button></div>
      </div>}
    </Panel></div>
  );
}

/** Where the real invoice is noted. Open on a paid notice too, since the invoice often comes last. */
function Official({ sale }: { sale: Sale }) {
  const { canEdit } = useSession();
  const { f, bind } = useForm({ number: sale.officialNumber ?? '', mark: sale.officialMark ?? '' });
  const save = () => {
    const officialNumber = f.number.trim();
    const officialMark = f.mark.replace(/\s/g, '');
    if (!/^\d*$/.test(officialMark)) return toast(t('The MARK has digits only.'), 'bad');
    if (officialMark && !officialNumber) return toast(t('Enter the number of the invoice too.'), 'bad');
    update('sales', sale.id, { officialNumber, officialMark });
    toast(officialNumber ? t('Official invoice saved') : t('Official invoice removed'));
  };
  // Inside the form of the notice, so Enter has to be kept from saving that instead.
  const enter = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
  return (
    <div style={{ marginBottom: '1rem' }}><Panel title={t('Official invoice')} action={!sale.officialNumber && <span className="tag gold">{t('Missing')}</span>}>
      <fieldset disabled={!canEdit} className="body stack" style={{ border: 0, margin: 0 }}>
        {!sale.officialNumber && <p className="muted">{t('This payment notice is not a tax document. Issue the invoice in timologio or with your provider, and note it here.')}</p>}
        <div className="two">
          <Field label={t('Official invoice number')}><input maxLength={60} onKeyDown={enter} {...bind('number')} /></Field>
          <Field label={t('MARK')}><input inputMode="numeric" maxLength={30} onKeyDown={enter} {...bind('mark')} /></Field>
        </div>
        {canEdit && <div><button type="button" className="btn" disabled={f.number.trim() === (sale.officialNumber ?? '') && f.mark.trim() === (sale.officialMark ?? '')} onClick={save}>{t('Save official invoice')}</button></div>}
      </fieldset>
    </Panel></div>
  );
}

function Editor({ sale, kind: newKind, contactId }: { sale?: Sale; kind: Sale['kind']; contactId: string | null }) {
  const { org, me, canEdit } = useSession();
  const contacts = useRecords('contacts').byId;
  const companies = useRecords('companies').byId;
  const sales = useRecords('sales').list;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const billTo = (id: string | null) => {
    const c = id ? contacts.get(id) : undefined;
    const co = c?.companyId ? companies.get(c.companyId) : undefined;
    return [co?.name, c?.name, co?.address || c?.address, co?.taxId && `${t('Tax number')} ${co.taxId}`].filter(Boolean).join('\n');
  };
  const { f, put, bind } = useForm(() => {
    const s = sale ?? {
      kind: newKind, contactId, billTo: billTo(contactId), date: today(), due: addDays(today(), newKind === 'quote' ? 30 : 14),
      lines: [{ text: '', qty: 1, price: 0 }], taxRate: org.taxRate, notes: '',
    };
    // Numbers are kept as typed while being typed: "1." has to survive on the way to "1.5".
    return { ...s, taxRate: String(s.taxRate), lines: s.lines.map((l, i) => ({ key: i, text: l.text, qty: String(l.qty), price: l.price ? String(l.price) : '' })) };
  });
  const kind = sale?.kind ?? newKind;
  const quote = kind === 'quote';
  const status: SaleStatus = sale?.status ?? (kind === 'quote' ? 'draft' : 'unpaid');
  const locked = !canEdit || ['paid', 'void', 'accepted'].includes(status);
  const lines = f.lines.map(l => ({ text: l.text.trim(), qty: Number(l.qty) || 0, price: Number(l.price) || 0 })).filter(l => l.text || l.price);
  const sum = totals(lines, Number(f.taxRate) || 0);
  const invoice = sale && sales.find(s => s.quoteId === sale.id && s.status !== 'void');
  const contact = f.contactId ? contacts.get(f.contactId) : undefined;
  const line = (i: number, more: Partial<(typeof f.lines)[number]>) => put({ lines: f.lines.map((l, j) => (i === j ? { ...l, ...more } : l)) });

  const save = async () => {
    if (locked || busy) return;
    if (!lines.length) return toast(t('Add at least one line first.'), 'bad');
    if (!isYmd(f.date)) return;
    const data = { contactId: f.contactId, billTo: f.billTo, date: f.date, due: f.due || null, lines, taxRate: Number(f.taxRate) || 0, total: sum.total, notes: f.notes };
    if (sale && partlyPaid(sale)) {
      const paid = partsTotal(sale);
      if (sum.total < paid) return toast(t('{sum} is already paid, so the total cannot be less. Remove a payment first.', { sum: money(paid, org.currency) }), 'bad');
      if (sum.total === paid) { // lowered to what was paid: nothing is left to pay
        update('sales', sale.id, { ...data, status: 'paid', paidOn: parts(sale).at(-1)!.date });
        return toast(t('{number} marked paid', { number: sale.number }));
      }
    }
    if (sale) { update('sales', sale.id, data); return toast(t('Saved {number}', { number: sale.number })); }
    await make({ ...data, kind, status, paidOn: null, quoteId: null });
  };
  const make = async (data: NewSale) => {
    if (!navigator.onLine) return offline();
    setBusy(true);
    try {
      const id = await createSale(data);
      toast(data.kind === 'quote' ? t('Quote created') : t('Payment notice created'));
      router.replace(`/sale?id=${id}`);
      return id;
    } catch { offline(); } finally { setBusy(false); }
  };
  const toInvoice = async () => {
    const made = await make({ kind: 'invoice', status: 'unpaid', contactId: sale!.contactId, billTo: sale!.billTo, date: today(), due: addDays(today(), 14),
      lines: sale!.lines, taxRate: sale!.taxRate, total: sale!.total, notes: '', paidOn: null, quoteId: sale!.id });
    if (made) update('sales', sale!.id, { status: 'accepted' });
  };
  const setTo = (s: SaleStatus) => update('sales', sale!.id, { status: s, paidOn: s === 'paid' ? today() : null });
  const pdf = async () => {
    setBusy(true);
    try { download(`${sale!.number}.pdf`, await salePdf(sale!, org)); } catch { toast(t('The PDF could not be made. The first one needs a connection.'), 'bad'); } finally { setBusy(false); }
  };
  // A mailto: link cannot carry a file. A phone's share menu can, but takes no address, so that is copied for pasting.
  const email = async () => {
    if (!sale || !contact || busy) return;
    const subject = t(quote ? 'Quote {number} from {business}' : 'Payment notice {number} from {business}', { number: sale.number, business: org.name });
    const text = t(quote ? 'Hello {name},\n\nPlease find attached quote {number} for {sum}.\n\n{business}' : 'Hello {name},\n\nPlease find attached payment notice {number} for {sum}.\n\n{business}',
      { name: contact.name.split(' ')[0], number: sale.number, sum: money(sale.total, org.currency), business: org.name });
    const name = `${sale.number}.pdf`;
    const fileOf = (parts: BlobPart[]) => ({ files: [new File(parts, name, { type: 'application/pdf' })] });
    const phone = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.(fileOf([]));
    if (phone) void Promise.resolve(navigator.clipboard?.writeText(contact.email) ?? Promise.reject())
      .then(() => toast(t('{email} was copied. Paste it as the recipient.', { email: contact.email })), () => toast(t('Send it to {email}', { email: contact.email })));
    const sent = () => { logActivity(me, contact, 'email', t('Sent {number}', { number: sale.number })); if (status === 'draft') setTo('sent'); };
    setBusy(true);
    let pdf: Blob;
    try { pdf = await salePdf(sale, org); } catch { return toast(t('The PDF could not be made. The first one needs a connection.'), 'bad'); } finally { setBusy(false); }

    const write = () => {
      const open = () => { location.href = mailto(contact.email, subject, text); };
      download(name, pdf);
      setTimeout(open, 500); // at once, it would cut the download short
      toast(t('{file} was downloaded. Attach it to the email.', { file: name }), 'ok', { label: t('Open the email'), run: open });
      sent();
    };
    const share = async (again = false) => {
      try { await navigator.share({ ...fileOf([pdf]), title: subject, text }); sent(); } catch (e) {
        const why = e instanceof Error ? e.name : '';
        if (why === 'AbortError') return; // closed without sending
        // The first PDF can take so long that the browser wants a new press.
        if (why === 'NotAllowedError' && !again) toast(t('The PDF is ready.'), 'ok', { label: t('Send it'), run: () => void share(true) });
        else write();
      }
    };
    if (phone) await share(); else write();
  };

  return (
    <form onSubmit={e => { e.preventDefault(); void save(); }}>
      <div className="head">
        <h1>{sale ? sale.number : quote ? t('New quote') : t('New payment notice')}</h1>
        {sale && <SaleTag sale={sale} />}
        {sale && <button type="button" className="btn" disabled={busy} onClick={() => void pdf()}><FileDown size={16} aria-hidden />{t('PDF')}</button>}
        {sale && canEdit && contact?.email && <button type="button" className="btn" disabled={busy} onClick={() => void email()}><Mail size={16} aria-hidden />{t('Email')}</button>}
        {sale && canEdit && kind === 'quote' && status !== 'accepted' && <select aria-label={t('Status')} value={status} onChange={e => setTo(e.target.value as SaleStatus)}>
          <option value="draft">{t('Draft')}</option><option value="sent">{t('Sent')}</option><option value="declined">{t('Declined')}</option></select>}
        {sale && canEdit && kind === 'quote' && !invoice && <button type="button" className="btn" disabled={busy} onClick={() => void toInvoice()}>{t('Accepted, make the payment notice')}</button>}
        {invoice && <Link className="btn" href={`/sale?id=${invoice.id}`}>{t('Open {number}', { number: invoice.number })}</Link>}
        {sale && canEdit && status === 'unpaid' && <button type="button" className="btn" onClick={() => { setTo('paid'); toast(t('{number} marked paid', { number: sale.number })); }}>{t('Mark paid')}</button>}
        {sale && canEdit && status === 'paid' && <button type="button" className="btn" onClick={() => setTo('unpaid')}>{t('Mark unpaid')}</button>}
        {!locked && <button className="btn primary" disabled={busy}>{sale ? t('Save changes') : quote ? t('Create quote') : t('Create payment notice')}</button>}
      </div>
      {locked && sale && canEdit && <p className="note" style={{ marginBottom: '1rem' }}>{status === 'paid' ? t('Paid on {date}. Mark it unpaid to change it.', { date: longDate(sale.paidOn ?? sale.date) }) : status === 'void' ? t('This payment notice is void. It keeps its number, so that none goes missing.') : t('This quote was accepted, so it stays as it was agreed.')}</p>}
      {sale && kind === 'invoice' && status !== 'void' && <Payments sale={sale} />}
      {sale && kind === 'invoice' && (status !== 'void' || sale.officialNumber) && <Official sale={sale} />}
      <fieldset disabled={locked} style={{ border: 0, padding: 0, margin: 0 }} className="stack">
        <div className="panel"><div className="body halves">
          <div className="stack">
            <ContactPicker value={f.contactId} onChange={id => put({ contactId: id, billTo: billTo(id) })} />
            <Field label={kind === 'quote' ? t('For, as printed') : t('Bill to, as printed')}><textarea required maxLength={1000} {...bind('billTo')} /></Field>
          </div>
          <div className="stack">
            <div className="two">
              <DateField label={t('Date')} required value={f.date} onChange={date => put({ date })} />
              <DateField label={kind === 'quote' ? t('Valid until') : t('Due')} value={f.due ?? ''} onChange={due => put({ due })} />
            </div>
            <Field label={t('Tax %')}><input type="number" min="0" max="100" step="0.01" {...bind('taxRate')} /></Field>
          </div>
        </div></div>
        <div className="panel scroll"><table style={{ minWidth: 620 }}>
          <thead><tr><th>{t('Description')}</th><th style={{ width: 100 }}>{t('Quantity')}</th><th style={{ width: 140 }}>{t('Price')}</th><th className="right" style={{ width: 130 }}>{t('Amount')}</th><th style={{ width: 50 }} /></tr></thead>
          <tbody>{f.lines.map((l, i) => (
            <tr key={l.key}>
              <td><input aria-label={t('Line {n}, description', { n: i + 1 })} maxLength={500} value={l.text} onChange={e => line(i, { text: e.target.value })} /></td>
              <td><input aria-label={t('Line {n}, quantity', { n: i + 1 })} type="number" step="any" value={l.qty} onChange={e => line(i, { qty: e.target.value })} /></td>
              <td><input aria-label={t('Line {n}, price', { n: i + 1 })} type="number" step="0.01" value={l.price} onChange={e => line(i, { price: e.target.value })} /></td>
              <td className="right num">{money(totals([{ text: '', qty: Number(l.qty) || 0, price: Number(l.price) || 0 }], 0).net, org.currency)}</td>
              <td>{f.lines.length > 1 && !locked && <button type="button" className="icon" aria-label={t('Remove line {n}', { n: i + 1 })} onClick={() => put({ lines: f.lines.filter((_, j) => j !== i) })}><Trash2 size={15} /></button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {!locked && f.lines.length < 100 && <button type="button" className="btn" onClick={() => put({ lines: [...f.lines, { key: Date.now(), text: '', qty: '1', price: '' }] })}><Plus size={16} aria-hidden />{t('Add a line')}</button>}
          <dl className="facts right num" style={{ marginLeft: 'auto' }}>
            <dt>{t('Net')}</dt><dd>{money(sum.net, org.currency)}</dd><dt>{t('Tax')}</dt><dd>{money(sum.tax, org.currency)}</dd>
            <dt><strong>{t('Total')}</strong></dt><dd><strong style={{ fontSize: '1.25rem' }}>{money(sum.total, org.currency)}</strong></dd>
          </dl>
        </div>
        <Field label={t('Printed at the bottom, such as bank details')}><textarea maxLength={2000} {...bind('notes')} /></Field>
      </fieldset>
      {sale && canEdit && <div style={{ marginTop: '1rem' }}>
        {kind === 'invoice' && status === 'unpaid' && <button type="button" className="btn danger" onClick={async () => {
          if (partlyPaid(sale)) return toast(t('Money has been paid for this notice. Remove its payments first.'), 'bad');
          if (await confirm({ title: t('Void {number}?', { number: sale.number }), text: t('It stays in the list with its number but is no longer owed. This cannot be undone.'), yes: t('Void notice'), danger: true })) setTo('void');
        }}>{t('Void this payment notice')}</button>}
        {kind === 'quote' && !invoice && <button type="button" className="btn danger" onClick={async () => {
          if (await confirm({ title: t('Delete {name}?', { name: sale.number }), yes: t('Delete quote'), danger: true })) { remove('sales', sale.id); router.push('/sales?kind=quote'); }
        }}>{t('Delete this quote')}</button>}
      </div>}
    </form>
  );
}
