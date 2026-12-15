'use client';
import { useEffect } from 'react';
import { followSaved, setLang, t, useLang } from '@/lib/i18n';

export function LangSwitch() {
  const now = useLang();
  return (
    <div className="langs" role="group" aria-label={t('Language')}>
      <button type="button" lang="el" title="Ελληνικά" aria-pressed={now === 'el'} onClick={() => setLang('el')}>ΕΛ</button>
      <button type="button" lang="en" title="English" aria-pressed={now === 'en'} onClick={() => setLang('en')}>EN</button>
    </div>
  );
}
export function LangSync() {
  useEffect(followSaved, []);
  return null;
}
