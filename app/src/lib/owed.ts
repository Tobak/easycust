import { plain } from './text';
import type { Contact, Sale } from './types';

export interface Ower {
  key: string;
  contact?: Contact;
  name: string;
  invoices: Sale[]; // the one due first comes first
  total: number;
  overdue: number;
  since: string | null; // the earliest due date
}
const add = (list: Sale[]) => list.reduce((cents, s) => cents + Math.round(s.total * 100), 0) / 100;
const FAR = '9999'; // no due date: after all that have one

/** Everybody with an unpaid invoice, the most overdue money first. Once a contact is deleted, the name on the invoice stands in. */
export function owers(sales: Sale[], contacts: Map<string, Contact>, day: string): Ower[] {
  const groups = new Map<string, Sale[]>();
  for (const s of sales) {
    if (s.kind !== 'invoice' || s.status !== 'unpaid') continue;
    const key = s.contactId && contacts.has(s.contactId) ? `id:${s.contactId}` : `name:${plain(s.billTo.split('\n')[0])}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups].map(([key, list]) => {
    const invoices = list.sort((a, b) => (a.due || FAR).localeCompare(b.due || FAR) || a.number.localeCompare(b.number, undefined, { numeric: true }));
    const contact = key.startsWith('id:') ? contacts.get(key.slice(3)) : undefined;
    return {
      key, contact, name: contact?.name ?? invoices[0].billTo.split('\n')[0], invoices,
      total: add(invoices), overdue: add(invoices.filter(s => s.due && s.due < day)), since: invoices[0].due || null,
    };
  }).filter(o => o.total > 0).sort((a, b) => b.overdue - a.overdue || b.total - a.total || a.name.localeCompare(b.name));
}
