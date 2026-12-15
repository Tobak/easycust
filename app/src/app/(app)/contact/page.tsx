'use client';
import { CalendarPlus, Mail, MessageCircle, Pencil, Phone, Plus, StickyNote, Trash2, Users } from 'lucide-react';
import { limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Quiet, SALE_STATUS, TaskRow } from '@/components/bits';
import { AppointmentDialog, CallDialog, ContactDialog, DealDialog, MessageDialog, TaskDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { confirm, LongList, Panel } from '@/components/ui';
import { deleteContact, logActivity } from '@/lib/actions';
import { addDays, dayMonth, hhmm, longDate, relative, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { Changes, orgCollection, useRecords } from '@/lib/store';
import { canWrite, onMobile, tel } from '@/lib/text';
import type { Activity, ActivityType, Appointment, Deal, Task } from '@/lib/types';
import { say, t, useLang, type Key } from '@/lib/i18n';

const KIND: Record<ActivityType, [Key, typeof Phone]> = {
  note: ['Note', StickyNote], call: ['Call', Phone], meeting: ['Meeting', Users], email: ['Email', Mail], message: ['Message', MessageCircle],
};

export default function ContactPage() {
  useLang();
  const id = useQuery().get('id');
  return <ContactView key={id} id={id} />;
}

function ContactView({ id }: { id: string }) {
  const { org, me, canEdit, isOwner } = useSession();
  const { byId, ready } = useRecords('contacts');
  const companies = useRecords('companies').byId;
  const tasks = useRecords('tasks').list.filter(t => t.contactId === id).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  const deals = useRecords('deals').list.filter(d => d.contactId === id)
    .sort((a, b) => Number(!!a.closedOn) - Number(!!b.closedOn) || (b.closedOn ?? '').localeCompare(a.closedOn ?? '') || (a.closeDate ?? '9').localeCompare(b.closeDate ?? '9'));
  const appts = useRecords('appointments').list.filter(a => a.contactId === id).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);
  const sales = useRecords('sales').list.filter(s => s.contactId === id).sort((a, b) => b.date.localeCompare(a.date));
  const router = useRouter();
  const [log, setLog] = useState<Activity[]>([]);
  const [many, setMany] = useState(30);
  const [type, setType] = useState<ActivityType>('note');
  const [text, setText] = useState('');
  const [dialog, setDialog] = useState<'edit' | 'call' | 'write' | null>(null);
  const [task, setTask] = useState<Task | 'new' | null>(null);
  const [deal, setDeal] = useState<Deal | 'new' | null>(null);
  const [appt, setAppt] = useState<Appointment | 'new' | null>(null);

  useEffect(() => {
    if (!id) return;
    return onSnapshot(query(orgCollection('activities'), where('contactId', '==', id), orderBy('createdAt', 'desc'), limit(many)),
      s => setLog(s.docs.map(d => ({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id }) as Activity)), () => undefined);
  }, [id, many]);

  const c = byId.get(id);
  if (!c) return <p className="empty">{ready ? t('This contact is not here any more.') : t('Loading…')} <Link href="/contacts">{t('All contacts')}</Link></p>;
  const company = c.companyId ? companies.get(c.companyId) : undefined;
  const facts = [[t('Phone'), c.phone], [t('Email'), c.email], [t('Company'), company?.name], [t('Address'), c.address], [t('Found you by'), say(c.source)],
    ...org.customFields.map(f => [f.label, c.custom?.[f.id]])].filter(([, v]) => v);
  const add = () => { if (text.trim()) { logActivity(me, c, type, text.trim()); setText(''); } };
  const drop = async (a: Activity) => {
    if (await confirm({ title: t('Delete this entry?'), yes: t('Delete'), danger: true })) new Changes().erase(['activities', a.id]).save();
  };

  return (
    <>
      <div className="head">
        <h1>{c.name}</h1>
        {canEdit && c.phone && onMobile() && <a className="btn" href={tel(c.phone)} onClick={() => setDialog('call')}><Phone size={16} aria-hidden />{t('Call')}</a>}
        {canEdit && canWrite(c) && <button type="button" className="btn" onClick={() => setDialog('write')}><MessageCircle size={16} aria-hidden />{t('Write')}</button>}
        {canEdit && <button type="button" className="btn" onClick={() => setDialog('edit')}><Pencil size={16} aria-hidden />{t('Edit')}</button>}
        {canEdit && <button type="button" className="btn danger" aria-label={t('Delete contact')} onClick={async () => { if (await deleteContact(c)) router.push('/contacts'); }}><Trash2 size={16} /></button>}
      </div>
      <div className="cols">
        <Panel title={t('Timeline')} action={<Quiet contact={c} />}>
          {canEdit && <form className="body stack" style={{ borderBottom: '1px solid var(--line)' }} onSubmit={e => { e.preventDefault(); add(); }}>
            <textarea aria-label={t('What happened')} placeholder={t('What happened?')} maxLength={10000} value={text} onChange={e => setText(e.target.value)} />
            <div className="row">
              <select aria-label={t('Kind')} style={{ width: 'auto' }} value={type} onChange={e => setType(e.target.value as ActivityType)}>
                {Object.entries(KIND).map(([k, [label]]) => <option key={k} value={k}>{t(label)}</option>)}</select>
              <button className="btn primary" disabled={!text.trim()}>{t('Add to timeline')}</button>
              <button type="button" className="btn" onClick={() => setTask('new')}>{t('Plan a follow-up')}</button>
            </div>
          </form>}
          {log.length ? <ul className="time">{log.map(a => {
            const [label, Icon] = KIND[a.type] ?? KIND.note;
            return (
              <li key={a.id}>
                <span className="mark"><Icon size={16} aria-hidden /></span>
                <div><div className="small muted"><strong>{t(label)}</strong> {t('by {name}, {when}', { name: a.byName, when: relative(a.date) })}</div><div className="pre">{a.text}</div></div>
                {canEdit && (a.byId === me.id || isOwner) && <button type="button" className="icon" aria-label={t('Delete: {what}', { what: t(label) })}
                  onClick={() => void drop(a)}><Trash2 size={15} /></button>}
              </li>
            );
          })}</ul> : <p className="empty">{t('Nothing yet. Notes, calls and messages gather here.')}</p>}
          {log.length === many && <div className="body"><button type="button" className="btn" onClick={() => setMany(many + 50)}>{t('Show older')}</button></div>}
        </Panel>
        <div className="stack">
          <Panel title={t('Details')}><div className="body stack">
            {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
            {c.tags.length > 0 && <div className="row">{c.tags.map(t => <Link key={t} className="tag" href={`/contacts?tag=${encodeURIComponent(t)}`}>{t}</Link>)}</div>}
            {c.notes && <p className="pre">{c.notes}</p>}
            {!facts.length && !c.notes && <p className="muted">{t('No phone or email yet. Edit to add them.')}</p>}
          </div></Panel>
          <Panel title={t('Tasks')} action={canEdit && <button type="button" className="icon" aria-label={t('New task')} onClick={() => setTask('new')}><Plus size={18} /></button>}>
            {tasks.length ? <LongList items={tasks} step={10}>{t => <TaskRow key={t.id} task={t} onOpen={setTask} plain />}</LongList> : <p className="empty">{t('No follow-up planned.')}</p>}
          </Panel>
          <Panel title={t('Appointments')} action={canEdit && <button type="button" className="icon" aria-label={t('New appointment')} onClick={() => setAppt('new')}><CalendarPlus size={18} /></button>}>
            {appts.length ? <LongList items={appts} step={8}>{a => (
              <li key={a.id}>
                <div className="grow"><button type="button" className={`link ${a.status === 'cancelled' ? 'done' : ''}`} onClick={() => setAppt(a)}>{a.title}</button></div>
                <Link className="small" href={`/calendar?on=${a.date}&at=${a.id}`}>{a.date.slice(0, 4) === today().slice(0, 4) ? dayMonth(a.date) : longDate(a.date)} {hhmm(a.start)}</Link>
              </li>
            )}</LongList> : <p className="empty">{t('None booked.')}</p>}
          </Panel>
          <Panel title={t('Deals')} action={canEdit && <button type="button" className="icon" aria-label={t('New deal')} onClick={() => setDeal('new')}><Plus size={18} /></button>}>
            {deals.length ? <LongList items={deals} step={10}>{d => (
              <li key={d.id}>
                <div className="grow"><button type="button" className="link" onClick={() => setDeal(d)}>{d.title}</button>
                  <div className="small muted">{org.stages.find(s => s.id === d.stage)?.name ?? (d.stage === 'won' ? t('Won') : t('Lost'))}</div></div>
                <span className="num">{money(d.value, org.currency, true)}</span>
              </li>
            )}</LongList> : <p className="empty">{t('No deals.')}</p>}
          </Panel>
          <Panel title={t('Quotes and payment notices')} action={canEdit && <Link className="small" href={`/sale?new=quote&contact=${c.id}`}>{t('New quote')}</Link>}>
            {sales.length ? <LongList items={sales} step={10}>{s => (
              <li key={s.id}><div className="grow"><Link href={`/sale?id=${s.id}`}>{s.number}</Link> <span className="small muted">{t(SALE_STATUS[s.status])}</span></div>
                <span className="num">{money(s.total, org.currency)}</span></li>
            )}</LongList> : <p className="empty">{t('None yet.')}</p>}
          </Panel>
        </div>
      </div>
      {dialog === 'edit' && <ContactDialog contact={c} onClose={() => setDialog(null)} />}
      {dialog === 'call' && <CallDialog contact={c} onClose={() => setDialog(null)} />}
      {dialog === 'write' && <MessageDialog contact={c} onClose={() => setDialog(null)} />}
      {task && <TaskDialog task={task === 'new' ? undefined : task} start={{ contactId: id, due: addDays(today(), 7), title: t('Follow up with {name}', { name: c.name }) }} onClose={() => setTask(null)} />}
      {deal && <DealDialog deal={deal === 'new' ? undefined : deal} start={{ contactId: id }} onClose={() => setDeal(null)} />}
      {appt && <AppointmentDialog appointment={appt === 'new' ? undefined : appt} start={{ contactId: id }} onClose={() => setAppt(null)} />}
    </>
  );
}
