'use client';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { BarChart3, Building2, CalendarDays, CheckSquare, CircleHelp, Columns3, HandCoins, Inbox, LogOut, Menu, ReceiptText, Settings, Sun, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { today } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { useRecords } from '@/lib/store';
import { matches, phoneMatches } from '@/lib/text';
import type { Lead } from '@/lib/types';
import { leaveApp, SupportNotice, useSession } from './session';
import { LangSwitch } from './lang';
import { ConfirmHost, Toasts } from './ui';
import { t, useLang } from '@/lib/i18n';

const LeadsCtx = createContext<Lead[]>([]);
/** The newest enquiries: one more than LEADS_SHOWN when there are others behind them. */
export const useLeads = () => useContext(LeadsCtx);
export const LEADS_SHOWN = 100;
export const leadCount = (leads: Lead[]) => (leads.length > LEADS_SHOWN ? `${LEADS_SHOWN}+` : leads.length);

const watchOnline = (f: () => void) => {
  addEventListener('online', f);
  addEventListener('offline', f);
  return () => { removeEventListener('online', f); removeEventListener('offline', f); };
};
export const useOnline = () => useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);

const PARENT: Record<string, string> = { '/contact': '/contacts', '/import': '/contacts', '/sale': '/sales' };

export function Shell({ children }: { children: ReactNode }) {
  useLang();
  const { org } = useSession();
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null); // the page the phone menu was opened on
  const [leads, setLeads] = useState<Lead[]>([]);
  const online = useOnline();
  const tasks = useRecords('tasks').list;
  const due = tasks.filter(t => !t.done && t.due <= today()).length;
  const open = openOn === path;
  useEffect(() => onSnapshot(query(collection(db, 'orgs', org.id, 'leads'), orderBy('createdAt', 'desc'), limit(LEADS_SHOWN + 1)),
    s => setLeads(s.docs.map(d => ({ ...d.data(), id: d.id }) as Lead)), () => undefined), [org.id]);

  const links = [
    ['/', 'Today', Sun, 0], ['/calendar', 'Calendar', CalendarDays, 0], ['/contacts', 'Contacts', Users, 0],
    ['/companies', 'Companies', Building2, 0], ['/tasks', 'Tasks', CheckSquare, due], ['/pipeline', 'Deals', Columns3, 0],
    ['/sales', 'Quotes, notices', ReceiptText, 0], ['/enquiries', 'Enquiries', Inbox, leadCount(leads)],
    ['/numbers', 'Numbers', BarChart3, 0], ['/owed', 'Who owes you', HandCoins, 0], ['/settings', 'Settings', Settings, 0],
    ['/howto', 'How to', CircleHelp, 0],
  ] as const;
  const here = PARENT[path] ?? path;
  return (
    <LeadsCtx.Provider value={leads}>
      <div className="shell">
        {open && <button type="button" className="scrim" aria-label={t('Close the menu')} onClick={() => setOpenOn(null)} />}
        <nav className={`rail ${open ? 'open' : ''}`} aria-label={t('Main')}>
          <p className="brand"><img src="/icon.svg" width={32} height={32} alt="" />{t('Easycust')}</p>
          <p className="sign">{org.name}</p>
          {links.map(([href, label, Icon, count]) => (
            <Link key={href} href={href} aria-current={here === href ? 'page' : undefined} onClick={() => setOpenOn(null)}>
              <Icon size={18} aria-hidden />{t(label)}{count !== 0 && <span className="count">{count}</span>}
            </Link>
          ))}
          <div className="foot"><button type="button" className="out" onClick={() => void leaveApp()}><LogOut size={18} aria-hidden />{t('Sign out')}</button></div>
        </nav>
        <div className="main">
          <SupportNotice />
          <div className="top">
            <button type="button" className="icon menu" aria-label={t('Open the menu')} onClick={() => setOpenOn(path)}><Menu size={20} /></button>
            <Search />
            {!online && <span className="offline" title={t('Changes are kept on this device and sent when you are back online.')}>{t('Offline')}</span>}
            <LangSwitch />
          </div>
          <main className="page">{children}</main>
        </div>
      </div>
      <ConfirmHost /><Toasts />
    </LeadsCtx.Provider>
  );
}

function Search() {
  const router = useRouter();
  const contacts = useRecords('contacts').list;
  const deals = useRecords('deals').list;
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const asked = q.trim().length >= 2;
  const found = !asked ? [] : [
    ...contacts.filter(c => matches(q, c.name, c.email, c.tags.join(' ')) || phoneMatches(q, c.phone))
      .slice(0, 7).map(c => ({ key: c.id, label: c.name, more: c.phone || c.email, href: `/contact?id=${c.id}` })),
    ...deals.filter(d => matches(q, d.title)).slice(0, 4).map(d => ({ key: d.id, label: d.title, more: t('Deal'), href: `/pipeline?deal=${d.id}` })),
  ];
  const go = (href: string) => { setQ(''); router.push(href); };
  return (
    <div className="search">
      <input type="search" placeholder={t('Find a customer or deal')} aria-label={t('Find a customer or deal')} value={q}
        role="combobox" aria-expanded={asked} aria-controls="found"
        onChange={e => { setQ(e.target.value); setAt(0); }} onBlur={() => setTimeout(() => setQ(''), 200)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setAt(i => Math.max(0, Math.min(found.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
          }
          if (e.key === 'Enter' && found[at]) go(found[at].href);
          if (e.key === 'Escape') setQ('');
        }} />
      {asked && <div className="pop" id="found" role="listbox">
        {found.map((f, i) => (
          <button type="button" role="option" aria-selected={i === at} className={i === at ? 'at' : ''} key={f.key}
            onMouseDown={e => e.preventDefault()} onClick={() => go(f.href)}>{f.label} <span className="muted small">{f.more}</span></button>
        ))}
        {!found.length && <p className="empty">{t('Nobody by that name, phone or email.')}</p>}
      </div>}
    </div>
  );
}
