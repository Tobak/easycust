import type { Appointment } from './types';
import { hhmm, parseYmd } from './dates';

const utc = (date: string, min: number) => {
  const d = parseYmd(date);
  d.setHours(0, min);
  return d.toISOString().replace(/[-:]|\.\d{3}/g, '');
};
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** RFC 5545 allows 75 bytes a line; 24 characters short of that leaves room for Greek. */
const fold = (line: string) => line.match(/.{1,36}/gu)?.join('\r\n ') ?? '';

export function toIcs(list: Appointment[], who: (a: Appointment) => string): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Easycust//EN', 'CALSCALE:GREGORIAN'];
  for (const a of list) {
    lines.push('BEGIN:VEVENT', `UID:${a.id}@easycust`, `DTSTAMP:${utc(a.date, a.start)}`,
      `DTSTART:${utc(a.date, a.start)}`, `DTEND:${utc(a.date, a.end)}`,
      `SUMMARY:${esc([a.title, who(a)].filter(Boolean).join(' - '))}`,
      `STATUS:${a.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`);
    if (a.location) lines.push(`LOCATION:${esc(a.location)}`);
    if (a.notes) lines.push(`DESCRIPTION:${esc(a.notes)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
export function googleLink(a: Appointment, who: string): string {
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: [a.title, who].filter(Boolean).join(' - '),
    dates: `${utc(a.date, a.start)}/${utc(a.date, a.end)}`, location: a.location, details: a.notes,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
export const timeSpan = (a: Pick<Appointment, 'start' | 'end'>) => `${hhmm(a.start)}–${hhmm(a.end)}`;
