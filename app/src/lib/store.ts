'use client';
import { useSyncExternalStore } from 'react';
import {
  collection, doc, getDocFromCache, getDocsFromCache, onSnapshot, query, serverTimestamp, Timestamp, where, writeBatch,
  type DocumentData, type DocumentSnapshot,
} from 'firebase/firestore';
import { t } from './i18n';
import { db } from './firebase';
import { toast } from '@/components/ui';
import type { CollectionName, Collections } from './types';

/*
 * The free plan's scarce thing is reads: 50,000 a day for every business together.
 * So each device keeps a full copy of its business's records in Firestore's own
 * offline cache and asks the server only for what changed since last time
 * (updatedAt > mark). A record is paid for once per device and once per change,
 * and search, filters, totals and the calendar all run on the copy, offline too.
 *
 * Two rules keep the copy honest:
 *  - every write stamps updatedAt (the security rules insist on it);
 *  - nothing is deleted outright: a tombstone replaces it, so other devices hear of it.
 */

interface State<T> { list: T[]; byId: Map<string, T>; ready: boolean }
const EMPTY: State<never> = { list: [], byId: new Map<string, never>(), ready: false };
const OVERLAP_S = 300; // re-read five minutes, in case a write was stamped just before the mark and landed after

class Synced<K extends CollectionName> {
  private docs = new Map<string, Collections[K]>(); // tombstones included
  private state: State<Collections[K]> = EMPTY;
  private listeners = new Set<() => void>();
  private unsubscribe: (() => void) | null = null;
  private stopped = false;
  private seen = 0; // the latest stamp the server has given, in seconds

  constructor(private orgId: string, private name: K) {}

  private get markKey() { return `easycust:mark:${this.orgId}:${this.name}`; }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    if (!this.unsubscribe) void this.start();
    return () => { this.listeners.delete(fn); }; // keeps listening: the next page wants the same records
  };
  snapshot = () => this.state;

  private async start() {
    this.unsubscribe = () => undefined; // only once
    const ref = collection(db, 'orgs', this.orgId, this.name);
    let since = new Timestamp(0, 0);
    const mark = readMark(this.markKey);
    const cached = await getDocsFromCache(ref).catch(() => null);
    if (this.stopped) return;
    cached?.forEach(d => this.put(d));
    // Fewer records than were there: the browser threw some away. Ask for all of them again rather than show a gap.
    if (mark && cached && cached.size >= mark.count) {
      since = new Timestamp(Math.max(0, mark.s - OVERLAP_S), 0);
      this.emit();
    }
    this.unsubscribe = onSnapshot(query(ref, where('updatedAt', '>', since)), { includeMetadataChanges: true }, snap => {
      const changes = snap.docChanges();
      for (const c of changes) {
        if (c.type === 'removed') void this.recheck(c.doc.id);
        else this.put(c.doc);
      }
      if (changes.length || !this.state.ready) this.emit();
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) this.saveMark();
    }, e => {
      this.emit();
      if (e.code === 'resource-exhausted') toast(t('The free daily limit is used up. Saved records still show; new changes wait until it resets.'), 'bad');
      else if (e.code !== 'permission-denied') toast(t('Lost touch with the server. Reload the page to reconnect.'), 'bad');
    });
  }
  /** Left the query: usually a change the server refused, rolled back to an older stamp. The cache knows which. */
  async recheck(id: string) {
    const d = await getDocFromCache(doc(db, 'orgs', this.orgId, this.name, id)).catch(() => null);
    if (d?.exists()) this.put(d);
    else this.docs.delete(id);
    this.emit();
  }
  /**
   * Shows a change made here at once. The listener cannot: until the server stamps a write it has
   * no updatedAt to compare, so it is in no "changed since" query, and offline that is for hours.
   */
  apply(id: string, change: object | null, whole: boolean) {
    if (!this.unsubscribe) return; // not read yet: the cache will have it
    const old = whole ? undefined : this.docs.get(id);
    const now = Timestamp.now();
    this.docs.set(id, (change ? { createdAt: now, ...old, ...change, updatedAt: now, id } : { deleted: true, updatedAt: now, id }) as Collections[K]);
    this.emit();
  }
  private put(d: DocumentSnapshot) {
    // Only the server's own stamps move the mark: this device's clock may run fast, and would skip what others wrote.
    if (!d.metadata.hasPendingWrites) this.seen = Math.max(this.seen, d.data()?.updatedAt?.seconds ?? 0);
    this.docs.set(d.id, { ...d.data({ serverTimestamps: 'estimate' }), id: d.id } as Collections[K]);
  }
  private emit() {
    const list = [...this.docs.values()].filter(d => !d.deleted);
    this.state = { list, byId: new Map(list.map(d => [d.id, d])), ready: true };
    this.listeners.forEach(fn => fn());
  }
  private saveMark() {
    try { localStorage.setItem(this.markKey, JSON.stringify({ s: this.seen, count: this.docs.size })); } catch { /* storage off: read in full next time */ }
  }
  stop() { this.stopped = true; this.unsubscribe?.(); }
}

function readMark(key: string): { s: number; count: number } | null {
  try {
    const m = JSON.parse(localStorage.getItem(key) ?? 'null');
    return typeof m?.s === 'number' && typeof m?.count === 'number' ? m : null;
  } catch { return null; }
}

let orgId = '';
let stores: { [K in CollectionName]?: Synced<K> } = {};

/** Points the store at a business. Called by the session before any page draws. */
export function openOrg(id: string): void {
  if (id === orgId) return;
  for (const s of Object.values(stores)) s.stop();
  stores = {};
  orgId = id;
}
export function forgetMarks(): void {
  try { Object.keys(localStorage).filter(k => k.startsWith('easycust:mark:')).forEach(k => localStorage.removeItem(k)); } catch { /* nothing kept */ }
}
function storeOf<K extends CollectionName>(name: K): Synced<K> {
  return ((stores as Record<string, unknown>)[name] ??= new Synced(orgId, name)) as Synced<K>;
}
/** For a record written by a transaction, which never passes through the cache. */
export const applyRecord = <K extends CollectionName>(name: K, id: string, data: object) => storeOf(name).apply(id, data, true);
/** A record as this device has it now, for code outside a component. */
export const peek = <K extends CollectionName>(name: K, id: string): Collections[K] | undefined => storeOf(name).snapshot().byId.get(id);
const noop = () => () => undefined;

export function useRecords<K extends CollectionName>(name: K): State<Collections[K]> {
  const s = orgId ? storeOf(name) : null;
  return useSyncExternalStore(s?.subscribe ?? noop, s?.snapshot ?? (() => EMPTY), () => EMPTY);
}

// ── Writing ──────────────────────────────────────────────────────────────
// Nothing here waits for the server: the cache changes at once, and Firestore
// sends it when it can. A refusal comes back later, as a message.

type Fields<K extends CollectionName> = Partial<Omit<Collections[K], 'id' | 'createdAt' | 'updatedAt' | 'deleted'>>;

export function report(p: Promise<unknown>): void {
  p.catch((e: { code?: string }) => toast(
    e.code === 'permission-denied' ? t('That change was not allowed, so it has been undone.')
      : e.code === 'resource-exhausted' ? t('The free daily limit is used up. Try again after it resets.')
        : t('That change could not be saved.'), 'bad'));
}
export const newId = () => doc(collection(db, 'x')).id;
export const orgCollection = (name: string) => collection(db, 'orgs', orgId, name);
export const orgDoc = (...path: string[]) => doc(db, 'orgs', orgId, ...path);

/** Several changes that stand or fall together. */
export class Changes {
  private batch = writeBatch(db);
  private touched: { name: CollectionName; id: string; change: object | null; whole: boolean }[] = [];
  size = 0;
  create<K extends CollectionName>(name: K, data: Omit<Collections[K], 'id' | 'createdAt' | 'updatedAt' | 'deleted'>, id = newId()): string {
    this.batch.set(orgDoc(name, id), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } as DocumentData);
    this.touched.push({ name, id, change: data, whole: true });
    this.size++;
    return id;
  }
  /** `sent` goes to the server in place of `data`, for arrayUnion and the like: `data` is how the record looks here afterwards. */
  update<K extends CollectionName>(name: K, id: string, data: Fields<K>, sent: DocumentData = data): this {
    this.batch.update(orgDoc(name, id), { ...sent, updatedAt: serverTimestamp() } as DocumentData);
    this.touched.push({ name, id, change: data, whole: false });
    this.size++;
    return this;
  }
  /** Leaves a tombstone with nothing of the record in it. */
  remove(name: CollectionName, id: string): this {
    this.batch.set(orgDoc(name, id), { deleted: true, updatedAt: serverTimestamp() });
    this.touched.push({ name, id, change: null, whole: true });
    this.size++;
    return this;
  }
  set(path: string[], data: DocumentData): this { this.batch.set(orgDoc(...path), data); this.size++; return this; }
  erase(path: string[]): this { this.batch.delete(orgDoc(...path)); this.size++; return this; }
  commit(): Promise<void> {
    const sent = this.batch.commit();
    for (const t of this.touched) storeOf(t.name).apply(t.id, t.change, t.whole);
    sent.catch(() => { for (const t of this.touched) void storeOf(t.name).recheck(t.id); }); // refused: back to what it was
    return sent;
  }
  save(): void { report(this.commit()); }
}
export function create<K extends CollectionName>(name: K, data: Omit<Collections[K], 'id' | 'createdAt' | 'updatedAt' | 'deleted'>): string {
  const c = new Changes();
  const id = c.create(name, data);
  c.save();
  return id;
}
export const update = <K extends CollectionName>(name: K, id: string, data: Fields<K>) => new Changes().update(name, id, data).save();
export const remove = (name: CollectionName, id: string) => new Changes().remove(name, id).save();
