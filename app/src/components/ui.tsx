'use client';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { t } from '@/lib/i18n';

// ── Messages ─────────────────────────────────────────────────────────────
interface Toast { id: number; text: string; kind: 'ok' | 'bad'; action?: { label: string; run: () => void } }
let toasts: Toast[] = [];
let nextId = 1;
const heard = new Set<() => void>();
const set = (t: Toast[]) => { toasts = t; heard.forEach(f => f()); };
const NONE: Toast[] = [];

export function toast(text: string, kind: 'ok' | 'bad' = 'ok', action?: Toast['action']): void {
  if (toasts.some(t => t.text === text && !action)) return; // six collections failing say it once
  const id = nextId++;
  set([...toasts.filter(t => t.kind === 'bad' || t.action).slice(-2), { id, text, kind, action }]);
  setTimeout(() => drop(id), action || kind === 'bad' ? 8000 : 4000);
}
const drop = (id: number) => set(toasts.filter(t => t.id !== id));

export function Toasts() {
  const list = useSyncExternalStore(f => { heard.add(f); return () => { heard.delete(f); }; }, () => toasts, () => NONE);
  const box = useRef<HTMLDivElement>(null);
  // In the top layer, so a message still shows over an open dialog.
  useEffect(() => {
    const el = box.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (list.length) el.showPopover();
  }, [list]);
  return (
    <div className="toasts" ref={box} popover="manual" role="status" aria-live="polite">
      {list.map(t => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span>{t.text}</span>
          {t.action && <button type="button" onClick={() => { t.action!.run(); drop(t.id); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}

// ── Dialogs ──────────────────────────────────────────────────────────────
export function Modal({ title, onClose, onSubmit, children, footer }: {
  title: string; onClose: () => void; onSubmit?: () => void; children?: ReactNode; footer: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const inside = <>
    <header><h2 id={id}>{title}</h2><button type="button" className="icon" aria-label={t('Close')} onClick={onClose}><X size={18} /></button></header>
    <div className="stack">{children}</div>
    <footer>{footer}</footer>
  </>;
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog ref={ref} className="modal" aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose(); }}>
      {onSubmit ? <form className="inside" onSubmit={e => { e.preventDefault(); e.stopPropagation(); onSubmit(); }}>{inside}</form>
        : <div className="inside">{inside}</div>}
    </dialog>
  );
}

interface Question { title: string; text?: string; yes: string; danger?: boolean; answer: (ok: boolean) => void }
let ask: ((q: Question | null) => void) | null = null;
/** A question in the app's own dialog. */
export const confirm = (q: Omit<Question, 'answer'>) =>
  new Promise<boolean>(answer => { if (ask) ask({ ...q, answer }); else answer(false); });

export function ConfirmHost() {
  const [q, setQ] = useState<Question | null>(null);
  useEffect(() => { ask = setQ; return () => { ask = null; }; }, []);
  if (!q) return null;
  const done = (ok: boolean) => { setQ(null); q.answer(ok); };
  return (
    <Modal title={q.title} onClose={() => done(false)} onSubmit={() => done(true)} footer={<>
      <button type="button" className="btn" onClick={() => done(false)}>{t('Cancel')}</button>
      <button className={`btn ${q.danger ? 'danger' : 'primary'}`}>{q.yes}</button></>}>
      {q.text ? <p>{q.text}</p> : null}
    </Modal>
  );
}

// ── Small things ─────────────────────────────────────────────────────────
export const Field = ({ label, children }: { label: string; children: ReactNode }) =>
  <label className="field"><span>{label}</span>{children}</label>;

/** Form state: f holds the values, bind('name') wires an input to one. */
export function useForm<T extends object>(start: T | (() => T)) {
  const [f, setF] = useState<T>(start);
  const put = (more: Partial<T>) => setF(old => ({ ...old, ...more }));
  const bind = (key: keyof T) => ({
    value: (f[key] ?? '') as string | number,
    onChange: (e: { target: { value: string } }) => put({ [key]: e.target.value } as Partial<T>),
  });
  return { f, put, bind };
}
export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="panel"><header><h2>{title}</h2>{action}</header>{children}</section>;
}
/** Draws a long list a page at a time; a new filter starts it over. */
export function useMore(total: number, reset: string, step = 50) {
  const [shown, setShown] = useState({ n: step, reset });
  const n = shown.reset === reset ? shown.n : step;
  return {
    n,
    more: total > n
      ? <div className="body"><button type="button" className="btn" onClick={() => setShown({ n: n + step, reset })}>{t('Show more ({n} left)', { n: total - n })}</button></div>
      : null,
  };
}
/** A list that grows on request, so that a long one does not push the rest of the page away. */
export function LongList<T>({ items, step = 20, reset = '', className = 'list', children }: { items: T[]; step?: number; reset?: string; className?: string; children: (item: T) => ReactNode }) {
  const { n, more } = useMore(items.length, reset, step);
  return <><ul className={className}>{items.slice(0, n).map(x => children(x))}</ul>{more}</>;
}
