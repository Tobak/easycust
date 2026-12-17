'use client';
import { Bars } from '@/components/bits';
import { useSession } from '@/components/session';
import { Panel } from '@/components/ui';
import { addDays, monthName, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { addUp, received, stillOwed } from '@/lib/payments';
import { useRecords } from '@/lib/store';
import { SOURCES } from '@/lib/types';
import { say, t, useLang } from '@/lib/i18n';

export default function Numbers() {
  useLang();
  const { org } = useSession();
  const deals = useRecords('deals').list;
  const contacts = useRecords('contacts');
  const sales = useRecords('sales').list;

  const day = today();
  const year = addDays(day, -365);
  const sum = (list: { value: number }[]) => list.reduce((n, d) => n + d.value, 0);
  const open = deals.filter(d => d.stage !== 'won' && d.stage !== 'lost');
  const won = deals.filter(d => d.stage === 'won' && (d.closedOn ?? '') >= year);
  const lost = deals.filter(d => d.stage === 'lost' && (d.closedOn ?? '') >= year);
  const invoices = sales.filter(s => s.kind === 'invoice');
  const unpaid = invoices.filter(s => stillOwed(s) > 0);
  const total = (list: typeof invoices) => addUp(list.map(stillOwed));
  const whole = (n: number) => money(n, org.currency, true);

  const payments = invoices.flatMap(received);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 - (5 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const value = addUp(payments.filter(p => p.date.startsWith(key)).map(p => p.amount));
    return { key, label: `${monthName(d.getMonth())} ${d.getFullYear()}`, value, text: whole(value) };
  });
  const stages = org.stages.map(s => {
    const list = open.filter(d => d.stage === s.id);
    return { key: s.id, label: s.name, value: sum(list), text: `${whole(sum(list))} (${list.length})` };
  });
  const bySource = [...SOURCES, ''].map(s => {
    const people = contacts.list.filter(c => (c.source || '') === s);
    const ids = new Set(people.map(c => c.id));
    const value = sum(won.filter(d => d.contactId && ids.has(d.contactId)));
    return { key: s || 'none', label: say(s) || t('Not known'), people: people.length, won: value };
  });
  const closed = won.length + lost.length;
  return (
    <>
      <div className="head"><h1>{t('Numbers')}</h1></div>
      <dl className="figures num">
        <div><dt>{t('Open deals')}</dt><dd>{whole(sum(open))}</dd></div>
        <div><dt>{t('Won, last 12 months')}</dt><dd>{whole(sum(won))}</dd></div>
        <div><dt>{t('Deals won out of those closed')}</dt><dd>{closed ? `${Math.round((won.length / closed) * 100)}%` : t('None closed')}</dd></div>
        <div><dt>{t('Owed to you')}</dt><dd>{whole(total(unpaid))}</dd></div>
        <div><dt>{t('Of that, overdue')}</dt><dd className={unpaid.some(s => s.due && s.due < day) ? 'bad' : ''}>{whole(total(unpaid.filter(s => s.due && s.due < day)))}</dd></div>
      </dl>
      <div className="halves">
        <Panel title={t('Open deals by stage')}><div className="body"><Bars data={stages} empty={t('No open deals.')} /></div></Panel>
        <Panel title={t('Payments received, by month')}><div className="body"><Bars data={months} empty={t('No payments received in the last six months.')} /></div></Panel>
        <Panel title={t('How contacts found you')}><div className="body">
          <Bars data={bySource.filter(s => s.people).sort((a, b) => b.people - a.people).map(s => ({ key: s.key, label: s.label, value: s.people, text: String(s.people) }))} empty={t('No contacts yet.')} /></div></Panel>
        <Panel title={t('Deals won, by how they found you')}><div className="body">
          <Bars data={bySource.filter(s => s.won).sort((a, b) => b.won - a.won).map(s => ({ key: s.key, label: s.label, value: s.won, text: whole(s.won) }))} empty={t('No deal won in the last 12 months.')} /></div></Panel>
      </div>
    </>
  );
}
