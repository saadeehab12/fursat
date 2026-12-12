import type { PlanEvent, ThemeId } from '../types';
import { validateEvent } from './codec';

export const DEFAULT_THEME: ThemeId = 'a';

const KEY_NAME = 'fursat:name';
const KEY_THEME = 'fursat:theme';
const KEY_PLANS = 'fursat:plans';

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function getSavedName(): string {
  return safeGet(KEY_NAME) ?? '';
}

export function setSavedName(name: string): void {
  const trimmed = name.trim().slice(0, 16);
  if (trimmed) {
    safeSet(KEY_NAME, trimmed);
  }
}

export function isValidTheme(v: string | null): v is ThemeId {
  return v === 'a' || v === 'b' || v === 'c' || v === 'd';
}

export function getInitialTheme(): ThemeId {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('theme');
    if (isValidTheme(fromQuery)) {
      safeSet(KEY_THEME, fromQuery);
      return fromQuery;
    }
  }
  const stored = safeGet(KEY_THEME);
  if (isValidTheme(stored)) {
    return stored;
  }
  return DEFAULT_THEME;
}

export function saveTheme(theme: ThemeId): void {
  safeSet(KEY_THEME, theme);
}

type StoredPlanRecord = {
  event: PlanEvent;
  savedAt: number;
};

function readPlanRecords(): StoredPlanRecord[] {
  const raw = safeGet(KEY_PLANS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredPlanRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StoredPlanRecord).savedAt === 'number' &&
        validateEvent((item as StoredPlanRecord).event),
    );
  } catch {
    return [];
  }
}

export function savePlan(ev: PlanEvent): void {
  if (ev.id === 'demo01') return;
  const records = readPlanRecords().filter((r) => r.event.id !== ev.id);
  records.unshift({ event: ev, savedAt: Date.now() });
  safeSet(KEY_PLANS, JSON.stringify(records.slice(0, 8)));
}

export function getSavedPlan(id: string): PlanEvent | null {
  const found = readPlanRecords().find((r) => r.event.id === id);
  return found ? found.event : null;
}

export function getRecentPlans(limit = 3): PlanEvent[] {
  return readPlanRecords()
    .slice(0, limit)
    .map((r) => r.event);
}
