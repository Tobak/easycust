'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { blankContact } from '@/components/forms';
import { useSession } from '@/components/session';
import { LEADS_SHOWN, useLeads } from '@/components/shell';
import { confirm, toast } from '@/components/ui';
import { logActivity } from '@/lib/actions';
import { relative, today, ymd } from '@/lib/dates';
import { Changes, useRecords } from '@/lib/store';
import { duplicatesOf } from '@/lib/text';
import type { Contact, Lead } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function Enquiries() {
  useLang();
  const { me, canEdit, isOwner } = useSession();
  const leads = useLeads();
  const contacts = useRecords('contacts').list;
  const router = useRouter();

  const keep = (lead: Lead, known?: Contact) => {
    const c = new Changes();
    let contact = known;
    if (!contact) {
      const data = blankContact({ name: lead.name, email: lead.email, phone: lead.phone, source: 'Website' });
      contact = { ...data, id: c.create('contacts', data) };
    }
    logActivity(me, contact, 'note', `${t('Enquiry from the website:')}\n${lead.message || t('(no message)')}`, lead.createdAt ? ymd(lead.createdAt.toDate()) : today(), c);
    c.erase(['leads', lead.id]).save();
    toast(known ? t('Added to {name}', { name: known.name }) : t('Contact added'));
    router.push(`/contact?id=${contact.id}`);
  };
  const drop = async (lead: Lead) => {
    if (await confirm({ title: t('Delete the enquiry from {name}?', { name: lead.name }), yes: t('Delete enquiry'), danger: true })) new Changes().erase(['leads', lead.id]).save();
  };
  return (
    <>
      <div className="head"><h1>{t('Enquiries')}</h1></div>
      {!leads.length && <div className="panel"><p className="empty">{t('No enquiries waiting.')} {isOwner ? <Link href="/settings#form">{t('Put the enquiry form on your website')}</Link> : t('They arrive from the form on your website.')}</p></div>}
      {leads.length > LEADS_SHOWN && <p className="note" style={{ marginBottom: '1rem' }}>{t('These are the newest {n}. Older ones appear as you deal with these.', { n: LEADS_SHOWN })}</p>}
      <div className="stack">{leads.slice(0, LEADS_SHOWN).map(lead => {
        const known = duplicatesOf(lead, contacts)[0];
        return (
          <section className="panel" key={lead.id}>
            <header><h2>{lead.name}</h2><span className="small muted">{lead.createdAt && relative(ymd(lead.createdAt.toDate()))}</span></header>
            <div className="body stack">
              <p className="muted">{[lead.phone, lead.email].filter(Boolean).join(', ')}</p>
              {lead.message && <p className="pre">{lead.message}</p>}
              {known && <p className="note">{t('Same phone or email as:')} <Link href={`/contact?id=${known.id}`}>{known.name}</Link></p>}
              {canEdit && <div className="row">
                {known && <button type="button" className="btn primary" onClick={() => keep(lead, known)}>{t('Add to {name}', { name: known.name })}</button>}
                <button type="button" className={`btn ${known ? '' : 'primary'}`} onClick={() => keep(lead)}>{t('Save as new contact')}</button>
                <button type="button" className="btn danger" onClick={() => void drop(lead)}>{t('Delete')}</button>
              </div>}
            </div>
          </section>
        );
      })}</div>
    </>
  );
}
