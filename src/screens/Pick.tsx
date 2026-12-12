import React, { useEffect, useMemo, useState } from 'react';
import { AvailabilityGrid } from '../components/AvailabilityGrid';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { SendIcon } from '../components/Icons';
import { encodeEvent } from '../lib/codec';
import { dayLabel, fmtRange, nowMinutes } from '../lib/dates';
import { maskToSlots, slotsToMask } from '../lib/slots';
import { getSavedName, savePlan, setSavedName } from '../lib/storage';
import { useTheme } from '../themes';
import type { Person, PlanEvent } from '../types';

type PickProps = {
  event: PlanEvent;
  onSubmitted: (updated: PlanEvent, payload: string) => void;
  onSeeResults: () => void;
  onHome: () => void;
  onToast: (msg: string) => void;
};

export function Pick({
  event,
  onSubmitted,
  onSeeResults,
  onHome,
  onToast,
}: PickProps) {
  const { config } = useTheme();
  const initialSavedName = useMemo(() => getSavedName(), []);
  const [name, setName] = useState<string>(initialSavedName);
  const [editingName, setEditingName] = useState<boolean>(!initialSavedName);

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

  useEffect(() => {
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
  const canSubmit = cleanName.length > 0 && markedCount > 0;

  const rangeText = `${days[0]?.short ?? ''} ${days[0]?.monthShort ?? ''} ${days[0]?.dateNum ?? ''}, ${fmtRange(event.a, event.b, 'to')}`;

  const alreadyInSummary = useMemo(() => {
    if (event.people.length === 0) return '';
    const shown = event.people.slice(0, 4).map((p) => p.name);
    const extra = event.people.length - shown.length;
    return extra > 0 ? `${shown.join(', ')} +${extra}` : shown.join(', ');
  }, [event.people]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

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

    const res = encodeEvent(updatedEvent);
    if (!res.ok) {
      onToast('This plan has too many replies for one link. Start a new plan.');
      return;
    }

    setSavedName(finalName);
    savePlan(updatedEvent);
    onSubmitted(updatedEvent, res.payload);
  }

  return (
    <>
      <Header step={1} planTitle={event.title} onHome={onHome} />

      <section>
        <p className="kicker">{config.pickKicker(event.title)}</p>
        <h1 className="display-h1" style={{ marginTop: 6 }}>
          {config.pickH1}
        </h1>
        <p className="subtitle">{config.pickSubtitle(rangeText)}</p>
        {alreadyInSummary ? (
          <p className="already-in" style={{ marginTop: 6 }}>
            Already in: <strong>{alreadyInSummary}</strong>
          </p>
        ) : null}
      </section>

      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}
        noValidate
      >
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
                Everything travels inside the link.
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
          {event.people.length > 0 ? (
            <div className="inline-links">
              <Button variant="text" onClick={onSeeResults}>
                See results ({event.people.length}{' '}
                {event.people.length === 1 ? 'reply' : 'replies'})
              </Button>
            </div>
          ) : null}
        </footer>
      </form>
    </>
  );
}
