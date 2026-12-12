import type { PlanEvent } from '../types';
import { maskToSlots } from './slots';

export type Win = {
  day: number;      // day index (0..days-1)
  start: number;    // first hour (e.g. 17)
  end: number;      // exclusive end hour (e.g. 19)
  free: number[];   // indexes into ev.people who are free for the whole window
  busy: number[];   // everyone else
};

export function bestWindows(ev: PlanEvent, limit = 3, minHours = 1): Win[] {
  const H = ev.b - ev.a;
  const N = ev.people.length;
  if (N === 0) return [];
  const total = ev.days * H;
  const avail = ev.people.map((p) => maskToSlots(p.mask, total));
  const at = (i: number, d: number, s: number) => avail[i][d * H + s];

  const build = (minPeople: number): Win[] => {
    const out: Win[] = [];
    for (let d = 0; d < ev.days; d++) {
      for (let s = 0; s < H; s++) {
        let set = ev.people.map((_, i) => i).filter((i) => at(i, d, s));
        for (let e = s; e < H; e++) {
          set = set.filter((i) => at(i, d, e));
          if (set.length < minPeople) break;
          if (e - s + 1 < minHours) continue;
          const canGrowRight = e + 1 < H && set.every((i) => at(i, d, e + 1));
          const canGrowLeft = s > 0 && set.every((i) => at(i, d, s - 1));
          if (canGrowRight || canGrowLeft) continue;
          const free = [...set];
          const busy = ev.people.map((_, i) => i).filter((i) => !free.includes(i));
          out.push({ day: d, start: ev.a + s, end: ev.a + e + 1, free, busy });
        }
      }
    }
    return out;
  };

  let wins = build(Math.max(1, Math.ceil(N / 2)));
  if (wins.length === 0) wins = build(1);

  wins.sort(
    (x, y) =>
      y.free.length - x.free.length ||
      (y.end - y.start) - (x.end - x.start) ||
      x.day - y.day ||
      x.start - y.start,
  );

  const picked: Win[] = [];
  for (const w of wins) {
    const overlaps = picked.some((p) => p.day === w.day && w.start < p.end && p.start < w.end);
    if (!overlaps) picked.push(w);
    if (picked.length === limit) break;
  }
  return picked;
}

export function hasFullGroupMatch(ev: PlanEvent, wins: Win[]): boolean {
  if (ev.people.length < 2) return false;
  return wins.some((w) => w.free.length === ev.people.length);
}
