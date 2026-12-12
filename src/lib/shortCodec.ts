import type { Person, PlanEvent } from '../types';
import { MAX_URL_LENGTH, validateEvent } from './codec';
import { formatISODate, parseISODate } from './dates';
import { fromBase64Url, maskByteLength, toBase64Url } from './slots';

const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: true });

const EPOCH_MS = Date.UTC(2000, 0, 1);
const MS_PER_DAY = 86400000;

function isoToDayNum(iso: string): number {
  const d = parseISODate(iso);
  if (!d) return 0;
  const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((utc - EPOCH_MS) / MS_PER_DAY);
}

function dayNumToIso(num: number): string {
  const d = new Date(EPOCH_MS + num * MS_PER_DAY);
  const utcLocal = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return formatISODate(utcLocal);
}

function writeVarint(out: number[], value: number): void {
  let v = Math.max(0, Math.floor(value));
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
}

function readVarint(bytes: Uint8Array, offset: number): { value: number; next: number } | null {
  let value = 0;
  let mult = 1;
  let i = offset;
  while (i < bytes.length) {
    const b = bytes[i++];
    value += (b & 0x7f) * mult;
    if ((b & 0x80) === 0) {
      return { value, next: i };
    }
    mult *= 128;
    if (mult > 2 ** 42) return null;
  }
  return null;
}

export function packEventBinary(ev: PlanEvent): Uint8Array {
  const out: number[] = [];
  const idBytes = te.encode(ev.id);
  const titleBytes = te.encode(ev.title);
  const startDay = isoToDayNum(ev.start);

  out.push(2); // binary v2
  out.push(idBytes.length);
  for (const b of idBytes) out.push(b);

  out.push((startDay >> 8) & 0xff, startDay & 0xff);
  out.push(ev.days);
  out.push(ev.a);
  out.push(ev.b);

  out.push(titleBytes.length);
  for (const b of titleBytes) out.push(b);

  out.push(ev.people.length);
  for (const p of ev.people) {
    const nameBytes = te.encode(p.name);
    const maskBytes = fromBase64Url(p.mask);
    out.push(nameBytes.length);
    for (const b of nameBytes) out.push(b);
    writeVarint(out, p.u);
    for (const b of maskBytes) out.push(b);
  }

  return Uint8Array.from(out);
}

export function unpackEventBinary(bytes: Uint8Array): PlanEvent | null {
  try {
    let idx = 0;
    if (bytes.length < 10) return null;
    const version = bytes[idx++];
    if (version !== 2) return null;

    const idLen = bytes[idx++];
    if (idLen < 4 || idLen > 8 || idx + idLen + 6 > bytes.length) return null;
    const id = td.decode(bytes.slice(idx, idx + idLen));
    idx += idLen;

    const startDay = (bytes[idx] << 8) | bytes[idx + 1];
    idx += 2;
    const start = dayNumToIso(startDay);

    const days = bytes[idx++];
    const a = bytes[idx++];
    const b = bytes[idx++];

    const titleLen = bytes[idx++];
    if (idx + titleLen + 1 > bytes.length) return null;
    const title = td.decode(bytes.slice(idx, idx + titleLen));
    idx += titleLen;

    const peopleCount = bytes[idx++];
    if (peopleCount > 20) return null;

    const maskLen = maskByteLength(days * (b - a));
    if (maskLen <= 0) return null;

    const people: Person[] = [];
    for (let i = 0; i < peopleCount; i++) {
      if (idx >= bytes.length) return null;
      const nameLen = bytes[idx++];
      if (idx + nameLen > bytes.length) return null;
      const name = td.decode(bytes.slice(idx, idx + nameLen));
      idx += nameLen;

      const uRes = readVarint(bytes, idx);
      if (!uRes) return null;
      idx = uRes.next;

      if (idx + maskLen > bytes.length) return null;
      const maskBytes = bytes.slice(idx, idx + maskLen);
      idx += maskLen;

      people.push({
        name,
        mask: toBase64Url(maskBytes),
        u: uRes.value,
      });
    }

    if (idx !== bytes.length) return null;

    const ev: PlanEvent = {
      v: 1,
      id,
      title,
      start,
      days,
      a,
      b,
      people,
    };

    return validateEvent(ev) ? ev : null;
  } catch {
    return null;
  }
}

function getPrefixLength(): number {
  if (typeof window !== 'undefined' && window.location) {
    return (window.location.origin + window.location.pathname + '#/s/').length;
  }
  return 'https://fursat.vercel.app/#/s/'.length;
}

export function encodeShortEvent(
  ev: PlanEvent,
  prefixLength: number = getPrefixLength(),
): { ok: true; payload: string } | { ok: false; reason: 'too_long' } {
  const bytes = packEventBinary(ev);
  const payload = toBase64Url(bytes);
  if (prefixLength + payload.length > MAX_URL_LENGTH) {
    return { ok: false, reason: 'too_long' };
  }
  return { ok: true, payload };
}

export function decodeShortEvent(payload: string): PlanEvent | null {
  try {
    if (!payload) return null;
    const bytes = fromBase64Url(payload);
    return unpackEventBinary(bytes);
  } catch {
    return null;
  }
}

async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const bufPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();
    await writer.write(new Uint8Array(input));
    await writer.close();
    const buf = await bufPromise;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const bufPromise = new Response(ds.readable).arrayBuffer();
    const writer = ds.writable.getWriter();
    await writer.write(new Uint8Array(input));
    await writer.close();
    const buf = await bufPromise;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export async function encodeShortestLink(
  ev: PlanEvent,
  prefixLength: number = getPrefixLength(),
): Promise<{ ok: true; kind: 's' | 'z'; payload: string } | { ok: false; reason: 'too_long' }> {
  const rawBin = packEventBinary(ev);
  const shortPayload = toBase64Url(rawBin);

  const compressed = await deflateBytes(rawBin);
  if (compressed) {
    const zPayload = toBase64Url(compressed);
    if (zPayload.length < shortPayload.length) {
      if (prefixLength + zPayload.length <= MAX_URL_LENGTH) {
        return { ok: true, kind: 'z', payload: zPayload };
      }
      return { ok: false, reason: 'too_long' };
    }
  }

  if (prefixLength + shortPayload.length <= MAX_URL_LENGTH) {
    return { ok: true, kind: 's', payload: shortPayload };
  }
  return { ok: false, reason: 'too_long' };
}

export async function decodeCompressedEvent(payload: string): Promise<PlanEvent | null> {
  try {
    if (!payload) return null;
    const compressed = fromBase64Url(payload);
    const inflated = await inflateBytes(compressed);
    if (!inflated) return null;
    return unpackEventBinary(inflated);
  } catch {
    return null;
  }
}

export type ExtractedLink = {
  kind: 'p' | 'g' | 's' | 'z';
  payload: string;
};

export function extractLinkFromInput(input: string): ExtractedLink | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  for (const kind of ['p', 'g', 's', 'z'] as const) {
    const hashMarker = `#/${kind}/`;
    const hIdx = trimmed.indexOf(hashMarker);
    if (hIdx !== -1) {
      const rest = trimmed.slice(hIdx + hashMarker.length).trim();
      const match = rest.match(/^[A-Za-z0-9_-]+/);
      const cleaned = match ? match[0] : '';
      return cleaned ? { kind, payload: cleaned } : null;
    }

    const pathMarker = `/${kind}/`;
    const pIdx = trimmed.indexOf(pathMarker);
    if (pIdx !== -1) {
      const rest = trimmed.slice(pIdx + pathMarker.length).trim();
      const match = rest.match(/^[A-Za-z0-9_-]+/);
      const cleaned = match ? match[0] : '';
      return cleaned ? { kind, payload: cleaned } : null;
    }
  }

  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed)) {
    return { kind: 'g', payload: trimmed };
  }

  return null;
}
