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
  selected?: boolean;
  onSelect?: () => void;
};

export function OptionRow({
  win,
  people,
  start,
  variant,
  selected = false,
  onSelect,
}: OptionRowProps) {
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
      <button
        type="button"
        className="option-row"
        aria-pressed={selected}
        onClick={onSelect}
      >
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
      </button>
    );
  }

  // Theme A: Chai
  return (
    <button
      type="button"
      className="option-row"
      aria-pressed={selected}
      onClick={onSelect}
    >
      <div className="option-row-left">
        <span className="option-row-time">
          {day.short}, {timeText}
        </span>
      </div>
      <span className="option-row-right">{rightStatus}</span>
    </button>
  );
}
