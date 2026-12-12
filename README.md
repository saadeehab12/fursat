# Fursat (فرصت)

**Fursat** finds the hour when everyone in a group is free—with **zero backend**.

1. Create a plan (title, days, hours) and get a link.
2. Send the link to your WhatsApp group.
3. Each friend opens it, taps or drags the hours they are free, and taps Send.
4. Fursat finds the best shared window and builds a ready-to-send WhatsApp message with an updated link.
5. Friends forward the updated link, so everyone's answers accumulate inside the link itself.

All plan state lives inside the URL fragment (`#/g/<payload>`), which browsers never send to a server. No database, no accounts, no API keys, and private by design.

---

## How it works

### Link format
- Each person's availability (`days * hours` boolean slots) is packed into a compact bitmask (`byte i >> 3`, `bit i & 7`) and base64url-encoded.
- The plan metadata (`v`, `id`, `title`, `start`, `days`, `a`, `b`) and participants (`[name, mask, u]`) are serialized as compact JSON, UTF-8 encoded, and base64url-encoded into `#/g/<payload>`.
- All decoded links are treated as untrusted input and strictly validated (`validateEvent`) before rendering.

### Best shared windows (`bestWindows`)
- Computes **maximal continuous windows** per day where the largest subset of participants are free across every hour of the window (cannot be extended left or right without someone in that subset becoming busy).
- Ranks windows by: most people free, longest duration, earliest day, then earliest hour, returning up to 3 non-overlapping options.

---

## Run locally

```bash
npm install
npm run dev
```

Run tests and typecheck:

```bash
npm test
npm run typecheck
npm run build
```

---

## Decisions and limits

- **Local wall-clock times**: All times are local; made for groups in one city (no timezone conversions).
- **Group size**: Up to 20 participants, up to 7 days, and up to 14 hours per day, bounded by a 2000-character URL length limit.
- **No server**: Concurrent replies from an older link can be combined using the **Add a friend's reply** merge box on Results, and Fursat auto-merges with any locally saved copy of the same plan ID.
- **PWA / Offline**: Works offline once loaded; only Google Fonts are fetched externally.

---

## Themes

Four visual themes (`a` Chai, `b` Truck Art, `c` Midnight, `d` Soft) can be switched via `?theme=a|b|c|d` or the footer links, and remembered in `localStorage`. To change the default theme, update `DEFAULT_THEME` in `src/lib/storage.ts`.

---

## AI disclosure

Built with AI-assisted coding during the hackathon based on the Fursat MVP build specification.
