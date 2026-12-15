import { useSyncExternalStore } from 'react';
import { el } from './el';

/* The English text is the key. `Key` only admits what el.ts translates, so a
   sentence added to the app without its Greek does not compile. */
export type Key = keyof typeof el;
export type Lang = 'el' | 'en';

const SAVED = 'easycust:lang';
let current: Lang = 'el'; // also what the pages are built in, so the first paint always agrees with them
const heard = new Set<() => void>();

export const lang = () => current;
export const locale = () => (current === 'el' ? 'el-GR' : 'en-GB');

function use(next: Lang) {
  document.documentElement.lang = next;
  if (next === current) return;
  current = next;
  heard.forEach(f => f());
}
export function setLang(next: Lang): void {
  try { localStorage.setItem(SAVED, next); } catch { /* blocked inside another site: it lasts until the page closes */ }
  use(next);
}
/** Takes up the language chosen before on this device, and follows a change made in another tab. */
export function followSaved(): () => void {
  const read = () => { try { use(localStorage.getItem(SAVED) === 'en' ? 'en' : 'el'); } catch { /* blocked */ } };
  const changed = (e: StorageEvent) => { if (e.key === SAVED) read(); };
  read();
  addEventListener('storage', changed);
  return () => removeEventListener('storage', changed);
}
/** Every page calls this, so that it is drawn again when the language changes. What is being typed stays. */
export const useLang = (): Lang =>
  useSyncExternalStore(f => { heard.add(f); return () => { heard.delete(f); }; }, lang, () => 'el');

export function t(key: Key, put: Record<string, string | number> = {}): string {
  const s: string = current === 'el' ? el[key] : key;
  // In one pass, so that a customer called "{n}" is left alone.
  return s.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(put, name) ? String(put[name]) : whole));
}
export const tn = (n: number, one: Key, many: Key, put: Record<string, string | number> = {}) => t(n === 1 ? one : many, { n, ...put });
/** For a word kept in the data, such as where a customer came from: translated if it is one of ours. */
export const say = (word: string) => (Object.hasOwn(el, word) ? t(word as Key) : word);
