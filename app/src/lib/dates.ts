import { lang, locale, t } from './i18n';

const DAYS = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  el: ['Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ', 'Κυρ'],
};
const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  el: ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαΐ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'],
};
export const monthName = (index: number) => MONTHS[lang()][index];

const two = (n: number) => String(n).padStart(2, '0');

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
export const today = () => ymd(new Date());

export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function isYmd(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parseYmd(s)) === s;
}
export function addDays(date: string, n: number): string {
  const d = parseYmd(date);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
/** The same day of another month, or its last one where that month is shorter. */
export function addMonths(date: string, n: number): string {
  const d = parseYmd(date);
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  return ymd(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate())));
}
/** A date as people type it, 31/12/2026, and back. Not a date, or not yet: ''. */
export const typedDate = (date: string) => (isYmd(date) ? date.split('-').reverse().join('/') : '');
export function fromTyped(text: string, shortYear = false): string {
  const s = text.trim();
  const m = /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4}|\d{2})$/.exec(s) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(s);
  // "26" may be the start of "2610": only once the typing is over does it stand for 2026.
  if (!m || (m[3].length === 2 && !shortYear)) return '';
  const date = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isYmd(date) ? date : '';
}
/** Whole days from one date to another. Counted in UTC, so a clock change never loses one. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}
export function mondayOf(date: string): string {
  return addDays(date, -((parseYmd(date).getDay() + 6) % 7));
}
export const dayName = (date: string) => DAYS[lang()][(parseYmd(date).getDay() + 6) % 7];

export function dayMonth(date: string): string {
  const d = parseYmd(date);
  return `${d.getDate()} ${monthName(d.getMonth())}`;
}
export const longDate = (date: string) => `${dayMonth(date)} ${date.slice(0, 4)}`;

export const monthYear = (date: string) => parseYmd(date).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
export const fullDate = (date: string) => parseYmd(date).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function hhmm(min: number): string {
  return `${two(Math.floor(min / 60))}:${two(min % 60)}`;
}
export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
/** "today", "tomorrow", "3 days ago", "in 5 days", then the plain date. */
export function relative(date: string, from = today()): string {
  const n = daysBetween(from, date);
  if (n === 0) return t('today');
  if (n === 1) return t('tomorrow');
  if (n === -1) return t('yesterday');
  if (n < 0 && n >= -60) return t('{n} days ago', { n: -n });
  if (n > 0 && n <= 14) return t('in {n} days', { n });
  return longDate(date);
}
