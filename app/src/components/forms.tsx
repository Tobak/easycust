'use client';
import { DateField } from '@/components/date';
import { CalendarPlus, Download, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { finishTask, logActivity, moveDeal, setStatus } from '@/lib/actions';
import { clashes } from '@/lib/calendar';
import { download } from '@/lib/csv';
import { addDays, hhmm, isYmd, relative, today, toMinutes } from '@/lib/dates';
import { googleLink, toIcs } from '@/lib/ics';
import { REPEATS } from '@/lib/repeat';
import { create, remove, update, useRecords } from '@/lib/store';
import { canWrite, duplicatesOf, fill, mailto, matches, onMobile, phoneMatches, plain, sms, tel } from '@/lib/text';
import { SOURCES, type Appointment, type AppointmentStatus, type Company, type Contact, type Deal, type Repeat, type Task } from '@/lib/types';
import { useSession } from './session';
import { confirm, Field, Modal, toast, useForm } from './ui';
import { t, type Key } from '@/lib/i18n';

export const STATUS: Record<AppointmentStatus, Key> = { scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No show' };

export function blankContact(more: Partial<Contact> = {}) {
  return { name: '', companyId: null, email: '', phone: '', address: '', tags: [], source: '', notes: '', custom: {}, lastContact: null, ...more };
}

/** Finds a contact by typing; a name nobody has can be added on the spot. */
export function ContactPicker({ value, onChange, label = t('Customer') }: { value: string | null; onChange: (id: string | null) => void; label?: string }) {
  const { list, byId } = useRecords('contacts');
  const [text, setText] = useState<string | null>(null); // null: not being typed in
  const [at, setAt] = useState(0);
  const id = useId();
  const typed = text?.trim() ?? '';
  const found = text === null ? [] : list.filter(c => !typed || matches(typed, c.name, c.phone, c.email) || phoneMatches(typed, c.phone))
    .sort((a, b) => a.name.localeCompare(b.name)).slice(0, 8);
  const canAdd = typed !== '' && !list.some(c => plain(c.name) === plain(typed));
  const count = found.length + (canAdd ? 1 : 0);
  const pick = (i: number) => {
    if (i < found.length) onChange(found[i].id);
    else if (canAdd) { onChange(create('contacts', blankContact({ name: typed }))); toast(t('{name} added to contacts', { name: typed })); }
    setText(null);
  };
  return (
    <div className="field picker">
      <span id={`${id}l`}>{label}</span>
      <input role="combobox" aria-labelledby={`${id}l`} aria-expanded={text !== null} aria-controls={id} autoComplete="off" placeholder={t('Type a name')}
        value={text ?? (value ? byId.get(value)?.name ?? t('Deleted contact') : '')}
        onFocus={e => { setText(''); setAt(0); e.target.select(); }} onChange={e => { setText(e.target.value); setAt(0); }}
        onBlur={() => { if (typed === '' && text !== null && !value) onChange(null); setText(null); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(0, Math.min(count - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))); }
          if (e.key === 'Enter' && text !== null && typed) { e.preventDefault(); if (count) pick(at); }
          if (e.key === 'Escape' && text) { e.preventDefault(); e.stopPropagation(); setText(null); }
        }} />
      {text !== null && (count > 0 || value) && <div className="pop" id={id} role="listbox" onMouseDown={e => e.preventDefault()}>
        {value && !typed && <button type="button" onClick={() => { onChange(null); setText(null); }}>{t('No customer')}</button>}
        {found.map((c, i) => <button type="button" role="option" aria-selected={i === at} className={i === at ? 'at' : ''} key={c.id} onClick={() => pick(i)}>
          {c.name} <span className="muted small">{c.phone || c.email}</span></button>)}
        {canAdd && <button type="button" className={at === found.length ? 'at' : ''} onClick={() => pick(found.length)}>{t('Add “{name}” as a new contact', { name: typed })}</button>}
      </div>}
    </div>
  );
}

const Buttons = ({ onClose, onDelete, save }: { onClose: () => void; onDelete?: () => void; save: string }) => <>
  {onDelete && <button type="button" className="btn danger left" onClick={onDelete}><Trash2 size={16} aria-hidden />{t('Delete')}</button>}
  <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
  <button className="btn primary">{save}</button>
</>;

// ── Contact ──────────────────────────────────────────────────────────────
export function ContactDialog({ contact, start, onClose, onSaved }: {
  contact?: Contact; start?: Partial<Contact>; onClose: () => void; onSaved?: (id: string) => void;
}) {
  const { org } = useSession();
  const contacts = useRecords('contacts').list;
  const companies = useRecords('companies').list;
  const { f, put, bind } = useForm(() => {
    const c = contact ?? blankContact(start);
    return { ...c, tags: c.tags.join(', '), custom: { ...c.custom } as Record<string, string> };
  });
  const twins = duplicatesOf({ id: contact?.id, email: f.email, phone: f.phone }, contacts);
  const save = () => {
    const data = {
      name: f.name.trim(), companyId: f.companyId || null, email: f.email.trim(), phone: f.phone.trim(), address: f.address, source: f.source,
      notes: f.notes, custom: f.custom, tags: [...new Set(f.tags.split(',').map(t => t.trim()).filter(Boolean))].slice(0, 50),
    };
    if (!data.name) return;
    const id = contact ? (update('contacts', contact.id, data), contact.id) : create('contacts', { ...data, lastContact: null });
    toast(contact ? t('Contact saved') : t('Contact added'));
    onClose();
    onSaved?.(id);
  };
  return (
    <Modal title={contact ? t('Edit contact') : t('New contact')} onClose={onClose} onSubmit={save} footer={<Buttons onClose={onClose} save={contact ? t('Save contact') : t('Add contact')} />}>
      <Field label={t('Name')}><input required maxLength={200} {...bind('name')} /></Field>
      <div className="two">
        <Field label={t('Phone')}><input type="tel" maxLength={60} placeholder="+30 694 123 4567" {...bind('phone')} /></Field>
        <Field label={t('Email')}><input type="email" maxLength={200} {...bind('email')} /></Field>
      </div>
      {twins.length > 0 && <p className="note" role="status">{t('Already in your contacts with the same phone or email: {names}.', { names: twins.map(c => c.name).join(', ') })}</p>}
      <div className="two">
        <Field label={t('Company')}><select value={f.companyId ?? ''} onChange={e => put({ companyId: e.target.value || null })}>
          <option value="">{t('None')}</option>{[...companies].sort((a, b) => a.name.localeCompare(b.name)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label={t('How they found you')}><select {...bind('source')}><option value="">{t('Not known')}</option>{SOURCES.map(s => <option key={s} value={s}>{t(s)}</option>)}</select></Field>
      </div>
      <Field label={t('Tags, separated by commas')}><input maxLength={500} {...bind('tags')} /></Field>
      <Field label={t('Address')}><input maxLength={300} {...bind('address')} /></Field>
      {org.customFields.map(c => (
        <Field key={c.id} label={c.label}><input type={c.type} step="any" maxLength={500} value={f.custom[c.id] ?? ''}
          onChange={e => put({ custom: { ...f.custom, [c.id]: e.target.value } })} /></Field>
      ))}
      <Field label={t('Notes')}><textarea maxLength={10000} {...bind('notes')} /></Field>
    </Modal>
  );
}

// ── Company ──────────────────────────────────────────────────────────────
export function CompanyDialog({ company, onClose }: { company?: Company; onClose: () => void }) {
  const { f, bind } = useForm(company ?? { name: '', email: '', phone: '', website: '', address: '', taxId: '', notes: '' });
  const save = () => {
    const data = { name: f.name.trim(), email: f.email, phone: f.phone, website: f.website, address: f.address, taxId: f.taxId, notes: f.notes };
    if (!data.name) return;
    if (company) update('companies', company.id, data); else create('companies', data);
    toast(company ? t('Company saved') : t('Company added'));
    onClose();
  };
  const del = async () => {
    if (!await confirm({ title: t('Delete {name}?', { name: company!.name }), text: t('The people in it stay in your contacts.'), yes: t('Delete company'), danger: true })) return;
    remove('companies', company!.id);
    onClose();
  };
  return (
    <Modal title={company ? t('Edit company') : t('New company')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} onDelete={company && del} save={company ? t('Save company') : t('Add company')} />}>
      <Field label={t('Name')}><input required maxLength={200} {...bind('name')} /></Field>
      <div className="two">
        <Field label={t('Phone')}><input type="tel" maxLength={60} {...bind('phone')} /></Field>
        <Field label={t('Email')}><input type="email" maxLength={200} {...bind('email')} /></Field>
        <Field label={t('Website')}><input maxLength={300} {...bind('website')} /></Field>
        <Field label={t('Tax number')}><input maxLength={60} {...bind('taxId')} /></Field>
      </div>
      <Field label={t('Address')}><input maxLength={300} {...bind('address')} /></Field>
      <Field label={t('Notes')}><textarea maxLength={10000} {...bind('notes')} /></Field>
    </Modal>
  );
}

// ── Task ─────────────────────────────────────────────────────────────────
export function TaskDialog({ task, start, onClose }: { task?: Task; start?: Partial<Task>; onClose: () => void }) {
  const { me, members, canEdit } = useSession();
  const { f, put, bind } = useForm<Omit<Task, 'id'>>(() => task ?? { title: '', due: today(), contactId: null, assigneeId: me.id, done: false, doneOn: null, repeat: null, ...start });
  const save = () => {
    if (!f.title.trim() || !isYmd(f.due) || !canEdit) return;
    const data = { title: f.title.trim(), due: f.due, contactId: f.contactId, assigneeId: f.assigneeId || null, repeat: f.repeat || null, repeatLeft: (f.repeat && Number(f.repeatLeft)) || null,
      // A date moved to the 28th by a short month still means the 31st, until somebody picks another.
      repeatDay: !f.repeat ? null : task?.repeatDay && task.repeat === f.repeat && task.due === f.due ? task.repeatDay : Number(f.due.slice(8)) };
    let next: string | null = null;
    if (!task) create('tasks', { ...data, done: false, doneOn: null });
    else if (task.done !== f.done) next = finishTask(task, f.done, data);
    else update('tasks', task.id, data);
    toast(next ? t('Task done. Next one: {when}', { when: relative(next) }) : task ? t('Task saved') : t('Task added'));
    onClose();
  };
  return (
    <Modal title={task ? t('Task') : t('New task')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} onDelete={task && canEdit ? () => { remove('tasks', task.id); toast(t('Task deleted')); onClose(); } : undefined} save={task ? t('Save task') : t('Add task')} />}>
      <Field label={t('What needs doing')}><input required maxLength={300} {...bind('title')} /></Field>
      <div className="two">
        <DateField label={t('Due')} required value={f.due} onChange={due => put({ due })} />
        <Field label={t('Who does it')}><select value={f.assigneeId ?? ''} onChange={e => put({ assigneeId: e.target.value || null })}>
          <option value="">{t('Anyone')}</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
      </div>
      <div className="row small">
        {([['Tomorrow', 1], ['In a week', 7], ['In a month', 30]] as const).map(([label, n]) =>
          <button type="button" className="link" key={label} onClick={() => put({ due: addDays(today(), n) })}>{t(label)}</button>)}
      </div>
      <ContactPicker value={f.contactId} onChange={contactId => put({ contactId })} />
      {!(task?.done && f.done) && <div className={f.repeat ? 'two' : ''}><Field label={t('Repeat')}><select value={f.repeat ?? ''} onChange={e => put({ repeat: (e.target.value || null) as Repeat | null })}>
        <option value="">{t('Does not repeat')}</option>{Object.entries(REPEATS).map(([k, label]) => <option key={k} value={k}>{t(label)}</option>)}</select></Field>
        {f.repeat && <Field label={t('How many times, with this one')}><input type="number" min={1} max={999} step={1} placeholder={t('No end')} {...bind('repeatLeft')} /></Field>}</div>}
      {f.repeat && !f.done && <p className="small muted">{Number(f.repeatLeft) === 1 ? t('This is the last time. No other task follows.') : t('The next one appears once this one is done. To stop, choose “Does not repeat” or delete the task.')}</p>}
      {task && <label className="row"><input type="checkbox" checked={f.done} onChange={e => put({ done: e.target.checked })} />{t('Done')}</label>}
    </Modal>
  );
}

// ── Deal ─────────────────────────────────────────────────────────────────
export function DealDialog({ deal, start, onClose }: { deal?: Deal; start?: Partial<Deal>; onClose: () => void }) {
  const { org, canEdit } = useSession();
  const { f, put, bind } = useForm(() => {
    const d = deal ?? { title: '', contactId: null, value: 0, stage: org.stages[0]?.id ?? 'won', closeDate: null, closedOn: null, notes: '', ...start };
    return { ...d, value: String(d.value || '') };
  });
  const save = () => {
    if (!f.title.trim() || !canEdit) return;
    const data = { title: f.title.trim(), contactId: f.contactId, value: Number(f.value) || 0, closeDate: f.closeDate || null, notes: f.notes };
    const closed = f.stage === 'won' || f.stage === 'lost';
    if (deal) {
      update('deals', deal.id, data);
      if (f.stage !== deal.stage) moveDeal(deal, f.stage);
    } else create('deals', { ...data, stage: f.stage, closedOn: closed ? today() : null });
    toast(deal ? t('Deal saved') : t('Deal added'));
    onClose();
  };
  const del = async () => {
    if (!await confirm({ title: t('Delete {name}?', { name: deal!.title }), yes: t('Delete deal'), danger: true, text: t('If you lost it, move it to Lost instead: your win rate counts those.') })) return;
    remove('deals', deal!.id);
    onClose();
  };
  return (
    <Modal title={deal ? t('Deal') : t('New deal')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} onDelete={deal && canEdit ? del : undefined} save={deal ? t('Save deal') : t('Add deal')} />}>
      <Field label={t('What you are selling')}><input required maxLength={300} {...bind('title')} /></Field>
      <ContactPicker value={f.contactId} onChange={contactId => put({ contactId })} />
      <div className="three">
        <Field label={t('Value ({currency})', { currency: org.currency })}><input type="number" min="0" step="0.01" {...bind('value')} /></Field>
        <Field label={t('Stage')}><select {...bind('stage')}><StageOptions /></select></Field>
        <DateField label={t('Expected close')} value={f.closeDate ?? ''} onChange={d => put({ closeDate: d || null })} />
      </div>
      <Field label={t('Notes')}><textarea maxLength={10000} {...bind('notes')} /></Field>
    </Modal>
  );
}
export function StageOptions() {
  const { org } = useSession();
  return <>{org.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="won">{t('Won')}</option><option value="lost">{t('Lost')}</option></>;
}

// ── Appointment ──────────────────────────────────────────────────────────
export function AppointmentDialog({ appointment: a, start, onClose }: { appointment?: Appointment; start?: Partial<Appointment>; onClose: () => void }) {
  const { me, members, canEdit } = useSession();
  const contacts = useRecords('contacts').byId;
  const all = useRecords('appointments').list;
  const [writing, setWriting] = useState(false);
  const { f, put, bind } = useForm(() => {
    const x = a ?? { title: '', contactId: null, staffId: me.id, date: today(), start: 540, end: 570, status: 'scheduled' as const, location: '', notes: '', ...start };
    return { ...x, from: hhmm(x.start), to: x.end === 1440 ? '23:59' : hhmm(x.end) };
  });
  const [from, to] = [toMinutes(f.from || '0:0'), toMinutes(f.to || '0:0')];
  const wrong = to <= from;
  const clash = wrong ? [] : clashes(all, { id: a?.id, date: f.date, start: from, end: to, staffId: f.staffId });
  const contact = f.contactId ? contacts.get(f.contactId) : undefined;
  const save = () => {
    if (!canEdit || wrong || !isYmd(f.date)) return;
    const data = { title: f.title.trim() || t('Appointment'), contactId: f.contactId, staffId: f.staffId || null, date: f.date, start: from, end: to, location: f.location, notes: f.notes };
    if (a) {
      update('appointments', a.id, data);
      if (f.status !== a.status) setStatus({ ...a, ...data }, f.status, contact, me);
    } else create('appointments', { ...data, status: f.status });
    toast(a ? t('Appointment saved') : t('Appointment booked'));
    onClose();
  };
  const moveStart = (v: string) => { // the length stays as it was
    const s = toMinutes(v || '0:0');
    put({ from: v, ...(v && !wrong ? { to: hhmm(Math.min(1439, s + to - from)) } : {}) });
  };
  const del = async () => {
    if (!await confirm({ title: t('Delete this appointment?'), text: t('If it was called off, set it to Cancelled instead and it stays in the history.'), yes: t('Delete appointment'), danger: true })) return;
    remove('appointments', a!.id);
    onClose();
  };
  if (writing && contact && a) return <MessageDialog contact={contact} appointment={a} onClose={() => setWriting(false)} />;
  return (
    <Modal title={a ? t('Appointment') : t('New appointment')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} onDelete={a && canEdit ? del : undefined} save={a ? t('Save appointment') : t('Book appointment')} />}>
      <ContactPicker value={f.contactId} onChange={contactId => put({ contactId })} />
      <Field label={t('What it is for')}><input maxLength={300} placeholder={t('Appointment')} {...bind('title')} /></Field>
      <div className="three">
        <DateField label={t('Date')} required value={f.date} onChange={date => put({ date })} />
        <Field label={t('From')}><input type="time" required step={300} value={f.from} onChange={e => moveStart(e.target.value)} /></Field>
        <Field label={t('To')}><input type="time" required step={300} {...bind('to')} /></Field>
      </div>
      {wrong && <p className="note err" role="alert">{t('It has to end after it starts.')}</p>}
      {clash.length > 0 && <p className="note" role="status">{t('{name} is already booked then: {what}.', { name: members.find(m => m.id === f.staffId)?.name ?? '', what: clash.map(c => `${hhmm(c.start)} ${c.title}`).join(', ') })}</p>}
      <div className="two">
        <Field label={t('With')}><select value={f.staffId ?? ''} onChange={e => put({ staffId: e.target.value || null })}>
          <option value="">{t('Nobody yet')}</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <Field label={t('Status')}><select value={f.status} onChange={e => put({ status: e.target.value as AppointmentStatus })}>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></Field>
      </div>
      <Field label={t('Place')}><input maxLength={300} {...bind('location')} /></Field>
      <Field label={t('Notes')}><textarea maxLength={5000} {...bind('notes')} /></Field>
      {a && <div className="row">
        {contact && canWrite(contact) && canEdit && <button type="button" className="btn" onClick={() => setWriting(true)}><MessageCircle size={16} aria-hidden />{t('Send a reminder')}</button>}
        <a className="btn" href={googleLink(a, contact?.name ?? '')} target="_blank" rel="noreferrer"><CalendarPlus size={16} aria-hidden />{t('Google Calendar')}</a>
        <button type="button" className="btn" onClick={() => download('appointment.ics', toIcs([a], () => contact?.name ?? ''), 'text/calendar')}><Download size={16} aria-hidden />{t('Calendar file')}</button>
      </div>}
    </Modal>
  );
}

// ── Writing to somebody ──────────────────────────────────────────────────
export function MessageDialog({ contact, appointment, onClose }: { contact: Contact; appointment?: Appointment; onClose: () => void }) {
  const { org, me } = useSession();
  const [text, setText] = useState(() => appointment
    ? fill(t('Hello {name}, a reminder of your appointment at {business} on {date} at {time}.', { date: appointment.date.split('-').reverse().join('/'), time: hhmm(appointment.start) }), contact.name, org.name) : '');
  const bySms = !!contact.phone && onMobile();
  const sent = (type: 'email' | 'message') => { logActivity(me, contact, type, text); setTimeout(onClose); }; // after the link has been followed
  return (
    <Modal title={t('Write to {name}', { name: contact.name })} onClose={onClose} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
      {contact.email && <a className={`btn ${bySms ? '' : 'primary'}`} href={mailto(contact.email, appointment ? t('Appointment at {business}', { business: org.name }) : org.name, text)} onClick={() => sent('email')}><Mail size={16} aria-hidden />{t('Open in email')}</a>}
      {bySms && <a className="btn primary" href={sms(contact.phone, text)} onClick={() => sent('message')}><MessageCircle size={16} aria-hidden />{t('Open in SMS')}</a>}
    </>}>
      {!appointment && org.templates.length > 0 && <Field label={t('Start from a template')}><select defaultValue="" onChange={e => {
        const chosen = org.templates.find(x => x.id === e.target.value);
        if (chosen) setText(fill(chosen.text, contact.name, org.name));
      }}><option value="">{t('Blank message')}</option>{org.templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>}
      <Field label={t('Message')}><textarea rows={5} maxLength={1500} value={text} onChange={e => setText(e.target.value)} /></Field>
      <p className="small muted">{t('It opens in your own app, where you press send. It is noted on the timeline now.')}</p>
    </Modal>
  );
}

export function CallDialog({ contact, onClose }: { contact: Contact; onClose: () => void }) {
  const { me } = useSession();
  const [text, setText] = useState('');
  return (
    <Modal title={t('Call {name}', { name: contact.name })} onClose={onClose} onSubmit={() => { logActivity(me, contact, 'call', text.trim()); toast(t('Call noted')); onClose(); }} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Did not reach them')}</button><button className="btn primary">{t('Note the call')}</button></>}>
      <a className="btn" href={tel(contact.phone)}><Phone size={16} aria-hidden />{t('Dial {phone}', { phone: contact.phone })}</a>
      <Field label={t('What was said')}><textarea maxLength={5000} value={text} onChange={e => setText(e.target.value)} /></Field>
    </Modal>
  );
}
