'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { TaskRow } from '@/components/bits';
import { TaskDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { LongList, Panel } from '@/components/ui';
import { addDays, today } from '@/lib/dates';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import type { Task } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function Tasks() {
  useLang();
  const { members, canEdit } = useSession();
  const { list, ready } = useRecords('tasks');
  const { get, go } = useQuery();
  const [open, setOpen] = useState<Task | 'new' | null>(null);
  const who = get('with');
  const mine = list.filter(t => !who || t.assigneeId === who);
  const todo = mine.filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due));
  const done = mine.filter(t => t.done).sort((a, b) => (b.doneOn ?? '').localeCompare(a.doneOn ?? ''));
  const [day, week] = [today(), addDays(today(), 7)];
  const groups: [string, Task[]][] = [
    [t('Late'), todo.filter(t => t.due < day)],
    [t('Today'), todo.filter(t => t.due === day)],
    [t('In the next week'), todo.filter(t => t.due > day && t.due <= week)],
    [t('Later'), todo.filter(t => t.due > week)],
  ];
  return (
    <>
      <div className="head">
        <h1>{t('Tasks')}</h1>
        {members.length > 1 && <select aria-label={t('Whose tasks')} value={who} onChange={e => go({ with: e.target.value })}>
          <option value="">{t('Everyone')}</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
        {canEdit && <button type="button" className="btn primary" onClick={() => setOpen('new')}><Plus size={16} aria-hidden />{t('New task')}</button>}
      </div>
      <div className="stack">
        {groups.filter(([, t]) => t.length).map(([title, t]) => (
          <Panel key={title} title={`${title} (${t.length})`}><LongList items={t} reset={who}>{x => <TaskRow key={x.id} task={x} onOpen={setOpen} />}</LongList></Panel>
        ))}
        {!todo.length && <div className="panel"><p className="empty">{ready ? t('Nothing left to do.') : t('Loading tasks…')}</p></div>}
        {done.length > 0 && <Panel title={t('Done')}><LongList items={done} reset={who}>{t => <TaskRow key={t.id} task={t} onOpen={setOpen} />}</LongList></Panel>}
      </div>
      {open && <TaskDialog task={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </>
  );
}
