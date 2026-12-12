import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AvailabilityGrid } from '../components/AvailabilityGrid';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { SendIcon } from '../components/Icons';
import { encodeEvent } from '../lib/codec';
import { dayLabel, fmtRange, nowMinutes } from '../lib/dates';
import { submitReplyToCloud, summarizePersonSlots } from '../lib/planSync';
import { encodeShortestLink } from '../lib/shortCodec';
import { maskToSlots, slotsToMask } from '../lib/slots';
import { getSavedName, savePlan, setSavedName } from '../lib/storage';
import { bestWindows } from '../lib/windows';
import { useTheme } from '../themes';
import type { Person, PlanEvent } from '../types';

type PickProps = {
  event: PlanEvent;
  linkKind: 'p' | 'g' | 's' | 'z';
  onSubmitted: (updated: PlanEvent, kind: 'p' | 'g' | 's' | 'z', payload: string) => void;
  onSeeResults: () => void;
  onToast: (msg: string) => void;
};

export function Pick({
  event,
  linkKind,
  onSubmitted,
  onSeeResults,
  onToast,
}: PickProps) {
  const { config } = useTheme();
  const initialSavedName = useMemo(() => getSavedName(), []);
  const [name, setName] = useState<string>(initialSavedName);
  const [editingName, setEditingName] = useState<boolean>(!initialSavedName);
  const [submitting, setSubmitting] = useState(false);

  const H = event.b - event.a;
  const totalSlots = event.days * H;

  const days = useMemo(
    () => Array.from({ length: event.days }, (_, d) => dayLabel(event.start, d)),
    [event.start, event.days],
  );
  const hours = useMemo(
    () => Array.from({ length: H }, (_, i) => event.a + i),
    [event.a, H],
  );

  const [slots, setSlots] = useState<boolean[]>(() => {
    const clean = initialSavedName.trim().toLowerCase();
    const found = clean
      ? event.people.find((p) => p.name.trim().toLowerCase() === clean)
      : undefined;
    return found
      ? maskToSlots(found.mask, totalSlots)
      : new Array<boolean>(totalSlots).fill(false);
  });

  const lastInitPlanRef = useRef<string>(`${event.id}:${totalSlots}`);
  useEffect(() => {
    const key = `${event.id}:${totalSlots}`;
    if (lastInitPlanRef.current === key) return;
    lastInitPlanRef.current = key;
    const clean = getSavedName().trim().toLowerCase();
    const found = clean
      ? event.people.find((p) => p.name.trim().toLowerCase() === clean)
      : undefined;
    setSlots(
      found
        ? maskToSlots(found.mask, totalSlots)
        : new Array<boolean>(totalSlots).fill(false),
    );
  }, [event.id, event.people, totalSlots]);

  const markedCount = slots.reduce((acc, v) => (v ? acc + 1 : acc), 0);
  const cleanName = name.replace(/[\x00-\x1f\x7f]/g, '').trim();
  const canSubmit = cleanName.length > 0 && markedCount > 0 && !submitting;

  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  const dateRangeLabel =
    event.days === 1
      ? `${firstDay?.short ?? ''} ${firstDay?.monthShort ?? ''} ${firstDay?.dateNum ?? ''}`
      : `${firstDay?.short ?? ''} ${firstDay?.monthShort ?? ''} ${firstDay?.dateNum ?? ''} – ${lastDay?.short ?? ''} ${lastDay?.monthShort ?? ''} ${lastDay?.dateNum ?? ''}`;
  const rangeText = `${dateRangeLabel}, ${fmtRange(event.a, event.b, 'to')}`;

  const currentBest = useMemo(() => {
    if (event.people.length === 0) return null;
    return bestWindows(event, 1, 1)[0] ?? null;
  }, [event]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);

    try {
      const finalName = cleanName.slice(0, 16);
      const updatedPerson: Person = {
        name: finalName,
        mask: slotsToMask(slots),
        u: nowMinutes(),
      };

      const key = finalName.toLowerCase();
      const others = event.people.filter(
        (p) => p.name.trim().toLowerCase() !== key,
      );
      let nextPeople = [...others, updatedPerson];

      if (nextPeople.length > 20) {
        nextPeople = nextPeople.sort((x, y) => y.u - x.u).slice(0, 20);
      }
      nextPeople.sort((x, y) =>
        x.name.toLowerCase().localeCompare(y.name.toLowerCase()),
      );

      const updatedEvent: PlanEvent = {
        ...event,
        people: nextPeople,
      };

      let cloudOk = false;
      if (event.id !== 'demo01') {
        try {
          await submitReplyToCloud(event, updatedPerson);
          cloudOk = true;
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('operationType')) {
            throw err;
          }
          if (linkKind === 'p') {
            onToast('Offline right now — switching to offline link.');
          }
        }
      }

      if (linkKind === 'p' && cloudOk) {
        setSavedName(finalName);
        savePlan(updatedEvent);
        onSubmitted(updatedEvent, 'p', event.id);
        return;
      }

      if (linkKind === 's' || linkKind === 'z' || linkKind === 'p') {
        const res = await encodeShortestLink(updatedEvent);
        if (!res.ok) {
          if (cloudOk) {
            setSavedName(finalName);
            savePlan(updatedEvent);
            onSubmitted(updatedEvent, 'p', event.id);
            return;
          }
          onToast('Too many replies for an offline link while disconnected.');
          return;
        }
        setSavedName(finalName);
        savePlan(updatedEvent);
        onSubmitted(updatedEvent, res.kind, res.payload);
        return;
      }

      const stdRes = encodeEvent(updatedEvent);
      if (stdRes.ok) {
        setSavedName(finalName);
        savePlan(updatedEvent);
        onSubmitted(updatedEvent, 'g', stdRes.payload);
        return;
      }

      const shortFallback = await encodeShortestLink(updatedEvent);
      if (!shortFallback.ok) {
        if (cloudOk) {
          setSavedName(finalName);
          savePlan(updatedEvent);
          onSubmitted(updatedEvent, 'p', event.id);
          return;
        }
        onToast('Too many replies for an offline link while disconnected.');
        return;
      }
      setSavedName(finalName);
      savePlan(updatedEvent);
      onToast('Upgraded to short link to fit all replies!');
      onSubmitted(updatedEvent, shortFallback.kind, shortFallback.payload);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section>
        <p className="kicker">{config.pickKicker(event.title)}</p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          {config.pickH1}
        </h1>
        <p className="subtitle">{config.pickSubtitle(rangeText)}</p>
        {event.people.length > 0 ? (
          <p className="already-in" style={{ marginTop: 8 }}>
            <strong>
              {event.people.length}{' '}
              {event.people.length === 1 ? 'person' : 'people'}
            </strong>{' '}
            already marked free hours ·{' '}
            <button
              type="button"
              className="btn-text"
              style={{ display: 'inline', minHeight: 32, padding: '2px 4px' }}
              onClick={onSeeResults}
            >
              View group results
            </button>
          </p>
        ) : null}
      </section>

      <div className="workspace-split">
        <form className="surface-card" onSubmit={handleSubmit} noValidate>
          {editingName ? (
            <Field id="participant-name" label="Your name">
              <input
                id="participant-name"
                className="field-input"
                type="text"
                maxLength={16}
                placeholder="e.g. Ayesha"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </Field>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 14,
                color: 'var(--muted)',
              }}
            >
              <span>
                Replying as <strong style={{ color: 'var(--ink)' }}>{cleanName}</strong>
              </span>
              <button
                type="button"
                className="btn-text"
                style={{ minHeight: 32, padding: '2px 4px' }}
                onClick={() => setEditingName(true)}
              >
                Change name
              </button>
            </div>
          )}

          <AvailabilityGrid
            days={days}
            hours={hours}
            value={slots}
            onChange={setSlots}
          />

          <footer className="panel-footer">
            <p className="footer-summary">
              {!cleanName && markedCount === 0 ? (
                'Step 1: Type your name · Step 2: Tap or drag free hours above.'
              ) : !cleanName ? (
                <>
                  <strong>
                    {markedCount} {markedCount === 1 ? 'hour' : 'hours'} marked.
                  </strong>{' '}
                  Enter your name above to send.
                </>
              ) : markedCount === 0 ? (
                'Tap or drag at least 1 free hour above.'
              ) : (
                <>
                  <strong>
                    {markedCount} {markedCount === 1 ? 'hour' : 'hours'} marked.
                  </strong>{' '}
                  {linkKind === 'p'
                    ? 'Updates the shared link live for everyone.'
                    : 'Everything travels inside the link.'}
                </>
              )}
            </p>
            <Button
              type="submit"
              variant="primary"
              icon={<SendIcon />}
              disabled={!canSubmit}
            >
              {config.pickButton}
            </Button>
          </footer>
        </form>

        <aside className="surface-card" aria-label="Plan participants and status">
          <div>
            <p className="kicker">Plan details</p>
            <h2 className="display-h2" style={{ marginTop: 4 }}>
              {event.title}
            </h2>
            <p className="subtitle" style={{ marginTop: 4, fontSize: 14 }}>
              {dateRangeLabel} · {fmtRange(event.a, event.b, 'to')}
            </p>
          </div>

          {currentBest ? (
            <div className="how-strip">
              <strong>Current leading time:</strong>{' '}
              {dayLabel(event.start, currentBest.day).long},{' '}
              {fmtRange(currentBest.start, currentBest.end, 'to')} (
              {currentBest.free.length} of {event.people.length} free)
            </div>
          ) : (
            <div className="how-strip">
              <strong>You&apos;re first!</strong> Mark your free hours on the
              left, then share the link with your group.
            </div>
          )}

          {event.people.length > 0 ? (
            <div className="field">
              <span className="field-label">
                Already replied ({event.people.length})
              </span>
              <div className="roster-list">
                {event.people.map((person, idx) => {
                  const count = maskToSlots(person.mask, totalSlots).filter(
                    Boolean,
                  ).length;
                  const summary = summarizePersonSlots(days, hours, person.mask, 2);
                  return (
                    <div key={person.name} className="roster-item">
                      <span className="roster-left">
                        <Avatar name={person.name} index={idx} />
                        <span className="roster-text">
                          <span className="roster-name">{person.name}</span>
                          {summary ? <span className="roster-sub">{summary}</span> : null}
                        </span>
                      </span>
                      <span className="roster-count">{count}h free</span>
                    </div>
                  );
                })}
              </div>
              <Button variant="secondary" onClick={onSeeResults}>
                See group results ({event.people.length}{' '}
                {event.people.length === 1 ? 'reply' : 'replies'})
              </Button>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}
