'use client';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { addDays, addMonths, dayName, fromTyped, fullDate, isYmd, mondayOf, monthYear, today, typedDate } from '@/lib/dates';
import { t } from '@/lib/i18n';

const WIDTH = 296, HEIGHT = 372; // of the calendar, near enough to choose a side for it

/** A date, typed or picked. The browser's own field follows the language of the browser, not of the app.
    Like that one, it gives '' for as long as what is typed is not a date. */
export function DateField({ label, value, onChange, required = false, bare = false }: {
  label: string; value: string; onChange: (date: string) => void; required?: boolean;
  /** Without a visible label */ bare?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // What is being typed shows only while it stands for the value: a date set from elsewhere replaces it.
  const text = draft !== null && fromTyped(draft) === value ? draft : typedDate(value);
  const wrong = text.trim() !== '' && !fromTyped(text);

  useEffect(() => { input.current?.setCustomValidity(wrong ? t('Enter the date as day/month/year, such as 31/12/2026.') : ''); });
  useEffect(() => { // it is placed on the screen, so it cannot follow a page that moves
    if (!open) return;
    const close = () => pop.current?.hidePopover();
    const moved = (e: Event) => { if (!(e.target instanceof Node && pop.current?.contains(e.target))) close(); };
    addEventListener('scroll', moved, true);
    addEventListener('resize', close);
    return () => { removeEventListener('scroll', moved, true); removeEventListener('resize', close); };
  }, [open]);

  const place = () => {
    const r = input.current!.getBoundingClientRect();
    const below = r.bottom + 4 + HEIGHT <= innerHeight || r.top < innerHeight - r.bottom;
    const top = below ? r.bottom + 4 : r.top - 4 - HEIGHT;
    pop.current!.style.left = `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - WIDTH - 8))}px`;
    pop.current!.style.top = `${Math.max(8, Math.min(top, innerHeight - HEIGHT - 8))}px`;
  };
  const left = () => {
    if (draft === null) return;
    const date = fromTyped(draft, true);
    if (date && date !== value) onChange(date);
    if (date || !draft.trim()) setDraft(null);
  };
  const pick = (date: string) => { setDraft(null); onChange(date); pop.current?.hidePopover(); };

  return (
    <div className={bare ? undefined : 'field'}>
      {!bare && <label htmlFor={id}>{label}</label>}
      <div className="datebox">
        <input ref={input} id={id} aria-label={bare ? label : undefined} inputMode="numeric" autoComplete="off" maxLength={10} placeholder={t('dd/mm/yyyy')}
          required={required} aria-invalid={wrong || undefined} value={text}
          onChange={e => { setDraft(e.target.value); onChange(fromTyped(e.target.value)); }} onBlur={left} />
        <button type="button" className="icon" aria-label={t('Choose a date')} popoverTarget={`${id}pop`}><CalendarDays size={16} /></button>
      </div>
      <div ref={pop} id={`${id}pop`} className="datepop" popover="auto" role="dialog" aria-label={label}
        onBeforeToggle={e => { if (e.newState === 'open') place(); }} onToggle={e => setOpen(e.newState === 'open')}>
        {open && <Month value={value} onPick={pick} clear={!required} />}
      </div>
    </div>
  );
}

function Month({ value, onPick, clear }: { value: string; onPick: (date: string) => void; clear: boolean }) {
  const [at, setAt] = useState(isYmd(value) ? value : today()); // the day the arrow keys are on
  const days = useRef<HTMLDivElement>(null);
  const follow = useRef(true); // the focus goes along with the keys, not with the month buttons
  useEffect(() => {
    if (follow.current) days.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    follow.current = false;
  }, [at]);

  const first = mondayOf(`${at.slice(0, 8)}01`);
  const weeks = [0, 1, 2, 3, 4, 5].map(w => [0, 1, 2, 3, 4, 5, 6].map(d => addDays(first, w * 7 + d)));
  const onKey = (e: KeyboardEvent) => {
    const monday = mondayOf(at);
    const to = {
      ArrowLeft: () => addDays(at, -1), ArrowRight: () => addDays(at, 1), ArrowUp: () => addDays(at, -7), ArrowDown: () => addDays(at, 7),
      Home: () => monday, End: () => addDays(monday, 6),
      PageUp: () => addMonths(at, e.shiftKey ? -12 : -1), PageDown: () => addMonths(at, e.shiftKey ? 12 : 1),
    }[e.key];
    if (!to) return;
    e.preventDefault();
    follow.current = true;
    setAt(to());
  };
  return <>
    <header>
      <button type="button" className="icon" aria-label={t('Previous month')} onClick={() => setAt(addMonths(at, -1))}><ChevronLeft size={18} /></button>
      <strong aria-live="polite">{monthYear(at)}</strong>
      <button type="button" className="icon" aria-label={t('Next month')} onClick={() => setAt(addMonths(at, 1))}><ChevronRight size={18} /></button>
    </header>
    <div className="dategrid" role="grid" aria-label={monthYear(at)} ref={days} onKeyDown={onKey}>
      <div role="row">{weeks[0].map(d => <span role="columnheader" key={d}>{dayName(d)}</span>)}</div>
      {weeks.map(week => (
        <div role="row" key={week[0]}>{week.map(d => (
          <div role="gridcell" key={d} aria-selected={d === value}>
            <button type="button" tabIndex={d === at ? 0 : -1} aria-label={fullDate(d)} aria-current={d === today() ? 'date' : undefined}
              className={d.slice(0, 7) === at.slice(0, 7) ? '' : 'other'} onClick={() => onPick(d)}>{Number(d.slice(8))}</button>
          </div>
        ))}</div>
      ))}
    </div>
    <footer>
      <button type="button" className="link" onClick={() => onPick(today())}>{t('Today')}</button>
      {clear && value && <button type="button" className="link" onClick={() => onPick('')}>{t('Clear')}</button>}
    </footer>
  </>;
}
