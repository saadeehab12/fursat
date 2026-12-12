import { describe, expect, it } from 'vitest';
import type { PlanEvent } from '../types';
import { mergeEvents } from './merge';
import { slotsToMask } from './slots';

const maskA = slotsToMask([true, false, true, false]);
const maskB = slotsToMask([false, true, true, false]);

const basePlan: PlanEvent = {
  v: 1,
  id: 'mrg001',
  title: 'Chai',
  start: '2026-12-14',
  days: 2,
  a: 16,
  b: 18,
  people: [{ name: 'Ali', mask: maskA, u: 100 }],
};

describe('merge', () => {
  it('deduplicates same-name case-insensitively and keeps newer u', () => {
    const other: PlanEvent = {
      ...basePlan,
      people: [
        { name: 'ali', mask: maskB, u: 200 },
        { name: 'Saad', mask: maskA, u: 150 },
      ],
    };

    const res = mergeEvents(basePlan, other);
    expect('error' in res).toBe(false);
    if (!('error' in res)) {
      expect(res.people).toEqual([
        { name: 'ali', mask: maskB, u: 200 },
        { name: 'Saad', mask: maskA, u: 150 },
      ]);
    }
  });

  it('returns different_plan if id, start, days, a, or b differ', () => {
    expect(mergeEvents(basePlan, { ...basePlan, id: 'other1' })).toEqual({
      error: 'different_plan',
    });
    expect(mergeEvents(basePlan, { ...basePlan, days: 3 })).toEqual({
      error: 'different_plan',
    });
  });

  it('caps merged participants at 20 dropping oldest u first', () => {
    const p1: PlanEvent = {
      ...basePlan,
      people: Array.from({ length: 12 }, (_, i) => ({
        name: `UserA${i}`,
        mask: maskA,
        u: 100 + i,
      })),
    };
    const p2: PlanEvent = {
      ...basePlan,
      people: Array.from({ length: 12 }, (_, i) => ({
        name: `UserB${i}`,
        mask: maskB,
        u: 200 + i,
      })),
    };
    const res = mergeEvents(p1, p2);
    expect('error' in res).toBe(false);
    if (!('error' in res)) {
      expect(res.people).toHaveLength(20);
      // Oldest u (100, 101, 102, 103) should have been dropped
      expect(res.people.some((p) => p.name === 'UserA0')).toBe(false);
      expect(res.people.some((p) => p.name === 'UserA3')).toBe(false);
      expect(res.people.some((p) => p.name === 'UserA4')).toBe(true);
    }
  });
});
