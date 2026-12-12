import React from 'react';
import { dayLabel, fmtRange } from '../lib/dates';
import type { Win } from '../lib/windows';
import type { HeroVariant } from '../themes';
import type { Person } from '../types';

type OptionRowProps = {
  win: Win;
  people: Person[];
  start: string;
  variant: HeroVariant;
};

export function OptionRow({ win, people, start, variant }: OptionRowProps) {
  const total = people.length;
  const day = dayLabel(start, win.day);
  const timeText = fmtRange(win.start, win.end, 'to');
  const busyNames = win.busy.map((idx) => people[idx]?.name ?? '').filter(Boolean);
  const rightStatus =
    win.free.length === total
      ? `${win.free.length} of ${total} free`
      : `${win.free.length} of ${total} · ${busyNames.join(', ')} busy`;

  if (variant === 'pop') {
    return (
      <div className="option-row">
        <span className="option-pop-badge">
          {win.free.length}/{total}
        </span>
        <div className="option-row-left" style={{ flex: 1 }}>
          <span className="option-row-time">
            {day.short}, {timeText}
          </span>
          <span className="option-row-sub">
            {busyNames.length > 0 ? `${busyNames.join(', ')} busy` : 'Everyone free'}
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'outline') {
    return (
      <div className="option-row">
        <div className="option-row-left">
          <span className="option-row-time">
            {day.short}, {timeText}
          </span>
          <span className="option-row-sub">
            {busyNames.length > 0
              ? `${win.free.length} of ${total} · ${busyNames.join(', ')} busy`
              : `${win.free.length} of ${total} free`}
          </span>
        </div>
        <div className="hero-outline-dots" aria-hidden="true">
          {people.map((_, idx) => (
            <span
              key={idx}
              className={`outline-dot ${win.free.includes(idx) ? 'is-free' : ''}`}
            />
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'mint') {
    const pct = total > 0 ? Math.round((win.free.length / total) * 100) : 0;
    return (
      <div className="option-row">
        <div className="option-mint-wrap">
          <div className="option-mint-top">
            <span className="option-row-time">
              {day.short}, {timeText}
            </span>
            <span className="option-row-right">
              {busyNames.length > 0
                ? `${busyNames.join(', ')} busy`
                : 'Everyone free'}
            </span>
          </div>
          <div className="option-progress-track" aria-hidden="true">
            <div className="option-progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    );
  }

  // Default: Theme A (dark/chai)
  return (
    <div className="option-row">
      <div className="option-row-left">
        <span className="option-row-time">
          {day.short}, {timeText}
        </span>
      </div>
      <span className="option-row-right">{rightStatus}</span>
    </div>
  );
}
