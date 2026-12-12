import React from 'react';
import { dayLabel, fmtRange } from '../lib/dates';
import type { Win } from '../lib/windows';
import type { HeroVariant } from '../themes';
import type { Person } from '../types';
import { Avatar } from './Avatar';

type HeroWindowProps = {
  win: Win;
  people: Person[];
  start: string;
  variant: HeroVariant;
};

export function HeroWindow({ win, people, start, variant }: HeroWindowProps) {
  const total = people.length;
  const allFree = win.free.length === total;
  const busyNames = win.busy.map((idx) => people[idx]?.name ?? '').filter(Boolean);
  const freeNames = win.free.map((idx) => people[idx]?.name ?? '').filter(Boolean);
  const day = dayLabel(start, win.day);
  const timeText = fmtRange(win.start, win.end, 'to');

  const statusText = allFree
    ? `Everyone is free (${win.free.length} of ${total})`
    : `${win.free.length} of ${total} free · ${busyNames.join(', ')} busy`;

  if (variant === 'pop') {
    return (
      <div className="hero-card" data-hero="pop">
        <span className="hero-pill-black">
          {win.free.length} of {total} free
        </span>
        <div className="hero-pop-time">
          {day.short}, {timeText}
        </div>
        <p className="hero-names">
          {allFree
            ? freeNames.join(', ')
            : `${freeNames.join(', ')} (${busyNames.join(', ')} busy)`}
        </p>
      </div>
    );
  }

  // Theme A: Chai (dark)
  return (
    <div className="hero-card" data-hero="dark">
      <span className="hero-sub">{statusText}</span>
      <div className="avatars-row">
        {win.free.map((idx) => (
          <Avatar key={idx} name={people[idx]?.name ?? '?'} index={idx} />
        ))}
      </div>
      <p className="hero-names">{freeNames.join(', ')}</p>
    </div>
  );
}
