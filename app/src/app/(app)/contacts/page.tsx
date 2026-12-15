'use client';
import { Download, Plus, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useState } from 'react';
import { Quiet } from '@/components/bits';
import { ContactDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { daysQuiet } from '@/lib/actions';
import { download, toCsv } from '@/lib/csv';
import { today } from '@/lib/dates';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { matches, phoneMatches } from '@/lib/text';
import { SOURCES } from '@/lib/types';
import { say, t, useLang } from '@/lib/i18n';

export default function Contacts() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, ready } = useRecords('contacts');
  const companies = useRecords('companies').byId;
  const router = useRouter();
  const { get, go } = useQuery();
  const [typed, setTyped] = useState('');
  const [adding, setAdding] = useState(false);
  const q = useDeferredValue(typed);
  const [tag, source, sort, quiet] = [get('tag'), get('source'), get('sort') || 'name', get('quiet') === '1'];
  const company = (id: string | null) => (id ? companies.get(id)?.name ?? '' : '');

  const shown = list.filter(c => (!tag || c.tags.includes(tag)) && (!source || c.source === source) && (!quiet || daysQuiet(c) >= org.quietDays)
    && (!q || matches(q, c.name, c.email, company(c.companyId), c.tags.join(' '), c.address) || phoneMatches(q, c.phone)))
    .sort((a, b) => (sort === 'quiet' ? daysQuiet(b) - daysQuiet(a)
      : sort === 'new' ? (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0) : 0) || a.name.localeCompare(b.name));
  const tags = [...new Set(list.flatMap(c => c.tags))].sort((a, b) => a.localeCompare(b));
  const { n, more } = useMore(shown.length, [q, tag, source, sort, quiet].join('|'));

  const save = () => download(`contacts-${today()}.csv`, toCsv([
    [t('Name'), t('Company'), t('Email'), t('Phone'), t('Address'), t('Tags'), t('Source'), t('Notes'), t('Last contact'), ...org.customFields.map(f => f.label)],
    ...shown.map(c => [c.name, company(c.companyId), c.email, c.phone, c.address, c.tags.join(', '), say(c.source), c.notes, c.lastContact,
      ...org.customFields.map(f => c.custom?.[f.id])]),
  ]), 'text/csv');

  return (
    <>
      <div className="head">
        <h1>{t('Contacts')}</h1>
        {canEdit && <Link className="btn" href="/import"><Upload size={16} aria-hidden />{t('Import')}</Link>}
        <button type="button" className="btn" onClick={save} disabled={!shown.length}><Download size={16} aria-hidden />{t('Export')}</button>
        {canEdit && <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{t('New contact')}</button>}
      </div>
      <div className="filters">
        <input type="search" placeholder={t('Name, phone, email, company')} aria-label={t('Search contacts')} value={typed} onChange={e => setTyped(e.target.value)} />
        {tags.length > 0 && <select aria-label={t('Tag')} value={tag} onChange={e => go({ tag: e.target.value })}>
          <option value="">{t('Any tag')}</option>{tags.map(t => <option key={t}>{t}</option>)}</select>}
        <select aria-label={t('How they found you')} value={source} onChange={e => go({ source: e.target.value })}>
          <option value="">{t('Any source')}</option>{SOURCES.map(s => <option key={s} value={s}>{t(s)}</option>)}</select>
        <select aria-label={t('Order')} value={sort} onChange={e => go({ sort: e.target.value })}>
          <option value="name">{t('By name')}</option><option value="quiet">{t('Quietest first')}</option><option value="new">{t('Newest first')}</option></select>
        <label className="row"><input type="checkbox" checked={quiet} onChange={e => go({ quiet: e.target.checked ? '1' : null })} />{t('Gone quiet')}</label>
        <span className="muted small">{t('{n} of {all}', { n: shown.length, all: list.length })}</span>
      </div>
      <div className="panel scroll">
        {shown.length ? <table>
          <thead><tr><th>{t('Name')}</th><th>{t('Company')}</th><th>{t('Phone')}</th><th>{t('Email')}</th><th>{t('Tags')}</th><th>{t('Last spoken to')}</th></tr></thead>
          <tbody>{shown.slice(0, n).map(c => (
            <tr key={c.id}>
              <td><Link href={`/contact?id=${c.id}`} prefetch={false}>{c.name}</Link></td><td>{company(c.companyId)}</td>
              <td className="num">{c.phone}</td><td>{c.email}</td>
              <td><div className="row" style={{ gap: '.25rem' }}>{c.tags.map(t => <span key={t} className="tag">{t}</span>)}</div></td>
              <td><Quiet contact={c} /></td>
            </tr>
          ))}</tbody>
        </table> : <p className="empty">{!ready ? t('Loading contacts…') : list.length ? t('No contact matches. Try fewer filters.') : t('No contacts yet. Add one, or import a spreadsheet.')}</p>}
        {more}
      </div>
      {adding && <ContactDialog onClose={() => setAdding(false)} onSaved={id => router.push(`/contact?id=${id}`)} />}
    </>
  );
}
