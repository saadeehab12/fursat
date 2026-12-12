import { describe, expect, it } from 'vitest';
import { demoEvent } from './demo';
import { buildInviteMessage, buildResultMessage } from './message';
import { bestWindows } from './windows';

describe('message', () => {
  it('formats invite, all-free, and partial-free WhatsApp templates', () => {
    const url = 'https://fursat.vercel.app/#/g/abc';
    expect(buildInviteMessage(demoEvent, url)).toBe(
      `Fursat: Quiz prep. Tap the hours you are free, it takes 20 seconds: ${url}`,
    );

    const wins = bestWindows(demoEvent);
    expect(buildResultMessage(demoEvent, wins[0], url)).toBe(
      `Fursat: Thursday 5-7 pm works for all 5 of us. Confirm? ${url}`,
    );
    expect(buildResultMessage(demoEvent, wins[1], url)).toBe(
      `Fursat: Saturday 3-5 pm works for 4 of 5 (Hira busy). Confirm? ${url}`,
    );
  });
});
