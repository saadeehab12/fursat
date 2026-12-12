import { describe, expect, it } from 'vitest';
import type { PlanEvent } from '../types';
import { encodeEvent } from './codec';
import { demoEvent } from './demo';
import {
  decodeCompressedEvent,
  decodeShortEvent,
  encodeShortEvent,
  encodeShortestLink,
  extractLinkFromInput,
} from './shortCodec';
import { slotsToMask } from './slots';

describe('shortCodec', () => {
  it('encodes significantly shorter binary links (#/s/) and roundtrips identically', () => {
    const std = encodeEvent(demoEvent);
    const sht = encodeShortEvent(demoEvent);

    expect(std.ok).toBe(true);
    expect(sht.ok).toBe(true);

    if (std.ok && sht.ok) {
      expect(sht.payload.length).toBeLessThan(std.payload.length * 0.7);
      expect(decodeShortEvent(sht.payload)).toEqual(demoEvent);
    }
  });

  it('rejects tampered or invalid short payloads cleanly without throwing', () => {
    const sht = encodeShortEvent(demoEvent);
    expect(sht.ok).toBe(true);
    if (sht.ok) {
      expect(decodeShortEvent(sht.payload.slice(0, -6))).toBeNull();
      expect(decodeShortEvent('!!!bad!!!')).toBeNull();
      expect(decodeShortEvent('')).toBeNull();
    }
  });

  it('encodeShortestLink compresses larger multi-person plans further', async () => {
    const slots = new Array<boolean>(14 * 24).fill(false);
    slots[0] = true;
    slots[50] = true;
    const mask = slotsToMask(slots);

    const bigPlan: PlanEvent = {
      v: 1,
      id: 'comp01',
      title: 'Two Week Reunion',
      start: '2026-12-14',
      days: 14,
      a: 0,
      b: 24,
      people: Array.from({ length: 12 }, (_, i) => ({
        name: `Friend ${i + 1}`,
        mask,
        u: 100000 + i,
      })),
    };

    const std = encodeEvent(bigPlan);
    const best = await encodeShortestLink(bigPlan);
    expect(best.ok).toBe(true);
    if (std.ok && best.ok) {
      expect(best.payload.length).toBeLessThan(std.payload.length);
      const decoded =
        best.kind === 'z'
          ? await decodeCompressedEvent(best.payload)
          : decodeShortEvent(best.payload);
      expect(decoded).toEqual(bigPlan);
    }
  });

  it('extractLinkFromInput parses p, g, s, and z links cleanly and ignores trailing punctuation', () => {
    expect(extractLinkFromInput('https://fursat.vercel.app/#/p/abc12345.')).toEqual({
      kind: 'p',
      payload: 'abc12345',
    });
    expect(extractLinkFromInput('https://fursat.vercel.app/#/g/abc_123-XYZ')).toEqual({
      kind: 'g',
      payload: 'abc_123-XYZ',
    });
    expect(extractLinkFromInput('https://fursat.vercel.app/#/s/short_123.')).toEqual({
      kind: 's',
      payload: 'short_123',
    });
    expect(extractLinkFromInput('Join here: (https://fursat.vercel.app/#/z/zip_123)!')).toEqual({
      kind: 'z',
      payload: 'zip_123',
    });
  });

  it('roundtrips standard (#/g/) <-> shortest (#/s/ or #/z/) toggling on 24h multi-person plans', async () => {
    const slots = new Array<boolean>(7 * 24).fill(false);
    slots[3 * 24 + 17] = true;
    slots[3 * 24 + 18] = true;
    const mask = slotsToMask(slots);

    const plan: PlanEvent = {
      v: 1,
      id: 'tog123',
      title: 'All Night Hackathon',
      start: '2026-12-14',
      days: 7,
      a: 0,
      b: 24,
      people: Array.from({ length: 6 }, (_, i) => ({
        name: `Dev ${i + 1}`,
        mask,
        u: 2000 + i,
      })),
    };

    const std = encodeEvent(plan);
    expect(std.ok).toBe(true);
    const shortest = await encodeShortestLink(plan);
    expect(shortest.ok).toBe(true);

    if (std.ok && shortest.ok) {
      expect(shortest.payload.length).toBeLessThan(std.payload.length);
      const fromShort =
        shortest.kind === 'z'
          ? await decodeCompressedEvent(shortest.payload)
          : decodeShortEvent(shortest.payload);
      expect(fromShort).toEqual(plan);

      const backToStd = encodeEvent(fromShort!);
      expect(backToStd.ok).toBe(true);
      if (backToStd.ok) {
        expect(backToStd.payload).toBe(std.payload);
      }
    }
  });
});
