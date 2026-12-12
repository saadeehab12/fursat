import React, { useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { LinkIcon } from '../components/Icons';
import { encodeEvent, generatePlanId } from '../lib/codec';
import { dayLabel, fmtHour, nextMonday, parseISODate, todayISO } from '../lib/dates';
import { getRecentPlans, savePlan } from '../lib/storage';
import { useTheme } from '../themes';
import type { PlanEvent } from '../types';

type CreateProps = {
  onCreated: (ev: PlanEvent, payload: string) => void;
  onOpenRecent: (ev: PlanEvent) => void;
  onOpenDemo: () => void;
  onToast: (msg: string) => void;
};

const DAY_COUNTS = [3, 4, 5, 6, 7] as const;
const FROM_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6 am .. 10 pm
const TO_HOURS = Array.from({ length: 17 }, (_, i) => i + 7);   // 7 am .. 11 pm

export function Create({
  onCreated,
  onOpenRecent,
  onOpenDemo,
  onToast,
}: CreateProps) {
  const { config } = useTheme();
  const minDate = useMemo(() => todayISO(), []);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(() => nextMonday());
  const [days, setDays] = useState<number>(6);
  const [hourA, setHourA] = useState<number>(14);
  const [hourB, setHourB] = useState<number>(20);
  const [titleError, setTitleError] = useState('');
  const [dateError, setDateError] = useState('');
  const [taglineIndex, setTaglineIndex] = useState(0);

  const recentPlans = useMemo(() => getRecentPlans(3), []);
  const activeTagline =
    config.createTaglines[taglineIndex % config.createTaglines.length];

  function handleFromChange(nextA: number) {
    setHourA(nextA);
    if (hourB <= nextA) {
      setHourB(Math.min(23, nextA + 6));
    } else if (hourB - nextA > 14) {
      setHourB(nextA + 14);
    }
  }

  function handleToChange(nextB: number) {
    setHourB(nextB);
    if (nextB <= hourA) {
      setHourA(Math.max(6, nextB - 6));
    } else if (nextB - hourA > 14) {
      setHourA(nextB - 14);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.replace(/[\x00-\x1f\x7f]/g, '').trim();
    let hasError = false;

    if (!cleanTitle) {
      setTitleError('Plan ka naam likho — e.g. Quiz prep or Chai!');
      hasError = true;
    } else if (cleanTitle.length > 40) {
      setTitleError('Keep the name under 40 characters.');
      hasError = true;
    } else {
      setTitleError('');
    }

    if (!parseISODate(start) || start < minDate) {
      setDateError('Pick today or a future date.');
      hasError = true;
    } else {
      setDateError('');
    }

    if (hasError) return;

    const ev: PlanEvent = {
      v: 1,
      id: generatePlanId(),
      title: cleanTitle,
      start,
      days,
      a: hourA,
      b: hourB,
      people: [],
    };

    const res = encodeEvent(ev);
    if (!res.ok) {
      onToast('Could not build link. Try a shorter title.');
      return;
    }

    savePlan(ev);
    onCreated(ev, res.payload);
  }

  return (
    <>
      <Header step={0} />

      <section>
        <p className="kicker">New plan</p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          Naya plan
        </h1>
        <p className="subtitle">{config.createSubtitle}</p>
        <button
          type="button"
          className="tagline-btn"
          onClick={() => setTaglineIndex((i) => i + 1)}
          title="Tap for another Desi tagline"
        >
          “{activeTagline}”
        </button>
      </section>

      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}
        noValidate
      >
        <Field id="plan-title" label="What's the plan?" error={titleError}>
          <input
            id="plan-title"
            className="field-input"
            type="text"
            maxLength={40}
            placeholder="Quiz prep, Chai & samosas, Cricket..."
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError) setTitleError('');
            }}
            required
          />
        </Field>

        <Field id="plan-start" label="First day" error={dateError}>
          <input
            id="plan-start"
            className="field-input"
            type="date"
            min={minDate}
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              if (dateError) setDateError('');
            }}
            required
          />
        </Field>

        <div className="field">
          <span className="field-label" id="days-count-label">
            How many days?
          </span>
          <div className="chip-row" role="group" aria-labelledby="days-count-label">
            {DAY_COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                className="day-chip"
                aria-pressed={days === count}
                onClick={() => setDays(count)}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Hours</span>
          <div className="hours-pair">
            <div>
              <label className="sr-only" htmlFor="hours-from">
                From hour
              </label>
              <select
                id="hours-from"
                className="field-select"
                value={hourA}
                onChange={(e) => handleFromChange(Number(e.target.value))}
              >
                {FROM_HOURS.map((h) => (
                  <option key={h} value={h}>
                    From {fmtHour(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="sr-only" htmlFor="hours-to">
                To hour
              </label>
              <select
                id="hours-to"
                className="field-select"
                value={hourB}
                onChange={(e) => handleToChange(Number(e.target.value))}
              >
                {TO_HOURS.map((h) => (
                  <option key={h} value={h}>
                    To {fmtHour(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {recentPlans.length > 0 ? (
          <div className="field" style={{ marginTop: 2 }}>
            <span className="field-label">Your recent plans</span>
            <div className="recent-list">
              {recentPlans.map((rp) => {
                const d = dayLabel(rp.start, 0);
                return (
                  <button
                    key={rp.id}
                    type="button"
                    className="recent-item"
                    onClick={() => onOpenRecent(rp)}
                  >
                    <span className="recent-title">{rp.title}</span>
                    <span className="recent-meta">
                      {d.short}, {d.monthShort} {d.dateNum}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="panel-footer">
          <Button type="submit" variant="primary" icon={<LinkIcon />}>
            Make the link
          </Button>
          <div className="inline-links">
            <Button variant="text" onClick={onOpenDemo}>
              See a demo group
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}
