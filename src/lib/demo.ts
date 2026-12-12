import type { PlanEvent } from '../types';
import { slotsToMask } from './slots';

const DEMO_START = '2026-12-14';
const DEMO_DAYS = 6;
const DEMO_A = 14;
const DEMO_B = 20;
const H = DEMO_B - DEMO_A; // 6 hours/day: 14,15,16,17,18,19

function makeMask(pairs: Array<[number, number]>): string {
  const slots = new Array<boolean>(DEMO_DAYS * H).fill(false);
  for (const [day, hour] of pairs) {
    const idx = day * H + (hour - DEMO_A);
    if (idx >= 0 && idx < slots.length) {
      slots[idx] = true;
    }
  }
  return slotsToMask(slots);
}

// Days: 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat
export const demoEvent: PlanEvent = {
  v: 1,
  id: 'demo01',
  title: 'Quiz prep',
  start: DEMO_START,
  days: DEMO_DAYS,
  a: DEMO_A,
  b: DEMO_B,
  people: [
    {
      name: 'Ali',
      mask: makeMask([[1, 18], [3, 17], [3, 18], [4, 16], [5, 15], [5, 16]]),
      u: 500001,
    },
    {
      name: 'Maryam',
      mask: makeMask([[0, 14], [3, 17], [3, 18], [3, 19], [4, 16], [5, 15], [5, 16]]),
      u: 500002,
    },
    {
      name: 'Saad',
      mask: makeMask([[1, 18], [3, 17], [3, 18], [4, 16], [5, 15], [5, 16]]),
      u: 500003,
    },
    {
      name: 'Hira',
      mask: makeMask([[1, 18], [3, 17], [3, 18], [4, 16]]),
      u: 500004,
    },
    {
      name: 'Zain',
      mask: makeMask([[3, 17], [3, 18], [5, 15], [5, 16]]),
      u: 500005,
    },
  ],
};
