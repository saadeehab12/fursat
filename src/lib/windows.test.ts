import { describe, expect, it } from 'vitest';
import type { PlanEvent } from '../types';
import { demoEvent } from './demo';
import { slotsToMask } from './slots';
import { bestWindows, hasFullGroupMatch } from './windows';

describe('windows', () => {
  it('computes the exact 3 ranked windows for the 5-person demo fixture', () => {
    const wins = bestWindows(demoEvent);
    expect(wins).toHaveLength(3);

    // 1. Thu 17-19, all 5 free
    expect(wins[0]).toEqual({
      day: 3,
      start: 17,
      end: 19,
      free: [0, 1, 2, 3, 4],
      busy: [],
    });

    // 2. Sat 15-17, 4 of 5 (Hira busy, index 3)
    expect(wins[1]).toEqual({
      day: 5,
      start: 15,
      end: 17,
      free: [0, 1, 2, 4],
      busy: [3],
    });

    // 3. Fri 16-17, 4 of 5 (Zain busy, index 4)
    expect(wins[2]).toEqual({
      day: 4,
      start: 16,
      end: 17,
      free: [0, 1, 2, 3],
      busy: [4],
    });

    // Maximality: no 1-hour sub-window of Thu 17-19 appears
    const hasSubWindow = wins.some(
      (w) => w.day === 3 && ((w.start === 17 && w.end === 18) || (w.start === 18 && w.end === 19)),
    );
    expect(hasSubWindow).toBe(false);
  });

  it('handles empty plan, nobody free, and single person', () => {
    const emptyPlan: PlanEvent = {
      v: 1,
      id: 'empty1',
      title: 'Empty',
      start: '2026-12-14',
      days: 3,
      a: 14,
      b: 18,
      people: [],
    };
    expect(bestWindows(emptyPlan)).toEqual([]);

    const zeroMask = slotsToMask(new Array(12).fill(false));
    const nobodyFree: PlanEvent = {
      ...emptyPlan,
      people: [{ name: 'Ali', mask: zeroMask, u: 1 }],
    };
    expect(bestWindows(nobodyFree)).toEqual([]);

    const slots = new Array(12).fill(false);
    slots[0] = true; // day 0, 14
    slots[1] = true; // day 0, 15
    const onePerson: PlanEvent = {
      ...emptyPlan,
      people: [{ name: 'Ali', mask: slotsToMask(slots), u: 1 }],
    };
    expect(bestWindows(onePerson)).toEqual([
      { day: 0, start: 14, end: 16, free: [0], busy: [] },
    ]);
  });

  it('hasFullGroupMatch returns true only when 2+ participants all share a free hour', () => {
    expect(hasFullGroupMatch(demoEvent, bestWindows(demoEvent))).toBe(true);

    const oneSlots = new Array(12).fill(false);
    oneSlots[0] = true;
    const onePerson: PlanEvent = {
      v: 1,
      id: 'solo01',
      title: 'Solo',
      start: '2026-12-14',
      days: 3,
      a: 14,
      b: 18,
      people: [{ name: 'Ali', mask: slotsToMask(oneSlots), u: 1 }],
    };
    expect(hasFullGroupMatch(onePerson, bestWindows(onePerson))).toBe(false);

    const aSlots = new Array(12).fill(false);
    aSlots[0] = true;
    const bSlots = new Array(12).fill(false);
    bSlots[1] = true;
    const noOverlap: PlanEvent = {
      ...onePerson,
      people: [
        { name: 'Ali', mask: slotsToMask(aSlots), u: 1 },
        { name: 'Saad', mask: slotsToMask(bSlots), u: 2 },
      ],
    };
    expect(hasFullGroupMatch(noOverlap, bestWindows(noOverlap))).toBe(false);

    const cSlots = new Array(12).fill(false);
    cSlots[0] = true;
    const partialOnly: PlanEvent = {
      ...onePerson,
      people: [
        { name: 'Ali', mask: slotsToMask(aSlots), u: 1 },
        { name: 'Saad', mask: slotsToMask(bSlots), u: 2 },
        { name: 'Hira', mask: slotsToMask(cSlots), u: 3 },
      ],
    };
    expect(hasFullGroupMatch(partialOnly, bestWindows(partialOnly))).toBe(false);
  });
});
