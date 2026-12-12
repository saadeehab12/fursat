import React, { useState } from 'react';
import { Button } from '../components/Button';
import { HeroWindow } from '../components/HeroWindow';
import { LinkIcon } from '../components/Icons';
import { OptionRow } from '../components/OptionRow';
import { dayLabel, fmtRange } from '../lib/dates';
import { demoEvent } from '../lib/demo';
import { bestWindows } from '../lib/windows';
import { useTheme } from '../themes';

type LandingProps = {
  onNavigate: (hash: string) => void;
};

export function Landing({ onNavigate }: LandingProps) {
  const { theme, config } = useTheme();
  const [taglineIdx, setTaglineIdx] = useState(0);

  const demoWins = bestWindows(demoEvent, 2, 1);
  const topWin = demoWins[0];
  const topDay = dayLabel(demoEvent.start, topWin.day);
  const topTimeText = `${topDay.long}, ${fmtRange(topWin.start, topWin.end, 'to')}`;

  const activeTagline =
    config.createTaglines[taglineIdx % config.createTaglines.length];

  return (
    <>
      <section className="hero-split" aria-label="Introduction">
        <div className="hero-copy">
          <p className="kicker">One-link live group scheduling</p>
          <h1 className="display-hero">
            {theme === 'b'
              ? 'Kab free ho, bhai? Find the hour in one link.'
              : 'Find the hour everyone is free. No sign-up.'}
          </h1>
          <p className="subtitle">
            Stop wasting 30 WhatsApp messages on &ldquo;kab milna hai?&rdquo;.
            Pick your days and hours, share one short link, and let friends
            tap or drag when they&apos;re free.
          </p>
          <button
            type="button"
            className="tagline-btn"
            onClick={() => setTaglineIdx((i) => i + 1)}
            title="Tap for another Desi tagline"
          >
            &ldquo;{activeTagline}&rdquo;
          </button>

          <div className="hero-cta-row">
            <Button
              variant="primary"
              icon={<LinkIcon />}
              onClick={() => onNavigate('#/create')}
            >
              Make a Plan
            </Button>
            <Button variant="text" onClick={() => onNavigate('#/demo')}>
              Try 5-person live demo
            </Button>
          </div>
        </div>

        <aside className="surface-card" aria-label="Live example preview">
          <div className="field-label-row">
            <span className="kicker">Live example · {demoEvent.title}</span>
            <span className="field-hint">5 friends</span>
          </div>

          <h2 className="display-h2">{topTimeText}</h2>

          <HeroWindow
            win={topWin}
            people={demoEvent.people}
            start={demoEvent.start}
            variant={config.heroVariant}
          />

          {demoWins[1] ? (
            <OptionRow
              win={demoWins[1]}
              people={demoEvent.people}
              start={demoEvent.start}
              variant={config.heroVariant}
              onSelect={() => onNavigate('#/demo')}
            />
          ) : null}

          <Button variant="secondary" onClick={() => onNavigate('#/demo')}>
            Edit everyone&apos;s slots in Live Demo
          </Button>
        </aside>
      </section>

      <section id="how-it-works" aria-label="How Fursat works">
        <div className="section-head">
          <p className="kicker">How it works</p>
          <h2 className="display-h1">Four steps, zero sign-up</h2>
          <p className="subtitle">
            Everyone uses the exact same short link — replies sync live in real
            time, and nobody ever needs an account or app install.
          </p>
        </div>

        <div className="steps-grid">
          <article className="editorial-card">
            <span className="editorial-num">01</span>
            <h3 className="display-h3">Pick any days &amp; hours</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              Choose 1 to 60 days and any hour window, including full 24-hour
              allocation for sprints or trips.
            </p>
          </article>

          <article className="editorial-card">
            <span className="editorial-num">02</span>
            <h3 className="display-h3">Share one short link</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              Fursat gives your group one short link that updates live whenever
              anyone adds slots — plus offline snapshot links if you prefer.
            </p>
          </article>

          <article className="editorial-card">
            <span className="editorial-num">03</span>
            <h3 className="display-h3">Friends paint &amp; forward</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              Tap or drag across free hours in seconds on mobile or desktop,
              then forward the updated WhatsApp message.
            </p>
          </article>

          <article className="editorial-card">
            <span className="editorial-num">04</span>
            <h3 className="display-h3">See when all are free</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              Fursat ranks the longest windows where the most people overlap
              and writes your ready-to-send reply.
            </p>
          </article>
        </div>
      </section>

      <section aria-label="Key capabilities">
        <div className="proof-strip">
          <div className="proof-cell">
            <span className="proof-value">0</span>
            <span className="proof-label">Sign-ups, passwords, or installs</span>
          </div>
          <div className="proof-cell">
            <span className="proof-value">24h</span>
            <span className="proof-label">Full-day &amp; 1–60 day grids</span>
          </div>
          <div className="proof-cell">
            <span className="proof-value">~50%</span>
            <span className="proof-label">Shorter URLs with short-link mode</span>
          </div>
          <div className="proof-cell">
            <span className="proof-value">20</span>
            <span className="proof-label">Friends per shared WhatsApp link</span>
          </div>
        </div>
      </section>

      <section id="faq" aria-label="Frequently asked questions">
        <div className="section-head">
          <p className="kicker">Questions</p>
          <h2 className="display-h1">Private by design</h2>
        </div>

        <div className="faq-grid">
          <article className="editorial-card">
            <h3 className="display-h3">Does the original link update for everyone?</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              Yes! Live links (<code>#/p/</code>) sync each friend&apos;s slots
              in real time so everyone opening that same link sees every update
              automatically.
            </p>
          </article>

          <article className="editorial-card">
            <h3 className="display-h3">
              What if two friends reply at the same time?
            </h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              On a live link, everyone&apos;s hours merge in real time without
              forwarding new links. On offline links, paste a friend&apos;s URL
              into <strong>Add a friend&apos;s reply</strong>.
            </p>
          </article>

          <article className="editorial-card">
            <h3 className="display-h3">Can I use an offline URL-only link instead?</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              Yes — toggle live mode off or tap <strong>Offline snapshot</strong>{' '}
              on Results to pack everything into compressed URL fragments (
              <code>#/s/</code> or <code>#/z/</code>).
            </p>
          </article>

          <article className="editorial-card">
            <h3 className="display-h3">Do friends need an account or timezone?</h3>
            <p className="subtitle" style={{ marginTop: 0, fontSize: 14 }}>
              No sign-up and no timezone math. All times are local wall-clock
              hours made for groups in one city.
            </p>
          </article>
        </div>
      </section>

      <section className="cta-banner" aria-label="Get started">
        <div>
          <p className="kicker">Ready in 10 seconds</p>
          <h2 className="display-h2" style={{ marginTop: 4 }}>
            Set your next hangout without the group-chat chaos.
          </h2>
          <p className="subtitle">
            Chai, quiz prep, cricket, or a trip — get everyone on the same page
            in one forwarded link.
          </p>
        </div>
        <div className="cta-banner-actions">
          <Button variant="primary" onClick={() => onNavigate('#/create')}>
            Make a Plan
          </Button>
          <Button variant="secondary" onClick={() => onNavigate('#/demo')}>
            Open Live Demo
          </Button>
        </div>
      </section>
    </>
  );
}
