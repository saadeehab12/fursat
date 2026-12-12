import React, { useEffect, useMemo, useRef } from 'react';
import { fmtRange, fmtSlotSpan, type DayLabel } from '../lib/dates';
import { CheckIcon } from './Icons';

type AvailabilityGridProps = {
  days: DayLabel[];
  hours: number[];
  value: boolean[];
  onChange: (next: boolean[]) => void;
  readOnly?: boolean;
};

export function AvailabilityGrid({
  days,
  hours,
  value,
  onChange,
  readOnly = false,
}: AvailabilityGridProps) {
  const paint = useRef<boolean | null>(null);
  const latestValueRef = useRef<boolean[]>(value);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    const end = () => {
      paint.current = null;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, []);

  const H = hours.length;
  const isWide = days.length > 7;
  const isLarge = isWide || H > 14;
  const markedCount = value.reduce((acc, v) => (v ? acc + 1 : acc), 0);
  const rangeCaption =
    hours.length > 0 ? fmtRange(hours[0], hours[hours.length - 1] + 1, 'to') : '';

  const sampleHour = hours[0] ?? 14;
  const sampleSpan = fmtSlotSpan(sampleHour);
  const sampleFullRange = fmtRange(sampleHour, sampleHour + 1, 'to');
  const sampleDayShort = days[0]?.short ?? 'Mon';
  const sampleDayLong = days[0]?.long ?? 'Monday';

  const selectedDaySummaries = useMemo(() => {
    const parts: string[] = [];
    for (const d of days) {
      const dayRanges: string[] = [];
      let runStart: number | null = null;
      for (let h = 0; h < H; h++) {
        const isOn = Boolean(value[d.dayIndex * H + h]);
        if (isOn && runStart === null) {
          runStart = hours[h];
        } else if (!isOn && runStart !== null) {
          dayRanges.push(fmtRange(runStart, hours[h - 1] + 1));
          runStart = null;
        }
      }
      if (runStart !== null && H > 0) {
        dayRanges.push(fmtRange(runStart, hours[H - 1] + 1));
      }
      if (dayRanges.length > 0) {
        parts.push(`${d.short} ${dayRanges.join(', ')}`);
      }
    }
    return parts;
  }, [days, hours, H, value]);

  function setSlot(idx: number, nextState: boolean) {
    if (readOnly) return;
    if (latestValueRef.current[idx] === nextState) return;
    const next = [...latestValueRef.current];
    next[idx] = nextState;
    latestValueRef.current = next;
    onChange(next);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>, idx: number) {
    if (readOnly) return;
    if (!isLarge) {
      e.preventDefault();
    }
    const nextState = !latestValueRef.current[idx];
    paint.current = nextState;
    setSlot(idx, nextState);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (readOnly || paint.current === null) return;
    const el = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>('[data-slot]');
    if (el) {
      const idx = Number(el.getAttribute('data-slot'));
      if (!Number.isNaN(idx)) {
        setSlot(idx, paint.current);
      }
    }
  }

  function handleCellClick(e: React.MouseEvent<HTMLButtonElement>, idx: number) {
    if (readOnly) return;
    if (e.detail === 0) {
      setSlot(idx, !latestValueRef.current[idx]);
    }
  }

  function handleCellKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    dayIdx: number,
    hourIdx: number,
  ) {
    let nextDay = dayIdx;
    let nextHour = hourIdx;

    if (e.key === 'ArrowRight') nextDay++;
    else if (e.key === 'ArrowLeft') nextDay--;
    else if (e.key === 'ArrowDown') nextHour++;
    else if (e.key === 'ArrowUp') nextHour--;
    else return;

    if (nextDay < 0 || nextDay >= days.length || nextHour < 0 || nextHour >= H) {
      return;
    }

    e.preventDefault();
    const targetIdx = nextDay * H + nextHour;
    const targetEl = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-slot="${targetIdx}"]`,
    );
    targetEl?.focus();
  }

  function toggleDay(dayIdx: number) {
    if (readOnly) return;
    let allOn = true;
    for (let h = 0; h < H; h++) {
      if (!latestValueRef.current[dayIdx * H + h]) {
        allOn = false;
        break;
      }
    }
    const next = [...latestValueRef.current];
    const targetState = !allOn;
    for (let h = 0; h < H; h++) {
      next[dayIdx * H + h] = targetState;
    }
    latestValueRef.current = next;
    onChange(next);
  }

  function clearAll() {
    if (readOnly || markedCount === 0) return;
    const next = new Array<boolean>(days.length * H).fill(false);
    latestValueRef.current = next;
    onChange(next);
  }

  const gridClass = [
    'avail-grid',
    isWide ? 'is-wide' : '',
    isLarge ? 'is-large' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const visibleSummary =
    selectedDaySummaries.length <= 4
      ? selectedDaySummaries.join(' · ')
      : `${selectedDaySummaries.slice(0, 4).join(' · ')} (+${selectedDaySummaries.length - 4} more days)`;

  return (
    <section className="grid-section" aria-label="Availability grid">
      <p className="grid-tip">
        <strong>Each square = 1 hour</strong> (for example, row{' '}
        <strong>{sampleSpan}</strong> under <strong>{sampleDayShort}</strong>{' '}
        means {sampleDayLong} {sampleFullRange}). Tap or drag across when
        you&apos;re free, or tap a day name to fill that whole day
        {isWide ? ' · Swipe sideways for more days' : ''}.
      </p>

      <div className="grid-meta-bar">
        <div className="grid-legend">
          <span>{rangeCaption}</span>
          <span className="legend-item">
            <span className="legend-swatch" aria-hidden="true" />
            Busy
          </span>
          <span className="legend-item">
            <span className="legend-swatch is-free" aria-hidden="true">
              <CheckIcon size={11} />
            </span>
            Free
          </span>
        </div>
        {!readOnly && markedCount > 0 ? (
          <button type="button" className="grid-clear-btn" onClick={clearAll}>
            Clear all
          </button>
        ) : null}
      </div>

      <div className="avail-grid-scroll">
        <div
          ref={gridRef}
          className={gridClass}
          style={{ '--cols': days.length } as React.CSSProperties}
          onPointerMove={handlePointerMove}
          role="group"
          aria-label="Hours availability selector"
        >
          <div className="grid-corner" aria-hidden="true">
            <span className="grid-corner-label">1h slot</span>
          </div>
          {days.map((d) => (
            <button
              key={d.iso}
              type="button"
              className="day-header-btn"
              onClick={() => toggleDay(d.dayIndex)}
              disabled={readOnly}
              aria-label={`Toggle all hours for ${d.long} ${d.monthShort} ${d.dateNum}`}
            >
              <span className="day-header-short">{d.short}</span>
              <span className="day-header-num">{d.dateNum}</span>
            </button>
          ))}

          {hours.map((hour, hIdx) => (
            <React.Fragment key={hour}>
              <div className="hour-label" aria-hidden="true">
                {fmtSlotSpan(hour)}
              </div>
              {days.map((d) => {
                const slotIdx = d.dayIndex * H + hIdx;
                const isFree = Boolean(value[slotIdx]);
                return (
                  <button
                    key={`${d.iso}-${hour}`}
                    type="button"
                    data-slot={slotIdx}
                    className="slot-cell"
                    aria-pressed={isFree}
                    aria-label={`${d.long} ${fmtRange(hour, hour + 1, 'to')}, ${isFree ? 'free' : 'busy'}`}
                    disabled={readOnly}
                    onPointerDown={(e) => handlePointerDown(e, slotIdx)}
                    onClick={(e) => handleCellClick(e, slotIdx)}
                    onKeyDown={(e) => handleCellKeyDown(e, d.dayIndex, hIdx)}
                  >
                    {isFree ? <CheckIcon size={15} /> : null}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {!readOnly ? (
        <div className="grid-readout" aria-live="polite">
          {markedCount === 0 ? (
            <>
              No hours picked yet — tap any square above to mark <strong>1 free hour</strong>.
            </>
          ) : (
            <>
              <strong>
                Your free {markedCount === 1 ? 'hour' : 'hours'} ({markedCount}h):
              </strong>{' '}
              {visibleSummary}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
