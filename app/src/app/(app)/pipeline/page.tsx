'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ContactLink } from '@/components/bits';
import { DealDialog, StageOptions } from '@/components/forms';
import { useSession } from '@/components/session';
import { LongList } from '@/components/ui';
import { moveDeal } from '@/lib/actions';
import { addDays, relative, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { t, useLang } from '@/lib/i18n';

export default function Pipeline() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, byId } = useRecords('deals');
  const { get, go } = useQuery();
  const [adding, setAdding] = useState(false);
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const open = byId.get(get('deal'));
  const recent = addDays(today(), -30);
  const lanes = [...org.stages, { id: 'won', name: t('Won') }, { id: 'lost', name: t('Lost') }];
  const drop = (stage: string) => {
    const d = held && byId.get(held);
    if (d && d.stage !== stage) moveDeal(d, stage);
    setHeld(null);
    setOver(null);
  };
  return (
    <>
      <div className="head">
        <h1>{t('Deals')}</h1>
        {canEdit && <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{t('New deal')}</button>}
      </div>
      <div className="board">
        {lanes.map(s => {
          const closed = s.id === 'won' || s.id === 'lost';
          const deals = list.filter(d => d.stage === s.id && (!closed || (d.closedOn ?? '') >= recent))
            .sort((a, b) => (closed ? (b.closedOn ?? '').localeCompare(a.closedOn ?? '') : 0) || (a.closeDate ?? '9').localeCompare(b.closeDate ?? '9') || b.value - a.value);
          return (
            <section key={s.id} aria-label={s.name} className={`lane ${over === s.id && held ? 'over' : ''}`}
              onDragOver={e => { if (held) { e.preventDefault(); setOver(s.id); } }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
              onDrop={e => { e.preventDefault(); drop(s.id); }}>
              <header>
                <h2>{s.name}</h2>
                <span className="small muted num">{t(closed ? '{n} worth {sum}, last 30 days' : '{n} worth {sum}', { n: deals.length, sum: money(deals.reduce((n, d) => n + d.value, 0), org.currency, true) })}</span>
              </header>
              <LongList items={deals} step={25} className="">{d => {
                const late = !closed && !!d.closeDate && d.closeDate < today();
                return (
                  <li key={d.id} className={`deal ${held === d.id ? 'held' : ''}`} draggable={canEdit}
                    onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.title); setHeld(d.id); }}
                    onDragEnd={() => { setHeld(null); setOver(null); }}>
                    <button type="button" className="link" onClick={() => go({ deal: d.id })}>{d.title}</button>
                    <div className="small"><ContactLink id={d.contactId} /></div>
                    <div className="row small">
                      <strong className="num">{money(d.value, org.currency, true)}</strong>
                      {!closed && d.closeDate && <span className={late ? 'bad' : 'muted'}>{late ? t('was due {when}', { when: relative(d.closeDate) }) : relative(d.closeDate)}</span>}
                    </div>
                    {canEdit && <select aria-label={t('Stage of {title}', { title: d.title })} value={d.stage} onChange={e => moveDeal(d, e.target.value)}><StageOptions /></select>}
                  </li>
                );
              }}</LongList>
            </section>
          );
        })}
      </div>
      {adding && <DealDialog onClose={() => setAdding(false)} />}
      {open && <DealDialog key={open.id} deal={open} onClose={() => go({ deal: null })} />}
    </>
  );
}
