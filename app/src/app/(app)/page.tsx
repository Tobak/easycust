'use client';
import { Phone, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ContactLink, Quiet, TaskRow } from '@/components/bits';
import { AppointmentDialog, CallDialog, ContactDialog, STATUS, TaskDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { leadCount, useLeads } from '@/components/shell';
import { LongList, Panel } from '@/components/ui';
import { daysQuiet } from '@/lib/actions';
import { dayName, hhmm, longDate, today } from '@/lib/dates';
import { useRecords } from '@/lib/store';
import { onMobile, tel } from '@/lib/text';
import type { Appointment, Contact, Task } from '@/lib/types';
import { t, tn, useLang } from '@/lib/i18n';

export default function Today() {
  useLang();
  const { org, me, canEdit } = useSession();
  const contacts = useRecords('contacts');
  const tasks = useRecords('tasks').list;
  const appointments = useRecords('appointments').list;
  const leads = useLeads();
  const [task, setTask] = useState<Task | 'new' | null>(null);
  const [appt, setAppt] = useState<Appointment | 'new' | null>(null);
  const [call, setCall] = useState<Contact | null>(null);
  const [adding, setAdding] = useState(false);

  const day = today();
  const allDue = tasks.filter(t => !t.done && t.due <= day);
  const due = allDue.filter(t => !t.assigneeId || t.assigneeId === me.id || !canEdit).sort((a, b) => a.due.localeCompare(b.due));
  const others = allDue.length - due.length;
  const booked = appointments.filter(a => a.date === day).sort((a, b) => a.start - b.start);
  // Somebody with a follow-up or a booking ahead is not forgotten, however long it has been.
  const planned = new Set([
    ...tasks.filter(t => !t.done).map(t => t.contactId),
    ...appointments.filter(a => a.status === 'scheduled' && a.date >= day).map(a => a.contactId),
  ]);
  const quiet = contacts.list.filter(c => daysQuiet(c) >= org.quietDays && !planned.has(c.id)).sort((a, b) => daysQuiet(b) - daysQuiet(a));

  if (contacts.ready && !contacts.list.length && !tasks.length && !appointments.length && !leads.length) {
    return (
      <>
        <div className="head"><h1>{t('Start with your customers')}</h1></div>
        <div className="panel"><div className="body stack">
          <p>{t('Once they are here, this page shows who to call, what is due and who is coming in today.')}</p>
          {canEdit && <div className="row">
            <button type="button" className="btn primary" onClick={() => setAdding(true)}>{t('Add a contact')}</button>
            <Link className="btn" href="/import">{t('Bring them in from a spreadsheet')}</Link>
          </div>}
        </div></div>
        {adding && <ContactDialog onClose={() => setAdding(false)} />}
      </>
    );
  }
  return (
    <>
      <div className="head">
        <h1>{dayName(day)} {longDate(day)}</h1>
        {canEdit && <button type="button" className="btn" onClick={() => setAppt('new')}><Plus size={16} aria-hidden />{t('Appointment')}</button>}
        {canEdit && <button type="button" className="btn primary" onClick={() => setTask('new')}><Plus size={16} aria-hidden />{t('Task')}</button>}
      </div>
      {leads.length > 0 && <p className="note" style={{ marginBottom: '1rem' }}>
        {tn(leads.length, 'One new enquiry is waiting.', '{n} new enquiries are waiting.', { n: leadCount(leads) })} <Link href="/enquiries">{t('See enquiries')}</Link></p>}
      <div className="cols">
        <div className="stack">
          <Panel title={t('To do')} action={<Link href="/tasks" className="small">{t('All tasks')}</Link>}>
            {due.length ? <LongList items={due}>{t => <TaskRow key={t.id} task={t} onOpen={setTask} />}</LongList>
              : <p className="empty">{t('Nothing is due for you today.')}</p>}
            {others > 0 && <p className="empty small">{tn(others, 'One more due for somebody else.', '{n} more due for other people.')}</p>}
          </Panel>
          <Panel title={t('Gone quiet')}>
            {quiet.length ? <ul className="list">{quiet.slice(0, 12).map(c => (
              <li key={c.id}>
                <div className="grow"><ContactLink id={c.id} /></div>
                <Quiet contact={c} />
                {canEdit && c.phone && onMobile() && <a className="icon" href={tel(c.phone)} aria-label={t('Call {name}', { name: c.name })} title={t('Call')} onClick={() => setCall(c)}><Phone size={17} /></a>}
              </li>
            ))}</ul> : <p className="empty">{t('You have spoken to everybody in the last {n} days, or have something planned.', { n: org.quietDays })}</p>}
            {quiet.length > 12 && <p className="empty small"><Link href="/contacts?quiet=1&sort=quiet">{t('See all {n}', { n: quiet.length })}</Link></p>}
          </Panel>
        </div>
        <Panel title={t('Appointments')} action={<Link href="/calendar" className="small">{t('Calendar')}</Link>}>
          {booked.length ? <LongList items={booked}>{a => (
            <li key={a.id}>
              <span className="num">{hhmm(a.start)}</span>
              <div className="grow">
                <button type="button" className={`link ${a.status === 'cancelled' ? 'done' : ''}`} onClick={() => setAppt(a)}>{a.title}</button>
                <div className="small"><ContactLink id={a.contactId} /></div>
              </div>
              {a.status !== 'scheduled' && <span className="tag grey">{t(STATUS[a.status])}</span>}
            </li>
          )}</LongList> : <p className="empty">{t('Nobody is booked in today.')}</p>}
        </Panel>
      </div>
      {task && <TaskDialog task={task === 'new' ? undefined : task} onClose={() => setTask(null)} />}
      {appt && <AppointmentDialog appointment={appt === 'new' ? undefined : appt} onClose={() => setAppt(null)} />}
      {call && <CallDialog contact={call} onClose={() => setCall(null)} />}
    </>
  );
}
