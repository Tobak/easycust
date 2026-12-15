'use client';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { LangSwitch } from '@/components/lang';
import { Field, useForm } from '@/components/ui';
import { db } from '@/lib/firebase';
import { newId } from '@/lib/store';
import type { PublicForm } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

/** Public: what a business puts on its own website. It can only leave an enquiry, never read one. */
export default function FormPage() {
  useLang();
  return <Suspense><EnquiryForm /></Suspense>;
}
function EnquiryForm() {
  const to = useSearchParams().get('to') ?? '';
  const [form, setForm] = useState<PublicForm | null | undefined>();
  const [state, setState] = useState<'open' | 'sending' | 'sent' | 'failed'>('open');
  const { f, bind } = useForm({ name: '', email: '', phone: '', message: '', website: '' });
  useEffect(() => {
    if (!/^\w{10,40}$/.test(to)) { setForm(null); return; }
    getDoc(doc(db, 'publicForms', to)).then(s => setForm((s.data() as PublicForm) ?? null), () => setForm(null));
  }, [to]);
  const send = async () => {
    setState('sending');
    if (f.website) return setState('sent'); // only a robot fills in what nobody can see
    try {
      if (!navigator.onLine) throw new Error('offline');
      await setDoc(doc(db, 'orgs', to, 'leads', newId()), { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), message: f.message.trim(), createdAt: serverTimestamp() });
      setState('sent');
    } catch { setState('failed'); }
  };
  if (form === undefined) return <p className="form-page muted">{t('Loading…')}</p>;
  if (!form?.enabled) return <p className="form-page">{t('This form is not taking messages at the moment.')}</p>;
  if (state === 'sent') return <div className="form-page stack" role="status"><h1>{form.orgName}</h1><p>{form.thanks}</p></div>;
  return (
    <form className="form-page stack" onSubmit={e => { e.preventDefault(); void send(); }}>
      <div className="row"><h1 className="grow">{form.orgName}</h1><LangSwitch /></div>
      <p>{form.intro}</p>
      <Field label={t('Your name')}><input required maxLength={120} autoComplete="name" {...bind('name')} /></Field>
      <div className="two">
        <Field label={t('Phone')}><input type="tel" maxLength={40} autoComplete="tel" required={!f.email} {...bind('phone')} /></Field>
        <Field label={t('Email')}><input type="email" maxLength={200} autoComplete="email" required={!f.phone} {...bind('email')} /></Field>
      </div>
      <Field label={t('Message')}><textarea maxLength={2000} rows={4} {...bind('message')} /></Field>
      <div className="trap" aria-hidden><label>{t('Website')}<input tabIndex={-1} autoComplete="off" {...bind('website')} /></label></div>
      {state === 'failed' && <p className="note err" role="alert">{t('Your message was not sent. Check the connection and try again.')}</p>}
      <div><button className="btn primary" disabled={state === 'sending'}>{t('Send message')}</button></div>
      <p className="small muted">{t('Your details are kept by {name} to answer you.', { name: form.orgName })}</p>
    </form>
  );
}
