import { describe, expect, test } from 'vitest';
import { clashes, hoursFor, layoutDay } from '@/lib/calendar';
import { parseCsv, toCsv } from '@/lib/csv';
import { addDays, addMonths, daysBetween, fromTyped, isYmd, longDate, mondayOf, relative, typedDate } from '@/lib/dates';
import { el } from '@/lib/el';
import { say, t, tn } from '@/lib/i18n';
import { toIcs } from '@/lib/ics';
import { totals } from '@/lib/money';
import { owers } from '@/lib/owed';
import { partlyPaid, received, stillOwed } from '@/lib/payments';
import type { Task } from '@/lib/types';
import { following, nextDue, nextId } from '@/lib/repeat';
import { duplicatesOf, matches, phoneMatches, safeUrl, sms } from '@/lib/text';
import type { Appointment, Contact, Sale } from '@/lib/types';

const appt = (id: string, start: number, end: number, more: Partial<Appointment> = {}): Appointment => ({
  id, title: id, contactId: null, staffId: 's', date: '2026-12-14', start, end, status: 'scheduled', location: '', notes: '', ...more });

describe('calendar', () => {
  test('overlapping cards share the width, the rest keep all of it', () => {
    const p = layoutDay([appt('a', 540, 600), appt('b', 570, 630), appt('c', 630, 660)], 8, 20);
    expect(p.map(x => [x.a.id, x.left, x.width])).toEqual([['a', 0, 50], ['b', 50, 50], ['c', 0, 100]]);
    expect(p[0].top).toBeCloseTo((60 / 720) * 100);
  });
  test('a freed lane is used again', () => {
    const p = layoutDay([appt('a', 540, 660), appt('b', 540, 570), appt('c', 570, 600)], 8, 20);
    expect(p.find(x => x.a.id === 'c')!.left).toBe(50);
  });
  test('hours stretch for an early or late booking', () => {
    expect(hoursFor([appt('a', 405, 450), appt('b', 1200, 1215)], 8, 20)).toEqual({ first: 6, last: 21 });
  });
  test('clashes: same person only, touching is fine', () => {
    const list = [appt('a', 540, 600), appt('b', 540, 600, { staffId: 't' }), appt('c', 540, 600, { status: 'cancelled' })];
    expect(clashes(list, { date: '2026-12-14', start: 570, end: 630, staffId: 's' }).map(a => a.id)).toEqual(['a']);
    expect(clashes(list, { date: '2026-12-14', start: 600, end: 630, staffId: 's' })).toEqual([]);
  });
});
test('dates as typed', () => {
  for (const s of ['5/3/2026', '05/03/2026', '5-3-2026', '5.3.2026', ' 05032026 ']) expect(fromTyped(s)).toBe('2026-03-05');
  for (const s of ['', '5/3', '5/3/202', '31/2/2026', '12/31/2026', '2026-03-05', 'x']) expect(fromTyped(s)).toBe('');
  expect([fromTyped('5/3/26'), fromTyped('5/3/26', true)]).toEqual(['', '2026-03-05']);
  expect([typedDate('2026-03-05'), typedDate('')]).toEqual(['05/03/2026', '']);
});
test('months ahead stay in the month', () => {
  expect([addMonths('2026-01-31', 1), addMonths('2026-12-15', 1), addMonths('2028-02-29', -12)]).toEqual(['2026-02-28', '2027-01-15', '2027-02-28']);
});
test('dates', () => {
  expect(mondayOf('2026-12-20')).toBe('2026-12-14');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31); // over a clock change
  expect(isYmd('2026-02-30')).toBe(false);
});
describe('csv', () => {
  test('quotes, separators, line ends', () => {
    expect(parseCsv('\uFEFFName;Note\r\n"Doe; Jane";"said ""hi""\nthere"\r\n\r\n')).toEqual([['Name', 'Note'], ['Doe; Jane', 'said "hi"\nthere']]);
    expect(parseCsv('a,b\n1,')).toEqual([['a', 'b'], ['1', '']]);
  });
  test('there and back, with formulas defused and phones intact', () => {
    const rows = [['=HYPERLINK("x")', '+30 210 123', '-5', '+cmd|x', 'a,b']];
    expect(toCsv(rows)).toContain("'=HYPERLINK");
    expect(toCsv(rows)).toContain(",+30 210 123,-5,'+cmd|x,");
    expect(parseCsv(toCsv(rows))).toEqual(rows);
    const heads = [['Όνομα', 'Τιμή; με ΦΠΑ', 'Email']];
    expect(toCsv(heads, ';')).toBe('\uFEFFΌνομα;"Τιμή; με ΦΠΑ";Email\r\n');
    expect(parseCsv(toCsv(heads, ';'))).toEqual(heads);
  });
});
test('money adds up in cents', () => {
  expect(totals(Array(3).fill({ text: '', qty: 1, price: 0.1 }), 24)).toEqual({ net: 0.3, tax: 0.07, total: 0.37 });
  expect(totals([{ text: '', qty: 1.5, price: 19.99 }], 0).total).toBe(29.99);
});
test('who owes: unpaid invoices by customer, the most overdue first', () => {
  const inv = (number: string, contactId: string | null, total: number, due: string | null, more: Partial<Sale> = {}) =>
    ({ id: number, number, kind: 'invoice', status: 'unpaid', contactId, billTo: 'Old Name\nStreet 1', total, due, ...more }) as Sale;
  const contacts = new Map(['a', 'b', 'c'].map(id => [id, { id, name: id.toUpperCase() } as Contact]));
  const list = owers([
    inv('1', 'a', 900, '2026-12-14'), inv('2', 'b', 0.1, '2026-12-13'), inv('3', 'b', 0.2, '2026-12-01'), inv('4', 'b', 5, null),
    inv('5', null, 1, '2026-12-20'), inv('6', 'gone', 2, null, { billTo: 'OLD NAME' }),
    inv('7', 'c', 50, '2026-01-01', { status: 'paid' }), inv('8', 'c', 50, '2026-01-01', { status: 'void' }), inv('9', 'c', 50, '2026-01-01', { kind: 'quote', status: 'sent' }),
  ], contacts, '2026-12-14');
  expect(list.map(o => [o.name, o.invoices.map(s => s.number).join(), o.overdue, o.total, o.since])).toEqual([
    ['B', '3,2,4', 0.3, 5.3, '2026-12-01'], ['A', '1', 0, 900, '2026-12-14'], ['Old Name', '5,6', 0, 3, '2026-12-20'],
  ]);
});
test('paid in parts', () => {
  const s = (more: Partial<Sale>) => ({ kind: 'invoice', status: 'unpaid', total: 0.3, paidOn: null, ...more }) as Sale;
  const payments = [{ id: 'b', date: '2026-02-01', amount: 0.1 }, { id: 'a', date: '2026-01-01', amount: 0.1 }];
  expect([stillOwed(s({})), stillOwed(s({ payments })), stillOwed(s({ payments, total: 0.1 })), stillOwed(s({ payments, status: 'paid' }))]).toEqual([0.3, 0.1, 0, 0]);
  expect([partlyPaid(s({})), partlyPaid(s({ payments: [] })), partlyPaid(s({ payments }))]).toEqual([false, false, true]);
  const flat = (x: Sale) => received(x).map(p => [p.date, p.amount]);
  const two = [['2026-01-01', 0.1], ['2026-02-01', 0.1]];
  expect(flat(s({ payments }))).toEqual(two);
  expect(flat(s({ payments, status: 'paid', paidOn: '2026-03-01' }))).toEqual([...two, ['2026-03-01', 0.1]]);
  expect(flat(s({ status: 'paid', paidOn: '2026-03-01' }))).toEqual([['2026-03-01', 0.3]]); // as all were before
  expect(flat(s({ payments, status: 'void' }))).toEqual([]);
  expect(owers([s({ payments, id: '1', number: '1', contactId: null, billTo: 'X', due: null })], new Map(), '2026-12-14')[0].total).toBe(0.1);
});
test('text', () => {
  expect(matches('μαρια παπ', 'Μαρία Παπαδοπούλου')).toBe(true);
  expect(safeUrl('javascript:alert(1)')).toBeNull();
  expect(safeUrl('shop.gr')).toBe('https://shop.gr/');
  expect(sms('+30 694 1234567', 'Hi & bye')).toBe('sms:+306941234567?&body=Hi%20%26%20bye');
  expect(sms('694 123-4567')).toBe('sms:6941234567');
  const c = (id: string, email: string, phone: string) => ({ id, email, phone }) as Contact;
  const all = [c('1', 'A@x.gr', ''), c('2', '', '+30 694 123 4567'), c('3', '', '')];
  expect(duplicatesOf({ email: 'a@x.gr', phone: '6941234567' }, all).map(x => x.id)).toEqual(['1', '2']);
  expect(duplicatesOf({ email: '', phone: '' }, all)).toEqual([]);
});
test('ics escapes, and no line is over 75 bytes', () => {
  const ics = toIcs([appt('a', 540, 600, { title: 'Cut, colour', notes: 'Ωραία '.repeat(40) })], () => 'Ana');
  expect(ics).toContain('SUMMARY:Cut\\, colour - Ana');
  for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
});

describe('Greek', () => {
  test('is the default, dates too', () => {
    expect(t('Contacts')).toBe('Επαφές');
    expect(longDate('2026-05-04')).toBe('4 Μαΐ 2026');
    expect(relative('2026-12-11', '2026-12-14')).toBe('πριν από 3 ημέρες');
    expect(say('Walk-in')).toBe('Πέρασε από το κατάστημα');
    expect(say('Φίλος')).toBe('Φίλος');
  });
  test('what is filled in is never read as a blank itself', () => {
    expect(t('{name} is already booked then: {what}.', { name: '{what} $&', what: 'x' })).toContain('({what} $&): x');
    expect(tn(1, 'Import 1 contact', 'Import {n} contacts')).toBe('Εισαγωγή 1 επαφής');
  });
  test('no blank is made up in a translation', () => {
    const blanks = (s: string) => s.match(/\{\w+\}/g) ?? [];
    for (const [en, gr] of Object.entries(el)) for (const b of blanks(gr)) expect(blanks(en), en).toContain(b);
  });
});
test('a phone is found however it is written', () => {
  for (const q of ['6900000001', '690 000 0001', '690-0000001', '+306900000001', '00306900000001', '690', '0001', '+30690'])
    for (const kept of ['+30 690 0000001', '6900000001', '0030 690-0000001']) expect(phoneMatches(q, kept), `${q} in ${kept}`).toBe(true);
  for (const q of ['', '69', 'Μαρία', 'Room 690', '6900000002', '+30691']) expect(phoneMatches(q, '+30 690 0000001'), q).toBe(false);
  expect(phoneMatches('6900000001', '')).toBe(false);
});
test('a repeating task comes round again', () => {
  expect(nextDue('2026-12-14', 'week', '2026-12-14')).toBe('2026-12-21');
  expect(nextDue('2026-12-21', 'week', '2026-12-14')).toBe('2026-12-28'); // done early
  expect(nextDue('2026-11-02', 'week', '2026-12-14')).toBe('2026-12-21'); // done late: no heap, still a Monday
  expect(nextDue('2026-12-01', 'day', '2026-12-14')).toBe('2026-12-15');
  expect(nextDue('2026-12-18', 'workday', '2026-12-18')).toBe('2026-12-21');
  expect(nextDue('2026-12-14', 'fortnight', '2026-12-14')).toBe('2026-12-28');
  expect(nextDue('2026-11-30', 'quarter', '2026-11-30')).toBe('2027-02-28');
  expect(nextDue('2026-08-31', 'halfyear', '2026-08-31')).toBe('2027-02-28');
  expect(nextDue('2027-02-28', 'halfyear', '2027-02-28', 31)).toBe('2027-08-31');
  expect(nextDue('2028-02-29', 'year', '2028-02-29')).toBe('2029-02-28');
});
test('the 31st survives a short month, and two ticks make one next task', () => {
  const task = { id: 'a', title: 'Rent', due: '2027-01-31', contactId: null, assigneeId: 'u', done: false, doneOn: null, repeat: 'month' } as Task;
  const feb = following(task, '2027-01-31')!;
  expect(feb).toMatchObject({ title: 'Rent', due: '2027-02-28', repeatDay: 31, done: false, assigneeId: 'u' });
  expect(following({ ...feb, id: 'a_r1' } as Task, '2027-02-28')!.due).toBe('2027-03-31');
  expect(following({ ...task, repeat: null }, '2027-01-31')).toBeNull();
  expect([nextId('a'), nextId('a_r1'), nextId('demo-t5_r9')]).toEqual(['a_r1', 'a_r2', 'demo-t5_r10']);
});
test('a counted repeat stops after its last time', () => {
  let task = { id: 'a', title: 'Visit', due: '2026-12-14', contactId: null, assigneeId: null, done: false, doneOn: null, repeat: 'week', repeatLeft: 3 } as Task;
  const dates = [task.due];
  for (let next = following(task, task.due); next; next = following(task, task.due)) { task = { ...task, ...next }; dates.push(task.due); }
  expect(dates).toEqual(['2026-12-14', '2026-12-21', '2026-12-28']);
  expect(following({ ...task, repeatLeft: null }, task.due)!.repeatLeft).toBeNull();
});
