import type { PlanEvent } from '../types';
import { dayLabel, fmtRange } from './dates';
import type { Win } from './windows';

export function buildInviteMessage(ev: PlanEvent, url: string): string {
  return `Fursat: ${ev.title}. Tap the hours you are free, it takes 20 seconds: ${url}`;
}

export function buildResultMessage(ev: PlanEvent, win: Win, url: string): string {
  const weekday = dayLabel(ev.start, win.day).long;
  const range = fmtRange(win.start, win.end, 'hyphen');
  const total = ev.people.length;

  if (win.free.length === total) {
    return `Fursat: ${weekday} ${range} works for all ${total} of us. Confirm? ${url}`;
  }

  const busyNames = win.busy.map((idx) => ev.people[idx]?.name ?? '').filter(Boolean).join(', ');
  return `Fursat: ${weekday} ${range} works for ${win.free.length} of ${total} (${busyNames} busy). Confirm? ${url}`;
}

export function buildWhatsAppMessage(ev: PlanEvent, wins: Win[], url: string): string {
  if (ev.people.length <= 1 || wins.length === 0) {
    return buildInviteMessage(ev, url);
  }
  return buildResultMessage(ev, wins[0], url);
}
