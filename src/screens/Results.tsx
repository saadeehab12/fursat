import React, { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { HeroWindow } from '../components/HeroWindow';
import { CopyIcon, ShareIcon } from '../components/Icons';
import { MessageBubble } from '../components/MessageBubble';
import { OptionRow } from '../components/OptionRow';
import { decodeEvent, encodeEvent } from '../lib/codec';
import { dayLabel, fmtRange, fmtSlotSpan } from '../lib/dates';
import { countNewReplies, mergeEvents } from '../lib/merge';
import { buildInviteMessage, buildResultMessage } from '../lib/message';
import {
  ensurePlanInCloud,
  fetchPlanFromCloud,
  submitReplyToCloud,
  summarizePersonSlots,
} from '../lib/planSync';
import {
  decodeCompressedEvent,
  decodeShortEvent,
  encodeShortEvent,
  encodeShortestLink,
  extractLinkFromInput,
} from '../lib/shortCodec';
import { maskToSlots } from '../lib/slots';
import { savePlan } from '../lib/storage';
import { bestWindows, hasFullGroupMatch } from '../lib/windows';
import { formatPlanHash } from '../router';
import { useTheme } from '../themes';
import type { PlanEvent } from '../types';

type ResultsProps = {
  event: PlanEvent;
  linkKind: 'p' | 'g' | 's' | 'z';
  currentPayload: string;
  onLinkUpdated: (kind: 'p' | 'g' | 's' | 'z', payload: string, ev: PlanEvent) => void;
  onMerged: (merged: PlanEvent, kind: 'p' | 'g' | 's' | 'z', payload: string) => void;
  onChangeSlots: () => void;
  onHome: () => void;
  onToast: (msg: string) => void;
};

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function Results({
  event,
  linkKind,
  currentPayload,
  onLinkUpdated,
  onMerged,
  onChangeSlots,
  onHome,
  onToast,
}: ResultsProps) {
  const { config } = useTheme();
  const [pasteInput, setPasteInput] = useState('');
  const [selectedWinIdx, setSelectedWinIdx] = useState(0);
  const [switchingLink, setSwitchingLink] = useState(false);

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

  const slotCounts = useMemo(() => {
    const counts = new Array<number>(totalSlots).fill(0);
    for (const p of event.people) {
      const arr = maskToSlots(p.mask, totalSlots);
      for (let i = 0; i < totalSlots; i++) {
        if (arr[i]) counts[i]++;
      }
    }
    return counts;
  }, [event.people, totalSlots]);

  const wins = useMemo(() => bestWindows(event, 3, 1), [event]);
  const isInviteOnly = event.people.length === 1;
  const hasNoOverlap = event.people.length !== 1 && wins.length === 0;
  const isFullMatch =
    !isInviteOnly && !hasNoOverlap && hasFullGroupMatch(event, wins);

  useEffect(() => {
    setSelectedWinIdx(0);
  }, [event]);

  const activeWin = wins[selectedWinIdx] ?? wins[0];
  const primaryWin = wins[0];
  const celebrationKey =
    isFullMatch && primaryWin
      ? `${event.id}:${event.people.length}:${primaryWin.day}-${primaryWin.start}-${primaryWin.end}`
      : null;

  const isLiveActive = linkKind === 'p';
  const isShortActive = linkKind === 's' || linkKind === 'z';
  const stdPreview = useMemo(() => encodeEvent(event), [event]);
  const shtPreview = useMemo(() => encodeShortEvent(event), [event]);

  const activeHash = formatPlanHash(currentPayload, linkKind);
  const currentUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${activeHash}`
      : activeHash;

  const stdLen = stdPreview.ok ? stdPreview.payload.length : null;
  const currentLen = currentPayload.length;
  const savingsPct =
    stdLen && currentLen < stdLen
      ? Math.round(((stdLen - currentLen) / stdLen) * 100)
      : 0;

  const messageText = useMemo(() => {
    if (isInviteOnly || !activeWin) {
      return buildInviteMessage(event, currentUrl);
    }
    return buildResultMessage(event, activeWin, currentUrl);
  }, [event, activeWin, currentUrl, isInviteOnly]);

  const waUrl = `https://wa.me/?text=${encodeURIComponent(messageText)}`;
  const canWebShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function handleSwitchToLive() {
    if (switchingLink) return;
    setSwitchingLink(true);
    try {
      await ensurePlanInCloud(event);
      savePlan(event);
      onLinkUpdated('p', event.id, event);
      onToast('Switched to live shared link!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operationType')) {
        throw err;
      }
      onToast('Could not reach live sync — keeping offline link.');
    } finally {
      setSwitchingLink(false);
    }
  }

  async function handleToggleShortOrOffline() {
    if (switchingLink) return;
    setSwitchingLink(true);
    try {
      if (isLiveActive || !isShortActive) {
        const best = await encodeShortestLink(event);
        if (!best.ok) {
          onToast('Too many replies for an offline snapshot — keep using the live link.');
          return;
        }
        if (best.kind === 'z') {
          const verified = await decodeCompressedEvent(best.payload);
          if (!verified) {
            if (shtPreview.ok) {
              onLinkUpdated('s', shtPreview.payload, event);
              onToast(
                isLiveActive
                  ? 'Switched to offline short link snapshot'
                  : 'Shortened group link!',
              );
              return;
            }
            onToast('Could not build offline snapshot — try again.');
            return;
          }
        }
        onLinkUpdated(best.kind, best.payload, event);
        onToast(
          isLiveActive
            ? 'Switched to offline short link snapshot'
            : 'Shortened group link!',
        );
      } else {
        if (!stdPreview.ok) {
          onToast('Standard link exceeds 2000 chars — keeping short link.');
          return;
        }
        onLinkUpdated('g', stdPreview.payload, event);
        onToast('Switched to standard link');
      }
    } finally {
      setSwitchingLink(false);
    }
  }

  async function handleCopy() {
    const ok = await copyText(messageText);
    onToast(ok ? 'Copied' : 'Could not copy automatically');
  }

  async function handleCopyLinkOnly() {
    const ok = await copyText(currentUrl);
    onToast(ok ? 'Copied shareable link' : 'Could not copy automatically');
  }

  async function handleShare() {
    if (canWebShare) {
      try {
        await navigator.share({ text: messageText });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    window.location.assign(waUrl);
  }

  async function handleMergeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const extracted = extractLinkFromInput(pasteInput);
    if (!extracted) {
      onToast('That link looks broken.');
      return;
    }

    let friendEvent: PlanEvent | null = null;
    if (extracted.kind === 'p') {
      try {
        friendEvent = await fetchPlanFromCloud(extracted.payload);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('operationType')) {
          throw err;
        }
        friendEvent = null;
      }
    } else if (extracted.kind === 'g') {
      friendEvent = decodeEvent(extracted.payload);
    } else if (extracted.kind === 's') {
      friendEvent = decodeShortEvent(extracted.payload);
    } else {
      friendEvent = await decodeCompressedEvent(extracted.payload);
    }

    if (!friendEvent) {
      onToast('That link looks broken.');
      return;
    }

    const merged = mergeEvents(event, friendEvent);
    if ('error' in merged) {
      onToast('That link is for a different plan.');
      return;
    }

    const added = countNewReplies(event, merged);

    if (isLiveActive) {
      try {
        await ensurePlanInCloud({ ...merged, people: [] });
        const beforeByName = new Map(
          event.people.map((p) => [p.name.trim().toLowerCase(), p]),
        );
        for (const p of merged.people) {
          const prev = beforeByName.get(p.name.trim().toLowerCase());
          if (!prev || prev.mask !== p.mask || p.u > prev.u) {
            await submitReplyToCloud(merged, p);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('operationType')) {
          throw err;
        }
        onToast('Offline — saved merged reply locally.');
      }
      savePlan(merged);
      setPasteInput('');
      onMerged(merged, 'p', event.id);
      onToast(
        added > 0
          ? `Merged ${added} new ${added === 1 ? 'reply' : 'replies'}`
          : 'Already up to date',
      );
      return;
    }

    if (isShortActive) {
      const encoded = await encodeShortestLink(merged);
      if (!encoded.ok) {
        onToast('Too many replies for an offline link. Switching to live link.');
        await ensurePlanInCloud(merged);
        savePlan(merged);
        setPasteInput('');
        onMerged(merged, 'p', event.id);
        return;
      }
      savePlan(merged);
      setPasteInput('');
      onMerged(merged, encoded.kind, encoded.payload);
      onToast(
        added > 0
          ? `Merged ${added} new ${added === 1 ? 'reply' : 'replies'}`
          : 'Already up to date',
      );
      return;
    }

    const stdEncoded = encodeEvent(merged);
    if (stdEncoded.ok) {
      savePlan(merged);
      setPasteInput('');
      onMerged(merged, 'g', stdEncoded.payload);
      onToast(
        added > 0
          ? `Merged ${added} new ${added === 1 ? 'reply' : 'replies'}`
          : 'Already up to date',
      );
      return;
    }

    const fallbackShort = await encodeShortestLink(merged);
    if (!fallbackShort.ok) {
      onToast('Too many replies for an offline link. Switching to live link.');
      await ensurePlanInCloud(merged);
      savePlan(merged);
      setPasteInput('');
      onMerged(merged, 'p', event.id);
      return;
    }
    savePlan(merged);
    setPasteInput('');
    onMerged(merged, fallbackShort.kind, fallbackShort.payload);
    onToast(
      added > 0
        ? `Merged ${added} new ${added === 1 ? 'reply' : 'replies'} (short link)`
        : 'Already up to date',
    );
  }

  const linkBadge =
    linkKind === 'p'
      ? `Live link (#/p/${event.id})`
      : linkKind === 'z'
        ? 'Compressed (#/z/)'
        : linkKind === 's'
          ? 'Binary (#/s/)'
          : 'Standard (#/g/)';

  const shortLinkControl = (
    <div className="short-link-box">
      <div className="short-link-info">
        <span className="short-link-title">
          {isLiveActive
            ? 'Live shared link active'
            : isShortActive
              ? 'Offline short link'
              : 'Offline standard link'}
        </span>
        <span className="short-link-meta">
          {isLiveActive
            ? `Same URL (#/p/${event.id}) updates live when anyone replies`
            : isShortActive
              ? `${linkBadge} · ${currentLen} chars${savingsPct > 0 ? ` (${savingsPct}% shorter)` : ''}`
              : shtPreview.ok
                ? `${linkBadge} · ${currentLen} chars`
                : `${linkBadge} · ${currentLen} chars`}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {!isLiveActive ? (
          <button
            type="button"
            className="quick-toggle"
            disabled={switchingLink}
            onClick={handleSwitchToLive}
          >
            Use live link
          </button>
        ) : null}
        <button
          type="button"
          className="quick-toggle"
          aria-pressed={isShortActive}
          disabled={switchingLink}
          onClick={handleToggleShortOrOffline}
        >
          {isLiveActive
            ? 'Offline snapshot'
            : isShortActive
              ? 'Standard URL'
              : 'Shorten link'}
        </button>
      </div>
    </div>
  );

  const mergeBox = (
    <details className="merge-details">
      <summary className="merge-summary">Add a friend&apos;s reply</summary>
      <p className="merge-help">
        Someone replied via an offline link? Paste their link below to pull
        their hours into this group result.
      </p>
      <form className="merge-form" onSubmit={handleMergeSubmit}>
        <label className="sr-only" htmlFor="merge-link-input">
          Paste a friend&apos;s Fursat link
        </label>
        <input
          id="merge-link-input"
          className="field-input"
          type="text"
          placeholder="Paste a friend's Fursat link"
          value={pasteInput}
          onChange={(e) => setPasteInput(e.target.value)}
        />
        <button type="submit" className="merge-btn">
          Merge
        </button>
      </form>
    </details>
  );

  const isWideGrid = days.length > 7;
  const overlapMatrix = (
    <div className="field">
      <div className="field-label-row">
        <span className="field-label">
          Everyone&apos;s availability ({event.people.length})
        </span>
        <span className="field-hint">Highlighted = all free</span>
      </div>
      <div className="avail-grid-scroll">
        <div
          className={`demo-heatmap-grid${isWideGrid ? ' is-wide' : ''}`}
          style={{ '--cols': days.length } as React.CSSProperties}
          role="region"
          aria-label="Group overlap matrix"
        >
          <div className="grid-corner">
            <span className="grid-corner-label">1h slot</span>
          </div>
          {days.map((d) => (
            <div
              key={d.iso}
              style={{
                textAlign: 'center',
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--muted)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <span>{d.short}</span>
              <span style={{ fontWeight: 500 }}>{d.dateNum}</span>
            </div>
          ))}
          {hours.map((hour, hIdx) => (
            <React.Fragment key={hour}>
              <div className="hour-label">{fmtSlotSpan(hour)}</div>
              {days.map((d) => {
                const count = slotCounts[d.dayIndex * H + hIdx] ?? 0;
                const isAll =
                  event.people.length > 0 && count === event.people.length;
                const cls = isAll
                  ? 'heatmap-cell is-all'
                  : count > 0
                    ? 'heatmap-cell is-partial'
                    : 'heatmap-cell';
                return (
                  <div
                    key={`${d.iso}-${hour}`}
                    className={cls}
                    title={`${d.long} ${fmtRange(hour, hour + 1, 'to')}: ${count} of ${event.people.length} free`}
                  >
                    {count}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );

  function renderRoster(activeWinFree?: number[]) {
    return (
      <div className="roster-list">
        {event.people.map((person, idx) => {
          const count = maskToSlots(person.mask, totalSlots).filter(Boolean).length;
          const summary = summarizePersonSlots(days, hours, person.mask, 3);
          const statusPrefix = activeWinFree
            ? activeWinFree.includes(idx)
              ? 'Free then · '
              : 'Busy then · '
            : '';
          return (
            <div key={person.name} className="roster-item">
              <span className="roster-left">
                <Avatar name={person.name} index={idx} />
                <span className="roster-text">
                  <span className="roster-name">{person.name}</span>
                  {summary ? <span className="roster-sub">{summary}</span> : null}
                </span>
              </span>
              <span className="roster-count">
                {statusPrefix}
                {count}h
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (isInviteOnly) {
    const onlyPerson = event.people[0];
    return (
      <>
        <section>
          <p className="kicker">{event.title}</p>
          <h1 className="display-h1" style={{ marginTop: 4 }}>
            Invite your group
          </h1>
          <p className="subtitle">
            {isLiveActive
              ? `${config.inviteSubtitle(onlyPerson.name)} As friends open this link and submit, their slots appear here automatically.`
              : config.inviteSubtitle(onlyPerson.name)}
          </p>
        </section>

        <div className="results-split">
          <div className="surface-card">
            <p className="kicker">Who&apos;s in so far ({event.people.length})</p>
            {renderRoster()}
            <div className="inline-links" style={{ justifyContent: 'flex-start' }}>
              <Button variant="text" onClick={onChangeSlots}>
                Change my slots
              </Button>
              <Button variant="text" onClick={onHome}>
                New plan
              </Button>
            </div>
          </div>

          <div className="surface-card">
            <p className="kicker">Share with your group</p>
            {shortLinkControl}
            <MessageBubble text={messageText} />

            <div className="actions-stack">
              {canWebShare ? (
                <Button variant="primary" icon={<ShareIcon />} onClick={handleShare}>
                  Share on WhatsApp
                </Button>
              ) : (
                <a
                  className="btn btn-primary"
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ShareIcon />
                  <span>Share on WhatsApp</span>
                </a>
              )}

              <Button variant="secondary" icon={<CopyIcon />} onClick={handleCopy}>
                Copy invite message
              </Button>
              <div className="inline-links">
                <Button variant="text" onClick={handleCopyLinkOnly}>
                  Copy link only
                </Button>
              </div>
            </div>

            {mergeBox}
          </div>
        </div>
      </>
    );
  }

  if (hasNoOverlap) {
    return (
      <>
        <section>
          <p className="kicker">
            {event.title} · {event.people.length} replies
          </p>
          <h1 className="display-h1" style={{ marginTop: 4 }}>
            No shared hour yet
          </h1>
          <p className="subtitle">{config.noOverlapSubtitle}</p>
        </section>

        <div className="results-split">
          <div className="surface-card">
            <div className="field">
              <span className="field-label">
                Group responses ({event.people.length})
              </span>
              {renderRoster()}
            </div>
            {overlapMatrix}
          </div>

          <div className="surface-card">
            <p className="kicker">Share or update</p>
            {shortLinkControl}
            <div className="actions-stack">
              <Button variant="primary" onClick={onChangeSlots}>
                Change my slots
              </Button>
              <Button variant="secondary" onClick={handleCopyLinkOnly}>
                Copy shareable link
              </Button>
              <div className="inline-links">
                <Button variant="text" onClick={onHome}>
                  Make a new plan
                </Button>
              </div>
            </div>
            {mergeBox}
          </div>
        </div>
      </>
    );
  }

  const topWin = wins[0];
  const topDay = dayLabel(event.start, topWin.day);
  const topTimeText = `${topDay.long}, ${fmtRange(topWin.start, topWin.end, 'to')}`;
  const otherWins = wins.slice(1, 3);

  return (
    <>
      <ConfettiBurst triggerKey={celebrationKey} />
      <section>
        <p className="kicker">
          {isFullMatch ? '100% match · ' : ''}
          {event.title} · {config.resultsKicker}
        </p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          {topTimeText}
        </h1>
      </section>

      <div className="results-split">
        <div className="surface-card">
          <HeroWindow
            win={topWin}
            people={event.people}
            start={event.start}
            variant={config.heroVariant}
          />

          {otherWins.length > 0 ? (
            <section className="options-section" aria-label="Other options">
              <p className="kicker">Other options (tap to preview message)</p>
              {otherWins.map((w, i) => {
                const optionIdx = i + 1;
                const isSelected = selectedWinIdx === optionIdx;
                return (
                  <OptionRow
                    key={`${w.day}-${w.start}-${w.end}`}
                    win={w}
                    people={event.people}
                    start={event.start}
                    variant={config.heroVariant}
                    selected={isSelected}
                    onSelect={() =>
                      setSelectedWinIdx(isSelected ? 0 : optionIdx)
                    }
                  />
                );
              })}
            </section>
          ) : null}

          <div className="field">
            <span className="field-label">
              Group responses ({event.people.length})
            </span>
            {renderRoster(activeWin.free)}
          </div>

          {overlapMatrix}
        </div>

        <div className="surface-card">
          <p className="kicker">Send to WhatsApp</p>
          {shortLinkControl}
          <MessageBubble text={messageText} />

          <div className="actions-stack">
            <Button variant="primary" icon={<CopyIcon />} onClick={handleCopy}>
              {config.copyButton}
            </Button>

            {canWebShare ? (
              <Button variant="secondary" icon={<ShareIcon />} onClick={handleShare}>
                Share on WhatsApp
              </Button>
            ) : (
              <a
                className="btn btn-secondary"
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ShareIcon />
                <span>Share on WhatsApp</span>
              </a>
            )}

            <div className="inline-links">
              <Button variant="text" onClick={handleCopyLinkOnly}>
                Copy link only
              </Button>
              <Button variant="text" onClick={onChangeSlots}>
                Change my slots
              </Button>
              <Button variant="text" onClick={onHome}>
                New plan
              </Button>
            </div>
          </div>

          {mergeBox}
        </div>
      </div>
    </>
  );
}
