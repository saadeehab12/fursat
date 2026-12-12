export type Person = {
  name: string;   // 1..16 chars
  mask: string;   // base64url of bitmask bytes
  u: number;      // minutes since 2026-01-01T00:00:00Z when last updated
};

export type PlanEvent = {
  v: 1;
  id: string;     // 4..8 chars [a-z0-9], 6 chars random at creation
  title: string;  // 1..40 chars
  start: string;  // "YYYY-MM-DD" first day (local calendar date)
  days: number;   // 1..7
  a: number;      // first hour 0..23 (e.g. 14 = 2 pm)
  b: number;      // last hour exclusive, a < b <= 24, (b - a) <= 14
  people: Person[]; // max 20
};

export type ThemeId = 'a' | 'b' | 'c' | 'd';
