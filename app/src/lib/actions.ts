import { getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { confirm, toast } from '@/components/ui';
import { daysBetween, today, ymd } from './dates';
import { t } from './i18n';
import { following, nextId } from './repeat';
import { Changes, newId, orgCollection, peek, report } from './store';
import type { ActivityType, Appointment, Contact, Deal, Member, Task } from './types';

/** Adds to a contact's timeline. Everything but a note counts as having spoken to them. */
export function logActivity(me: Member, contact: Contact, type: ActivityType, text: string, date = today(), into?: Changes): void {
  const c = into ?? new Changes();
  c.set(['activities', newId()], { contactId: contact.id, type, text, date, byId: me.id, byName: me.name, createdAt: serverTimestamp() });
  if (type !== 'note' && (!contact.lastContact || date > contact.lastContact)) c.update('contacts', contact.id, { lastContact: date });
  if (!into) c.save();
}

/** Days since anyone spoke to them; since they were added, when nobody has yet. */
export function daysQuiet(c: Contact): number {
  const from = c.lastContact ?? (c.createdAt ? ymd(c.createdAt.toDate()) : today());
  return Math.max(0, daysBetween(from, today()));
}

/**
 * Ticks a task off or opens it again, with any other change to it. Doing a repeating one makes
 * the next; opening it again takes that back, unless it is done too. Returns when the next is due.
 */
export function finishTask(x: Task, done: boolean, change: Partial<Task> = {}): string | null {
  const c = new Changes().update('tasks', x.id, { ...change, done, doneOn: done ? today() : null });
  const id = nextId(x.id);
  const there = peek('tasks', id);
  const next = done && !there ? following({ ...x, ...change }, today()) : null;
  if (next) c.create('tasks', next, id);
  if (!done && there && !there.done) c.remove('tasks', id);
  c.save();
  return next?.due ?? null;
}

export function moveDeal(d: Deal, stage: string): void {
  const closed = stage === 'won' || stage === 'lost';
  new Changes().update('deals', d.id, { stage, closedOn: closed ? (d.stage === stage ? d.closedOn : today()) : null }).save();
}

/** A meeting that took place goes on the customer's timeline by itself, once. */
export function setStatus(a: Appointment, status: Appointment['status'], contact: Contact | undefined, me: Member): void {
  const c = new Changes().update('appointments', a.id, { status });
  if (status === 'completed' && a.status !== 'completed' && contact) logActivity(me, contact, 'meeting', a.title, a.date, c);
  c.save();
}

export async function deleteContact(contact: Contact): Promise<boolean> {
  const ok = await confirm({
    title: t('Delete {name}?', { name: contact.name }), danger: true, yes: t('Delete contact'),
    text: t('Their details and whole timeline are erased and cannot be brought back. Deals, appointments and payment notices stay, without the link to them.'),
  });
  if (!ok) return false;
  if (!navigator.onLine) {
    toast(t('Deleting a contact needs a connection, so that all of their timeline goes too.'), 'bad');
    return false;
  }
  try {
    const found = await getDocs(query(orgCollection('activities'), where('contactId', '==', contact.id)));
    let c = new Changes();
    for (const d of found.docs) {
      c.erase(['activities', d.id]);
      if (c.size === 450) { await c.commit(); c = new Changes(); }
    }
    report(c.remove('contacts', contact.id).commit());
    toast(t('Contact deleted'));
    return true;
  } catch {
    toast(t('The contact could not be deleted. Try again.'), 'bad');
    return false;
  }
}
