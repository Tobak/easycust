'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { CompanyDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { useRecords } from '@/lib/store';
import { matches, phoneMatches, safeUrl } from '@/lib/text';
import type { Company } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function Companies() {
  useLang();
  const { canEdit } = useSession();
  const { list, ready } = useRecords('companies');
  const contacts = useRecords('contacts').list;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Company | 'new' | null>(null);
  const shown = list.filter(c => !q || matches(q, c.name, c.email, c.phone, c.address) || phoneMatches(q, c.phone)).sort((a, b) => a.name.localeCompare(b.name));
  const { n, more } = useMore(shown.length, q);
  return (
    <>
      <div className="head">
        <h1>{t('Companies')}</h1>
        {canEdit && <button type="button" className="btn primary" onClick={() => setOpen('new')}><Plus size={16} aria-hidden />{t('New company')}</button>}
      </div>
      <div className="filters"><input type="search" placeholder={t('Search companies')} aria-label={t('Search companies')} value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="panel scroll">
        {shown.length ? <table>
          <thead><tr><th>{t('Name')}</th><th>{t('People')}</th><th>{t('Phone')}</th><th>{t('Email')}</th><th>{t('Website')}</th></tr></thead>
          <tbody>{shown.slice(0, n).map(c => {
            const url = c.website && safeUrl(c.website);
            const people = contacts.filter(p => p.companyId === c.id);
            return (
              <tr key={c.id}>
                <td>{canEdit ? <button type="button" className="link" onClick={() => setOpen(c)}>{c.name}</button> : c.name}</td>
                <td>{people.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link href={`/contact?id=${p.id}`} prefetch={false}>{p.name}</Link></span>)}</td>
                <td className="num">{c.phone}</td><td>{c.email}</td>
                <td>{url ? <a href={url} target="_blank" rel="noreferrer">{c.website}</a> : c.website}</td>
              </tr>
            );
          })}</tbody>
        </table> : <p className="empty">{!ready ? t('Loading companies…') : list.length ? t('No company matches.') : t('No companies yet. Add one, then choose it on the contacts who work there.')}</p>}
        {more}
      </div>
      {open && <CompanyDialog company={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </>
  );
}
