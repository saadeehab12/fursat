export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) {
    throw new Error('Invalid base64url characters');
  }
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function maskByteLength(totalSlots: number): number {
  return Math.ceil(totalSlots / 8);
}

export function slotsToMask(slots: boolean[]): string {
  const bytes = new Uint8Array(maskByteLength(slots.length));
  for (let i = 0; i < slots.length; i++) {
    if (slots[i]) {
      bytes[i >> 3] |= 1 << (i & 7);
    }
  }
  return toBase64Url(bytes);
}

export function maskToSlots(mask: string, totalSlots: number): boolean[] {
  const bytes = fromBase64Url(mask);
  const out = new Array<boolean>(totalSlots);
  for (let i = 0; i < totalSlots; i++) {
    const byte = bytes[i >> 3] ?? 0;
    out[i] = (byte & (1 << (i & 7))) !== 0;
  }
  return out;
}
