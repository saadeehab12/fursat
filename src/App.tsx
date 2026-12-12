import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Toast } from './components/Toast';
import { decodeEvent, encodeEvent, generatePlanId } from './lib/codec';
import { mergeEvents } from './lib/merge';
import {
  ensurePlanInCloud,
  fetchPlanFromCloud,
  subscribePlanReplies,
} from './lib/planSync';
import {
  decodeCompressedEvent,
  decodeShortEvent,
  encodeShortEvent,
  encodeShortestLink,
} from './lib/shortCodec';
import {
  getInitialTheme,
  getSavedName,
  getSavedPlan,
  savePlan,
  saveTheme,
} from './lib/storage';
import { formatPlanHash, navigateHash, parseHash, type Route } from './router';
import { Create } from './screens/Create';
import { Demo } from './screens/Demo';
import { ErrorPanel } from './screens/ErrorPanel';
import { Landing } from './screens/Landing';
import { Pick } from './screens/Pick';
import { Results } from './screens/Results';
import { applyThemeToDocument, THEME_CONFIGS, ThemeContext } from './themes';
import type { Person, PlanEvent, ThemeId } from './types';

export default function App() {
  const [theme, setThemeState] = useState<ThemeId>(() => getInitialTheme());
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [planView, setPlanView] = useState<'pick' | 'results'>('pick');
  const [toast, setToast] = useState<string | null>(null);

  const zCacheRef = useRef<Map<string, PlanEvent>>(new Map());
  const liveCacheRef = useRef<Map<string, PlanEvent>>(new Map());
  const initializedViewPlanRef = useRef<string | null>(null);

  const [asyncDecoded, setAsyncDecoded] = useState<{
    payload: string;
    event: PlanEvent | null;
    loading: boolean;
  } | null>(null);

  const [liveDecoded, setLiveDecoded] = useState<{
    id: string;
    event: PlanEvent | null;
    loading: boolean;
  } | null>(null);

  const [cloudPeopleMap, setCloudPeopleMap] = useState<Record<string, Person[]>>({});

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    saveTheme(next);
  }, []);

  useEffect(() => {
    function handleHashChange() {
      const parsed = parseHash(window.location.hash);
      setRoute(parsed);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (route.screen !== 'plan') {
      initializedViewPlanRef.current = null;
    }
  }, [route.screen]);

  // Decode compressed (#/z/) plans asynchronously
  useEffect(() => {
    if (route.screen === 'plan' && route.kind === 'z') {
      const cached = zCacheRef.current.get(route.payload);
      if (cached) {
        setAsyncDecoded({ payload: route.payload, event: cached, loading: false });
        return undefined;
      }
      let cancelled = false;
      setAsyncDecoded({ payload: route.payload, event: null, loading: true });
      decodeCompressedEvent(route.payload).then((ev) => {
        if (!cancelled) {
          if (ev) {
            zCacheRef.current.set(route.payload, ev);
          }
          setAsyncDecoded({ payload: route.payload, event: ev, loading: false });
        }
      });
      return () => {
        cancelled = true;
      };
    }
    setAsyncDecoded(null);
    return undefined;
  }, [route]);

  // Fetch live (#/p/) plans from Firestore
  useEffect(() => {
    if (route.screen === 'plan' && route.kind === 'p') {
      const cached = liveCacheRef.current.get(route.payload);
      if (cached) {
        setLiveDecoded({ id: route.payload, event: cached, loading: false });
        return undefined;
      }
      let cancelled = false;
      setLiveDecoded({ id: route.payload, event: null, loading: true });
      fetchPlanFromCloud(route.payload)
        .then((ev) => {
          if (!cancelled) {
            if (ev) {
              liveCacheRef.current.set(route.payload, ev);
              savePlan(ev);
              setCloudPeopleMap((prev) => ({
                ...prev,
                [route.payload]: ev.people,
              }));
            }
            setLiveDecoded({ id: route.payload, event: ev, loading: false });
          }
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('operationType')) {
            throw err;
          }
          if (!cancelled) {
            const localFallback = getSavedPlan(route.payload);
            setLiveDecoded({
              id: route.payload,
              event: localFallback,
              loading: false,
            });
          }
        });
      return () => {
        cancelled = true;
      };
    }
    setLiveDecoded(null);
    return undefined;
  }, [route]);

  // Determine active plan ID for real-time reply subscription
  const activePlanId: string | null = (() => {
    if (route.screen !== 'plan') return null;
    if (route.kind === 'p') return route.payload;
    if (route.kind === 's') return decodeShortEvent(route.payload)?.id ?? null;
    if (route.kind === 'g') return decodeEvent(route.payload)?.id ?? null;
    if (route.kind === 'z') {
      const cached = zCacheRef.current.get(route.payload);
      if (cached) return cached.id;
      if (asyncDecoded?.payload === route.payload && asyncDecoded.event) {
        return asyncDecoded.event.id;
      }
    }
    return null;
  })();

  // Live subscribe to all replies for the active plan
  useEffect(() => {
    if (!activePlanId || activePlanId === 'demo01') return undefined;
    return subscribePlanReplies(activePlanId, (people) => {
      setCloudPeopleMap((prev) => ({
        ...prev,
        [activePlanId]: people,
      }));
    });
  }, [activePlanId]);

  // Pick initial view once per opened plan (Pick for new visitors, Results if user already replied)
  const resolvedBaseEvent: PlanEvent | null = (() => {
    if (route.screen !== 'plan') return null;
    if (route.kind === 'p') {
      return (
        liveCacheRef.current.get(route.payload) ??
        (liveDecoded?.id === route.payload ? liveDecoded.event : null)
      );
    }
    if (route.kind === 'z') {
      return (
        zCacheRef.current.get(route.payload) ??
        (asyncDecoded?.payload === route.payload ? asyncDecoded.event : null)
      );
    }
    if (route.kind === 's') return decodeShortEvent(route.payload);
    return decodeEvent(route.payload);
  })();

  useEffect(() => {
    if (route.screen !== 'plan' || !resolvedBaseEvent) return;
    if (initializedViewPlanRef.current === resolvedBaseEvent.id) return;
    initializedViewPlanRef.current = resolvedBaseEvent.id;

    const savedName = getSavedName().trim().toLowerCase();
    const livePeople = cloudPeopleMap[resolvedBaseEvent.id];
    const effectivePeople =
      livePeople && livePeople.length > 0 ? livePeople : resolvedBaseEvent.people;
    const alreadyReplied =
      Boolean(savedName) &&
      effectivePeople.some((p) => p.name.trim().toLowerCase() === savedName);

    setPlanView(alreadyReplied ? 'results' : 'pick');
  }, [route.screen, resolvedBaseEvent, cloudPeopleMap]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  function navigateTo(hash: string) {
    if (hash === '#/create' || hash === '#/') {
      setPlanView('pick');
      initializedViewPlanRef.current = null;
    }
    navigateHash(hash);
  }

  function handleScrollSection(sectionId: string) {
    const scrollTarget = () => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    if (route.screen !== 'landing') {
      navigateHash('#/');
      window.setTimeout(scrollTarget, 60);
    } else {
      scrollTarget();
    }
  }

  function handleCreated(ev: PlanEvent, payload: string, kind: 'p' | 's' | 'g') {
    if (kind === 'p') {
      liveCacheRef.current.set(ev.id, ev);
      setCloudPeopleMap((prev) => ({ ...prev, [ev.id]: ev.people }));
    }
    initializedViewPlanRef.current = ev.id;
    setPlanView('pick');
    navigateHash(formatPlanHash(payload, kind));
  }

  async function handleOpenRecent(ev: PlanEvent) {
    initializedViewPlanRef.current = ev.id;
    setPlanView(ev.people.length > 0 ? 'results' : 'pick');
    try {
      await ensurePlanInCloud(ev);
      liveCacheRef.current.set(ev.id, ev);
      setCloudPeopleMap((prev) => ({ ...prev, [ev.id]: ev.people }));
      navigateHash(formatPlanHash(ev.id, 'p'));
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operationType')) {
        throw err;
      }
    }

    const sht = encodeShortEvent(ev);
    if (sht.ok) {
      navigateHash(formatPlanHash(sht.payload, 's'));
      return;
    }
    const res = encodeEvent(ev);
    if (!res.ok) {
      showToast('This plan is too large for an offline link.');
      return;
    }
    navigateHash(formatPlanHash(res.payload, 'g'));
  }

  function renderPlanScreen(
    decoded: PlanEvent,
    linkKind: 'p' | 'g' | 's' | 'z',
    payload: string,
  ) {
    let activeEvent = decoded;
    const cloudPeople = cloudPeopleMap[decoded.id];

    if (linkKind === 'p') {
      if (cloudPeople !== undefined) {
        activeEvent = { ...decoded, people: cloudPeople };
      }
    } else if (decoded.id !== 'demo01') {
      const saved = getSavedPlan(decoded.id);
      if (saved) {
        const merged = mergeEvents(decoded, saved);
        if (!('error' in merged)) {
          activeEvent = merged;
        }
      }
      if (cloudPeople && cloudPeople.length > 0) {
        const mergedCloud = mergeEvents(activeEvent, {
          ...decoded,
          people: cloudPeople,
        });
        if (!('error' in mergedCloud)) {
          activeEvent = mergedCloud;
        }
      }
    }

    if (planView === 'results' && activeEvent.people.length > 0) {
      return (
        <Results
          event={activeEvent}
          linkKind={linkKind}
          currentPayload={payload}
          onLinkUpdated={(nextKind, nextPayload, ev) => {
            if (nextKind === 'z') {
              zCacheRef.current.set(nextPayload, ev);
            } else if (nextKind === 'p') {
              liveCacheRef.current.set(ev.id, ev);
              setCloudPeopleMap((prev) => ({ ...prev, [ev.id]: ev.people }));
            }
            navigateHash(formatPlanHash(nextPayload, nextKind), true);
          }}
          onMerged={(merged, nextKind, nextPayload) => {
            if (nextKind === 'z') {
              zCacheRef.current.set(nextPayload, merged);
            } else if (nextKind === 'p') {
              liveCacheRef.current.set(merged.id, merged);
              setCloudPeopleMap((prev) => ({ ...prev, [merged.id]: merged.people }));
            }
            navigateHash(formatPlanHash(nextPayload, nextKind));
          }}
          onChangeSlots={() => setPlanView('pick')}
          onHome={() => navigateTo('#/create')}
          onToast={showToast}
        />
      );
    }

    return (
      <Pick
        event={activeEvent}
        linkKind={linkKind}
        onSubmitted={(updated, nextKind, nextPayload) => {
          if (nextKind === 'z') {
            zCacheRef.current.set(nextPayload, updated);
          } else if (nextKind === 'p') {
            liveCacheRef.current.set(updated.id, updated);
            setCloudPeopleMap((prev) => ({ ...prev, [updated.id]: updated.people }));
          }
          initializedViewPlanRef.current = updated.id;
          setPlanView('results');
          navigateHash(formatPlanHash(nextPayload, nextKind), nextKind === 'p');
        }}
        onSeeResults={async () => {
          if (activeEvent.id !== 'demo01') {
            savePlan(activeEvent);
          }
          if (linkKind !== 'p' && activeEvent !== decoded) {
            if (linkKind === 'g') {
              const std = encodeEvent(activeEvent);
              if (std.ok) {
                navigateHash(formatPlanHash(std.payload, 'g'), true);
                setPlanView('results');
                return;
              }
            }
            const sht = await encodeShortestLink(activeEvent);
            if (sht.ok) {
              if (sht.kind === 'z') {
                zCacheRef.current.set(sht.payload, activeEvent);
              }
              navigateHash(formatPlanHash(sht.payload, sht.kind), true);
            }
          }
          setPlanView('results');
        }}
        onToast={showToast}
      />
    );
  }

  function renderScreen() {
    if (route.screen === 'landing') {
      return <Landing onNavigate={navigateTo} />;
    }

    if (route.screen === 'create') {
      return (
        <Create
          onCreated={handleCreated}
          onOpenRecent={handleOpenRecent}
          onOpenDemo={() => navigateTo('#/demo')}
          onToast={showToast}
        />
      );
    }

    if (route.screen === 'demo') {
      return (
        <Demo
          onCreateRealPlan={() => navigateTo('#/create')}
          onOpenAsRealPlan={async (ev, shortPayload) => {
            const realEvent: PlanEvent = {
              ...ev,
              id: generatePlanId(),
            };
            initializedViewPlanRef.current = realEvent.id;
            setPlanView('results');
            try {
              await ensurePlanInCloud(realEvent);
              savePlan(realEvent);
              liveCacheRef.current.set(realEvent.id, realEvent);
              setCloudPeopleMap((prev) => ({
                ...prev,
                [realEvent.id]: realEvent.people,
              }));
              navigateHash(formatPlanHash(realEvent.id, 'p'));
              showToast('Created live shareable link!');
              return;
            } catch (err) {
              const msg = err instanceof Error ? err.message : '';
              if (msg.includes('operationType')) {
                throw err;
              }
              savePlan(ev);
              initializedViewPlanRef.current = ev.id;
              navigateHash(formatPlanHash(shortPayload, 's'));
              showToast('Offline — opened as offline link');
            }
          }}
          onToast={showToast}
        />
      );
    }

    if (route.screen === 'plan') {
      if (route.kind === 'p') {
        const cached = liveCacheRef.current.get(route.payload);
        if (cached) {
          return renderPlanScreen(cached, 'p', route.payload);
        }
        if (!liveDecoded || liveDecoded.loading || liveDecoded.id !== route.payload) {
          return (
            <section className="surface-card" style={{ maxWidth: 480, margin: '0 auto' }}>
              <p className="kicker">Loading live plan</p>
              <h1 className="display-h2">Opening your shared schedule...</h1>
            </section>
          );
        }
        if (!liveDecoded.event) {
          return (
            <ErrorPanel
              onNewPlan={() => navigateTo('#/create')}
              onOpenDemo={() => navigateTo('#/demo')}
            />
          );
        }
        return renderPlanScreen(liveDecoded.event, 'p', route.payload);
      }

      if (route.kind === 'z') {
        const cached = zCacheRef.current.get(route.payload);
        if (cached) {
          return renderPlanScreen(cached, 'z', route.payload);
        }
        if (!asyncDecoded || asyncDecoded.loading || asyncDecoded.payload !== route.payload) {
          return (
            <section className="surface-card" style={{ maxWidth: 480, margin: '0 auto' }}>
              <p className="kicker">Loading link</p>
              <h1 className="display-h2">Opening your group plan...</h1>
            </section>
          );
        }
        if (!asyncDecoded.event) {
          return (
            <ErrorPanel
              onNewPlan={() => navigateTo('#/create')}
              onOpenDemo={() => navigateTo('#/demo')}
            />
          );
        }
        return renderPlanScreen(asyncDecoded.event, 'z', route.payload);
      }

      const decoded =
        route.kind === 's'
          ? decodeShortEvent(route.payload)
          : decodeEvent(route.payload);

      if (!decoded) {
        return (
          <ErrorPanel
            onNewPlan={() => navigateTo('#/create')}
            onOpenDemo={() => navigateTo('#/demo')}
          />
        );
      }

      return renderPlanScreen(decoded, route.kind, route.payload);
    }

    return (
      <ErrorPanel
        onNewPlan={() => navigateTo('#/create')}
        onOpenDemo={() => navigateTo('#/demo')}
      />
    );
  }

  return (
    <ThemeContext.Provider
      value={{ theme, config: THEME_CONFIGS[theme], setTheme }}
    >
      <Navbar
        activeScreen={route.screen}
        onNavigate={navigateTo}
        onScrollSection={handleScrollSection}
      />

      <main className="site-main">{renderScreen()}</main>

      <Footer onNavigate={navigateTo} />

      <Toast message={toast} onHide={hideToast} />
    </ThemeContext.Provider>
  );
}
