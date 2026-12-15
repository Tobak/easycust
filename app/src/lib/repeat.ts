import { addDays, parseYmd, ymd } from './dates';
import type { Key } from './i18n';
import type { Repeat, Task } from './types';

export const REPEATS: Record<Repeat, Key> = {
  day: 'Every day', workday: 'Monday to Friday', week: 'Every week', fortnight: 'Every two weeks',
  month: 'Every month', quarter: 'Every three months', halfyear: 'Every six months', year: 'Every year',
};
const DAYS: Partial<Record<Repeat, number>> = { day: 1, workday: 1, week: 7, fortnight: 14 };
const MONTHS: Partial<Record<Repeat, number>> = { month: 1, quarter: 3, halfyear: 6, year: 12 };

/**
 * The first date of the rhythm that is after both the task's own and `now`: one done
 * late leaves no heap of missed ones behind. `day` is the day of the month first
 * chosen, so that the 31st goes to 28 February and then back to 31 March.
 */
export function nextDue(due: string, repeat: Repeat, now: string, day = Number(due.slice(8))): string {
  const after = due > now ? due : now;
  const start = parseYmd(due);
  let next = due;
  for (let i = 1; next <= after; i++) {
    const months = MONTHS[repeat];
    if (months) {
      const last = new Date(start.getFullYear(), start.getMonth() + months * i + 1, 0);
      last.setDate(Math.min(day, last.getDate()));
      next = ymd(last);
    } else next = addDays(due, (DAYS[repeat] ?? 1) * i);
    if (repeat === 'workday' && [0, 6].includes(parseYmd(next).getDay())) next = due; // a weekend: look further
  }
  return next;
}

/**
 * The id of the task that follows this one. Always the same for the same task, so that
 * two people ticking it off, even offline, make one next task and not two.
 */
export function nextId(id: string): string {
  const [, root, n] = /^(.*)_r(\d+)$/.exec(id) ?? [null, id, '0'];
  return `${root}_r${Number(n) + 1}`;
}

/** What follows a task once it is done; null when it does not repeat, or this was the last time. */
export function following(x: Task, now: string): Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'deleted'> | null {
  if (!x.repeat || !Object.hasOwn(REPEATS, x.repeat)) return null;
  if (x.repeatLeft && x.repeatLeft <= 1) return null;
  const repeatDay = x.repeatDay ?? Number(x.due.slice(8));
  return {
    title: x.title, contactId: x.contactId, assigneeId: x.assigneeId, done: false, doneOn: null,
    repeat: x.repeat, repeatDay, repeatLeft: x.repeatLeft ? x.repeatLeft - 1 : null, due: nextDue(x.due, x.repeat, now, repeatDay),
  };
}
