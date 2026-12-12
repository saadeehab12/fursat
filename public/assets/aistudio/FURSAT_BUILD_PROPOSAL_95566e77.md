# Fursat: MVP Build Proposal (for the AI builder)

You are the AI builder. Read this whole file before writing any code. It is the single source of truth. The human is Saad, a CS student building this for a one-feature-app hackathon (banao.pk). Everything here is decided, so do not re-debate it. Ask the human only when you are truly blocked.

---

## 0. Rules for how you work

1. **Repo name is `fursat`.** Create it on GitHub (public) in the first step and push to it.
2. **Push after every milestone** in section 11 (one commit per milestone, minimum). Never leave more than one milestone unpushed. A single giant final commit is not acceptable.
3. After each milestone run `npm run typecheck && npm run test && npm run build`. Fix failures before committing.
4. After each push, print one line: `PUSHED: <commit message>`.
5. Do not add dependencies beyond section 4. No UI libraries, no CSS frameworks, no analytics, no backend, no API keys, no AI or network calls at runtime.
6. Keep files small and readable. Prefer plain functions in `src/lib`.
7. If a git push fails (auth), stop and tell the human the exact command to run. Do not skip pushing.
8. If anything here is ambiguous, pick the simplest option, note it in `README.md` under "Decisions", and continue.

Do exactly this first:

```bash
npm create vite@latest fursat -- --template react-ts
cd fursat
npm install
npm install -D vitest
git init -b main
gh repo create fursat --public --source=. --remote=origin   # or create it on github.com and add the remote
git add -A && git commit -m "chore: scaffold Vite React TS app" && git push -u origin main
```

---

## 1. Product

**Fursat** (Urdu for free time) finds the hour when everyone in a group is free.

The loop:
1. Organizer creates a plan (title, days, hours) and gets a link.
2. Organizer sends the link to the WhatsApp group.
3. Each friend opens it, taps or drags the hours they are free, and taps Send.
4. The app shows the best shared window and generates a ready-to-send WhatsApp message with an updated link.
5. Friends forward the updated link, so the group's answers accumulate inside the link itself.

**One feature only:** shared free-slot finding. No chat, no accounts, no calendar sync, no notifications.

**The headline technical idea: zero backend.** All state travels in the URL fragment (`#...`), which browsers never send to a server. No database, no API, no cost, nothing stored about users.

---

## 2. Hard constraints

- Free to build and run: static site on Vercel's free hosting, no paid services, no AI at runtime.
- Works on a cheap Android phone in Chrome. Mobile-first.
- Works offline once loaded (nothing needs the network except fonts).
- Privacy: the server never sees any plan data (fragment only).
- Max 20 participants per plan. Max 7 days. Max 14 hours per day. Slot = 1 hour.
- Times are wall-clock times, with no timezone conversion. Add a README note saying "All times are local; made for groups in one city."

---

## 3. Scoring context (what judges will see)

Unverified: the human will confirm the real rules on the banao.pk page. Assume judges want a live working demo on a public URL, built during the event, with a clear problem, a polished UI, and a short pitch.

Award categories this should target: **Forwarded many times** (strongest, every link is a forward), **Why didn't I think of that**, **Solo carry**, **Shut up and take my money** (weak, it is free), **In the larger national interest** (weak).

So: demo polish and a smooth live flow matter more than extra features. Cut features before cutting polish.

---

## 4. Tech stack (fixed)

- Vite + React 18 + TypeScript (strict mode)
- Plain CSS with CSS custom properties (no Tailwind, no component libraries)
- Vitest for unit tests of `src/lib`
- Node 20+
- Fonts via Google Fonts `<link>` (`display=swap`), loaded per theme (section 9)
- Hash-based routing written by hand (about 30 lines). No router library.

`package.json` scripts: `dev`, `build`, `preview`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`).

---

## 5. Repository layout

```
fursat/
  index.html
  package.json  vite.config.ts  tsconfig.json  README.md
  public/
    favicon.svg
    manifest.webmanifest
  src/
    main.tsx
    App.tsx                 # reads route, renders a screen
    router.ts               # parse/format hash routes
    types.ts
    lib/
      dates.ts              # nextMonday, dayLabel, fmtHour, fmtRange
      slots.ts              # boolean[] <-> bitmask bytes
      codec.ts              # event <-> URL payload, validation
      windows.ts            # best shared windows algorithm
      merge.ts              # merge two events with the same id
      message.ts            # WhatsApp text builders
      storage.ts            # localStorage helpers (name, recent plans, theme)
      demo.ts               # the 5-person demo event
      *.test.ts
    components/
      Panel.tsx  Header.tsx  Button.tsx  Field.tsx
      AvailabilityGrid.tsx  HeroWindow.tsx  OptionRow.tsx
      MessageBubble.tsx  Avatar.tsx  Toast.tsx
    screens/
      Create.tsx  Pick.tsx  Results.tsx
    styles/
      tokens.css  base.css  components.css
```

---

## 6. Data model and link format

### Types (`src/types.ts`)

```ts
export type Person = {
  name: string;   // 1..16 chars
  mask: string;   // base64url of bitmask bytes (see below)
  u: number;      // minutes since 2026-01-01T00:00:00Z when last updated
};

export type PlanEvent = {
  v: 1;
  id: string;     // 6 chars [a-z0-9], random at creation
  title: string;  // 1..40 chars
  start: string;  // "YYYY-MM-DD" first day (local calendar date)
  days: number;   // 1..7
  a: number;      // first hour 0..23 (e.g. 14 = 2 pm)
  b: number;      // last hour exclusive, a < b <= 24, (b - a) <= 14
  people: Person[]; // max 20
};
```

### Slot indexing

`H = b - a` hours per day. Slot index = `dayIndex * H + (hour - a)`. The total number of slots is `days * H`.
A person's availability is `boolean[]` of that length. The mask packs it: bit `i` lives in byte `i >> 3` at bit position `i & 7`. Byte length = `ceil(days * H / 8)`.

### Wire format

Compact JSON with short keys, then UTF-8, then base64url (no padding):

```json
{"v":1,"i":"k3x9ab","t":"Quiz prep","s":"2026-12-14","n":6,"a":14,"b":20,"p":[["Ali","AAAgBA",12345]]}
```

Key map: `i`=id, `t`=title, `s`=start, `n`=days, `a`, `b`, `p`=people as `[name, mask, u]`.

URL shape: `https://<host>/#/g/<payload>`

Reference helpers (`codec.ts`):

```ts
const te = new TextEncoder();
const td = new TextDecoder();

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const MAX_URL_LENGTH = 2000;
export function encodeEvent(ev: PlanEvent): { ok: true; payload: string } | { ok: false; reason: 'too_long' } { /* ... */ }
export function decodeEvent(payload: string): PlanEvent | null { /* parse + validateEvent, null on any failure, never throws */ }
```

### Validation rules (`validateEvent`), all required, because links are untrusted input

- `v === 1`; `id` matches `/^[a-z0-9]{4,8}$/`
- `title` is a string of 1..40 chars; person `name` is 1..16 chars; both reject control characters
- `start` matches `YYYY-MM-DD` and is a real calendar date
- `days` is an integer 1..7; `a`, `b` are integers with `0 <= a < b <= 24` and `b - a <= 14`
- `people.length <= 20`; every `mask` decodes to exactly `ceil(days*(b-a)/8)` bytes; `u` is an integer `>= 0`
- Anything invalid means `decodeEvent` returns `null` and the UI shows the "This link looks broken" screen.
- Render all text through React (auto-escaped). **Never** use `dangerouslySetInnerHTML`.

### Merge (`merge.ts`)

```ts
export function mergeEvents(a: PlanEvent, b: PlanEvent): PlanEvent | { error: 'different_plan' }
```
- Plans are the same only if `id`, `start`, `days`, `a`, `b` all match (title taken from `a`). Otherwise return `{ error: 'different_plan' }`.
- Union people by lowercase name. If the same name appears in both, keep the one with the larger `u`.
- Cap at 20 people, dropping the oldest `u` first.
- Sort people by name for stable output.

This is how two friends who replied from the same old link get combined: someone pastes a friend's link into the "Add a friend's reply" box (or the app auto-merges with the locally saved copy of the same plan id).

---

## 7. The algorithm: best shared windows (`windows.ts`)

Goal: find time windows where as many people as possible are free for a continuous stretch.

```ts
export type Win = {
  day: number;      // day index
  start: number;    // first hour (e.g. 17)
  end: number;      // exclusive end hour (e.g. 19)
  free: number[];   // indexes into ev.people who are free for the whole window
  busy: number[];   // everyone else
};

export function bestWindows(ev: PlanEvent, limit = 3, minHours = 1): Win[]
```

Definition: a window `(day, s..e)` is **maximal** if, for the set S of people free in every slot of the window, you cannot extend the window by one slot on either side without someone in S becoming busy.

Reference implementation:

```ts
export function bestWindows(ev: PlanEvent, limit = 3, minHours = 1): Win[] {
  const H = ev.b - ev.a;
  const N = ev.people.length;
  if (N === 0) return [];
  const total = ev.days * H;
  const avail = ev.people.map((p) => maskToSlots(p.mask, total));
  const at = (i: number, d: number, s: number) => avail[i][d * H + s];

  const build = (minPeople: number): Win[] => {
    const out: Win[] = [];
    for (let d = 0; d < ev.days; d++) {
      for (let s = 0; s < H; s++) {
        let set = ev.people.map((_, i) => i).filter((i) => at(i, d, s));
        for (let e = s; e < H; e++) {
          set = set.filter((i) => at(i, d, e));
          if (set.length < minPeople) break;                       // sets only shrink
          if (e - s + 1 < minHours) continue;
          const canGrowRight = e + 1 < H && set.every((i) => at(i, d, e + 1));
          const canGrowLeft = s > 0 && set.every((i) => at(i, d, s - 1));
          if (canGrowRight || canGrowLeft) continue;               // not maximal
          const free = [...set];
          const busy = ev.people.map((_, i) => i).filter((i) => !free.includes(i));
          out.push({ day: d, start: ev.a + s, end: ev.a + e + 1, free, busy });
        }
      }
    }
    return out;
  };

  let wins = build(Math.max(1, Math.ceil(N / 2)));
  if (wins.length === 0) wins = build(1); // relax if nobody overlaps much

  wins.sort(
    (x, y) =>
      y.free.length - x.free.length ||           // more people first
      (y.end - y.start) - (x.end - x.start) ||   // then longer
      x.day - y.day ||                            // then earlier day
      x.start - y.start,                          // then earlier time
  );

  // keep the top windows, skipping any that overlap one already chosen on the same day
  const picked: Win[] = [];
  for (const w of wins) {
    const overlaps = picked.some((p) => p.day === w.day && w.start < p.end && p.start < w.end);
    if (!overlaps) picked.push(w);
    if (picked.length === limit) break;
  }
  return picked;
}
```

`maskToSlots(mask: string, total: number): boolean[]` and `slotsToMask(slots: boolean[]): string` live in `slots.ts`.

### Test fixture (`demo.ts` + `windows.test.ts`), this is also the demo data

Plan: id `demo01`, title `Quiz prep`, start `2026-12-14` (a Monday), days 6 (Mon..Sat), `a=14`, `b=20` (2 pm..8 pm).

Free hours per person (hour = start of the 1-hour slot):

| Person | Free slots (day, hours) |
|---|---|
| Ali | Tue 18; Thu 17,18; Fri 16; Sat 15,16 |
| Maryam | Mon 14; Thu 17,18,19; Fri 16; Sat 15,16 |
| Saad | Tue 18; Thu 17,18; Fri 16; Sat 15,16 |
| Hira | Tue 18; Thu 17,18; Fri 16 |
| Zain | Thu 17,18; Sat 15,16 |

Expected `bestWindows(demoEvent)` result (exactly 3, in this order):
1. Thu 17-19, free = Ali, Maryam, Saad, Hira, Zain (5 of 5)
2. Sat 15-17, free = Ali, Maryam, Saad, Zain, busy = Hira (4 of 5, longer than Fri so it ranks higher)
3. Fri 16-17, free = Ali, Maryam, Saad, Hira, busy = Zain (4 of 5)

Also test: empty plan returns `[]`; one person returns their own windows; nobody free returns `[]`; maximality (no sub-window of Thu 17-19 appears); roundtrip `slotsToMask`/`maskToSlots` for lengths 1, 8, 9, 36, 98.

---

## 8. Screens and behavior

Router: `#/` is Create. `#/g/<payload>` is the plan (Pick or Results). `#/demo` loads the demo event and redirects to `#/g/<demo payload>` with Results shown. Unknown or broken payload shows an error panel with a "Make a new plan" button.

### 8.1 Create (`#/`) (new, not mocked; follow the same tokens)

- Header (wordmark), kicker "New plan", h1 `Naya plan`, subtitle "Pick the days and hours. Your friends mark theirs."
- Field: **What's the plan?** (text, max 40, placeholder "Quiz prep", required)
- Field: **First day** (`<input type="date">`, default = next Monday, never in the past)
- Field: **How many days?** chips 3 4 5 6 7 (default 6)
- Field: **Hours** two selects From / To (default 2 pm to 8 pm, options 6 am..11 pm, enforce 1..14 hours)
- Primary button: **Make the link** → creates event with a random id and no people, goes to Pick for the organizer.
- Text link below: **See a demo group** → `#/demo`
- If `localStorage` has recent plans, show up to 3 under "Your recent plans" (title + first day). P1.

### 8.2 Pick (design: left phone in the mockups)

Layout, top to bottom (gap 16px): Header, heading block, name field (only if the visitor has no saved name), availability grid, footer (count text + primary button pinned to the bottom).

- Heading block: kicker `Group · {title}`, h1, subtitle (copy per theme, section 9.4).
- **AvailabilityGrid** (section 10) fully interactive.
- Footer: "**{n} hours marked.** Everything travels inside the link." and the primary button **Send my slots to the group**.
- Button disabled until a name is entered and at least 1 hour is marked.
- On submit: add or replace my `Person` in the event (name, mask, `u = now`), re-encode, set `location.hash`, save name and the merged event to `localStorage`, and switch to Results. If `encodeEvent` returns `too_long`, show a toast: "This plan has too many replies for one link. Start a new plan."
- Secondary text link "See results" if at least one person already replied.

### 8.3 Results (design: right phone in the mockups)

Top to bottom: Header, best-window hero, other options, WhatsApp message bubble, copy/share buttons, merge box.

- **Hero** (HeroWindow): uses `bestWindows(ev)[0]`.
  - Label: "Everyone is free" if `free.length === people.length`, else "{free} of {N} free" plus "{names} busy".
  - Big text: `Thursday, 5 to 7 pm` (full weekday, `fmtRange`).
  - Shows each person who is free (avatar or chip per theme).
- **Other options**: `bestWindows(ev)[1..2]`, each row = day + short time range, "{x} of {N}", and "{names} busy".
- **Message bubble**: the exact WhatsApp text that will be sent (see 8.4).
- Primary button **Copy message for WhatsApp** (clipboard, then toast "Copied"). Secondary button **Share on WhatsApp** opens `https://wa.me/?text=` + `encodeURIComponent(message)`. If `navigator.share` exists, use it for the Share button instead.
- Small link **Change my slots** → back to Pick prefilled with my mask.
- **Add a friend's reply** (collapsed by default): one text input "Paste a friend's Fursat link" + **Merge**. On merge: parse the pasted URL's payload, `mergeEvents`, update hash, toast "Merged {n} new replies". On `different_plan`: toast "That link is for a different plan."
- **Empty states**
  - Only the organizer exists (N = 1, no friends yet): hero is replaced by an "Invite your group" card with the invite message bubble and the Share button primary.
  - No window found (everyone empty or no overlap): hero reads "No shared hour yet" with "Try widening the hours or days." and a button to start a new plan.
- Nothing is saved on a server. Auto-merge on open: if `localStorage` has a saved copy with the same `id`, merge it with the opened link before rendering (P1).

### 8.4 WhatsApp message text (`message.ts`)

- Invite (nobody has replied yet): `Fursat: {title}. Tap the hours you are free, it takes 20 seconds: {url}`
- Result, everyone free: `Fursat: {Weekday} {range} works for all {N} of us. Confirm? {url}`
- Result, not everyone: `Fursat: {Weekday} {range} works for {x} of {N} ({names} busy). Confirm? {url}`

`url` is the current full URL including the `#/g/<payload>`. `range` examples: `5-7 pm`, `11 am-1 pm`, `12-2 pm`. Use a plain hyphen or "to". Use "to" in UI text and a hyphen in the WhatsApp text.

### 8.5 Interaction details

- **Drag to paint:** pointer down on a cell sets paint mode = the opposite of that cell's current state; dragging over other cells applies the same state. Release anywhere ends painting.
- **Tap a day header** to toggle that whole day (if all on then clear, else set all).
- **Clear all** text button under the grid.
- Grid cells use `touch-action: none` so dragging doesn't scroll the page.
- Keyboard: cells are real `<button>`s. Space/Enter toggles (handle `onClick` only when `event.detail === 0`, so pointer taps don't double-toggle). Arrow keys move focus (P1).

Grid core (pointer handling lives on the grid container):

```tsx
const paint = useRef<boolean | null>(null);

function onPointerDown(e: React.PointerEvent, i: number) {
  e.preventDefault();
  paint.current = !value[i];
  set(i, paint.current);
}
function onPointerMove(e: React.PointerEvent) {
  if (paint.current === null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]');
  if (el) set(Number(el.getAttribute('data-slot')), paint.current);
}
useEffect(() => {
  const end = () => { paint.current = null; };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
}, []);
```

---

## 9. Design system: converting the mockups into code

Four design directions were mocked up as phone-sized panels (A Chai, B Truck Art, C Midnight, D Soft). **Implement all four as themes switched by a `data-theme` attribute on `<html>`**, with the default set by one constant `DEFAULT_THEME = 'a'` in `storage.ts`. In development, `?theme=b` switches and remembers the choice in `localStorage`. The human will pick the final theme at the end, so switching must be one line.

Build **Theme A pixel-faithful first (P0)**. Then B, C, D via tokens plus the small variants in 9.5 (P1).

### 9.1 Layout (all themes)

- Page: full-height flex, centered, `background: var(--bg-canvas)`, padding 16px (40px on screens >= 768px).
- **Panel**: `width: min(100%, 400px)`, `min-height: 720px` (desktop), background, border, radius and shadow from tokens, padding `24px 20px`, flex column, gap 16px. On phones the panel fills the width.
- **Header** row: height 40px, wordmark left, step indicator right.
- **Grid**: `display: grid; grid-template-columns: 28px repeat(var(--cols), minmax(0, 1fr)); gap: 4px;`
  - Row 0: empty corner + day headers (weekday short, 12px, bold, with day-of-month underneath in the muted color).
  - Each next row: time label (hour 12h number only, 12px, right-aligned, padding-right 4px) + one cell button per day.
  - Cell: `height: 44px; border-radius: var(--cell-radius); border: var(--cell-bw) solid var(--cell-off-bd); background: var(--cell-off-bg)`. `[aria-pressed="true"]` uses the `-on-` tokens. Selected cells must also differ in **lightness**, not just hue.
  - Caption near the grid: hours shown as "2 pm to 8 pm".
- **Primary button**: height `var(--btn-h)`, radius `var(--btn-radius)`, background `var(--btn-bg)`, color `var(--btn-ink)`, border `var(--btn-border)`, shadow `var(--btn-shadow)`, font 16px bold, icon 20px stroke icon + label centered with 10px gap.
- Footer on Pick and the buttons on Results are pushed to the bottom with `margin-top: auto`.
- Touch targets >= 44px. Body text >= 14px. Contrast >= 4.5:1 for text (all token pairs below were chosen to pass).
- Focus ring: `outline: 3px solid var(--accent); outline-offset: 2px` on every interactive element.
- Respect `prefers-reduced-motion` (no transitions beyond 150ms colour changes).
- Icons: inline stroke SVG (2-2.4px stroke, rounded caps). No emoji.

### 9.2 Tokens (`styles/tokens.css`)

```css
/* THEME A: Chai (default) */
:root, [data-theme="a"] {
  --bg-canvas:#E9DEC9; --panel-bg:#FBF6EB; --panel-border:1px solid #D8C9AB;
  --panel-radius:28px; --panel-shadow:none;
  --ink:#2A1D16; --muted:#6B5A4C; --accent:#B4411F; --accent-ink:#FFFFFF;
  --cell-off-bg:#EFE4CE; --cell-off-bd:#DCCDAE; --cell-on-bg:#B4411F; --cell-on-bd:#8F3218;
  --cell-radius:10px; --cell-bw:1px;
  --hero-bg:#2A1D16; --hero-ink:#FBF6EB; --hero-sub:#D9CBB5; --hero-radius:18px;
  --hero-border:none; --hero-shadow:none;
  --row-bg:#FFFCF4; --row-border:1px solid #D8C9AB; --row-radius:14px;
  --bubble-bg:#EFE4CE; --bubble-ink:#2A1D16; --bubble-radius:14px; --bubble-border:none;
  --btn-bg:#B4411F; --btn-ink:#FFFFFF; --btn-radius:14px; --btn-h:52px;
  --btn-border:0; --btn-shadow:none;
  --font-body:'DM Sans', system-ui, sans-serif;
  --font-display:'Fraunces', Georgia, serif; --font-mono:ui-monospace, monospace;
  --display-weight:700; --display-tracking:-0.5px; --h1-size:32px;
  --band-display:none; --band-bg:none;
  --av-1:#F2C9B8; --av-2:#D9E3C0; --av-3:#F3DDA0; --av-4:#CFE0E6; --av-5:#E3CDE8; --av-ink:#2A1D16; --av-border:none;
}

/* THEME B: Truck Art */
[data-theme="b"] {
  --bg-canvas:#FFD23F; --panel-bg:#FFFDF2; --panel-border:3px solid #141414;
  --panel-radius:22px; --panel-shadow:8px 8px 0 #141414;
  --ink:#141414; --muted:#3A3A3A; --accent:#E6007E; --accent-ink:#141414;
  --cell-off-bg:#FFF3C4; --cell-off-bd:#141414; --cell-on-bg:#E6007E; --cell-on-bd:#141414;
  --cell-radius:8px; --cell-bw:2px;
  --hero-bg:#E6007E; --hero-ink:#141414; --hero-sub:#141414; --hero-radius:18px;
  --hero-border:3px solid #141414; --hero-shadow:5px 5px 0 #141414;
  --row-bg:#FFFFFF; --row-border:2px solid #141414; --row-radius:12px;
  --bubble-bg:#BDF0E8; --bubble-ink:#141414; --bubble-radius:14px 14px 14px 4px; --bubble-border:2px solid #141414;
  --btn-bg:#E6007E; --btn-ink:#141414; --btn-radius:14px; --btn-h:54px;
  --btn-border:3px solid #141414; --btn-shadow:4px 4px 0 #141414;
  --font-body:'Space Grotesk', system-ui, sans-serif;
  --font-display:'Bricolage Grotesque', system-ui, sans-serif;
  --display-weight:800; --display-tracking:-1px; --h1-size:36px;
  --band-display:block;
  --band-bg:repeating-linear-gradient(90deg,#E6007E 0,#E6007E 14px,#00A69C 14px,#00A69C 28px,#FFD23F 28px,#FFD23F 42px,#141414 42px,#141414 56px);
  --av-1:#FFD23F; --av-2:#00A69C; --av-3:#FFFDF2; --av-4:#FF8A65; --av-5:#B8C4FF; --av-ink:#141414; --av-border:2px solid #141414;
}

/* THEME C: Midnight */
[data-theme="c"] {
  --bg-canvas:#0A100D; --panel-bg:#111A15; --panel-border:1px solid #25362D;
  --panel-radius:24px; --panel-shadow:none;
  --ink:#E8F0EC; --muted:#9AAFA5; --accent:#2BD38A; --accent-ink:#04170D;
  --cell-off-bg:#18241E; --cell-off-bd:#26362E; --cell-on-bg:#2BD38A; --cell-on-bd:#7BE9B8;
  --cell-radius:8px; --cell-bw:1px;
  --hero-bg:#0D1511; --hero-ink:#E8F0EC; --hero-sub:#9AAFA5; --hero-radius:16px;
  --hero-border:1px solid #2BD38A; --hero-shadow:none;
  --row-bg:transparent; --row-border:1px solid #25362D; --row-radius:12px;
  --bubble-bg:#0D1511; --bubble-ink:#9AAFA5; --bubble-radius:12px; --bubble-border:1px solid #25362D;
  --btn-bg:#2BD38A; --btn-ink:#04170D; --btn-radius:12px; --btn-h:52px;
  --btn-border:0; --btn-shadow:none;
  --font-body:'Inter', system-ui, sans-serif; --font-display:'Inter', system-ui, sans-serif;
  --font-mono:'JetBrains Mono', ui-monospace, monospace;
  --display-weight:600; --display-tracking:-0.8px; --h1-size:30px;
  --band-display:none; --band-bg:none;
}

/* THEME D: Soft */
[data-theme="d"] {
  --bg-canvas:#E9E4FF; --panel-bg:#FFFFFF; --panel-border:0;
  --panel-radius:32px; --panel-shadow:0 12px 32px rgba(91,61,245,0.14);
  --ink:#1E1B3A; --muted:#5E5A80; --accent:#5B3DF5; --accent-ink:#FFFFFF;
  --cell-off-bg:#F1EEFF; --cell-off-bd:#E0DAFF; --cell-on-bg:#5B3DF5; --cell-on-bd:#4528D6;
  --cell-radius:12px; --cell-bw:1px;
  --hero-bg:#D3F5E5; --hero-ink:#0A3D2A; --hero-sub:#0B5E3E; --hero-radius:24px;
  --hero-border:none; --hero-shadow:none;
  --row-bg:#F6F4FF; --row-border:0; --row-radius:18px;
  --bubble-bg:#EEEAFF; --bubble-ink:#1E1B3A; --bubble-radius:20px 20px 20px 6px; --bubble-border:none;
  --btn-bg:#5B3DF5; --btn-ink:#FFFFFF; --btn-radius:28px; --btn-h:56px;
  --btn-border:0; --btn-shadow:none;
  --font-body:'Plus Jakarta Sans', system-ui, sans-serif;
  --font-display:'Plus Jakarta Sans', system-ui, sans-serif;
  --display-weight:800; --display-tracking:-0.8px; --h1-size:31px;
  --band-display:none; --band-bg:none;
  --av-1:#FFB8A1; --av-2:#B9C7FF; --av-3:#FFE08A; --av-4:#E3B8F5; --av-5:#FFFFFF; --av-ink:#1E1B3A; --av-border:3px solid #D3F5E5;
}
```

### 9.3 Fonts per theme

| Theme | Google Fonts families to load |
|---|---|
| A | Fraunces (opsz 9..144, wght 500;700), DM Sans (400;500;700), Noto Nastaliq Urdu (500) |
| B | Bricolage Grotesque (opsz 12..96, wght 700;800), Space Grotesk (500;700) |
| C | Inter (400;500;600), JetBrains Mono (500;700) |
| D | Plus Jakarta Sans (500;700;800) |

`index.html` loads only the default theme's fonts. When another theme is activated at runtime, inject its `<link>` once. Always keep the system-font fallback in the stacks.

### 9.4 Per-theme copy and variants

| | A Chai | B Truck Art | C Midnight | D Soft |
|---|---|---|---|---|
| Wordmark | "Fursat" (Fraunces 700, 26px) + Urdu `فرصت` (Noto Nastaliq Urdu, 17px, line-height 2, accent color, `lang="ur" dir="rtl"`) | "fursat" lowercase (Bricolage 800, 28px) | green rounded-square logo (24px, inner 8px dark dot) + "fursat" (Inter 600, 18px) | violet circle (34px) with a clock icon + "Fursat" (800, 20px) |
| Pick h1 | Aap kab free hain? | Kab free ho, bhai? | When are you free? | Kab milna hai? |
| Pick subtitle | Tap the hours you can make it. Next week, 2 pm to 8 pm. | Tap every hour you can make it. | Tap the hours that work. | Tap the hours you're free. |
| Pick kicker | `Group · {title}` uppercase muted | `{title} · 1 of 2` | `{title}` mono uppercase accent | pill chip `{title} · {N} friends` |
| Step indicator | text "Step 1 of 2" | rotated teal sticker "no sign-up" (pick) / "{title} · 2 of 2" (results) | mono "01 / 02" | two bars, active one in accent |
| Pick button label | Send my slots to the group | Send to the group | Share my availability | Send to the group |
| Result hero style | dark card, avatars row + names line | magenta card, 42px time, black pill "5 of 5 free" | outlined card, 5 dots + name chips | mint card, check circle, overlapped avatars |
| Other-option row | text left, "4 of 5 · Zain busy" right | "4/5" yellow badge + time + "Zain busy" | two lines + 5-dot indicator | time + busy label + progress bar (width = free/N) |
| Copy button label | Copy message for WhatsApp | Copy for WhatsApp | Copy message for WhatsApp | Copy message for WhatsApp |

Theme B extra: a 14px stripe band at the very top of the panel using `--band-bg`, shown only when `--band-display: block`.

Implement variants as a `data-hero="dark|pop|outline|mint"` attribute plus a small `themeConfig` object (copy strings, wordmark, step-style) in `src/themes.ts` read via a `useTheme()` hook. Do not fork screens per theme.

### 9.5 Structure to mirror (screen skeletons)

Pick:
```
<Panel>
  <Header wordmark stepIndicator />
  <section> kicker, h1 (display font), subtitle (muted, 15px) </section>
  <Field label="Your name" />            // only if no saved name
  <AvailabilityGrid .../>
  <footer margin-top:auto>
    <p><strong>{n} hours marked.</strong> Everything travels inside the link.</p>
    <Button primary icon="send">Send my slots to the group</Button>
  </footer>
</Panel>
```

Results:
```
<Panel>
  <Header .../>
  <section> kicker "Best time for everyone", h2 "Thursday, 5 to 7 pm" </section>
  <HeroWindow variant=.../>               // free people shown per theme
  <section> label "Other options" + <OptionRow/> x2 </section>
  <MessageBubble>{whatsAppText}</MessageBubble>
  <Button primary icon="copy">Copy message for WhatsApp</Button>
  <Button secondary>Share on WhatsApp</Button>
  <details><summary>Add a friend's reply</summary> input + Merge </details>
</Panel>
```
Typography: h1/h2 use `--font-display`, weight `--display-weight`, `letter-spacing: var(--display-tracking)`, size `var(--h1-size)`, line-height 1.1. Kicker 12px bold uppercase, letter-spacing 0.08em, color muted.

---

## 10. Components (props)

- `AvailabilityGrid({ days: DayLabel[], hours: number[], value: boolean[], onChange(next: boolean[]), readOnly?: boolean })`
- `HeroWindow({ win: Win, people: Person[], variant })`
- `OptionRow({ win, people, variant })`
- `MessageBubble({ text })`
- `Avatar({ name, index })`: initial letter, color from `--av-{(index % 5)+1}`
- `Toast`: a single `aria-live="polite"` region, auto-hide after 2.5s
- `Field({ label, ... })`: always render a real `<label>`

---

## 11. Build order = commit plan (push after each)

| # | Commit message | What |
|---|---|---|
| 1 | `chore: scaffold Vite React TS app` | already done in section 0 |
| 2 | `feat(lib): dates and slot mask helpers with tests` | `dates.ts`, `slots.ts` + tests |
| 3 | `feat(lib): link codec and validation with tests` | `codec.ts` + tests (roundtrip, tamper, size limit) |
| 4 | `feat(lib): best windows algorithm with demo fixture` | `windows.ts`, `demo.ts` + tests (section 7) |
| 5 | `feat(lib): merge and WhatsApp message builders` | `merge.ts`, `message.ts`, `storage.ts` + tests |
| 6 | `feat(ui): design tokens, themes and base styles` | `tokens.css`, `base.css`, `Panel`, `Header`, `Button`, `Field` |
| 7 | `feat(ui): availability grid with drag paint` | grid + a11y + day toggle + clear |
| 8 | `feat(screens): create plan screen` | Create + router |
| 9 | `feat(screens): pick slots screen` | Pick + submit flow |
| 10 | `feat(screens): results screen` | hero, options, bubble, copy/share, merge box, empty states |
| 11 | `feat: demo route and recent plans` | `#/demo`, auto-merge with saved copy |
| 12 | `feat(ui): themes b c d variants` | hero variants, copy table, theme switch `?theme=` |
| 13 | `polish: responsive layout, focus states, errors, meta tags` | OG tags, manifest, favicon, error panel |
| 14 | `docs: README and deploy notes` | README (below) |
| 15+ | `fix: ...` | QA fixes, one commit each |

Cut order if time is short: 12 (other themes) → 11's recent plans → 13's manifest. Never cut 1-10 or the demo route.

---

## 12. Tests (Vitest, in `src/lib/*.test.ts`)

- `dates`: `nextMonday` for each weekday (today Monday returns +7); `fmtRange(17,19)` returns `5-7 pm`, `(11,13)` returns `11 am-1 pm`, `(12,14)` returns `12-2 pm`.
- `slots`: roundtrip for lengths 1, 8, 9, 36, 98; bit order matches section 6.
- `codec`: encode then decode returns an identical event; rejects wrong version, bad dates, oversize title, wrong mask length, 21 people, non-base64 junk; never throws; `encodeEvent` returns `too_long` when URL would exceed 2000.
- `windows`: the fixture in section 7, plus edge cases listed there.
- `merge`: same-name dedupe keeps the newer `u`; different plans return `different_plan`; cap at 20.
- `message`: all three templates.

---

## 13. Accessibility, performance, security checklist

- Every control reachable by keyboard; visible focus; labels on all inputs; `aria-pressed` on cells; `aria-label` like "Thursday 5 pm, free"; icon-only buttons have `aria-label`.
- Page title `Fursat: find the hour everyone is free`; `<html lang="en">`; Urdu text spans `lang="ur"`.
- Bundle small: no heavy libs; target < 150 KB gzipped JS.
- Security: validate everything decoded from the URL; no `dangerouslySetInnerHTML`; no `eval`; strip control characters from names; do not log payloads.
- `<meta name="referrer" content="no-referrer">` so plan links are not leaked in referrers.

---

## 14. Deploy (Vercel, free)

1. Push to `github.com/<user>/fursat`.
2. On vercel.com: **Add New Project → Import** the repo. Framework: Vite (auto-detected). Build command `npm run build`, output `dist`. No environment variables. No `vercel.json` needed because routing uses the hash.
3. Set the project name to `fursat` so the URL is `fursat.vercel.app` if free; otherwise note the URL Vercel assigns.
4. Every push to `main` redeploys automatically.
5. After deploy: open the live URL on a phone, run the full checklist in section 15, then update the placeholder URLs in the README.

---

## 15. Acceptance checklist (must all pass on the live URL, on a phone)

1. Create a plan with a title, 6 days, 2 pm to 8 pm → get the Pick screen. No console errors.
2. Mark hours by tapping and by dragging; tap a day header to toggle the day; Clear all works.
3. Enter a name, tap Send → Results screen appears, URL hash has changed, WhatsApp text includes the new link.
4. Copy the link, open it in another browser or private tab → Pick screen opens with the existing replies preserved. Add a second person → Results shows both.
5. Two people reply from the same old link → pasting one link into "Add a friend's reply" merges both correctly.
6. `#/demo` shows exactly: Thursday 5 to 7 pm, 5 of 5, then Saturday 3 to 5 pm (4 of 5, Hira busy), then Friday 4 to 5 pm (4 of 5, Zain busy).
7. A tampered or truncated link shows the error panel instead of crashing.
8. Share on WhatsApp opens WhatsApp with the message prefilled.
9. Lighthouse mobile: Performance >= 90, Accessibility >= 95.
10. `?theme=a|b|c|d` all render without layout breaks at 360px and 1280px widths.
11. `git log` shows 12+ incremental commits on `main` with the messages from section 11.

---

## 16. README.md must contain

- What Fursat is, with the one-paragraph loop from section 1 and the zero-backend idea
- Live URL (fill in after deploy), screenshots (add 2 later)
- How it works: link format summary, algorithm summary (maximal windows)
- Run locally: `npm install && npm run dev`; tests: `npm test`
- Decisions and limits: timezone assumption, 20 people, 2000-character link limit, no server so replies need merge
- AI disclosure: built with AI-assisted coding, in commits during the hackathon
- Themes: how to change `DEFAULT_THEME`

---

## 17. Demo script (60 to 90 seconds) and likely questions

**Script:** "Every group chat has the same question: kab milna hai? We waste 30 messages on it. Fursat fixes it in one link. [Create the plan in 10 seconds.] [Open the demo group.] Five friends, five calendars, and Fursat finds Thursday 5 to 7 pm. [Drag-paint my own slots live.] [Tap Send, show the new link and WhatsApp message.] There is no server, no database, no account: the answers live inside the link, so it is free forever and private by design. Every link is a forward, so the group does the marketing."

**Questions judges may ask:**
- *Where is the data stored?* In the link's `#` fragment, which never leaves the browser.
- *What if two people reply at the same time?* The merge box combines links, and the app auto-merges with the saved copy.
- *How many people?* 20 per plan, limited by link length.
- *Why not a database?* Zero cost, zero maintenance, zero privacy risk; I can add one later if needed.
- *How do you make money?* Not the goal for now; it is free and ad-free.

---

## 18. Stretch goals (only after section 15 passes)

- Compress the payload with `CompressionStream('deflate-raw')` to fit more people
- Optional second criterion "prefer evenings" weighting in the ranking
- `og.png` (1200x630) for WhatsApp link previews; PWA icons 192/512 for install
- Arrow-key navigation inside the grid
- Add-to-calendar `.ics` download for the chosen window
