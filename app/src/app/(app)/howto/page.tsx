'use client';
import Link from 'next/link';
import { Fragment, useEffect } from 'react';
import { TOPICS, type Both } from '@/lib/howto';
import { t, useLang, type Key } from '@/lib/i18n';

/** Text of the guide, with the app's own labels in it: "Press [[Save changes]]." */
function Say({ what }: { what: Both }) {
  const parts = what[useLang()].split(/\[\[(.+?)\]\]/);
  return <>{parts.map((s, i) => (i % 2 ? <strong key={i}>{t(s as Key)}</strong> : <Fragment key={i}>{s}</Fragment>))}</>;
}

export default function HowTo() {
  const lang = useLang();
  // The page is drawn after signing in, too late for the browser to have found the place by itself.
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, []);
  return (
    <>
      <div className="head"><h1>{t('How to')}</h1></div>
      <div className="howto">
        <nav className="panel" aria-label={t('Topics')}><ul>{TOPICS.map(x => <li key={x.id}><a href={`#${x.id}`}>{x.title[lang]}</a></li>)}</ul></nav>
        <div className="stack">{TOPICS.map(x => {
          const shot = `/howto/${lang}/${x.id}.webp`;
          return (
            <section className="panel" id={x.id} key={x.id}>
              <header><h2>{x.title[lang]}</h2>{x.open && <Link className="small" href={x.open}>{t('Open this page')}</Link>}</header>
              <div className="body stack">
                <p><Say what={x.intro} /></p>
                <a href={shot} target="_blank" rel="noreferrer" title={t('See it larger')}>
                  <img src={shot} alt={`${t('Picture')}: ${x.title[lang]}`} width={1200} height={760} loading="lazy" /></a>
                <ol>{x.steps.map((s, i) => <li key={i}><Say what={s} /></li>)}</ol>
              </div>
            </section>
          );
        })}</div>
      </div>
    </>
  );
}
