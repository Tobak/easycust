import type { Appointment } from './types';

export const SLOT = 30; // minutes in one row of the grid
export const STEP = 15; // what a dragged card snaps to

export interface Placed { a: Appointment; top: number; height: number; left: number; width: number }

/** The hours drawn: the working day, stretched to hold anything booked outside it. */
export function hoursFor(list: Appointment[], open: number, close: number): { first: number; last: number } {
  let [first, last] = [open, close];
  for (const a of list) {
    first = Math.min(first, Math.floor(a.start / 60));
    last = Math.max(last, Math.ceil(a.end / 60));
  }
  return { first, last };
}

/** Places one day's cards, in percent. Cards that overlap share the width in lanes. */
export function layoutDay(list: Appointment[], first: number, last: number): Placed[] {
  const total = (last - first) * 60;
  const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let cluster: Appointment[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const lanes: number[] = []; // when each lane is free again
    const laneOf = cluster.map(a => {
      let lane = 0;
      while (lanes[lane] > a.start) lane++;
      lanes[lane] = a.end;
      return lane;
    });
    const width = 100 / lanes.length;
    cluster.forEach((a, i) => out.push({
      a,
      top: ((a.start - first * 60) / total) * 100,
      height: ((a.end - a.start) / total) * 100,
      left: laneOf[i] * width,
      width,
    }));
    cluster = [];
  };
  for (const a of sorted) {
    if (cluster.length && a.start >= clusterEnd) flush();
    cluster.push(a);
    clusterEnd = Math.max(clusterEnd, a.end);
  }
  if (cluster.length) flush();
  return out;
}

/** Others already booked with the same person at that time. */
export function clashes(list: Appointment[], a: Pick<Appointment, 'date' | 'start' | 'end' | 'staffId'> & { id?: string }): Appointment[] {
  if (!a.staffId) return [];
  return list.filter(b => b.id !== a.id && b.status === 'scheduled' && b.date === a.date
    && b.staffId === a.staffId && b.start < a.end && b.end > a.start);
}
