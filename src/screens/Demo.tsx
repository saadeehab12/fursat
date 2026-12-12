import React, { useMemo, useState } from 'react';
import { AvailabilityGrid } from '../components/AvailabilityGrid';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { HeroWindow } from '../components/HeroWindow';
import { CopyIcon } from '../components/Icons';
import { MessageBubble } from '../components/MessageBubble';
import { OptionRow } from '../components/OptionRow';
import { dayLabel, fmtRange, fmtSlotSpan, nowMinutes } from '../lib/dates';
import { demoEvent } from '../lib/demo';
import { buildResultMessage } from '../lib/message';
import { encodeShortEvent } from '../lib/shortCodec';
import { maskToSlots, slotsToMask } from '../lib/slots';
import { bestWindows } from '../lib/windows';
import { formatPlanHash } from '../router';
import { useTheme } from '../themes';
import type { PlanEvent } from '../types';

type DemoProps = {
  onCreateRealPlan: () => void;
  onOpenAsRealPlan: (ev: PlanEvent, payload: string) => void;
  onToast: (msg: string) => void;
};

export function Demo({
  onCreateRealPlan,
  onOpenAsRealPlan,
  onToast,
}: DemoProps) {
  const { config } = useTheme();
  const [simEvent, setSimEvent] = useState<PlanEvent>(() => ({
    ...demoEvent,
    people: demoEvent.people.map((p) => ({ ...p })),
  }));
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [selectedWinIdx, setSelectedWinIdx] = useState<number>(0);
  const [newFriendName, setNewFriendName] = useState<string>('');

  const H = simEvent.b - simEvent.a;
  const totalSlots = simEvent.days * H;

  const days = useMemo(
    () => Array.from({ length: simEvent.days }, (_, d) => dayLabel(simEvent.start, d)),
    [simEvent.start, simEvent.days],
  );
  const hours = useMemo(
    () => Array.from({ length: H }, (_, i) => simEvent.a + i),
    [simEvent.a, H],
  );

  const safeIdx = Math.min(selectedIdx, Math.max(0, simEvent.people.length - 1));
  const activePerson = simEvent.people[safeIdx];

  const activeSlots = useMemo(() => {
    if (!activePerson) return new Array<boolean>(totalSlots).fill(false);
    return maskToSlots(activePerson.mask, totalSlots);
  }, [activePerson, totalSlots]);

  const wins = useMemo(() => bestWindows(simEvent, 3, 1), [simEvent]);
  const activeWin = wins[selectedWinIdx] ?? wins[0];

  const everyoneFreeWins = useMemo(
    () => wins.filter((w) => w.free.length === simEvent.people.length),
    [wins, simEvent.people.length],
  );

  // Per-slot count of how many friends are free
  const slotCounts = useMemo(() => {
    const counts = new Array<number>(totalSlots).fill(0);
    for (const p of simEvent.people) {
      const arr = maskToSlots(p.mask, totalSlots);
      for (let i = 0; i < totalSlots; i++) {
        if (arr[i]) counts[i]++;
      }
    }
    return counts;
  }, [simEvent.people, totalSlots]);

  const shortEncoded = useMemo(() => encodeShortEvent(simEvent), [simEvent]);
  const demoUrl = useMemo(() => {
    const hash = shortEncoded.ok
      ? formatPlanHash(shortEncoded.payload, 's')
      : '#/demo';
    return typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${hash}`
      : hash;
  }, [shortEncoded]);

  const messageText = useMemo(() => {
    if (!activeWin) return `Fursat: ${simEvent.title} — no shared hour yet.`;
    return buildResultMessage(simEvent, activeWin, demoUrl);
  }, [simEvent, activeWin, demoUrl]);

  function updatePersonSlots(nextSlots: boolean[]) {
    if (!activePerson) return;
    const nextMask = slotsToMask(nextSlots);
    setSimEvent((prev) => ({
      ...prev,
      people: prev.people.map((p, idx) =>
        idx === safeIdx ? { ...p, mask: nextMask, u: nowMinutes() } : p,
      ),
    }));
  }

  function handleFillEveryoneSameHour() {
    // Gives all participants Thu 5-7 pm (day 3, 17 & 18) plus their original slots
    setSimEvent((prev) => ({
      ...prev,
      people: prev.people.map((p) => {
        const arr = maskToSlots(p.mask, totalSlots);
        arr[3 * H + (17 - prev.a)] = true;
        arr[3 * H + (18 - prev.a)] = true;
        return { ...p, mask: slotsToMask(arr), u: nowMinutes() };
      }),
    }));
    onToast('Everyone marked Thu 5–7 pm free!');
  }

  function handleClearAllPeople() {
    const emptyMask = slotsToMask(new Array<boolean>(totalSlots).fill(false));
    setSimEvent((prev) => ({
      ...prev,
      people: prev.people.map((p) => ({ ...p, mask: emptyMask, u: nowMinutes() })),
    }));
    onToast('Cleared everyone — now tap slots for each friend!');
  }

  function handleResetDemo() {
    setSimEvent({
      ...demoEvent,
      people: demoEvent.people.map((p) => ({ ...p })),
    });
    setSelectedIdx(0);
    setSelectedWinIdx(0);
    onToast('Reset to 5-person Quiz prep demo');
  }

  function handleAddFriend(e: React.FormEvent) {
    e.preventDefault();
    const clean = newFriendName.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 16);
    if (!clean) return;
    if (simEvent.people.length >= 20) {
      onToast('Demo reached 20 friends max.');
      return;
    }
    if (simEvent.people.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
      onToast(`${clean} is already in the list.`);
      return;
    }
    // Pre-mark Thu 5-7 pm so adding a friend can show immediate overlap or let user edit
    const starter = new Array<boolean>(totalSlots).fill(false);
    starter[3 * H + (17 - simEvent.a)] = true;
    starter[3 * H + (18 - simEvent.a)] = true;

    const nextPeople = [
      ...simEvent.people,
      { name: clean, mask: slotsToMask(starter), u: nowMinutes() },
    ];
    setSimEvent((prev) => ({ ...prev, people: nextPeople }));
    setSelectedIdx(nextPeople.length - 1);
    setNewFriendName('');
    onToast(`Added ${clean} — edit their slots below!`);
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(messageText);
      onToast('Copied WhatsApp message');
    } catch {
      onToast('Copy failed — select text manually');
    }
  }

  const topWin = wins[0];
  const topDay = topWin ? dayLabel(simEvent.start, topWin.day) : null;
  const topTimeText =
    topWin && topDay
      ? `${topDay.long}, ${fmtRange(topWin.start, topWin.end, 'to')}`
      : 'No shared hour yet';

  return (
    <>
      <section>
        <p className="kicker">Interactive Demo · {simEvent.title}</p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          See how everyone&apos;s free slots find the winning hour
        </h1>
        <p className="subtitle">
          Pick any friend below and tap or drag their hours. As soon as all{' '}
          {simEvent.people.length} people mark slots, Fursat highlights the
          exact time everyone is free.
        </p>
      </section>

      <div className="workspace-split">
        <section className="surface-card" aria-label="Interactive friend schedule editor">
          <div className="field-label-row">
            <span className="field-label">1. Select a friend to edit</span>
            <span className="field-hint">
              {simEvent.people.length} friends in group
            </span>
          </div>

          <div className="friend-tabs" role="group" aria-label="Friends">
            {simEvent.people.map((person, idx) => {
              const count = maskToSlots(person.mask, totalSlots).filter(Boolean).length;
              return (
                <button
                  key={person.name}
                  type="button"
                  className="friend-tab"
                  aria-pressed={idx === safeIdx}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <Avatar name={person.name} index={idx} />
                  <span>{person.name}</span>
                  <span style={{ opacity: 0.75, fontSize: 12 }}>({count}h)</span>
                </button>
              );
            })}
          </div>

          <div className="demo-controls-bar">
            <button
              type="button"
              className="quick-toggle"
              onClick={handleFillEveryoneSameHour}
            >
              Ensure everyone free Thu 5–7 pm
            </button>
            <button
              type="button"
              className="quick-toggle"
              onClick={handleClearAllPeople}
            >
              Clear everyone (test from 0)
            </button>
            <button
              type="button"
              className="quick-toggle"
              onClick={handleResetDemo}
            >
              Reset demo
            </button>
          </div>

          {activePerson ? (
            <>
              <p className="already-in">
                Editing <strong>{activePerson.name}&apos;s</strong> free hours:
              </p>
              <AvailabilityGrid
                days={days}
                hours={hours}
                value={activeSlots}
                onChange={updatePersonSlots}
              />
            </>
          ) : null}

          <form className="merge-form" onSubmit={handleAddFriend}>
            <label className="sr-only" htmlFor="demo-add-friend">
              Add another friend to the demo
            </label>
            <input
              id="demo-add-friend"
              className="field-input"
              type="text"
              maxLength={16}
              placeholder="Add another friend (e.g. Ayesha)"
              value={newFriendName}
              onChange={(e) => setNewFriendName(e.target.value)}
            />
            <button type="submit" className="merge-btn">
              Add
            </button>
          </form>
        </section>

        <aside className="surface-card" aria-label="Live overlap results">
          <div>
            <p className="kicker">
              {everyoneFreeWins.length > 0
                ? 'Everyone is free!'
                : 'Live group result'}
            </p>
            <h2 className="display-h2" style={{ marginTop: 4 }}>
              {topTimeText}
            </h2>
            <p className="subtitle" style={{ marginTop: 4, fontSize: 14 }}>
              {everyoneFreeWins.length > 0
                ? `All ${simEvent.people.length} of ${simEvent.people.length} friends can make ${topTimeText}.`
                : wins.length > 0
                  ? `No single hour works for all ${simEvent.people.length} right now — showing the highest overlap.`
                  : 'Clear! Tap hours for each friend on the left to see when everyone overlaps.'}
            </p>
          </div>

          {topWin ? (
            <HeroWindow
              win={topWin}
              people={simEvent.people}
              start={simEvent.start}
              variant={config.heroVariant}
            />
          ) : null}

          <div>
            <p className="kicker" style={{ marginBottom: 4 }}>
              Group overlap matrix (out of {simEvent.people.length})
            </p>
            <p className="field-hint" style={{ marginBottom: 8 }}>
              Each box = 1 hour. Numbers show how many of the {simEvent.people.length} friends are free then.
            </p>
            <div
              className="demo-heatmap-grid"
              style={{ '--cols': days.length } as React.CSSProperties}
            >
              <div />
              {days.map((d) => (
                <div
                  key={d.iso}
                  style={{
                    textAlign: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    color: 'var(--muted)',
                  }}
                >
                  {d.short}
                </div>
              ))}
              {hours.map((hour, hIdx) => (
                <React.Fragment key={hour}>
                  <div className="hour-label">{fmtSlotSpan(hour)}</div>
                  {days.map((d) => {
                    const count = slotCounts[d.dayIndex * H + hIdx] ?? 0;
                    const isAll =
                      simEvent.people.length > 0 &&
                      count === simEvent.people.length;
                    const cls = isAll
                      ? 'heatmap-cell is-all'
                      : count > 0
                        ? 'heatmap-cell is-partial'
                        : 'heatmap-cell';
                    return (
                      <div
                        key={`${d.iso}-${hour}`}
                        className={cls}
                        title={`${d.long} ${fmtRange(hour, hour + 1, 'to')}: ${count} of ${simEvent.people.length} free`}
                      >
                        {count}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>

          {wins.length > 1 ? (
            <div className="options-section">
              <p className="kicker">Other options (tap to preview message)</p>
              {wins.slice(1, 3).map((w, i) => {
                const idx = i + 1;
                const isSel = selectedWinIdx === idx;
                return (
                  <OptionRow
                    key={`${w.day}-${w.start}-${w.end}`}
                    win={w}
                    people={simEvent.people}
                    start={simEvent.start}
                    variant={config.heroVariant}
                    selected={isSel}
                    onSelect={() => setSelectedWinIdx(isSel ? 0 : idx)}
                  />
                );
              })}
            </div>
          ) : null}

          <MessageBubble text={messageText} />

          <div className="actions-stack">
            <Button variant="primary" icon={<CopyIcon />} onClick={handleCopyMessage}>
              {config.copyButton}
            </Button>
            {shortEncoded.ok ? (
              <Button
                variant="secondary"
                onClick={() => onOpenAsRealPlan(simEvent, shortEncoded.payload)}
              >
                Open this demo as a real shareable link
              </Button>
            ) : null}
            <div className="inline-links">
              <Button variant="text" onClick={onCreateRealPlan}>
                Create your own plan
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
