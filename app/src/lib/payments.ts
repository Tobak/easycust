import type { Payment, Sale } from './types';

/*
 * A payment notice can be paid in parts. `payments` holds only the parts; whatever settles the
 * rest is the status 'paid' with its date, as it always was. So a notice paid in one go needs no
 * list, and marking one unpaid again leaves its parts as they were.
 */
const cents = (n: number) => Math.round(n * 100);
const add = (list: Payment[]) => list.reduce((sum, p) => sum + cents(p.amount), 0);

export const MAX_PAYMENTS = 100; // also in firestore.rules

/** The parts paid so far, the oldest first. */
export const parts = (s: Sale): Payment[] => [...(s.payments ?? [])].sort((a, b) => a.date.localeCompare(b.date));
export const partsTotal = (s: Sale): number => add(s.payments ?? []) / 100;

/** What is still to come in. Two people noting payments at the same time may go over: that is never less than nothing. */
export const stillOwed = (s: Sale): number => (s.kind === 'invoice' && s.status === 'unpaid' ? Math.max(0, cents(s.total) - add(s.payments ?? [])) / 100 : 0);
export const partlyPaid = (s: Sale): boolean => s.kind === 'invoice' && s.status === 'unpaid' && !!s.payments?.length;

/** All money that came in for it, on the day it did: the parts, and what settled the rest. */
export function received(s: Sale): { date: string; amount: number }[] {
  if (s.kind !== 'invoice' || s.status === 'void') return [];
  const list: { date: string; amount: number }[] = parts(s).map(({ date, amount }) => ({ date, amount }));
  const rest = cents(s.total) - add(s.payments ?? []);
  if (s.status === 'paid' && s.paidOn && rest > 0) list.push({ date: s.paidOn, amount: rest / 100 });
  return list;
}
export const addUp = (amounts: number[]): number => amounts.reduce((sum, n) => sum + cents(n), 0) / 100;
