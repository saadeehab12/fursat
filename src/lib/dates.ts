const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type DayLabel = {
  dayIndex: number;
  iso: string;
  short: string;
  long: string;
  dateNum: number;
  monthShort: string;
};

export function formatISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO(from: Date = new Date()): string {
  return formatISODate(from);
}

export function parseISODate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [yStr, mStr, dStr] = iso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

export function nextMonday(from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ...
  const diff = day === 1 ? 7 : (8 - day) % 7;
  d.setDate(d.getDate() + diff);
  return formatISODate(d);
}

export function addDaysISO(startISO: string, offset: number): string {
  const base = parseISODate(startISO);
  if (!base) return startISO;
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
  return formatISODate(d);
}

export function dayLabel(startISO: string, dayIndex: number): DayLabel {
  const iso = addDaysISO(startISO, dayIndex);
  const date = parseISODate(iso) ?? new Date();
  const wd = date.getDay();
  return {
    dayIndex,
    iso,
    short: WEEKDAYS_SHORT[wd],
    long: WEEKDAYS_LONG[wd],
    dateNum: date.getDate(),
    monthShort: MONTHS_SHORT[date.getMonth()],
  };
}

export function fmtHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${period}`;
}

export function fmtHourShort(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'a' : 'p';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${suffix}`;
}

export function fmtSlotSpan(hour: number): string {
  const start = ((hour % 24) + 24) % 24;
  const end = (start + 1) % 24;
  const h12 = (h: number) => (h % 12 === 0 ? 12 : h % 12);
  const p = (h: number) => (h < 12 ? 'a' : 'p');
  if (p(start) === p(end)) {
    return `${h12(start)}–${h12(end)}${p(end)}`;
  }
  return `${h12(start)}${p(start)}–${h12(end)}${p(end)}`;
}

export function fmtRange(
  startHour: number,
  endHour: number,
  style: 'hyphen' | 'to' = 'hyphen',
): string {
  if (startHour === 0 && endHour === 24) {
    return style === 'hyphen' ? '24 hours' : 'All 24 hours';
  }
  const sep = style === 'hyphen' ? '-' : ' to ';
  const h12 = (h: number) => {
    const mod = ((h % 12) + 12) % 12;
    return mod === 0 ? 12 : mod;
  };
  const period = (h: number) => (h % 24 < 12 ? 'am' : 'pm');
  const startP = period(startHour);
  const endP = period(endHour);

  if (startP === endP && endHour < 24) {
    return `${h12(startHour)}${sep}${h12(endHour)} ${endP}`;
  }
  return `${h12(startHour)} ${startP}${sep}${h12(endHour)} ${endP}`;
}

export function nowMinutes(nowMs: number = Date.now()): number {
  const epoch = Date.UTC(2026, 0, 1, 0, 0, 0);
  return Math.max(0, Math.floor((nowMs - epoch) / 60000));
}
