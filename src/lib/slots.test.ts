import { describe, expect, it } from 'vitest';
import { fromBase64Url, maskToSlots, slotsToMask } from './slots';

describe('slots', () => {
  it('roundtrips slotsToMask and maskToSlots for lengths 1, 8, 9, 36, 98', () => {
    for (const len of [1, 8, 9, 36, 98]) {
      const slots = Array.from({ length: len }, (_, i) => i % 3 === 0 || i === len - 1);
      const mask = slotsToMask(slots);
      const decoded = maskToSlots(mask, len);
      expect(decoded).toEqual(slots);
    }
  });

  it('packs bit i into byte i >> 3 at bit position i & 7', () => {
    const slots = new Array<boolean>(10).fill(false);
    slots[0] = true; // byte 0, bit 0 -> 1
    slots[3] = true; // byte 0, bit 3 -> 8 => byte 0 = 9
    slots[9] = true; // byte 1, bit 1 -> 2 => byte 1 = 2
    const mask = slotsToMask(slots);
    const bytes = fromBase64Url(mask);
    expect(Array.from(bytes)).toEqual([9, 2]);
  });
});
