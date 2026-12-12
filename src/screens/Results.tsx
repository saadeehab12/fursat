import React, { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { HeroWindow } from '../components/HeroWindow';
import { CopyIcon, ShareIcon } from '../components/Icons';
import { MessageBubble } from '../components/MessageBubble';
import { OptionRow } from '../components/OptionRow';
import { decodeEvent, encodeEvent } from '../lib/codec';
import { dayLabel, fmtRange } from '../lib/dates';
import { countNewReplies, mergeEvents } from '../lib/merge';
import { buildInviteMessage, buildResultMessage } from '../lib/message';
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
  linkKind: 'g' | 's' | 'z';
  currentPayload: string;
  onLinkUpdated: (kind: 'g' | 's' | 'z', payload: string, ev: PlanEvent) => void;
  onMerged: (merged: PlanEvent, kind: 'g' | 's' | 'z', payload: string) => void;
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
  const [shortening, setShortening] = useState(false);

  const wins = useMemo(() => bestWindows(event, 3, 1), [event]);
  const isInviteOnly = event.people.length === 1;
  const hasNoOverlap = event.people.length !== 1 && wins.length === 0;
  const isFullMatch =
    !isInviteOnly && !hasNoOverlap && hasFullGroupMatch(event, wins);
  const totalSlots = event.days * (event.b - event.a);

  useEffect(() => {
    setSelectedWinIdx(0);
  }, [event]);

  const activeWin = wins[selectedWinIdx] ?? wins[0];
  const primaryWin = wins[0];
  const celebrationKey =
    isFullMatch && primaryWin
      ? `${event.id}:${event.people.length}:${primaryWin.day}-${primaryWin.start}-${primaryWin.end}`
      : null;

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

  async function handleToggleShortLink() {
    if (shortening) return;
    setShortening(true);
    try {
      if (isShortActive) {
        if (!stdPreview.ok) {
          onToast('Standard link exceeds 2000 chars — keeping short link.');
          return;
        }
        onLinkUpdated('g', stdPreview.payload, event);
        onToast('Switched to standard link');
      } else {
        const best = await encodeShortestLink(event);
        if (!best.ok) {
          onToast('This plan has too many replies for one link.');
          return;
        }
        if (best.kind === 'z') {
          const verified = await decodeCompressedEvent(best.payload);
          if (!verified) {
            if (shtPreview.ok) {
              onLinkUpdated('s', shtPreview.payload, event);
              onToast('Shortened group link!');
              return;
            }
            onToast('Could not compress link — try again.');
            return;
          }
        }
        onLinkUpdated(best.kind, best.payload, event);
        onToast('Shortened group link!');
      }
    } finally {
      setShortening(false);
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
    if (extracted.kind === 'g') friendEvent = decodeEvent(extracted.payload);
    else if (extracted.kind === 's') friendEvent = decodeShortEvent(extracted.payload);
    else friendEvent = await decodeCompressedEvent(extracted.payload);

    if (!friendEvent) {
      onToast('That link looks broken.');
      return;
    }

    const merged = mergeEvents(event, friendEvent);
    if ('error' in merged) {
      onToast('That link is for a different plan.');
      return;
    }

    if (isShortActive) {
      const encoded = await encodeShortestLink(merged);
      if (!encoded.ok) {
        onToast('This plan has too many replies for one link. Start a new plan.');
        return;
      }
      const added = countNewReplies(event, merged);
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
      const added = countNewReplies(event, merged);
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
      onToast('This plan has too many replies for one link. Start a new plan.');
      return;
    }
    const added = countNewReplies(event, merged);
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
    linkKind === 'z'
      ? 'Compressed (#/z/)'
      : linkKind === 's'
        ? 'Binary (#/s/)'
        : 'Standard (#/g/)';

  const shortLinkControl = (
    <div className="short-link-box">
      <div className="short-link-info">
        <span className="short-link-title">
          {isShortActive ? 'Short link active' : 'Make group link shorter'}
        </span>
        <span className="short-link-meta">
          {isShortActive
            ? `${linkBadge} · ${currentLen} chars${savingsPct > 0 ? ` (${savingsPct}% shorter)` : ''}`
            : shtPreview.ok
              ? `${linkBadge} · ${currentLen} chars → shrink to ~${shtPreview.payload.length} chars`
              : `${linkBadge} · ${currentLen} chars`}
        </span>
      </div>
      <button
        type="button"
        className="quick-toggle"
        aria-pressed={isShortActive}
        disabled={shortening}
        onClick={handleToggleShortLink}
      >
        {isShortActive ? 'Shorter ON' : 'Shorten link'}
      </button>
    </div>
  );

  const mergeBox = (
    <details className="merge-details">
      <summary className="merge-summary">Add a friend&apos;s reply</summary>
      <p className="merge-help">
        Two friends replied from an older link? Paste one friend&apos;s link
        below to combine everyone&apos;s hours.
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

  if (isInviteOnly) {
    const onlyPerson = event.people[0];
    return (
      <>
        <section>
          <p className="kicker">{event.title}</p>
          <h1 className="display-h1" style={{ marginTop: 4 }}>
            Invite your group
          </h1>
          <p className="subtitle">{config.inviteSubtitle(onlyPerson.name)}</p>
        </section>

        <div className="results-split">
          <div className="surface-card">
            <p className="kicker">Who&apos;s in so far</p>
            <div className="roster-list">
              {event.people.map((p, idx) => {
                const count = maskToSlots(p.mask, totalSlots).filter(Boolean).length;
                return (
                  <div key={p.name} className="roster-item">
                    <span className="roster-left">
                      <Avatar name={p.name} index={idx} />
                      <span className="roster-name">{p.name}</span>
                    </span>
                    <span className="roster-count">{count}h free</span>
                  </div>
                );
              })}
            </div>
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
          <p className="kicker">{event.title}</p>
          <h1 className="display-h1" style={{ marginTop: 4 }}>
            No shared hour yet
          </h1>
          <p className="subtitle">{config.noOverlapSubtitle}</p>
        </section>

        <div className="surface-card" style={{ maxWidth: 540 }}>
          <div className="actions-stack">
            <Button variant="primary" onClick={onHome}>
              Make a new plan
            </Button>
            <div className="inline-links">
              <Button variant="text" onClick={onChangeSlots}>
                Change my slots
              </Button>
            </div>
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
            <div className="roster-list">
              {event.people.map((person, idx) => {
                const isFreeForSelected = activeWin.free.includes(idx);
                const freeCount = maskToSlots(person.mask, totalSlots).filter(
                  Boolean,
                ).length;
                return (
                  <div key={person.name} className="roster-item">
                    <span className="roster-left">
                      <Avatar name={person.name} index={idx} />
                      <span className="roster-name">{person.name}</span>
                    </span>
                    <span className="roster-count">
                      {isFreeForSelected ? 'Free then' : 'Busy then'} · {freeCount}h total
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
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
