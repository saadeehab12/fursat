import type { Person, PlanEvent } from '../types';

export function mergeEvents(
  a: PlanEvent,
  b: PlanEvent,
): PlanEvent | { error: 'different_plan' } {
  if (
    a.id !== b.id ||
    a.start !== b.start ||
    a.days !== b.days ||
    a.a !== b.a ||
    a.b !== b.b
  ) {
    return { error: 'different_plan' };
  }

  const byName = new Map<string, Person>();

  for (const person of [...a.people, ...b.people]) {
    const key = person.name.trim().toLowerCase();
    const existing = byName.get(key);
    if (!existing || person.u > existing.u) {
      byName.set(key, person);
    }
  }

  let merged = Array.from(byName.values());

  if (merged.length > 20) {
    merged = merged
      .sort((x, y) => y.u - x.u)
      .slice(0, 20);
  }

  merged.sort((x, y) => x.name.toLowerCase().localeCompare(y.name.toLowerCase()));

  return {
    ...a,
    people: merged,
  };
}

export function countNewReplies(before: PlanEvent, after: PlanEvent): number {
  const beforeMap = new Map<string, Person>();
  for (const p of before.people) {
    beforeMap.set(p.name.trim().toLowerCase(), p);
  }
  let added = 0;
  for (const p of after.people) {
    const key = p.name.trim().toLowerCase();
    const prev = beforeMap.get(key);
    if (!prev || prev.mask !== p.mask || p.u > prev.u) {
      added++;
    }
  }
  return added;
}
