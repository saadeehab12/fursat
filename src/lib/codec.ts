import type { Person, PlanEvent } from '../types';
import { parseISODate } from './dates';
import { fromBase64Url, maskByteLength, toBase64Url } from './slots';

export const MAX_URL_LENGTH = 2000;

const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: true });

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const ID_RE = /^[a-z0-9]{4,8}$/;

type WirePerson = [string, string, number];
type WireEvent = {
  v: number;
  i: string;
  t: string;
  s: string;
  n: number;
  a: number;
  b: number;
  p: WirePerson[];
};

export function generatePlanId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const buf = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < 6; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  let id = '';
  for (let i = 0; i < 6; i++) {
    id += chars[buf[i] % chars.length];
  }
  return id;
}

export function validateEvent(raw: unknown): raw is PlanEvent {
  if (!raw || typeof raw !== 'object') return false;
  const ev = raw as Record<string, unknown>;

  if (ev.v !== 1) return false;
  if (typeof ev.id !== 'string' || !ID_RE.test(ev.id)) return false;

  if (
    typeof ev.title !== 'string' ||
    ev.title.length < 1 ||
    ev.title.length > 40 ||
    CONTROL_CHAR_RE.test(ev.title)
  ) {
    return false;
  }

  if (typeof ev.start !== 'string' || !parseISODate(ev.start)) {
    return false;
  }

  if (
    typeof ev.days !== 'number' ||
    !Number.isInteger(ev.days) ||
    ev.days < 1 ||
    ev.days > 7
  ) {
    return false;
  }

  if (
    typeof ev.a !== 'number' ||
    typeof ev.b !== 'number' ||
    !Number.isInteger(ev.a) ||
    !Number.isInteger(ev.b) ||
    ev.a < 0 ||
    ev.a >= ev.b ||
    ev.b > 24 ||
    ev.b - ev.a > 14
  ) {
    return false;
  }

  if (!Array.isArray(ev.people) || ev.people.length > 20) {
    return false;
  }

  const expectedMaskLen = maskByteLength(ev.days * (ev.b - ev.a));

  for (const item of ev.people) {
    if (!item || typeof item !== 'object') return false;
    const p = item as Record<string, unknown>;
    if (
      typeof p.name !== 'string' ||
      p.name.length < 1 ||
      p.name.length > 16 ||
      CONTROL_CHAR_RE.test(p.name)
    ) {
      return false;
    }
    if (typeof p.mask !== 'string' || p.mask.length === 0) {
      return false;
    }
    try {
      const bytes = fromBase64Url(p.mask);
      if (bytes.length !== expectedMaskLen) return false;
    } catch {
      return false;
    }
    if (
      typeof p.u !== 'number' ||
      !Number.isInteger(p.u) ||
      p.u < 0
    ) {
      return false;
    }
  }

  return true;
}

function getBaseUrlPrefixLength(): number {
  if (typeof window !== 'undefined' && window.location) {
    return (window.location.origin + window.location.pathname + '#/g/').length;
  }
  return 'https://fursat.vercel.app/#/g/'.length;
}

export function encodeEvent(
  ev: PlanEvent,
  prefixLength: number = getBaseUrlPrefixLength(),
): { ok: true; payload: string } | { ok: false; reason: 'too_long' } {
  const wire: WireEvent = {
    v: ev.v,
    i: ev.id,
    t: ev.title,
    s: ev.start,
    n: ev.days,
    a: ev.a,
    b: ev.b,
    p: ev.people.map((person) => [person.name, person.mask, person.u]),
  };

  const json = JSON.stringify(wire);
  const bytes = te.encode(json);
  const payload = toBase64Url(bytes);

  if (prefixLength + payload.length > MAX_URL_LENGTH) {
    return { ok: false, reason: 'too_long' };
  }

  return { ok: true, payload };
}

export function decodeEvent(payload: string): PlanEvent | null {
  try {
    if (typeof payload !== 'string' || payload.length === 0) return null;
    const bytes = fromBase64Url(payload);
    const json = td.decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const w = parsed as Record<string, unknown>;
    if (!Array.isArray(w.p)) return null;

    const people: Person[] = [];
    for (const row of w.p) {
      if (!Array.isArray(row) || row.length !== 3) return null;
      people.push({
        name: row[0] as string,
        mask: row[1] as string,
        u: row[2] as number,
      });
    }

    const candidate: PlanEvent = {
      v: w.v as 1,
      id: w.i as string,
      title: w.t as string,
      start: w.s as string,
      days: w.n as number,
      a: w.a as number,
      b: w.b as number,
      people,
    };

    if (!validateEvent(candidate)) return null;
    return candidate;
  } catch {
    return null;
  }
}

export function extractPayloadFromInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const marker = '#/g/';
  const idx = trimmed.indexOf(marker);
  if (idx !== -1) {
    const rest = trimmed.slice(idx + marker.length).trim();
    const cleaned = rest.split(/[\s?#]/)[0] ?? '';
    return cleaned || null;
  }

  const gPrefix = '/g/';
  const gIdx = trimmed.indexOf(gPrefix);
  if (gIdx !== -1) {
    const rest = trimmed.slice(gIdx + gPrefix.length).trim();
    const cleaned = rest.split(/[\s?#]/)[0] ?? '';
    return cleaned || null;
  }

  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}
