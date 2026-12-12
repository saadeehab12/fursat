import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { CopyIcon, ShareIcon } from '../components/Icons';
import { HeroWindow } from '../components/HeroWindow';
import { MessageBubble } from '../components/MessageBubble';
import { OptionRow } from '../components/OptionRow';
import { decodeEvent, encodeEvent, extractPayloadFromInput } from '../lib/codec';
import { dayLabel, fmtRange } from '../lib/dates';
import { countNewReplies, mergeEvents } from '../lib/merge';
import { buildInviteMessage, buildResultMessage } from '../lib/message';
import { savePlan } from '../lib/storage';
import { bestWindows } from '../lib/windows';
import { useTheme } from '../themes';
import type { PlanEvent } from '../types';

type ResultsProps = {
  event: PlanEvent;
  currentUrl: string;
  onMerged: (merged: PlanEvent, payload: string) => void;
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
  currentUrl,
  onMerged,
  onChangeSlots,
  onHome,
  onToast,
}: ResultsProps) {
  const { config } = useTheme();
  const [pasteInput, setPasteInput] = useState('');
  const [selectedWinIdx, setSelectedWinIdx] = useState(0);

  const wins = useMemo(() => bestWindows(event, 3, 1), [event]);
  const isInviteOnly = event.people.length === 1;
  const hasNoOverlap = event.people.length !== 1 && wins.length === 0;

  useEffect(() => {
    setSelectedWinIdx(0);
  }, [event]);

  const activeWin = wins[selectedWinIdx] ?? wins[0];

  const messageText = useMemo(() => {
    if (isInviteOnly || !activeWin) {
      return buildInviteMessage(event, currentUrl);
    }
    return buildResultMessage(event, activeWin, currentUrl);
  }, [event, activeWin, currentUrl, isInviteOnly]);

  const waUrl = `https://wa.me/?text=${encodeURIComponent(messageText)}`;
  const canWebShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function handleCopy() {
    const ok = await copyText(messageText);
    onToast(ok ? 'Copied' : 'Could not copy automatically');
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

  function handleMergeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = extractPayloadFromInput(pasteInput);
    if (!payload) {
      onToast('That link looks broken.');
      return;
    }

    const friendEvent = decodeEvent(payload);
    if (!friendEvent) {
      onToast('That link looks broken.');
      return;
    }

    const merged = mergeEvents(event, friendEvent);
    if ('error' in merged) {
      onToast('That link is for a different plan.');
      return;
    }

    const encoded = encodeEvent(merged);
    if (!encoded.ok) {
      onToast('This plan has too many replies for one link. Start a new plan.');
      return;
    }

    const added = countNewReplies(event, merged);
    savePlan(merged);
    setPasteInput('');
    onMerged(merged, encoded.payload);
    onToast(
      added > 0
        ? `Merged ${added} new ${added === 1 ? 'reply' : 'replies'}`
        : 'Already up to date',
    );
  }

  if (isInviteOnly) {
    const onlyPerson = event.people[0];
    return (
      <>
        <Header step={2} planTitle={event.title} onHome={onHome} />

        <section>
          <p className="kicker">{event.title}</p>
          <h1 className="display-h2" style={{ marginTop: 4 }}>
            Invite your group
          </h1>
          <p className="subtitle">{config.inviteSubtitle(onlyPerson.name)}</p>
        </section>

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
            <Button variant="text" onClick={onChangeSlots}>
              Change my slots
            </Button>
            <Button variant="text" onClick={onHome}>
              New plan
            </Button>
          </div>
        </div>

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
      </>
    );
  }

  if (hasNoOverlap) {
    return (
      <>
        <Header step={2} planTitle={event.title} onHome={onHome} />

        <section>
          <p className="kicker">{event.title}</p>
          <h1 className="display-h2" style={{ marginTop: 4 }}>
            No shared hour yet
          </h1>
          <p className="subtitle">{config.noOverlapSubtitle}</p>
        </section>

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
      </>
    );
  }

  const topWin = wins[0];
  const topDay = dayLabel(event.start, topWin.day);
  const topTimeText = `${topDay.long}, ${fmtRange(topWin.start, topWin.end, 'to')}`;
  const otherWins = wins.slice(1, 3);

  return (
    <>
      <Header step={2} planTitle={event.title} onHome={onHome} />

      <section>
        <p className="kicker">{config.resultsKicker}</p>
        <h1 className="display-h2" style={{ marginTop: 4 }}>
          {topTimeText}
        </h1>
      </section>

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
          <Button variant="text" onClick={onChangeSlots}>
            Change my slots
          </Button>
          <Button variant="text" onClick={onHome}>
            New plan
          </Button>
        </div>
      </div>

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
    </>
  );
}
