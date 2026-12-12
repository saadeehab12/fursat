import React, { useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { LinkIcon } from '../components/Icons';
import { encodeEvent, generatePlanId } from '../lib/codec';
import { dayLabel, fmtHour, fmtRange, nextMonday, parseISODate, todayISO } from '../lib/dates';
import { ensurePlanInCloud } from '../lib/planSync';
import { encodeShortEvent } from '../lib/shortCodec';
import { getRecentPlans, savePlan } from '../lib/storage';
import { useTheme } from '../themes';
import type { PlanEvent } from '../types';

type CreateProps = {
  onCreated: (ev: PlanEvent, payload: string, kind: 'p' | 's' | 'g') => void;
  onOpenRecent: (ev: PlanEvent) => void;
  onOpenDemo: () => void;
  onToast: (msg: string) => void;
};

const QUICK_DAYS = [1, 2, 3, 5, 7] as const;
const FROM_HOURS = Array.from({ length: 24 }, (_, i) => i);
const TO_HOURS = Array.from({ length: 24 }, (_, i) => i + 1);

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
  const [customDaysInput, setCustomDaysInput] = useState<string>('6');
  const [hourA, setHourA] = useState<number>(14);
  const [hourB, setHourB] = useState<number>(20);
  const [preferLive, setPreferLive] = useState<boolean>(true);
  const [creating, setCreating] = useState<boolean>(false);
  const [titleError, setTitleError] = useState('');
  const [daysError, setDaysError] = useState('');
  const [dateError, setDateError] = useState('');

  const recentPlans = useMemo(() => getRecentPlans(3), []);
  const isPresetDay = QUICK_DAYS.includes(days as (typeof QUICK_DAYS)[number]);
  const is24Hours = hourA === 0 && hourB === 24;
  const hoursCount = hourB - hourA;

  const previewStats = useMemo(() => {
    const firstDay = dayLabel(start, 0);
    const lastDay = dayLabel(start, Math.max(0, days - 1));
    const sampleEv: PlanEvent = {
      v: 1,
      id: 'sample12',
      title: title.trim() || 'Quiz prep',
      start,
      days,
      a: hourA,
      b: hourB,
      people: [],
    };
    const std = encodeEvent(sampleEv);
    const sht = encodeShortEvent(sampleEv);
    return {
      firstLabel: `${firstDay.short} ${firstDay.monthShort} ${firstDay.dateNum}`,
      lastLabel: `${lastDay.short} ${lastDay.monthShort} ${lastDay.dateNum}`,
      totalSlots: days * hoursCount,
      stdLen: std.ok ? std.payload.length : 0,
      shtLen: sht.ok ? sht.payload.length : 0,
    };
  }, [title, start, days, hourA, hourB, hoursCount]);

  function selectPresetDay(count: number) {
    setDays(count);
    setCustomDaysInput(String(count));
    setDaysError('');
  }

  function handleCustomDaysChange(raw: string) {
    setCustomDaysInput(raw);
    const parsed = Number(raw);
    if (!raw.trim()) {
      setDaysError('Enter 1 to 60 days.');
      return;
    }
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 60) {
      setDaysError('Choose any number from 1 to 60 days.');
      return;
    }
    setDays(parsed);
    setDaysError('');
  }

  function handleFromChange(nextA: number) {
    setHourA(nextA);
    if (hourB <= nextA) {
      setHourB(Math.min(24, nextA + 1));
    }
  }

  function handleToChange(nextB: number) {
    setHourB(nextB);
    if (nextB <= hourA) {
      setHourA(Math.max(0, nextB - 1));
    }
  }

  function toggle24Hours() {
    if (is24Hours) {
      setHourA(14);
      setHourB(20);
    } else {
      setHourA(0);
      setHourB(24);
    }
  }

  function formatToOption(h: number): string {
    if (h === 24) return 'To 12 am (end of day)';
    return `To ${fmtHour(h)}`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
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

    if (daysError || !Number.isInteger(days) || days < 1 || days > 60) {
      setDaysError('Choose any number from 1 to 60 days.');
      hasError = true;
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

    setCreating(true);
    try {
      if (preferLive) {
        try {
          await ensurePlanInCloud(ev);
          savePlan(ev);
          onCreated(ev, ev.id, 'p');
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('operationType')) {
            throw err;
          }
          onToast('Using offline short link while disconnected.');
        }
      }

      const sht = encodeShortEvent(ev);
      if (sht.ok) {
        savePlan(ev);
        onCreated(ev, sht.payload, 's');
        return;
      }

      const res = encodeEvent(ev);
      if (!res.ok) {
        onToast('Link is too long for that size. Try fewer days.');
        return;
      }

      savePlan(ev);
      onCreated(ev, res.payload, 'g');
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <section>
        <p className="kicker">Create Plan</p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          Naya plan
        </h1>
        <p className="subtitle">{config.createSubtitle}</p>
      </section>

      <div className="workspace-split">
        <form className="surface-card" onSubmit={handleSubmit} noValidate>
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
            <div className="field-label-row">
              <span className="field-label" id="days-count-label">
                How many days?
              </span>
              <span className="field-hint">
                {days} {days === 1 ? 'day' : 'days'} (1–60)
              </span>
            </div>
            <div className="chip-row" role="group" aria-labelledby="days-count-label">
              {QUICK_DAYS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className="day-chip"
                  aria-pressed={days === count}
                  onClick={() => selectPresetDay(count)}
                >
                  {count}
                </button>
              ))}
              <input
                id="custom-days"
                type="number"
                min={1}
                max={60}
                inputMode="numeric"
                aria-label="Custom number of days (1 to 60)"
                placeholder="Any"
                className={`day-custom-input ${!isPresetDay ? 'is-active' : ''}`}
                value={customDaysInput}
                onChange={(e) => handleCustomDaysChange(e.target.value)}
              />
            </div>
            {daysError ? (
              <p className="field-error" role="alert">
                {daysError}
              </p>
            ) : null}
          </div>

          <div className="field">
            <div className="field-label-row">
              <span className="field-label">Hours</span>
              <button
                type="button"
                className="quick-toggle"
                aria-pressed={is24Hours}
                onClick={toggle24Hours}
              >
                {is24Hours ? '24h active' : 'All 24 hours'}
              </button>
            </div>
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
                      {formatToOption(h)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <span className="field-hint">
              {fmtRange(hourA, hourB, 'to')} · {hoursCount}{' '}
              {hoursCount === 1 ? 'hour' : 'hours'}/day
            </span>
          </div>

          <div className="short-link-box">
            <div className="short-link-info">
              <span className="short-link-title">Live shared link</span>
              <span className="short-link-meta">
                {preferLive
                  ? 'One short link (#/p/…) — updates live for everyone'
                  : `Offline URL-only snapshot (~${previewStats.shtLen} chars)`}
              </span>
            </div>
            <button
              type="button"
              className="quick-toggle"
              aria-pressed={preferLive}
              onClick={() => setPreferLive((v) => !v)}
            >
              {preferLive ? 'Live ON' : 'Offline only'}
            </button>
          </div>

          <div className="panel-footer">
            <Button
              type="submit"
              variant="primary"
              icon={<LinkIcon />}
              disabled={creating}
            >
              {creating ? 'Creating link...' : 'Make the link'}
            </Button>
          </div>
        </form>

        <aside className="surface-card" aria-label="Plan summary">
          <p className="kicker">Plan preview</p>
          <h2 className="display-h2">{title.trim() || 'Quiz prep'}</h2>
          <p className="subtitle" style={{ marginTop: 0 }}>
            {days === 1
              ? previewStats.firstLabel
              : `${previewStats.firstLabel} to ${previewStats.lastLabel}`}{' '}
            · {fmtRange(hourA, hourB, 'to')}
          </p>

          <div className="how-strip">
            <strong>Grid size:</strong> {days}{' '}
            {days === 1 ? 'day' : 'days'} × {hoursCount}{' '}
            {hoursCount === 1 ? 'hour' : 'hours'} ={' '}
            <strong>{previewStats.totalSlots} slots</strong> per person.
          </div>

          <div className="how-strip">
            <strong>How sharing works:</strong> Share one link in your group
            chat. Whenever any friend marks their hours, everyone with that same
            original link sees the update live.
          </div>

          {recentPlans.length > 0 ? (
            <div className="field">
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

          <Button variant="secondary" onClick={onOpenDemo}>
            See 5-person interactive demo
          </Button>
        </aside>
      </div>
    </>
  );
}
