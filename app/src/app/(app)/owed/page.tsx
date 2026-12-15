'use client';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { ContactLink } from '@/components/bits';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { download, toCsv } from '@/lib/csv';
import { longDate, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { owers } from '@/lib/owed';
import { useRecords } from '@/lib/store';
import { t, useLang } from '@/lib/i18n';

export default function Owed() {
  useLang();
  const { org } = useSession();
  const sales = useRecords('sales');
  const contacts = useRecords('contacts');
  const ready = sales.ready && contacts.ready;
  const day = today();
  const list = ready ? owers(sales.list, contacts.byId, day) : [];
  const { n, more } = useMore(list.length, '');
  const sum = (of: 'total' | 'overdue') => money(list.reduce((cents, o) => cents + Math.round(o[of] * 100), 0) / 100, org.currency);
  const save = () => download(`owed-${day}.csv`, toCsv([
    [t('Customer'), t('Phone'), t('Email'), t('Unpaid notices'), t('Earliest due date'), t('Overdue amount'), t('Owes')],
    ...list.map(o => [o.name, o.contact?.phone ?? '', o.contact?.email ?? '', o.invoices.map(s => s.number).join(', '), o.since, o.overdue.toFixed(2), o.total.toFixed(2)]),
  ]), 'text/csv');
  return (
    <>
      <div className="head">
        <h1>{t('Who owes you')}</h1>
        <button type="button" className="btn" disabled={!list.length} onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
      </div>
      {list.length > 0 && <dl className="figures num">
        <div><dt>{t('Owed to you')}</dt><dd>{sum('total')}</dd></div>
        <div><dt>{t('Of that, overdue')}</dt><dd className={list.some(o => o.overdue > 0) ? 'bad' : ''}>{sum('overdue')}</dd></div>
      </dl>}
      <div className="panel scroll">
        {list.length ? <table>
          <thead><tr><th>{t('Customer')}</th><th>{t('Unpaid notices')}</th><th>{t('Earliest due date')}</th><th className="right">{t('Overdue amount')}</th><th className="right">{t('Owes')}</th></tr></thead>
          <tbody>{list.slice(0, n).map(o => (
            <tr key={o.key}>
              <td><ContactLink id={o.contact?.id ?? null} fallback={o.name} /></td>
              <td>{o.invoices.map((s, i) => <span key={s.id}>{i > 0 && ', '}<Link href={`/sale?id=${s.id}`} prefetch={false}>{s.number}</Link></span>)}</td>
              <td className={o.since && o.since < day ? 'bad' : ''}>{o.since && longDate(o.since)}</td>
              <td className={`right num ${o.overdue > 0 ? 'bad' : ''}`}>{o.overdue > 0 && money(o.overdue, org.currency)}</td>
              <td className="right num"><strong>{money(o.total, org.currency)}</strong></td>
            </tr>
          ))}</tbody>
        </table> : <p className="empty">{ready ? t('Nobody owes you anything.') : t('Loading…')}</p>}
        {more}
      </div>
    </>
  );
}
