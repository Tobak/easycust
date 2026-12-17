'use client';
import { Repeat } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { daysQuiet, finishTask } from '@/lib/actions';
import { relative, today } from '@/lib/dates';
import { partlyPaid } from '@/lib/payments';
import { REPEATS } from '@/lib/repeat';
import { useRecords } from '@/lib/store';
import type { Contact, Sale, SaleStatus, Task } from '@/lib/types';
import { useSession } from './session';
import { toast } from './ui';
import { t, tn, type Key } from '@/lib/i18n';

/** The silence meter: full at the number of days the business has set as too long. */
export function Quiet({ contact }: { contact: Contact }) {
  const { org } = useSession();
  const days = daysQuiet(contact);
  const part = days / Math.max(1, org.quietDays);
  return (
    <div className={`quiet ${part >= 1 ? 'cold' : part >= 0.6 ? 'warm' : ''}`} style={{ '--fill': `${Math.min(100, part * 100)}%` } as CSSProperties}>
      <i aria-hidden />
      <span>{!contact.lastContact ? (days < 1 ? t('New') : tn(days, 'Never, in 1 day', 'Never, in {n} days')) : days === 0 ? t('Spoke today') : tn(days, '1 day quiet', '{n} days quiet')}</span>
    </div>
  );
}

export function ContactLink({ id, fallback = '' }: { id: string | null; fallback?: string }) {
  const c = useRecords('contacts').byId.get(id ?? '');
  return c ? <Link href={`/contact?id=${c.id}`}>{c.name}</Link> : <span className="muted">{fallback}</span>;
}

export function TaskRow({ task, onOpen, plain }: { task: Task; onOpen: (t: Task) => void; plain?: boolean }) {
  const { canEdit, members } = useSession();
  const who = members.find(m => m.id === task.assigneeId)?.name;
  const late = !task.done && task.due < today();
  return (
    <li>
      <input type="checkbox" checked={task.done} disabled={!canEdit} aria-label={t('Done: {title}', { title: task.title })} onChange={() => {
        const next = finishTask(task, !task.done);
        if (!task.done) toast(next ? t('Task done. Next one: {when}', { when: relative(next) }) : t('Task done'), 'ok', { label: t('Undo'), run: () => finishTask(task, false) });
      }} />
      <div className="grow">
        <button type="button" className={`link ${task.done ? 'done' : ''}`} onClick={() => onOpen(task)}>{task.title}</button>
        <div className="small muted">{!plain && task.contactId && <><ContactLink id={task.contactId} />{who ? ', ' : ''}</>}{who}
          {!task.done && task.repeat && REPEATS[task.repeat] && <span className="repeat"><Repeat size={12} aria-hidden />{t(REPEATS[task.repeat])}{task.repeatLeft ? `, ${tn(task.repeatLeft, 'last time', '{n} times left')}` : ''}</span>}</div>
      </div>
      <span className={`small ${late ? 'bad' : 'muted'}`}>{relative(task.due)}</span>
    </li>
  );
}

export const SALE_STATUS: Record<SaleStatus, Key> = { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined', unpaid: 'Unpaid', paid: 'Paid', void: 'Void' };
/** Where it stands, in words: a notice paid in part is still 'unpaid' in the data. */
export const saleStatus = (s: Sale): Key => (partlyPaid(s) ? 'Partly paid' : SALE_STATUS[s.status]);

export function SaleTag({ sale }: { sale: Sale }) {
  const late = sale.status === 'unpaid' && !!sale.due && sale.due < today();
  const look = late || sale.status === 'declined' ? 'red' : sale.status === 'paid' || sale.status === 'accepted' ? 'green' : sale.status === 'unpaid' ? 'gold' : sale.status === 'sent' ? '' : 'grey';
  return <span className={`tag ${look}`}>{late ? t('Overdue') : t(saleStatus(sale))}</span>;
}

export interface Bar { key: string; label: string; value: number; text: string }
/** One measure, one colour, its figure written at the end of every bar. */
export function Bars({ data, empty }: { data: Bar[]; empty: string }) {
  const max = Math.max(...data.map(d => d.value), 0);
  if (max === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="bars">
      {data.map(d => (
        <li className="bar" key={d.key} title={`${d.label}: ${d.text}`}>
          <span>{d.label}</span>
          <span className="track"><i aria-hidden style={{ '--v': d.value / max } as CSSProperties} /><span className="num small">{d.text}</span></span>
        </li>
      ))}
    </ul>
  );
}
