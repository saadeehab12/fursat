import { describe, expect, it } from 'vitest';
import { dayLabel, fmtHour, fmtRange, fmtSlotSpan, nextMonday, parseISODate } from './dates';

describe('dates', () => {
  it('nextMonday returns the upcoming Monday and +7 when today is Monday', () => {
    // 2026-12-14 is Monday
    expect(nextMonday(new Date(2026, 11, 14))).toBe('2026-12-21');
    // Tuesday -> next Monday
    expect(nextMonday(new Date(2026, 11, 15))).toBe('2026-12-21');
    // Wednesday -> next Monday
    expect(nextMonday(new Date(2026, 11, 16))).toBe('2026-12-21');
    // Thursday -> next Monday
    expect(nextMonday(new Date(2026, 11, 17))).toBe('2026-12-21');
    // Friday -> next Monday
    expect(nextMonday(new Date(2026, 11, 18))).toBe('2026-12-21');
    // Saturday -> next Monday
    expect(nextMonday(new Date(2026, 11, 19))).toBe('2026-12-21');
    // Sunday -> tomorrow Monday
    expect(nextMonday(new Date(2026, 11, 20))).toBe('2026-12-21');
  });

  it('fmtRange formats ranges cleanly in both hyphen and to styles', () => {
    expect(fmtRange(17, 19)).toBe('5-7 pm');
    expect(fmtRange(11, 13)).toBe('11 am-1 pm');
    expect(fmtRange(12, 14)).toBe('12-2 pm');
    expect(fmtRange(9, 11)).toBe('9-11 am');
    expect(fmtRange(17, 19, 'to')).toBe('5 to 7 pm');
    expect(fmtRange(11, 13, 'to')).toBe('11 am to 1 pm');
    expect(fmtRange(20, 24)).toBe('8 pm-12 am');
    expect(fmtRange(10, 24)).toBe('10 am-12 am');
    expect(fmtRange(0, 24)).toBe('24 hours');
    expect(fmtRange(0, 24, 'to')).toBe('All 24 hours');
  });

  it('fmtHour formats 24h hours', () => {
    expect(fmtHour(0)).toBe('12 am');
    expect(fmtHour(9)).toBe('9 am');
    expect(fmtHour(12)).toBe('12 pm');
    expect(fmtHour(14)).toBe('2 pm');
    expect(fmtHour(23)).toBe('11 pm');
  });

  it('fmtSlotSpan formats 1-hour slot rows unambiguously', () => {
    expect(fmtSlotSpan(0)).toBe('12–1a');
    expect(fmtSlotSpan(11)).toBe('11a–12p');
    expect(fmtSlotSpan(12)).toBe('12–1p');
    expect(fmtSlotSpan(14)).toBe('2–3p');
    expect(fmtSlotSpan(23)).toBe('11p–12a');
  });

  it('parseISODate rejects impossible calendar dates', () => {
    expect(parseISODate('2026-12-14')).not.toBeNull();
    expect(parseISODate('2026-02-29')).toBeNull();
    expect(parseISODate('2026-13-01')).toBeNull();
    expect(parseISODate('not-a-date')).toBeNull();
  });

  it('dayLabel computes weekday and day number correctly', () => {
    const d = dayLabel('2026-12-14', 3);
    expect(d.short).toBe('Thu');
    expect(d.long).toBe('Thursday');
    expect(d.dateNum).toBe(17);
    expect(d.iso).toBe('2026-12-17');
  });
});
