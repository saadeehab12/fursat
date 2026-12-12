<div align="center">

# Fursat · فرصت

**Find the hour everyone is free — with zero backend.**

*30 WhatsApp messages bachao. Ek link mein scene set karo.*

[![Zero Backend](https://img.shields.io/badge/backend-zero%20(URL%20fragment)-B4411F?style=flat-square)](#how-it-works)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-2A1D16?style=flat-square)](#run-locally)
[![Vitest](https://img.shields.io/badge/tested%20with-Vitest-00A69C?style=flat-square)](#run-locally)
[![Themes](https://img.shields.io/badge/themes-Chai%20%7C%20Truck%20Art-FFD23F?style=flat-square)](#themes)

[How It Works](#how-it-works) · [Themes](#themes) · [Run Locally](#run-locally) · [Deploy to Vercel](#deploy)

</div>

---

## Why Fursat?

Every group chat has the exact same problem: *"Kab milna hai?"* — followed by 30 messages, 4 voice notes, and *"inshallah dekhte hain"*.

**Fursat** (Urdu for *free time*) solves it in one forwarded link:

1. **Create a plan** — pick a title, any number of days (1–60), and up to all 24 hours per day.
2. **Share on WhatsApp** — send the generated link to your group chat.
3. **Tap or drag to mark hours** — each friend opens the link, paints their free slots in 10 seconds, and taps Send.
4. **Best shared window + ready-to-send message** — Fursat ranks the best overlapping windows and builds a WhatsApp reply with the updated link.
5. **Forward & merge** — replies accumulate directly inside the `#` URL fragment, and concurrent replies can be combined via **Add a friend's reply**.

```mermaid
sequenceDiagram
    actor Organizer
    participant App as Fursat (Browser Only)
    actor Friends as WhatsApp Group

    Organizer->>App: Create plan ("Quiz prep", Mon–Sat, 2–8 pm)
    App-->>Organizer: Link with #/g/<payload>
    Organizer->>Friends: Forward link on WhatsApp
    Friends->>App: Open link, drag-paint free hours
    Note over App: Packs slots into bitmask<br/>Re-encodes into #/g/<payload>
    App-->>Friends: Ranked best window + prefilled WhatsApp message
    Friends->>Organizer: Forward updated link (server never sees plan data)
```

---

## How It Works

<details>
<summary><strong>1. Zero-Backend URL Codec & Bitmask Wire Format</strong> (click to expand)</summary>

All plan state travels inside the URL hash fragment (`https://<host>/#/g/<payload>`), which browsers **never send to HTTP servers**.

- **Slot packing (`src/lib/slots.ts`)**: For `D` days and `H` hours/day, a person's availability is a `boolean[D * H]` array packed into `ceil(D * H / 8)` bytes (`byte i >> 3`, `bit i & 7`), then base64url-encoded.
- **Compact JSON wire payload (`src/lib/codec.ts`)**:
  ```json
  {"v":1,"i":"k3x9ab","t":"Quiz prep","s":"2026-12-14","n":6,"a":14,"b":20,"p":[["Ali","AAAgBA",12345]]}
  ```
- **Untrusted input hardening**: `decodeEvent()` strictly validates version, ID format, control-character-free strings, real calendar dates, hour bounds, mask byte length, participant cap (`<= 20`), and URL size (`<= 2000` chars). Any tampered or truncated link renders the safe error recovery screen without crashing.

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
  App.tsx                 # Hash router + website shell + theme provider
  router.ts               # Parse and format #/, #/create, #/demo, #/g|s|z/<payload>
  themes.ts               # Chai & Truck Art configs, Desi taglines, font loader
  types.ts                # PlanEvent, Person, ThemeId
  lib/
    dates.ts              # Local calendar dates, nextMonday, fmtRange
    slots.ts              # Bitmask packing <-> base64url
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
  screens/
    Landing.tsx  Create.tsx  Demo.tsx  Pick.tsx  Results.tsx  ErrorPanel.tsx
  styles/
    tokens.css  base.css  components.css
```

</details>

---

## Decisions & Limits

- **Local wall-clock times**: All times are local; made for groups in one city (no timezone conversion).
- **Bounds**: Up to 20 participants, 1–60 days, and up to full 24-hour daily allocation, bounded by a 2000-character URL ceiling.
- **Privacy**: `<meta name="referrer" content="no-referrer">` prevents leaking `#` links via referrers. All user-entered strings are auto-escaped by React (no `dangerouslySetInnerHTML`).
- **Offline-ready**: Static bundle; once loaded, everything works offline (only Google Fonts are fetched externally).

<details>
<summary><strong>Judge & Engineering FAQ</strong> (click to expand)</summary>

- **Where is the data stored?** Nowhere on a server — all replies live in the URL `#` fragment, which browsers never transmit in HTTP requests.
- **What if two people reply at the exact same time?** Paste one link into *Add a friend's reply* on Results, or let Fursat auto-merge with your locally saved copy.
- **What happens if someone tampers with or truncates a link?** `decodeEvent` rejects malformed base64url, bad dates, wrong mask lengths, and control characters, showing the *This link looks broken* recovery screen.

</details>

---

## Deploy

Fursat is a static Vite SPA with hash-based routing (`#/`), so it deploys directly on **Vercel's Hobby (free) tier** with zero servers, rewrites, or environment variables:

1. Run `npm run verify` locally (runs `tsc --noEmit`, `vitest run`, and `vite build`).
2. Quick multi-person check: create a plan, mark hours, click **Copy link only**, open it in a fresh **Incognito/Private** window as Friend 2, mark overlapping hours, and confirm everyone's free times + celebratory confetti trigger on Results.
3. Push this repository to GitHub (`main` branch).
4. Import the repository on [Vercel](https://vercel.com/new) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
5. Deploy — every push to `main` builds and deploys automatically.

---

## AI Disclosure

Built with AI-assisted coding during the hackathon following the Fursat MVP architecture and design specification.
