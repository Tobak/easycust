'use client';
import { ChevronLeft, ChevronRight, Download, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointer } from 'react';
import { DateField } from '@/components/date';
import { AppointmentDialog, MessageDialog, STATUS, TaskDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { confirm, toast } from '@/components/ui';
import { clashes, hoursFor, layoutDay, SLOT, STEP } from '@/lib/calendar';
import { download } from '@/lib/csv';
import { addDays, dayMonth, dayName, hhmm, isYmd, longDate, mondayOf, today } from '@/lib/dates';
import { timeSpan, toIcs } from '@/lib/ics';
import { useQuery } from '@/lib/query';
import { remove, update, useRecords } from '@/lib/store';
import { canWrite } from '@/lib/text';
import type { Appointment, AppointmentStatus, Task } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

/* The grid, its drag and its manners follow VetPal's calendar: a card is carried
   with the pointer; held at the left or right edge, the calendar pulls back and
   turns the week; near the top or foot of the screen, the page scrolls. */
const EDGE_PX = 24;
const EDGE_WAIT_MS = 500; // a card flicked past the edge turns nothing
const EDGE_STEP_MS = 1000;
const SCROLL_BAND = 90;
const SCROLL_MAX = 14;

const TASKS_WEEK = 4; // above the hours, for each day; more would push the hours off the screen
const TASKS_DAY = 10;

interface Drag { id: string; date: string; start: number; length: number; mode: 'move' | 'resize' }
interface Held { a: Appointment; mode: 'move' | 'resize'; x: number; y: number; started: boolean; grab: number; pointer: number }

const dayAt = (x: number, y: number) => document.elementsFromPoint(x, y).find(el => el.classList.contains('cal-day')) as HTMLElement | undefined;

export default function Calendar() {
  useLang();
  const { org, me, members, canEdit } = useSession();
  const { list } = useRecords('appointments');
  const tasks = useRecords('tasks').list;
  const [blank, setBlank] = useState<string | null>(null); // the day shown when its date was being typed over
  const contacts = useRecords('contacts').byId;
  const { get, go } = useQuery();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<{ appointment?: Appointment; start?: Partial<Appointment> } | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [allTasksOn, setAllTasksOn] = useState(''); // the day whose tasks are all shown
  const [writing, setWriting] = useState<Appointment | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [zoom, setZoom] = useState<string | null>(null); // the point it is pulled back around
  const [now, setNow] = useState(() => new Date());

  const view = get('view') || (matchMedia('(max-width: 767px)').matches ? 'day' : 'week');
  const days = view === 'day' ? 1 : 7;
  const picked = isYmd(get('on')) ? get('on') : today();
  const from = days === 1 ? picked : mondayOf(picked);
  const to = addDays(from, days - 1);
  const staff = get('with');
  const found = get('at');

  const inView = list.filter(a => a.date >= from && a.date <= to && (!staff || a.staffId === staff));
  const { first, last } = hoursFor(inView, org.openHour, org.closeHour);
  const total = (last - first) * 60;
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const slots = Array.from({ length: total / SLOT }, (_, i) => first * 60 + i * SLOT);
  const todo = tasks.filter(t => !t.done && t.due >= from && t.due <= to && (!staff || t.assigneeId === staff));
  const name = (a: Appointment) => (a.contactId ? contacts.get(a.contactId)?.name ?? 'Deleted contact' : '');

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const ready = inView.some(a => a.id === found);
  useEffect(() => {
    if (ready) document.querySelector(`[data-at="${CSS.escape(found)}"]`)?.scrollIntoView({ block: 'center' });
  }, [found, ready]);

  // ── Carrying a card ────────────────────────────────────────────────────
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const held = useRef<Held | null>(null);
  const at = useRef({ x: 0, y: 0 });
  const ghost = useRef<Drag | null>(null);
  const edge = useRef<{ dir: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const frame = useRef(0);
  const dragged = useRef(false); // swallows the click that ends a drag
  const unlisten = useRef<(() => void) | null>(null);
  // Listeners live for the whole drag, across weeks, so they read what is drawn now from here.
  const drawn = useRef({ first, last, from, days });
  useEffect(() => { drawn.current = { first, last, from, days }; });

  const show = (d: Drag | null) => { ghost.current = d; setDrag(d); };
  const minuteAt = (day: HTMLElement, y: number) => {
    const r = day.getBoundingClientRect();
    const d = drawn.current;
    return d.first * 60 + ((y - r.top) / r.height) * (d.last - d.first) * 60;
  };
  const leaveEdge = () => { if (edge.current) clearTimeout(edge.current.timer); edge.current = null; };

  const turn = (dir: number) => {
    const step = drawn.current.days * dir;
    go({ on: addDays(drawn.current.from, step), at: null });
    if (ghost.current) show({ ...ghost.current, date: addDays(ghost.current.date, step) });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      grid.current?.animate([{ transform: `translateX(${dir * 9}%)`, opacity: 0.15 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.33,.9,.35,1)' });
    }
  };
  const atEdge = (x: number, y: number) => {
    const box = scroller.current?.getBoundingClientRect();
    const cols = document.querySelectorAll('.cal-day');
    if (!box || !cols.length) return;
    const right = Math.min(cols[cols.length - 1].getBoundingClientRect().right, box.right - EDGE_PX);
    const dir = x >= right ? 1 : x <= cols[0].getBoundingClientRect().left ? -1 : 0;
    if (!dir) return leaveEdge();
    setZoom(z => z ?? `${x - box.left}px ${y - box.top}px`);
    if (edge.current?.dir === dir) return;
    leaveEdge();
    const step = () => { turn(dir); edge.current = { dir, timer: setTimeout(step, EDGE_STEP_MS) }; };
    edge.current = { dir, timer: setTimeout(step, EDGE_WAIT_MS) };
  };
  const speed = () => {
    const y = at.current.y;
    if (!held.current?.started) return 0;
    const into = y < SCROLL_BAND ? (y - SCROLL_BAND) / SCROLL_BAND : y > innerHeight - SCROLL_BAND ? (y - innerHeight + SCROLL_BAND) / SCROLL_BAND : 0;
    const page = document.documentElement;
    const room = into < 0 ? page.scrollTop : page.scrollHeight - page.clientHeight - page.scrollTop;
    return into && room > 1 ? Math.max(-1, Math.min(1, into)) * SCROLL_MAX : 0;
  };
  const follow = () => {
    if (frame.current || !speed()) return;
    const tick = () => {
      const s = speed();
      if (!s) { frame.current = 0; return; }
      scrollBy(0, s);
      place();
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  const place = () => {
    const h = held.current;
    if (!h?.started) return;
    const { x, y } = at.current;
    const [open, close] = [drawn.current.first * 60, drawn.current.last * 60];
    follow();
    if (h.mode === 'resize') {
      const own = document.querySelector<HTMLElement>(`.cal-day[data-date="${h.a.date}"]`);
      if (!own) return;
      const end = Math.min(Math.max(Math.round(minuteAt(own, y) / STEP) * STEP, h.a.start + STEP), close);
      return show({ id: h.a.id, date: h.a.date, start: h.a.start, length: end - h.a.start, mode: 'resize' });
    }
    atEdge(x, y);
    const day = dayAt(x, y);
    if (!day) return;
    const length = h.a.end - h.a.start;
    const raw = Math.round((minuteAt(day, y) - h.grab) / STEP) * STEP;
    show({ id: h.a.id, date: day.dataset.date!, start: Math.min(Math.max(raw, open), Math.max(open, close - length)), length, mode: 'move' });
  };
  const stop = () => {
    unlisten.current?.();
    unlisten.current = null;
    held.current = null;
    leaveEdge();
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    show(null);
    setZoom(null);
  };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps

  const grab = (e: ReactPointer, a: Appointment, mode: 'move' | 'resize') => {
    if (e.button !== 0 || a.status !== 'scheduled' || !canEdit || held.current) return;
    e.stopPropagation();
    held.current = { a, mode, x: e.clientX, y: e.clientY, started: false, grab: 0, pointer: e.pointerId };
    const move = (ev: PointerEvent) => {
      const h = held.current;
      if (!h || ev.pointerId !== h.pointer) return;
      if (!h.started) {
        if (Math.hypot(ev.clientX - h.x, ev.clientY - h.y) < (mode === 'resize' ? 3 : 6)) return; // still a click
        h.started = true;
        const day = dayAt(h.x, h.y);
        h.grab = day ? minuteAt(day, h.y) - a.start : 0; // it stays where it was taken hold of
        scroller.current?.setPointerCapture(h.pointer); // the card itself goes when the week turns
      }
      ev.preventDefault();
      at.current = { x: ev.clientX, y: ev.clientY };
      place();
    };
    const up = () => {
      const h = held.current;
      const g = ghost.current;
      stop();
      if (!h?.started) return;
      dragged.current = true;
      setTimeout(() => { dragged.current = false; });
      if (g) drop(a, g);
    };
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') stop(); };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', stop);
    addEventListener('keydown', key);
    unlisten.current = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', stop);
      removeEventListener('keydown', key);
    };
  };
  const drop = (a: Appointment, g: Drag) => {
    const next = { date: g.date, start: g.start, end: g.start + g.length };
    if (next.date === a.date && next.start === a.start && next.end === a.end) return;
    update('appointments', a.id, next);
    const clash = clashes(list, { ...a, ...next });
    toast((g.mode === 'resize' ? t('Now {when}', { when: timeSpan(next) }) : t('Moved to {when}', { when: `${dayName(g.date)} ${dayMonth(g.date)}, ${timeSpan(next)}` }))
      + (clash.length ? `. ${t('Overlaps {title}.', { title: clash[0].title })}` : ''),
      'ok', { label: t('Undo'), run: () => update('appointments', a.id, { date: a.date, start: a.start, end: a.end }) });
  };
  const del = async (a: Appointment) => {
    if (await confirm({ title: t('Delete {name}?', { name: `${name(a) || a.title}, ${dayMonth(a.date)} ${hhmm(a.start)}` }), text: t('If it was called off, open it and set it to Cancelled instead.'), yes: t('Delete appointment'), danger: true })) remove('appointments', a.id);
  };
  const flip = (s: string) => setHidden(old => { const n = new Set(old); if (!n.delete(s)) n.add(s); return n; });

  const title = days === 1 ? `${dayName(from)} ${longDate(from)}`
    : `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : from.slice(0, 4) === to.slice(0, 4) ? dayMonth(from) : longDate(from)} – ${longDate(to)}`;
  const pct = (min: number) => `${((min - first * 60) / total) * 100}%`;
  const minute = now.getHours() * 60 + now.getMinutes();

  return (
    <>
      <div className="head">
        <h1>{title}</h1>
        <div className="btns">
          <button type="button" className="btn" aria-label={days === 1 ? t('Previous day') : t('Previous week')} onClick={() => go({ on: addDays(from, -days), at: null })}><ChevronLeft size={18} /></button>
          <button type="button" className="btn" onClick={() => go({ on: null, at: null })}>{t('Today')}</button>
          <button type="button" className="btn" aria-label={days === 1 ? t('Next day') : t('Next week')} onClick={() => go({ on: addDays(from, days), at: null })}><ChevronRight size={18} /></button>
        </div>
        <div className="btns">
          {['week', 'day'].map(v => <button type="button" key={v} className={`btn ${view === v ? 'on' : ''}`} aria-pressed={view === v} onClick={() => go({ view: v, on: picked })}>{v === 'week' ? t('Week') : t('Day')}</button>)}
        </div>
        <DateField bare required label={t('Go to date')} value={blank === picked ? '' : picked} onChange={d => { setBlank(d ? null : picked); if (d) go({ on: d, at: null }); }} />
        {members.length > 1 && <select aria-label={t('Whose appointments')} value={staff} onChange={e => go({ with: e.target.value })}>
          <option value="">{t('Everyone')}</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
        <button type="button" className="btn" aria-label={t('Download these appointments as a calendar file')} title={t('Calendar file')} disabled={!inView.length}
          onClick={() => download(`appointments-${from}.ics`, toIcs(inView, name), 'text/calendar')}><Download size={16} /></button>
        {canEdit && <button type="button" className="btn primary" onClick={() => setOpen({ start: { date: from > today() ? from : today() < to ? today() : to, staffId: staff || me.id } })}><Plus size={16} aria-hidden />{t('New appointment')}</button>}
      </div>

      <div className="legend" role="group" aria-label={t('Show')}>
        {(Object.keys(STATUS) as AppointmentStatus[]).map(s => (
          <button type="button" key={s} className={`chip st-${s} ${hidden.has(s) ? 'off' : ''}`} aria-pressed={!hidden.has(s)} onClick={() => flip(s)}>
            <i aria-hidden /><span>{t(STATUS[s])}</span> <span className="num muted">{inView.filter(a => a.status === s).length}</span></button>
        ))}
        {hidden.size > 0 && <button type="button" className="link small" onClick={() => setHidden(new Set())}>{t('Show all')}</button>}
      </div>

      <div className={`cal-scroll ${zoom ? 'zoomed' : ''}`} ref={scroller} style={{ transformOrigin: zoom ?? undefined }}>
        <div className={`cal ${view}`} ref={grid} style={{ '--days': days } as CSSProperties}>
          <div className="cal-corner" />
          {dates.map(d => days === 7
            ? <button type="button" key={d} className={`cal-name ${d === today() ? 'today' : ''}`} onClick={() => go({ view: 'day', on: d, at: null })}>{dayName(d)} <strong>{dayMonth(d)}</strong></button>
            : <div key={d} className={`cal-name ${d === today() ? 'today' : ''}`}>{dayName(d)} <strong>{dayMonth(d)}</strong></div>)}
          {todo.length > 0 && <>
            <div className="cal-todo-label">{t('Tasks')}</div>
            {dates.map(d => {
              const due = todo.filter(t => t.due === d);
              const shown = due.slice(0, days === 7 ? TASKS_WEEK : allTasksOn === d ? due.length : TASKS_DAY);
              return (
                <div key={d} className="cal-todo">
                  {shown.map(t => <button type="button" key={t.id} title={t.title} onClick={() => setTask(t)}>{t.title}</button>)}
                  {due.length > shown.length && <button type="button" className="rest" onClick={() => { setAllTasksOn(d); if (days === 7) go({ view: 'day', on: d, at: null }); }}>
                    {t('+{n} more', { n: due.length - shown.length })}</button>}
                </div>
              );
            })}
          </>}
          <div aria-hidden>{Array.from({ length: last - first }, (_, i) => <div key={i} className="cal-hour">{hhmm((first + i) * 60)}</div>)}</div>
          {dates.map(d => (
            <div key={d} className={`cal-day ${d === today() ? 'today' : ''}`} data-date={d}>
              {slots.map(s => (
                <button type="button" key={s} className="cal-slot" disabled={!canEdit} aria-label={t('New appointment, {when}', { when: `${dayName(d)} ${dayMonth(d)} ${hhmm(s)}` })}
                  onClick={() => { if (!dragged.current) setOpen({ start: { date: d, start: s, end: s + SLOT, staffId: staff || me.id } }); }}>+ {hhmm(s)}</button>
              ))}
              {d === today() && minute >= first * 60 && minute < last * 60 && <div className="cal-now" aria-hidden style={{ top: pct(minute) }} />}
              {layoutDay(inView.filter(a => a.date === d && !hidden.has(a.status)), first, last).map(({ a, top, height, left, width }) => {
                const c = a.contactId ? contacts.get(a.contactId) : undefined;
                const movable = a.status === 'scheduled' && canEdit;
                const line = `${timeSpan(a)} ${name(a)} ${a.title} (${t(STATUS[a.status])})`;
                return (
                  <div className="cal-group" key={a.id}>
                    <button type="button" data-at={a.id} title={line} aria-label={line}
                      className={`cal-card st-${a.status} ${movable ? 'movable' : ''} ${drag?.id === a.id ? 'held' : ''} ${found === a.id ? 'found' : ''}`}
                      style={{ top: `${top}%`, height: `${height}%`, minHeight: `${height}%`, left: `${left}%`, width: `calc(${width}% - 3px)` }}
                      onPointerDown={e => grab(e, a, 'move')} onClick={() => { if (!dragged.current) setOpen({ appointment: a }); }}>
                      <strong>{name(a) || a.title}</strong>
                      {name(a) && <span>{a.title}</span>}
                      {a.location && <span>{a.location}</span>}
                      {movable && <i className="cal-grip" onPointerDown={e => grab(e, a, 'resize')} />}
                    </button>
                    {canEdit && !drag && (width === 100 || (days === 1 && width >= 33)) && <div className={`cal-tools ${a.end - a.start < SLOT ? 'brief' : ''}`} style={{ '--top': `${top}%`, '--end': `${top + height}%`, left: `calc(${left + width}% - 4px)` } as CSSProperties}>
                      {movable && c && canWrite(c) && <button type="button" className="icon" title={t('Send a reminder')} aria-label={t('Send a reminder: {what}', { what: line })} onClick={() => setWriting(a)}><MessageCircle size={13} /></button>}
                      <button type="button" className="icon del" title={t('Delete')} aria-label={t('Delete: {what}', { what: line })} onClick={() => void del(a)}><Trash2 size={13} /></button>
                    </div>}
                  </div>
                );
              })}
              {drag?.date === d && <div className="cal-ghost" aria-hidden style={{ top: pct(drag.start), height: `${(drag.length / total) * 100}%` }}>{hhmm(drag.start)}–{hhmm(drag.start + drag.length)}</div>}
            </div>
          ))}
        </div>
      </div>
      {canEdit && <p className="small muted" style={{ marginTop: '.6rem' }}>{days === 1 ? t('Click an empty slot to book. Drag an appointment to move it, or its bottom edge to change its length. Hold it at the left or right edge to carry it to another day.')
        : t('Click an empty slot to book. Drag an appointment to move it, or its bottom edge to change its length. Hold it at the left or right edge to carry it to another week.')}</p>}

      {open && <AppointmentDialog {...open} onClose={() => setOpen(null)} />}
      {task && <TaskDialog task={task} onClose={() => setTask(null)} />}
      {writing?.contactId && contacts.get(writing.contactId) && <MessageDialog contact={contacts.get(writing.contactId)!} appointment={writing} onClose={() => setWriting(null)} />}
    </>
  );
}
