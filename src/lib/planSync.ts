import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Person, PlanEvent } from '../types';
import { validateEvent } from './codec';
import { fmtRange, nowMinutes, type DayLabel } from './dates';
import { maskToSlots, toBase64Url } from './slots';

const te = new TextEncoder();
const EPOCH_2026_MS = Date.UTC(2026, 0, 1, 0, 0, 0);

export function replyDocId(name: string): string {
  const clean = name.trim().toLowerCase().slice(0, 16) || 'guest';
  const encoded = toBase64Url(te.encode(clean));
  if (encoded.length <= 64) return encoded;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i++) {
    const c = clean.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${encoded.slice(0, 46)}_${h1.toString(36)}_${h2.toString(36)}`;
}

export function summarizePersonSlots(
  days: DayLabel[],
  hours: number[],
  mask: string,
  maxDays = 3,
): string {
  const H = hours.length;
  if (H === 0 || days.length === 0) return '';
  let slots: boolean[];
  try {
    slots = maskToSlots(mask, days.length * H);
  } catch {
    return '';
  }

  const parts: string[] = [];
  for (const d of days) {
    const dayRanges: string[] = [];
    let runStart: number | null = null;
    for (let h = 0; h < H; h++) {
      const isOn = Boolean(slots[d.dayIndex * H + h]);
      if (isOn && runStart === null) {
        runStart = hours[h];
      } else if (!isOn && runStart !== null) {
        dayRanges.push(fmtRange(runStart, hours[h - 1] + 1));
        runStart = null;
      }
    }
    if (runStart !== null) {
      dayRanges.push(fmtRange(runStart, hours[H - 1] + 1));
    }
    if (dayRanges.length > 0) {
      parts.push(`${d.short} ${dayRanges.join(', ')}`);
    }
  }

  if (parts.length === 0) return 'No hours marked';
  if (parts.length <= maxDays) return parts.join(' · ');
  return `${parts.slice(0, maxDays).join(' · ')} (+${parts.length - maxDays} more)`;
}

function toMinutesSince2026(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    const ms = (ts as Timestamp).toMillis();
    return Math.max(0, Math.floor((ms - EPOCH_2026_MS) / 60000));
  }
  return nowMinutes();
}

function parseReplyDocs(
  docs: Array<{ data: () => Record<string, unknown> }>,
): Person[] {
  const people: Person[] = [];
  for (const d of docs) {
    const data = d.data();
    if (
      typeof data.name === 'string' &&
      typeof data.mask === 'string' &&
      data.name.length >= 1 &&
      data.name.length <= 16
    ) {
      people.push({
        name: data.name,
        mask: data.mask,
        u: toMinutesSince2026(data.updatedAt),
      });
    }
  }
  people.sort((x, y) => x.name.toLowerCase().localeCompare(y.name.toLowerCase()));
  return people;
}

export async function ensurePlanInCloud(ev: PlanEvent): Promise<void> {
  if (ev.id === 'demo01') return;
  const planPath = `plans/${ev.id}`;
  const planRef = doc(db, 'plans', ev.id);

  let exists = false;
  try {
    const snap = await getDoc(planRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, planPath);
  }

  if (!exists) {
    try {
      await setDoc(planRef, {
        v: 1,
        id: ev.id,
        title: ev.title,
        start: ev.start,
        days: ev.days,
        a: ev.a,
        b: ev.b,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, planPath);
    }
  }

  if (ev.people.length > 0) {
    for (const person of ev.people) {
      const rid = replyDocId(person.name);
      const replyPath = `plans/${ev.id}/replies/${rid}`;
      const replyRef = doc(db, 'plans', ev.id, 'replies', rid);
      try {
        const existingSnap = await getDoc(replyRef);
        if (!existingSnap.exists()) {
          await setDoc(replyRef, {
            name: person.name.trim().slice(0, 16),
            mask: person.mask,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, replyPath);
      }
    }
  }
}

export async function submitReplyToCloud(
  ev: PlanEvent,
  person: Person,
): Promise<void> {
  if (ev.id === 'demo01') return;
  await ensurePlanInCloud({ ...ev, people: [] });

  const rid = replyDocId(person.name);
  const replyPath = `plans/${ev.id}/replies/${rid}`;
  try {
    await setDoc(doc(db, 'plans', ev.id, 'replies', rid), {
      name: person.name.trim().slice(0, 16),
      mask: person.mask,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, replyPath);
  }
}

export async function fetchPlanFromCloud(planId: string): Promise<PlanEvent | null> {
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(planId)) return null;
  const planPath = `plans/${planId}`;
  let planSnap;
  try {
    planSnap = await getDoc(doc(db, 'plans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, planPath);
  }

  if (!planSnap.exists()) return null;
  const raw = planSnap.data();

  const repliesPath = `plans/${planId}/replies`;
  let repliesSnap;
  try {
    const q = query(collection(db, 'plans', planId, 'replies'), limit(20));
    repliesSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, repliesPath);
  }

  const candidate: PlanEvent = {
    v: 1,
    id: String(raw.id ?? planId),
    title: String(raw.title ?? ''),
    start: String(raw.start ?? ''),
    days: Number(raw.days ?? 0),
    a: Number(raw.a ?? 0),
    b: Number(raw.b ?? 0),
    people: parseReplyDocs(repliesSnap.docs),
  };

  return validateEvent(candidate) ? candidate : null;
}

export function subscribePlanReplies(
  planId: string,
  onPeople: (people: Person[]) => void,
): () => void {
  if (planId === 'demo01' || !/^[a-zA-Z0-9_-]{4,32}$/.test(planId)) {
    return () => {};
  }

  let cancelled = false;
  let unsubscribeReplies: (() => void) | null = null;
  const repliesPath = `plans/${planId}/replies`;

  void (async () => {
    try {
      const planSnap = await getDoc(doc(db, 'plans', planId));
      if (cancelled || !planSnap.exists()) return;

      const q = query(collection(db, 'plans', planId, 'replies'), limit(20));
      unsubscribeReplies = onSnapshot(
        q,
        (snapshot) => {
          if (!cancelled) {
            onPeople(parseReplyDocs(snapshot.docs));
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, repliesPath);
        },
      );
    } catch (error) {
      if (!cancelled) {
        handleFirestoreError(error, OperationType.GET, `plans/${planId}`);
      }
    }
  })();

  return () => {
    cancelled = true;
    if (unsubscribeReplies) {
      unsubscribeReplies();
    }
  };
}
