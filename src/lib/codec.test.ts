import { describe, expect, it } from 'vitest';
import type { PlanEvent } from '../types';
import { decodeEvent, encodeEvent, extractPayloadFromInput } from './codec';
import { demoEvent } from './demo';
import { slotsToMask } from './slots';

function encodeRaw(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('codec', () => {
  it('roundtrips an event identically', () => {
    const encoded = encodeEvent(demoEvent);
    expect(encoded.ok).toBe(true);
    if (encoded.ok) {
      const decoded = decodeEvent(encoded.payload);
      expect(decoded).toEqual(demoEvent);
    }
  });

  it('rejects wrong version, bad dates, oversize title, wrong mask length, 21 people, and junk without throwing', () => {
    expect(decodeEvent('')).toBeNull();
    expect(decodeEvent('!!!not-base64!!!')).toBeNull();
    expect(decodeEvent('e30')).toBeNull();

    const validWire = {
      v: 1,
      i: 'abc123',
      t: 'Study',
      s: '2026-12-14',
      n: 3,
      a: 14,
      b: 18,
      p: [['Ali', slotsToMask(new Array(12).fill(true)), 100]],
    };

    expect(decodeEvent(encodeRaw({ ...validWire, v: 2 }))).toBeNull();
    expect(decodeEvent(encodeRaw({ ...validWire, s: '2026-02-30' }))).toBeNull();
    expect(decodeEvent(encodeRaw({ ...validWire, t: 'x'.repeat(41) }))).toBeNull();
    expect(decodeEvent(encodeRaw({ ...validWire, t: 'bad\nname' }))).toBeNull();
    expect(
      decodeEvent(encodeRaw({ ...validWire, p: [['Ali', 'AA', 100]] })),
    ).toBeNull();

    const twentyOne = Array.from({ length: 21 }, (_, idx) => [
      `P${idx}`,
      slotsToMask(new Array(12).fill(false)),
      100,
    ]);
    expect(decodeEvent(encodeRaw({ ...validWire, p: twentyOne }))).toBeNull();
  });

  it('returns too_long when URL would exceed 2000 chars', () => {
    const slots = new Array<boolean>(7 * 14).fill(true);
    const mask = slotsToMask(slots);
    const hugeEvent: PlanEvent = {
      v: 1,
      id: 'big001',
      title: 'A'.repeat(40),
      start: '2026-12-14',
      days: 7,
      a: 8,
      b: 22,
      people: Array.from({ length: 20 }, (_, i) => ({
        name: `Participant_${i.toString().padStart(2, '0')}`,
        mask,
        u: 9999999,
      })),
    };

    // With a longer prefix or 20 large entries, verify prefixLength enforcement
    const res = encodeEvent(hugeEvent, 1200);
    expect(res).toEqual({ ok: false, reason: 'too_long' });
  });

  it('extracts payload from full URLs or raw payloads', () => {
    expect(extractPayloadFromInput('https://fursat.vercel.app/#/g/abc_123-XYZ')).toBe('abc_123-XYZ');
    expect(extractPayloadFromInput('Check this out: https://example.com/#/g/abc_123-XYZ?foo=1')).toBe('abc_123-XYZ');
    expect(extractPayloadFromInput('invalid text')).toBeNull();
  });
});
