'use client';
import { Download, Plus } from 'lucide-react';
import Link from 'next/link';
import { SALE_STATUS, saleStatus, SaleTag } from '@/components/bits';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { download, toCsv } from '@/lib/csv';
import { longDate, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { addUp, partlyPaid, received, stillOwed } from '@/lib/payments';
import { useQuery } from '@/lib/query';
import { lacksOfficial } from '@/lib/sales';
import { useRecords } from '@/lib/store';
import { t, useLang } from '@/lib/i18n';

export default function Sales() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, ready } = useRecords('sales');
  const { get, go } = useQuery();
  const kind = get('kind') === 'quote' ? 'quote' : 'invoice';
  const status = get('status');
  const notices = kind === 'invoice';
  const missing = notices && get('official') === 'missing';
  const all = list.filter(s => s.kind === kind);
  const statuses = [...new Set(all.map(s => s.status))];
  const shown = all.filter(s => (!status || s.status === status) && (!missing || lacksOfficial(s))).sort((a, b) => b.number.localeCompare(a.number, undefined, { numeric: true }));
  const { n, more } = useMore(shown.length, kind + status + missing);
  const owed = addUp(all.map(stillOwed));
  const save = () => download(`${notices ? 'payment-notices' : 'quotes'}-${today()}.csv`, toCsv([
    [t('Number'), t('Date'), t('Due'), t('Bill to'), t('Status'), t('Tax %'), t('Total'), t('Paid on'), ...(notices ? [t('Paid so far'), t('Still owed'), t('Official invoice'), t('MARK')] : [])],
    ...shown.map(s => [s.number, s.date, s.due, s.billTo.split('\n')[0], t(saleStatus(s)), s.taxRate, s.total.toFixed(2), s.paidOn, ...(notices ? [addUp(received(s).map(p => p.amount)).toFixed(2), stillOwed(s).toFixed(2), s.officialNumber, s.officialMark] : [])]),
  ]), 'text/csv');
  return (
    <>
      <div className="head">
        <h1>{t('Quotes and payment notices')}</h1>
        <button type="button" className="btn" disabled={!shown.length} onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
        {canEdit && <Link className="btn" href="/sale?new=quote"><Plus size={16} aria-hidden />{t('New quote')}</Link>}
        {canEdit && <Link className="btn primary" href="/sale?new=invoice"><Plus size={16} aria-hidden />{t('New payment notice')}</Link>}
      </div>
      <div className="filters">
        <div className="btns">
          <button type="button" className={`btn ${kind === 'invoice' ? 'on' : ''}`} aria-pressed={kind === 'invoice'} onClick={() => go({ kind: null, status: null, official: null })}>{t('Payment notices')}</button>
          <button type="button" className={`btn ${kind === 'quote' ? 'on' : ''}`} aria-pressed={kind === 'quote'} onClick={() => go({ kind: 'quote', status: null, official: null })}>{t('Quotes')}</button>
        </div>
        <select aria-label={t('Status')} value={status} onChange={e => go({ status: e.target.value })}><option value="">{t('Any status')}</option>{statuses.map(s => <option key={s} value={s}>{t(SALE_STATUS[s])}</option>)}</select>
        {notices && <label className="row"><input type="checkbox" checked={missing} onChange={e => go({ official: e.target.checked ? 'missing' : null })} />{t('No official invoice')}</label>}
        {notices && owed > 0 && <span>{t('Owed to you:')} <strong className="num">{money(owed, org.currency)}</strong></span>}
      </div>
      <div className="panel scroll">
        {shown.length ? <table>
          <thead><tr><th>{t('Number')}</th><th>{t('For')}</th><th>{t('Date')}</th><th>{kind === 'quote' ? t('Valid until') : t('Due')}</th><th>{t('Status')}</th>{notices && <th>{t('Official invoice')}</th>}<th className="right">{t('Total')}</th></tr></thead>
          <tbody>{shown.slice(0, n).map(s => (
            <tr key={s.id}><td><Link href={`/sale?id=${s.id}`} prefetch={false}>{s.number}</Link></td><td>{s.billTo.split('\n')[0]}</td>
              <td>{longDate(s.date)}</td><td>{s.due && longDate(s.due)}</td><td><SaleTag sale={s} /></td>{notices && <td>{lacksOfficial(s) ? <span className="tag gold">{t('Missing')}</span> : s.officialNumber}</td>}<td className="right num">{money(s.total, org.currency)}{partlyPaid(s) && <div className="small muted">{t('Still owed')}: {money(stillOwed(s), org.currency)}</div>}</td></tr>
          ))}</tbody>
        </table> : <p className="empty">{!ready ? t('Loading…') : all.length ? (missing ? t('None of these.') : t('None with that status.')) : kind === 'quote' ? t('No quotes yet. An accepted quote becomes a payment notice in one step.') : t('No payment notices yet.')}</p>}
        {more}
      </div>
    </>
  );
}
