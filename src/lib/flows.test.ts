import { describe, expect, it } from 'vitest';
import { formatPlanHash, parseHash } from '../router';
import type { PlanEvent } from '../types';
import { decodeEvent, encodeEvent, generatePlanId } from './codec';
import { dayLabel, nextMonday } from './dates';
import { demoEvent } from './demo';
import { countNewReplies, mergeEvents } from './merge';
import { buildWhatsAppMessage } from './message';
import { replyDocId, summarizePersonSlots } from './planSync';
import {
  decodeCompressedEvent,
  decodeShortEvent,
  encodeShortEvent,
  encodeShortestLink,
  extractLinkFromInput,
} from './shortCodec';
import { slotsToMask } from './slots';
import { DEFAULT_THEME, isValidTheme } from './storage';
import { bestWindows, hasFullGroupMatch } from './windows';

describe('end-to-end user flows', () => {
  it('Flow 1 & 2: Create -> Short Link -> Organizer Pick -> Friend Pick -> Best Window', () => {
    // 1. Create plan
    const created: PlanEvent = {
      v: 1,
      id: generatePlanId(),
      title: 'Chai & Samosas',
      start: nextMonday(new Date(2026, 11, 12)),
      days: 6,
      a: 14,
      b: 20,
      people: [],
    };

    const encodedShort0 = encodeShortEvent(created);
    expect(encodedShort0.ok).toBe(true);
    if (!encodedShort0.ok) return;

    const hash0 = formatPlanHash(encodedShort0.payload, 's');
    expect(parseHash(hash0)).toEqual({
      screen: 'plan',
      kind: 's',
      payload: encodedShort0.payload,
    });

    // 2. Organizer opens short link and marks Thu 17-19
    const decoded0 = decodeShortEvent(encodedShort0.payload);
    expect(decoded0).toEqual(created);
    if (!decoded0) return;

    const H = decoded0.b - decoded0.a;
    const orgSlots = new Array<boolean>(decoded0.days * H).fill(false);
    orgSlots[3 * H + (17 - 14)] = true;
    orgSlots[3 * H + (18 - 14)] = true;

    const afterOrg: PlanEvent = {
      ...decoded0,
      people: [{ name: 'Saad', mask: slotsToMask(orgSlots), u: 1000 }],
    };
    const encoded1 = encodeShortEvent(afterOrg);
    expect(encoded1.ok).toBe(true);
    if (!encoded1.ok) return;

    const url1 = `https://fursat.vercel.app/${formatPlanHash(encoded1.payload, 's')}`;
    const wins1 = bestWindows(afterOrg);
    expect(hasFullGroupMatch(afterOrg, wins1)).toBe(false);
    expect(buildWhatsAppMessage(afterOrg, wins1, url1)).toBe(
      `Fursat: Chai & Samosas. Tap the hours you are free, it takes 20 seconds: ${url1}`,
    );

    // 3. Friend opens updated short link and marks Thu 17-20
    const decoded1 = decodeShortEvent(encoded1.payload);
    expect(decoded1).toEqual(afterOrg);
    if (!decoded1) return;

    const friendSlots = new Array<boolean>(decoded1.days * H).fill(false);
    friendSlots[3 * H + (17 - 14)] = true;
    friendSlots[3 * H + (18 - 14)] = true;
    friendSlots[3 * H + (19 - 14)] = true;

    const afterFriend: PlanEvent = {
      ...decoded1,
      people: [
        ...decoded1.people,
        { name: 'Maryam', mask: slotsToMask(friendSlots), u: 1005 },
      ],
    };
    const encoded2 = encodeShortEvent(afterFriend);
    expect(encoded2.ok).toBe(true);
    if (!encoded2.ok) return;

    const wins2 = bestWindows(afterFriend);
    expect(wins2).toHaveLength(1);
    expect(wins2[0]).toMatchObject({ day: 3, start: 17, end: 19, free: [0, 1], busy: [] });
    expect(hasFullGroupMatch(afterFriend, wins2)).toBe(true);

    const url2 = `https://fursat.vercel.app/${formatPlanHash(encoded2.payload, 's')}`;
    expect(buildWhatsAppMessage(afterFriend, wins2, url2)).toBe(
      `Fursat: Thursday 5-7 pm works for all 2 of us. Confirm? ${url2}`,
    );
  });

  it('Flow 3: Cross-format merge between standard (#/g/), binary (#/s/), and compressed (#/z/) links', async () => {
    const base: PlanEvent = {
      v: 1,
      id: 'sync01',
      title: 'Cricket',
      start: '2026-12-14',
      days: 4,
      a: 16,
      b: 20,
      people: [{ name: 'Ali', mask: slotsToMask(new Array(16).fill(true)), u: 10 }],
    };

    const maskB = new Array<boolean>(16).fill(false);
    maskB[0] = true; // Mon 16
    maskB[1] = true; // Mon 17

    const linkFromB: PlanEvent = {
      ...base,
      people: [...base.people, { name: 'Hira', mask: slotsToMask(maskB), u: 20 }],
    };

    const maskC = new Array<boolean>(16).fill(false);
    maskC[1] = true; // Mon 17
    const linkFromC: PlanEvent = {
      ...base,
      people: [...base.people, { name: 'Zain', mask: slotsToMask(maskC), u: 25 }],
    };

    const encC = await encodeShortestLink(linkFromC);
    expect(encC.ok).toBe(true);
    if (!encC.ok) return;

    const pastedUrl = `https://fursat.vercel.app/${formatPlanHash(encC.payload, encC.kind)}`;
    const extracted = extractLinkFromInput(pastedUrl);
    expect(extracted).toEqual({ kind: encC.kind, payload: encC.payload });

    const decodedC =
      extracted!.kind === 'z'
        ? await decodeCompressedEvent(extracted!.payload)
        : decodeShortEvent(extracted!.payload);
    expect(decodedC).toEqual(linkFromC);

    const merged = mergeEvents(linkFromB, decodedC!);
    expect('error' in merged).toBe(false);
    if ('error' in merged) return;

    expect(merged.people.map((p) => p.name)).toEqual(['Ali', 'Hira', 'Zain']);
    expect(countNewReplies(linkFromB, merged)).toBe(1);

    const wins = bestWindows(merged);
    expect(wins[0]).toMatchObject({ day: 0, start: 17, end: 18, free: [0, 1, 2] });
    expect(hasFullGroupMatch(merged, wins)).toBe(true);
  });

  it('Flow 4 & 5: Multi-screen website routes, demo everyone-free calculation, and theme guards', () => {
    expect(parseHash('')).toEqual({ screen: 'landing' });
    expect(parseHash('#/')).toEqual({ screen: 'landing' });
    expect(parseHash('#/create')).toEqual({ screen: 'create' });
    expect(parseHash('#/demo')).toEqual({ screen: 'demo' });
    expect(parseHash('#/p/abc12345')).toEqual({
      screen: 'plan',
      kind: 'p',
      payload: 'abc12345',
    });
    expect(formatPlanHash('abc12345', 'p')).toBe('#/p/abc12345');
    expect(parseHash('#/p/')).toEqual({ screen: 'not_found' });
    expect(parseHash('#/g/')).toEqual({ screen: 'not_found' });
    expect(parseHash('#/s/')).toEqual({ screen: 'not_found' });
    expect(parseHash('#/z/')).toEqual({ screen: 'not_found' });
    expect(parseHash('#/unknown')).toEqual({ screen: 'not_found' });

    const encDemo = encodeEvent(demoEvent);
    expect(encDemo.ok).toBe(true);
    if (encDemo.ok) {
      const decDemo = decodeEvent(encDemo.payload);
      expect(decDemo).toEqual(demoEvent);
      expect(decodeEvent(encDemo.payload.slice(0, -12))).toBeNull();
    }

    const demoWins = bestWindows(demoEvent);
    expect(demoWins[0].free).toHaveLength(5);
    expect(hasFullGroupMatch(demoEvent, demoWins)).toBe(true);

    expect(DEFAULT_THEME).toBe('a');
    expect(isValidTheme('a')).toBe(true);
    expect(isValidTheme('b')).toBe(true);
    expect(isValidTheme('c')).toBe(false);
    expect(isValidTheme('d')).toBe(false);
    expect(isValidTheme(null)).toBe(false);
  });

  it('Flow 6: 1-day, 14-day, and full 24-hour allocation roundtrip and window ranking', () => {
    const oneDay24h: PlanEvent = {
      v: 1,
      id: 'full24',
      title: 'Hackathon Sprint',
      start: '2026-12-14',
      days: 1,
      a: 0,
      b: 24,
      people: [
        {
          name: 'Ali',
          mask: slotsToMask(new Array(24).fill(true)),
          u: 100,
        },
        {
          name: 'Saad',
          mask: slotsToMask(new Array(24).fill(true)),
          u: 101,
        },
      ],
    };

    const enc1 = encodeEvent(oneDay24h);
    expect(enc1.ok).toBe(true);
    if (enc1.ok) {
      const dec1 = decodeEvent(enc1.payload);
      expect(dec1).toEqual(oneDay24h);
      const wins = bestWindows(dec1!);
      expect(wins[0]).toMatchObject({ day: 0, start: 0, end: 24, free: [0, 1] });
      expect(hasFullGroupMatch(dec1!, wins)).toBe(true);
      expect(
        buildWhatsAppMessage(dec1!, wins, `https://fursat.vercel.app/#/g/${enc1.payload}`),
      ).toContain('Monday 24 hours works for all 2 of us');
    }

    const fourteenDays: PlanEvent = {
      v: 1,
      id: 'days14',
      title: 'Two Week Trip',
      start: '2026-12-14',
      days: 14,
      a: 0,
      b: 24,
      people: [
        {
          name: 'Maryam',
          mask: slotsToMask(new Array(14 * 24).fill(false).map((_, i) => i === 13 * 24 + 23)),
          u: 200,
        },
      ],
    };
    const enc14 = encodeShortEvent(fourteenDays);
    expect(enc14.ok).toBe(true);
    if (enc14.ok) {
      expect(decodeShortEvent(enc14.payload)).toEqual(fourteenDays);
    }
  });

  it('Flow 7: Simulated 4-person WhatsApp forwarding + recipient check shows free times for everyone', async () => {
    // Organizer Ali creates a 5-day plan (Mon-Fri, 10 am - 10 pm) and picks Tue 6-9 pm + Thu 7-9 pm
    const basePlan: PlanEvent = {
      v: 1,
      id: 'chai44',
      title: 'Iftar & Chai',
      start: '2026-12-14',
      days: 5,
      a: 10,
      b: 22,
      people: [],
    };
    const H = basePlan.b - basePlan.a; // 12
    const N = basePlan.days * H; // 60

    const makeSlots = (picks: Array<[number, number]>) => {
      const arr = new Array<boolean>(N).fill(false);
      for (const [d, h] of picks) arr[d * H + (h - basePlan.a)] = true;
      return slotsToMask(arr);
    };

    // 1. Ali submits and shares short link
    const step1: PlanEvent = {
      ...basePlan,
      people: [
        { name: 'Ali', mask: makeSlots([[1, 18], [1, 19], [1, 20], [3, 19], [3, 20]]), u: 100 },
      ],
    };
    const share1 = await encodeShortestLink(step1);
    expect(share1.ok).toBe(true);
    if (!share1.ok) return;
    const url1 = `https://fursat.vercel.app/${formatPlanHash(share1.payload, share1.kind)}`;

    // 2. User 2 (Maryam) opens Ali's shared link on a fresh device (zero localStorage)
    const link1Extracted = extractLinkFromInput(url1);
    expect(link1Extracted).not.toBeNull();
    const maryamLoaded =
      link1Extracted!.kind === 'z'
        ? await decodeCompressedEvent(link1Extracted!.payload)
        : decodeShortEvent(link1Extracted!.payload);
    expect(maryamLoaded?.people.map((p) => p.name)).toEqual(['Ali']);

    // Maryam marks Tue 7-9 pm & Wed 5-7 pm (she shares Tue 7-9 pm with Ali)
    const step2: PlanEvent = {
      ...maryamLoaded!,
      people: [
        ...maryamLoaded!.people,
        { name: 'Maryam', mask: makeSlots([[1, 19], [1, 20], [2, 17], [2, 18]]), u: 110 },
      ],
    };
    const share2 = await encodeShortestLink(step2);
    expect(share2.ok).toBe(true);
    if (!share2.ok) return;
    const url2 = `https://fursat.vercel.app/${formatPlanHash(share2.payload, share2.kind)}`;

    // 3. User 3 (Saad) AND User 4 (Hira) both open Maryam's link concurrently
    const link2Extracted = extractLinkFromInput(url2);
    const loadedForBranch =
      link2Extracted!.kind === 'z'
        ? await decodeCompressedEvent(link2Extracted!.payload)
        : decodeShortEvent(link2Extracted!.payload);
    expect(loadedForBranch?.people).toHaveLength(2);

    // Saad only shares Tue 7-8 pm (19) and also Thu 7-9 pm
    const saadBranch: PlanEvent = {
      ...loadedForBranch!,
      people: [
        ...loadedForBranch!.people,
        { name: 'Saad', mask: makeSlots([[1, 19], [3, 19], [3, 20]]), u: 120 },
      ],
    };

    // Hira marks Tue 7-9 pm and Fri 4-6 pm concurrently
    const hiraBranch: PlanEvent = {
      ...loadedForBranch!,
      people: [
        ...loadedForBranch!.people,
        { name: 'Hira', mask: makeSlots([[1, 19], [1, 20], [4, 16], [4, 17]]), u: 125 },
      ],
    };

    const saadLink = await encodeShortestLink(saadBranch);
    const hiraLink = await encodeShortestLink(hiraBranch);
    expect(saadLink.ok && hiraLink.ok).toBe(true);
    if (!saadLink.ok || !hiraLink.ok) return;

    // 4. Merging Hira's link into Saad's link brings all 4 participants together cleanly
    const hiraDecoded =
      hiraLink.kind === 'z'
        ? await decodeCompressedEvent(hiraLink.payload)
        : decodeShortEvent(hiraLink.payload);
    const allFour = mergeEvents(saadBranch, hiraDecoded!);
    expect('error' in allFour).toBe(false);
    if ('error' in allFour) return;

    expect(allFour.people.map((p) => p.name)).toEqual(['Ali', 'Hira', 'Maryam', 'Saad']);

    // Verify 100% common free slot found for all 4: Tuesday 7-8 pm (day 1, 19..20)
    const wins = bestWindows(allFour);
    expect(wins[0]).toMatchObject({ day: 1, start: 19, end: 20, free: [0, 1, 2, 3], busy: [] });
    expect(hasFullGroupMatch(allFour, wins)).toBe(true);

    // Verify final shareable short link roundtrips identically for User 5 (observer opening link)
    const finalShare = await encodeShortestLink(allFour);
    expect(finalShare.ok).toBe(true);
    if (!finalShare.ok) return;
    const finalUrl = `https://fursat.vercel.app/${formatPlanHash(finalShare.payload, finalShare.kind)}`;
    const msg = buildWhatsAppMessage(allFour, wins, finalUrl);
    expect(msg).toContain('Tuesday 7-8 pm works for all 4 of us');

    // Final observer decodes the exact shared link and confirms all 4 free schedules are visible
    const observerParsed = extractLinkFromInput(msg);
    expect(observerParsed).toEqual({ kind: finalShare.kind, payload: finalShare.payload });
    const observerDecoded =
      observerParsed!.kind === 'z'
        ? await decodeCompressedEvent(observerParsed!.payload)
        : decodeShortEvent(observerParsed!.payload);
    expect(observerDecoded).toEqual(allFour);
  });

  it('Flow 8: Live shared #/p/ link keeps same URL across users, generates safe replyDocId, and summarizes free slots clearly', () => {
    // Deterministic case-insensitive doc IDs within Firestore 64-char limit
    expect(replyDocId('  Ali Khan  ')).toBe(replyDocId('ali khan'));
    expect(replyDocId('  Ali Khan  ')).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    const longUnicodeId = replyDocId('محمد عثمان علی خان');
    expect(longUnicodeId.length).toBeLessThanOrEqual(64);
    expect(longUnicodeId).toMatch(/^[A-Za-z0-9_-]+$/);

    // Same original #/p/<id> link shared to multiple participants updates shared reply store
    const sharedPlan: PlanEvent = {
      v: 1,
      id: generatePlanId(),
      title: 'Friday Chai',
      start: '2026-12-14',
      days: 4,
      a: 15,
      b: 20,
      people: [],
    };
    const originalUrl = `https://fursat.vercel.app/${formatPlanHash(sharedPlan.id, 'p')}`;
    expect(extractLinkFromInput(originalUrl)).toEqual({
      kind: 'p',
      payload: sharedPlan.id,
    });

    const days = Array.from({ length: sharedPlan.days }, (_, d) =>
      dayLabel(sharedPlan.start, d),
    );
    const hours = Array.from(
      { length: sharedPlan.b - sharedPlan.a },
      (_, i) => sharedPlan.a + i,
    );
    const H = hours.length;
    const totalSlots = days.length * H;

    const mkMask = (picks: Array<[number, number]>) => {
      const arr = new Array<boolean>(totalSlots).fill(false);
      for (const [d, h] of picks) arr[d * H + (h - sharedPlan.a)] = true;
      return slotsToMask(arr);
    };

    const emptySummary = summarizePersonSlots(
      days,
      hours,
      slotsToMask(new Array<boolean>(totalSlots).fill(false)),
    );
    expect(emptySummary).toBe('No hours marked');

    // Organizer and 2 friends write to their own replyDocIds under the SAME plan ID
    const cloudReplies = new Map<string, { name: string; mask: string; u: number }>();
    cloudReplies.set(replyDocId('Ali'), {
      name: 'Ali',
      mask: mkMask([[0, 16], [0, 17], [3, 18], [3, 19]]),
      u: 100,
    });
    cloudReplies.set(replyDocId('Maryam'), {
      name: 'Maryam',
      mask: mkMask([[3, 18], [3, 19]]),
      u: 101,
    });
    cloudReplies.set(replyDocId('Saad'), {
      name: 'Saad',
      mask: mkMask([[1, 15], [3, 18]]),
      u: 102,
    });

    // Ali updates his slots via the same replyDocId without duplicating himself
    cloudReplies.set(replyDocId('ali'), {
      name: 'Ali',
      mask: mkMask([[0, 16], [0, 17], [3, 18]]),
      u: 105,
    });

    expect(cloudReplies.size).toBe(3);

    const liveForEveryone: PlanEvent = {
      ...sharedPlan,
      people: Array.from(cloudReplies.values()).sort((x, y) =>
        x.name.localeCompare(y.name),
      ),
    };

    expect(summarizePersonSlots(days, hours, liveForEveryone.people[0].mask)).toBe(
      'Mon 4-6 pm · Thu 6-7 pm',
    );
    const wins = bestWindows(liveForEveryone);
    expect(wins[0]).toMatchObject({
      day: 3,
      start: 18,
      end: 19,
      free: [0, 1, 2],
      busy: [],
    });
    expect(hasFullGroupMatch(liveForEveryone, wins)).toBe(true);
  });
});
