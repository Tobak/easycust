import type { Contact } from './types';

/** For comparing: no case, no accents, so "Μαρια" finds "Μαρία". */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export const digits = (s: string) => s.replace(/\D/g, '');
export const matches = (query: string, ...fields: (string | undefined | null)[]) => {
  const all = plain(fields.filter(Boolean).join(' '));
  return plain(query).split(/\s+/).every(word => all.includes(word));
};

/** Finds a number however either side is written: spaces, dashes, and +30 or 0030 that only one of them has. */
export function phoneMatches(query: string, phone: string): boolean {
  const typed = digits(query);
  const kept = digits(phone);
  if (typed.length < (/\p{L}/u.test(query) ? 4 : 3)) return false; // "Room 104" is hardly a phone
  const abroad = /^\s*(\+|00)/.test(query);
  const asked = typed.replace(/^00/, '');
  return kept.includes(typed) || (asked.length >= 3 && kept.includes(asked)) || (kept.length >= 7 && asked.endsWith(kept))
    || (abroad && asked.startsWith('30') && asked.length >= 5 && kept.startsWith(asked.slice(2)));
}

/** Contacts that look like the same person: same email, or the same last nine digits of a phone. */
export function duplicatesOf(c: { id?: string; email: string; phone: string }, all: Contact[]): Contact[] {
  const email = plain(c.email);
  const phone = digits(c.phone).slice(-9);
  return all.filter(o => o.id !== c.id
    && ((email !== '' && plain(o.email) === email) || (phone.length >= 7 && digits(o.phone).slice(-9) === phone)));
}

export const fill = (template: string, name: string, business: string) =>
  template.replaceAll('{name}', name.split(' ')[0]).replaceAll('{business}', business);

/** Only a web address may become a link: never javascript: or data:. */
export function safeUrl(s: string): string | null {
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}
export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const mailto = (email: string, subject = '', body = '') =>
  `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
/** "?&body=" is the one form that both iPhone and Android understand. */
export const sms = (phone: string, text = '') =>
  `sms:${phone.replace(/[^\d+]/g, '')}${text ? `?&body=${encodeURIComponent(text)}` : ''}`;
/** Calls and SMS are only offered on a phone or tablet: a computer has no app for them. */
export const onMobile = () => matchMedia('(pointer: coarse)').matches;
export const canWrite = (c: Contact) => !!c.email || (!!c.phone && onMobile());
