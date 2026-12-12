<div align="center">

# Fursat · فرصت

**Find the hour everyone is free — with one live shared link.**

*30 WhatsApp messages bachao. Ek link mein scene set karo.*

[![Live Sync](https://img.shields.io/badge/sync-Firebase%20Firestore%20live-B4411F?style=flat-square)](#how-it-works)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-2A1D16?style=flat-square)](#run-locally)
[![Vitest](https://img.shields.io/badge/tested%20with-Vitest-00A69C?style=flat-square)](#run-locally)
[![Themes](https://img.shields.io/badge/themes-Chai%20%7C%20Truck%20Art-FFD23F?style=flat-square)](#themes)

[How It Works](#how-it-works) · [Themes](#themes) · [Run Locally](#run-locally) · [Deploy to Vercel](#deploy)

</div>

---

## Why Fursat?

Every group chat has the exact same problem: *"Kab milna hai?"* — followed by 30 messages, 4 voice notes, and *"inshallah dekhte hain"*.

**Fursat** (Urdu for *free time*) solves it in one shared link:

1. **Create a plan** — pick a title, any number of days (1–60), and up to all 24 hours per day.
2. **Share one link on WhatsApp** — send the short live link (`#/p/<planId>`) to your group chat.
3. **Everyone marks hours on the same link** — each friend opens the original link, paints their free slots in 10 seconds, and taps Send.
4. **Live results & ready-to-send message** — everyone with that same link sees every reply live, plus an overlap grid showing everyone's hours, the best shared window, celebratory confetti on 100% match, and a ready-to-send WhatsApp message.
5. **Optional offline snapshots** — switch any plan to `#/s/` (binary) or `#/z/` (compressed) URL-fragment links whenever you want zero-server sharing.

```mermaid
sequenceDiagram
    actor Organizer
    participant App as Fursat (Web + Firestore)
    actor Friends as WhatsApp Group

    Organizer->>App: Create plan ("Quiz prep", Mon–Sat, 2–8 pm)
    App-->>Organizer: Live link #/p/<planId>
    Organizer->>Friends: Share ONE link on WhatsApp
    Friends->>App: Open original link, drag-paint free hours
    Note over App: Saves reply to Firestore<br/>Broadcasts via onSnapshot to all viewers
    App-->>Organizer: Live update on the same #/p/<planId> URL
    App-->>Friends: Everyone's hours + 100% overlap match + WhatsApp message
```

---

## How It Works

<details>
<summary><strong>1. Live Cloud Sync (#/p/) + Offline URL Codec (#/g/, #/s/, #/z/)</strong> (click to expand)</summary>

- **Live Shared Plans (`src/lib/planSync.ts`)**: Plans are stored at `/plans/{planId}` and each participant's bitmask reply is stored at `/plans/{planId}/replies/{replyId}` with real-time `onSnapshot` listeners. Hardened `firestore.rules` enforce unenumerable plan IDs (`allow list: if false` on `/plans`), strict schema & mask-length validation against parent plan bounds, and bounded reply queries (`limit <= 25`).
- **Offline Snapshot URLs (`src/lib/slots.ts`, `src/lib/codec.ts`, `src/lib/shortCodec.ts`)**: For `D` days and `H` hours/day, availability packs into `ceil(D * H / 8)` base64url bitmask bytes inside `#/g/` (JSON), `#/s/` (binary), or `#/z/` (`deflate-raw`) URL fragments with untrusted-input validation.

</details>

<details>
<summary><strong>2. Maximal Shared-Window Algorithm</strong> (click to expand)</summary>

`bestWindows()` in `src/lib/windows.ts` scans every day for **maximal continuous intervals**:

- A window `(day, start..end)` for a free set `S` is maximal if it cannot be extended 1 hour earlier or 1 hour later without someone in `S` becoming busy.
- Ranks candidates by:
  1. Most people free (`free.length` descending)
  2. Longest continuous duration (`end - start` descending)
  3. Earliest day (`day` ascending)
  4. Earliest hour (`start` ascending)
- Returns up to 3 non-overlapping windows (plus lets you tap any backup option on Results to preview its WhatsApp message).

</details>

<details>
<summary><strong>3. Concurrent Reply Merging</strong> (click to expand)</summary>

Because there is no central database, two friends replying from the same original link create two different updated links.

- **Manual merge**: Paste a friend's link into **Add a friend's reply** on the Results screen to combine both links (`mergeEvents` deduplicates by lowercase name, keeps the newer timestamp `u`, and caps at 20 participants).
- **Auto-merge**: Fursat caches plans locally in `localStorage` and automatically merges newer saved replies when reopening a plan link on the same device.

</details>

---

## Themes

Switch live with `?theme=a` or `?theme=b`, or via the subtle theme switcher below the panel. Change the default in `src/lib/storage.ts` (`DEFAULT_THEME`).

| Theme | ID | Aesthetic | Copy Tone |
| :--- | :--- | :--- | :--- |
| **Chai** *(default)* | `a` | Warm cream card, espresso hero, terracotta accents, Fraunces + Noto Nastaliq Urdu (`فرصت`) | *"30 WhatsApp messages bachao."* |
| **Truck Art** | `b` | Sunburst yellow canvas, bold black borders, offset shadows, magenta + teal stripes, Bricolage Grotesque | *"Horn OK please! Bahana nahi chalega."* |

---

## Run Locally

```bash
npm install
npm run dev
```

Run full pre-deploy verification (typecheck + tests + production build):

```bash
npm run verify
```

<details>
<summary><strong>Project Layout</strong> (click to expand)</summary>

```text
src/
  App.tsx                 # Hash router + live Firestore sync + website shell
  firebase.ts             # Firebase app & Firestore SDK initialization
  router.ts               # Parse and format #/, #/create, #/demo, #/p|g|s|z/<payload>
  themes.ts               # Chai & Truck Art configs, Desi taglines, font loader
  types.ts                # PlanEvent, Person, ThemeId
  lib/
    dates.ts              # Local calendar dates, nextMonday, fmtRange, fmtSlotSpan
    slots.ts              # Bitmask packing <-> base64url
    planSync.ts           # Firestore real-time plan & reply sync + free-hours formatter
    codec.ts              # Standard JSON URL codec (#/g/) + untrusted validation
    shortCodec.ts         # Compact binary (#/s/) & deflate-raw (#/z/) short links
    windows.ts            # Maximal shared free-window ranking
    merge.ts              # Case-insensitive union merge + reply counter
    message.ts            # WhatsApp invite & result message builders
    storage.ts            # localStorage helpers (name, recent plans, theme)
    demo.ts               # 5-person "Quiz prep" fixture (#/demo)
    *.test.ts             # Unit + end-to-end flow tests
  components/
    Navbar.tsx  Footer.tsx  AvailabilityGrid.tsx  HeroWindow.tsx  ConfettiBurst.tsx
    OptionRow.tsx  MessageBubble.tsx  Button.tsx  Field.tsx  Avatar.tsx  Toast.tsx
    ErrorBoundary.tsx
  screens/
    Landing.tsx  Create.tsx  Demo.tsx  Pick.tsx  Results.tsx  ErrorPanel.tsx
  styles/
    tokens.css  base.css  components.css
```

</details>

---

## Decisions & Limits

- **Local wall-clock times**: All times are local; made for groups in one city (no timezone conversion).
- **Bounds**: Up to 20 participants, 1–60 days, and up to full 24-hour daily allocation.
- **Privacy & Security**: No sign-up required; `<meta name="referrer" content="no-referrer">` prevents leaking `#` links via referrers, React auto-escapes all strings, and `firestore.rules` block plan enumeration while validating every bitmask write.

<details>
<summary><strong>Judge & Engineering FAQ</strong> (click to expand)</summary>

- **Does the original link update for everyone?** Yes — `#/p/<planId>` links stay identical for everyone and sync live via Firestore `onSnapshot` across browsers and devices.
- **What if we want offline / zero-server links?** Switch any plan to an offline `#/s/` or `#/z/` snapshot anytime; concurrent replies can still be combined via *Add a friend's reply*.
- **What happens if someone tampers with a link?** `decodeEvent` and `fetchPlanFromCloud` reject invalid IDs, bad dates, wrong mask lengths, and control characters, showing the *This link looks broken* recovery screen.

</details>

---

## Deploy

Fursat is a static Vite SPA backed by Firebase Firestore, so it deploys for free on **Vercel Hobby** + **Firebase Spark (free) tier**:

1. Run `npm run verify` locally (runs `tsc --noEmit`, `vitest run`, and `vite build`).
2. Multi-browser live check: create a plan (`#/p/...`), mark hours, copy link, open that exact same URL in an **Incognito/Private** window as Friend 2, submit overlapping hours, and confirm BOTH browsers update live with everyone's hours and confetti on 100% match.
3. Review `firestore.rules` before broad public launch (`npx eslint firestore.rules` validates security rules cleanly).
4. Push this repository to GitHub (`main` branch) and import it on [Vercel](https://vercel.com/new) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
5. Deploy — every push to `main` builds and deploys automatically.

---

## AI Disclosure

Built with AI-assisted coding during the hackathon following the Fursat MVP architecture and design specification.
