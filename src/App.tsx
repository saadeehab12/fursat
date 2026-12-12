import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Toast } from './components/Toast';
import { decodeEvent, encodeEvent } from './lib/codec';
import { mergeEvents } from './lib/merge';
import {
  decodeCompressedEvent,
  decodeShortEvent,
  encodeShortEvent,
  encodeShortestLink,
} from './lib/shortCodec';
import { getInitialTheme, getSavedPlan, savePlan, saveTheme } from './lib/storage';
import { formatPlanHash, navigateHash, parseHash, type Route } from './router';
import { Create } from './screens/Create';
import { Demo } from './screens/Demo';
import { ErrorPanel } from './screens/ErrorPanel';
import { Landing } from './screens/Landing';
import { Pick } from './screens/Pick';
import { Results } from './screens/Results';
import { applyThemeToDocument, THEME_CONFIGS, ThemeContext } from './themes';
import type { PlanEvent, ThemeId } from './types';

export default function App() {
  const [theme, setThemeState] = useState<ThemeId>(() => getInitialTheme());
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [planView, setPlanView] = useState<'pick' | 'results'>('pick');
  const [toast, setToast] = useState<string | null>(null);
  const zCacheRef = useRef<Map<string, PlanEvent>>(new Map());
  const [asyncDecoded, setAsyncDecoded] = useState<{
    payload: string;
    event: PlanEvent | null;
    loading: boolean;
  } | null>(null);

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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  function navigateTo(hash: string) {
    if (hash === '#/create' || hash === '#/') {
      setPlanView('pick');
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

  function handleCreated(_ev: PlanEvent, payload: string, useShort: boolean) {
    setPlanView('pick');
    navigateHash(formatPlanHash(payload, useShort ? 's' : 'g'));
  }

  function handleOpenRecent(ev: PlanEvent) {
    const sht = encodeShortEvent(ev);
    if (sht.ok) {
      setPlanView(ev.people.length > 0 ? 'results' : 'pick');
      navigateHash(formatPlanHash(sht.payload, 's'));
      return;
    }
    const res = encodeEvent(ev);
    if (!res.ok) {
      showToast('This plan is too large for one link.');
      return;
    }
    setPlanView(ev.people.length > 0 ? 'results' : 'pick');
    navigateHash(formatPlanHash(res.payload, 'g'));
  }

  function renderPlanScreen(
    decoded: PlanEvent,
    linkKind: 'g' | 's' | 'z',
    payload: string,
  ) {
    let activeEvent = decoded;
    if (decoded.id !== 'demo01') {
      const saved = getSavedPlan(decoded.id);
      if (saved) {
        const merged = mergeEvents(decoded, saved);
        if (!('error' in merged)) {
          activeEvent = merged;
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
            }
            navigateHash(formatPlanHash(nextPayload, nextKind), true);
          }}
          onMerged={(merged, nextKind, nextPayload) => {
            if (nextKind === 'z') {
              zCacheRef.current.set(nextPayload, merged);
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
          }
          setPlanView('results');
          navigateHash(formatPlanHash(nextPayload, nextKind));
        }}
        onSeeResults={async () => {
          if (activeEvent.id !== 'demo01') {
            savePlan(activeEvent);
          }
          if (activeEvent !== decoded) {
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
          onOpenAsRealPlan={(ev, shortPayload) => {
            savePlan(ev);
            setPlanView('results');
            navigateHash(formatPlanHash(shortPayload, 's'));
          }}
          onToast={showToast}
        />
      );
    }

    if (route.screen === 'plan') {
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
