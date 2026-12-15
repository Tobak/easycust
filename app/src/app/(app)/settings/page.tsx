'use client';
import { arrayRemove, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSession } from '@/components/session';
import { confirm, Field, Panel, toast, useForm } from '@/components/ui';
import { download } from '@/lib/csv';
import { today } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { newId, orgCollection, orgDoc, report, useRecords } from '@/lib/store';
import { mailto } from '@/lib/text';
import { COLLECTIONS, type CustomField, type Invite, type Org, type PublicForm, type Role } from '@/lib/types';
import { t, tn, useLang, type Key } from '@/lib/i18n';

const ROLES: Record<Role, Key> = { owner: 'Owner', staff: 'Can edit', viewer: 'Can only look' };
const saveOrg = (data: Partial<Org>, said: Key) => { report(updateDoc(orgDoc(), data)); toast(t(said)); };

export default function Settings() {
  useLang();
  const { isOwner } = useSession();
  return (
    <>
      <div className="head"><h1>{t('Settings')}</h1></div>
      <div className="stack" style={{ maxWidth: 760 }}>
        {isOwner && <><Business /><Stages /><Fields /><Templates /><EnquiryForm /></>}
        <Team />
        <Mine />
      </div>
    </>
  );
}

function Business() {
  const { org } = useSession();
  const { f, bind } = useForm({ ...org, taxRate: String(org.taxRate), quietDays: String(org.quietDays), openHour: String(org.openHour), closeHour: String(org.closeHour) });
  const hours = Array.from({ length: 25 }, (_, i) => i);
  const save = () => {
    const [openHour, closeHour] = [Number(f.openHour), Number(f.closeHour)];
    if (closeHour <= openHour) return toast(t('Closing time has to be after opening time.'), 'bad');
    saveOrg({ name: f.name.trim() || org.name, currency: f.currency.toUpperCase(), taxRate: Number(f.taxRate) || 0, quietDays: Math.max(1, Math.round(Number(f.quietDays)) || 30), openHour, closeHour, details: f.details }, 'Business saved');
  };
  return (
    <Panel title={t('Business')}><form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
      <div className="three">
        <Field label={t('Name')}><input required maxLength={120} {...bind('name')} /></Field>
        <Field label={t('Currency')}><input required pattern="[A-Za-z]{3}" maxLength={3} title={t('Three letters, such as EUR')} {...bind('currency')} /></Field>
        <Field label={t('Usual tax %')}><input type="number" min="0" max="100" step="0.01" {...bind('taxRate')} /></Field>
        <Field label={t('Gone quiet after (days)')}><input type="number" min="1" max="3650" required {...bind('quietDays')} /></Field>
        <Field label={t('Calendar starts at')}><select {...bind('openHour')}>{hours.slice(0, 24).map(h => <option key={h} value={h}>{h}:00</option>)}</select></Field>
        <Field label={t('Calendar ends at')}><select {...bind('closeHour')}>{hours.slice(1).map(h => <option key={h} value={h}>{h}:00</option>)}</select></Field>
      </div>
      <Field label={t('Printed under the name on quotes and payment notices')}><textarea maxLength={1000} placeholder={t('Address, phone, tax number')} {...bind('details')} /></Field>
      <div><button className="btn primary">{t('Save business')}</button></div>
    </form></Panel>
  );
}

/** A short list edited as a whole: rows of inputs, add, remove, save. */
function useRows<T extends { id: string }>(start: T[]) {
  const [rows, setRows] = useState(start);
  return {
    rows, setRows,
    change: (i: number, more: Partial<T>) => setRows(rows.map((r, j) => (i === j ? { ...r, ...more } : r))),
    drop: (i: number) => setRows(rows.filter((_, j) => j !== i)),
  };
}
function Stages() {
  const { org } = useSession();
  const deals = useRecords('deals').list;
  const { rows, setRows, change, drop } = useRows(org.stages);
  const remove = (i: number) => {
    const n = deals.filter(d => d.stage === rows[i].id).length;
    if (n) toast(tn(n, '1 deal is in {stage}. Move it first.', '{n} deals are in {stage}. Move them first.', { stage: rows[i].name }), 'bad'); else drop(i);
  };
  return (
    <Panel title={t('Deal stages')}><form className="body stack" onSubmit={e => { e.preventDefault(); saveOrg({ stages: rows }, 'Stages saved'); }}>
      <p className="muted small">{t('In the order a deal goes through them. Won and Lost are always at the end.')}</p>
      {rows.map((s, i) => <div className="row" key={s.id} style={{ flexWrap: 'nowrap' }}>
        <input required maxLength={40} aria-label={t('Stage {n}', { n: i + 1 })} value={s.name} onChange={e => change(i, { name: e.target.value })} />
        {rows.length > 1 && <button type="button" className="icon" aria-label={t('Remove {name}', { name: s.name })} onClick={() => remove(i)}><Trash2 size={16} /></button>}</div>)}
      <div className="row">{rows.length < 12 && <button type="button" className="btn" onClick={() => setRows([...rows, { id: newId(), name: '' }])}>{t('Add a stage')}</button>}<button className="btn primary">{t('Save stages')}</button></div>
    </form></Panel>
  );
}
function Fields() {
  const { org } = useSession();
  const { rows, setRows, change, drop } = useRows<CustomField>(org.customFields);
  return (
    <Panel title={t('Your own fields on contacts')}><form className="body stack" onSubmit={e => { e.preventDefault(); saveOrg({ customFields: rows }, 'Fields saved'); }}>
      {!rows.length && <p className="muted small">{t('Anything you want to keep about a customer: a birthday, a shoe size, a boiler model.')}</p>}
      {rows.map((s, i) => <div className="row" key={s.id} style={{ flexWrap: 'nowrap' }}>
        <input required maxLength={60} aria-label={t('Field {n}', { n: i + 1 })} value={s.label} onChange={e => change(i, { label: e.target.value })} />
        <select aria-label={t('Kind of field {n}', { n: i + 1 })} style={{ width: 120 }} value={s.type} onChange={e => change(i, { type: e.target.value as CustomField['type'] })}><option value="text">{t('Text')}</option><option value="number">{t('Number')}</option><option value="date">{t('Date')}</option></select>
        <button type="button" className="icon" aria-label={t('Remove {name}', { name: s.label })} onClick={() => drop(i)}><Trash2 size={16} /></button></div>)}
      <div className="row">{rows.length < 20 && <button type="button" className="btn" onClick={() => setRows([...rows, { id: newId(), label: '', type: 'text' }])}>{t('Add a field')}</button>}<button className="btn primary">{t('Save fields')}</button></div>
    </form></Panel>
  );
}
function Templates() {
  const { org } = useSession();
  const { rows, setRows, change, drop } = useRows(org.templates);
  return (
    <Panel title={t('Message templates')}><form className="body stack" onSubmit={e => { e.preventDefault(); saveOrg({ templates: rows }, 'Templates saved'); }}>
      <p className="muted small">{t('{name} becomes the customer’s first name, {business} yours.')}</p>
      {rows.map((s, i) => <div className="stack" key={s.id} style={{ gap: '.35rem' }}>
        <div className="row" style={{ flexWrap: 'nowrap' }}><input required maxLength={60} aria-label={t('Template {n}, name', { n: i + 1 })} value={s.name} onChange={e => change(i, { name: e.target.value })} />
          <button type="button" className="icon" aria-label={t('Remove {name}', { name: s.name })} onClick={() => drop(i)}><Trash2 size={16} /></button></div>
        <textarea required maxLength={1500} rows={2} aria-label={t('Template {n}, text', { n: i + 1 })} value={s.text} onChange={e => change(i, { text: e.target.value })} /></div>)}
      <div className="row">{rows.length < 30 && <button type="button" className="btn" onClick={() => setRows([...rows, { id: newId(), name: '', text: '' }])}>{t('Add a template')}</button>}<button className="btn primary">{t('Save templates')}</button></div>
    </form></Panel>
  );
}

function EnquiryForm() {
  const { org } = useSession();
  const [form, setForm] = useState<PublicForm | null>(null);
  useEffect(() => {
    getDoc(doc(db, 'publicForms', org.id)).then(s => setForm((s.data() as PublicForm) ?? { orgName: org.name, enabled: false, intro: t('Leave your details and we will get back to you.'), thanks: t('Thank you. We will be in touch soon.') }), () => undefined);
  }, [org.id, org.name]);
  const url = `${location.origin}/form?to=${org.id}`;
  const embed = `<iframe src="${url}" title="${t('Contact us')}" style="width:100%;height:560px;border:0"></iframe>`;
  const copy = (text: string) => void navigator.clipboard.writeText(text).then(() => toast(t('Copied')), () => toast(t('Select the text and copy it by hand.'), 'bad'));
  if (!form) return null;
  return (
    <section id="form"><Panel title={t('Enquiry form for your website')}><form className="body stack" onSubmit={e => {
      e.preventDefault();
      report(setDoc(doc(db, 'publicForms', org.id), { ...form, orgName: org.name }));
      toast(form.enabled ? t('The form is on') : t('The form is off'));
    }}>
      <label className="row"><input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })} />{t('Take enquiries. Anyone with the link can send one.')}</label>
      <Field label={t('Above the form')}><input maxLength={500} value={form.intro} onChange={e => setForm({ ...form, intro: e.target.value })} /></Field>
      <Field label={t('After it is sent')}><input maxLength={500} value={form.thanks} onChange={e => setForm({ ...form, thanks: e.target.value })} /></Field>
      <div><button className="btn primary">{t('Save form')}</button></div>
      {form.enabled && <>
        <Field label={t('Link to share')}><input readOnly value={url} onFocus={e => e.target.select()} /></Field>
        <Field label={t('Code for your website')}><textarea readOnly rows={3} value={embed} onFocus={e => e.target.select()} /></Field>
        <div className="row"><button type="button" className="btn" onClick={() => copy(url)}>{t('Copy link')}</button><button type="button" className="btn" onClick={() => copy(embed)}>{t('Copy code')}</button></div>
      </>}
    </form></Panel></section>
  );
}

function Team() {
  const { org, me, members, isOwner } = useSession();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  useEffect(() => {
    if (!isOwner) return;
    return onSnapshot(orgCollection('invites'), s => setInvites(s.docs.map(d => ({ ...d.data(), id: d.id }) as Invite).filter(i => !i.usedBy)), () => undefined);
  }, [isOwner, org.id]);
  const link = (id: string) => `${location.origin}/join?to=${org.id}&invite=${id}`;
  const invite = () => {
    const to = email.trim().toLowerCase();
    if (members.some(m => m.email.toLowerCase() === to)) return toast(t('They are already on the team.'), 'bad');
    report(setDoc(orgDoc('invites', newId()), { email: to, role, orgName: org.name, usedBy: null, createdAt: serverTimestamp() }));
    setEmail('');
    toast(t('Invitation ready. Send them the link.'));
  };
  const letter = (i: Invite) => mailto(i.email, t('Join {name} on Easycust', { name: org.name }),
    t('Hello,\n\nOpen this link to join {name}. Sign in or create an account with {email}. It works for 14 days.\n\n{link}', { name: org.name, email: i.email, link: link(i.id) }));
  const expel = async (id: string, name: string) => {
    if (await confirm({ title: t('Remove {name}?', { name }), text: t('They lose access as soon as their device is online. What they wrote stays.'), yes: t('Remove'), danger: true })) report(deleteDoc(orgDoc('members', id)));
  };
  return (
    <Panel title={t('Team')}>
      <ul className="list">
        {members.map(m => <li key={m.id}><div className="grow">{m.name}{m.id === me.id && ` ${t('(you)')}`}<div className="small muted">{m.email}</div></div>
          {isOwner && m.role !== 'owner' ? <><select aria-label={t('What {name} can do', { name: m.name })} style={{ width: 'auto' }} value={m.role} onChange={e => report(updateDoc(orgDoc('members', m.id), { role: e.target.value }))}>
            <option value="staff">{t(ROLES.staff)}</option><option value="viewer">{t(ROLES.viewer)}</option></select>
            <button type="button" className="icon" aria-label={t('Remove {name}', { name: m.name })} onClick={() => void expel(m.id, m.name)}><Trash2 size={16} /></button></>
            : <span className="tag grey">{t(ROLES[m.role])}</span>}</li>)}
        {invites.map(i => <li key={i.id}><div className="grow">{i.email}<div className="small muted">{t('Invited, has not joined yet')}</div></div>
          <a className="btn" href={letter(i)}>{t('Email the link')}</a>
          <button type="button" className="btn" onClick={() => void navigator.clipboard.writeText(link(i.id)).then(() => toast(t('Link copied')), () => toast(t('The link could not be copied. Use Email the link.'), 'bad'))}>{t('Copy link')}</button>
          <button type="button" className="icon" aria-label={t('Withdraw the invitation to {email}', { email: i.email })} onClick={() => report(deleteDoc(orgDoc('invites', i.id)))}><Trash2 size={16} /></button></li>)}
      </ul>
      {isOwner && <form className="body row" style={{ borderTop: '1px solid var(--line)' }} onSubmit={e => { e.preventDefault(); invite(); }}>
        <input type="email" required placeholder={t('Email of a colleague')} aria-label={t('Email of a colleague')} style={{ flex: 1, minWidth: 200, width: 'auto' }} value={email} onChange={e => setEmail(e.target.value)} />
        <select aria-label={t('What they can do')} style={{ width: 'auto' }} value={role} onChange={e => setRole(e.target.value as Role)}><option value="staff">{t(ROLES.staff)}</option><option value="viewer">{t(ROLES.viewer)}</option></select>
        <button className="btn primary">{t('Invite')}</button></form>}
    </Panel>
  );
}

function Mine() {
  const { user, org, me, isOwner } = useSession();
  const [name, setName] = useState(me.name);
  const [busy, setBusy] = useState(false);
  const backup = async () => {
    setBusy(true);
    try {
      const all: Record<string, unknown> = { exportedAt: new Date().toISOString(), business: org };
      for (const c of [...COLLECTIONS, 'activities', 'leads']) {
        all[c] = (await getDocs(collection(db, 'orgs', org.id, c))).docs.filter(d => !d.data().deleted).map(d => ({ id: d.id, ...d.data() }));
      }
      const text = JSON.stringify(all, (_, v) => (v && typeof v === 'object' && typeof v.seconds === 'number' && 'nanoseconds' in v ? new Date(v.seconds * 1000).toISOString() : v), 2);
      download(`easycust-${today()}.json`, text, 'application/json');
    } catch { toast(t('The copy could not be made. Check the connection.'), 'bad'); } finally { setBusy(false); }
  };
  const leave = async () => {
    if (!await confirm({ title: t('Leave {name}?', { name: org.name }), text: t('You need a new invitation to come back.'), yes: t('Leave'), danger: true })) return;
    try {
      await deleteDoc(orgDoc('members', user.uid));
      await setDoc(doc(db, 'users', user.uid), { orgs: arrayRemove(org.id) }, { merge: true });
    } catch { toast(t('That did not work. Check the connection.'), 'bad'); }
  };
  return (
    <>
      <Panel title={t('You')}><div className="body stack">
        <form className="row" onSubmit={e => { e.preventDefault(); if (name.trim()) { report(updateDoc(orgDoc('members', user.uid), { name: name.trim() })); toast(t('Name saved')); } }}>
          <input aria-label={t('Your name')} required maxLength={120} style={{ flex: 1, minWidth: 200, width: 'auto' }} value={name} onChange={e => setName(e.target.value)} /><button className="btn">{t('Save name')}</button></form>
        {!isOwner && <div><button type="button" className="btn danger" onClick={() => void leave()}>{t('Leave {name}', { name: org.name })}</button></div>}
      </div></Panel>
      <Panel title={t('A copy of everything')}><div className="body stack">
        <p>{t('One file with every contact, note, appointment, deal and payment notice. The free plan makes no backups, so keep one now and then.')}</p>
        <div><button type="button" className="btn" disabled={busy} onClick={() => void backup()}>{busy ? t('Gathering…') : t('Download a copy')}</button></div>
      </div></Panel>
    </>
  );
}
