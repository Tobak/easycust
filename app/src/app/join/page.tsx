'use client';
import type { User } from 'firebase/auth';
import { doc, getDoc, setDoc, writeBatch } from 'firebase/firestore';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { leaveApp, SignIn, useUser } from '@/components/session';
import { LangSwitch } from '@/components/lang';
import { ConfirmHost } from '@/components/ui';
import { db } from '@/lib/firebase';
import { t, useLang } from '@/lib/i18n';

export default function JoinPage() {
  useLang();
  return <Suspense><Join /></Suspense>;
}
const isId = (v: string | null) => /^\w{10,40}$/.test(v ?? '');
function Join() {
  const user = useUser();
  const params = useSearchParams();
  const invited = isId(params.get('to')) && isId(params.get('invite'));
  if (user === undefined) return <div className="door" />;
  return user ? <Accept user={user} /> : invited
    ? <SignIn canCreate intro={t('Sign in, or create an account with the email address you were invited at.')} /> : <SignIn />;
}
function Accept({ user }: { user: User }) {
  const params = useSearchParams();
  const [to, id] = [params.get('to') ?? '', params.get('invite') ?? ''];
  const [invite, setInvite] = useState<{ orgName: string; role: string } | null | undefined>();
  const [taken, setTaken] = useState(false); // an account has one business
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isId(to) || !isId(id)) { setInvite(null); return; }
    void Promise.all([getDoc(doc(db, 'orgs', to, 'invites', id)), getDoc(doc(db, 'users', user.uid))]).then(([s, u]) => {
      setTaken(!!u.data()?.orgs?.length);
      setInvite(s.exists() && !s.data().usedBy ? { orgName: s.data().orgName, role: s.data().role } : null);
    }, () => setInvite(null));
  }, [to, id, user.uid]);
  const join = async () => {
    setBusy(true);
    try {
      const b = writeBatch(db);
      b.update(doc(db, 'orgs', to, 'invites', id), { usedBy: user.uid });
      b.set(doc(db, 'orgs', to, 'members', user.uid), { name: user.displayName || user.email || t('Colleague'), email: user.email ?? '', role: invite!.role, inviteId: id });
      await b.commit();
      await setDoc(doc(db, 'users', user.uid), { orgs: [to], current: to });
      location.assign('/');
    } catch { setFailed(true); setBusy(false); }
  };
  return (
    <div className="door"><LangSwitch /><div className="door-card stack">
      {invite === undefined && <p>{t('Opening the invitation…')}</p>}
      {(invite === null || failed) && <>
        <h1>{t('This invitation does not work')}</h1>
        <p>{t('It may have been used, or be older than 14 days, or be for another address. You are signed in as {email}.', { email: user.email ?? '' })}</p>
        <button type="button" className="btn" onClick={() => void leaveApp(location.href)}>{t('Sign in with another address')}</button>
        <a href="/">{t('Go to your business')}</a></>}
      {invite && !failed && taken && <>
        <h1>{t('You already have a business')}</h1>
        <p>{t('Each account has one business, and {email} already has one. To join {name}, ask for an invitation to another email address. If you are a colleague there and not the owner, you can also leave it under Settings first.', { email: user.email ?? '', name: invite.orgName })}</p>
        <button type="button" className="btn" onClick={() => void leaveApp(location.href)}>{t('Sign in with another address')}</button>
        <a href="/">{t('Go to your business')}</a></>}
      {invite && !failed && !taken && <>
        <h1>{t('Join {name}', { name: invite.orgName })}</h1>
        <p>{invite.role === 'viewer' ? t('You will be able to see its customers, appointments, deals and payment notices.') : t('You will be able to see and edit its customers, appointments, deals and payment notices.')}</p>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void join()}>{t('Join {name}', { name: invite.orgName })}</button></>}
    </div><ConfirmHost /></div>
  );
}
