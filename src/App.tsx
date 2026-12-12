import React, { useCallback, useEffect, useState } from 'react';
import { Panel } from './components/Panel';
import { Toast } from './components/Toast';
import { decodeEvent, encodeEvent } from './lib/codec';
import { demoEvent } from './lib/demo';
import { mergeEvents } from './lib/merge';
import { getInitialTheme, getSavedPlan, savePlan, saveTheme } from './lib/storage';
import { formatPlanHash, navigateHash, parseHash, type Route } from './router';
import { Create } from './screens/Create';
import { ErrorPanel } from './screens/ErrorPanel';
import { Pick } from './screens/Pick';
import { Results } from './screens/Results';
import { applyThemeToDocument, THEME_CONFIGS, ThemeContext } from './themes';
import type { PlanEvent, ThemeId } from './types';

const THEME_IDS: ThemeId[] = ['a', 'b'];

export default function App() {
  const [theme, setThemeState] = useState<ThemeId>(() => getInitialTheme());
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [planView, setPlanView] = useState<'pick' | 'results'>('pick');
  const [toast, setToast] = useState<string | null>(null);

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
      if (parsed.screen === 'demo') {
        const res = encodeEvent(demoEvent);
        if (res.ok) {
          setPlanView('results');
          navigateHash(formatPlanHash(res.payload), true);
          return;
        }
      }
      setRoute(parsed);
    }

    if (route.screen === 'demo') {
      const res = encodeEvent(demoEvent);
      if (res.ok) {
        setPlanView('results');
        navigateHash(formatPlanHash(res.payload), true);
      }
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [route.screen]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  function goHome() {
    setPlanView('pick');
    navigateHash('#/');
  }

  function handleCreated(_ev: PlanEvent, payload: string) {
    setPlanView('pick');
    navigateHash(formatPlanHash(payload));
  }

  function handleOpenRecent(ev: PlanEvent) {
    const res = encodeEvent(ev);
    if (!res.ok) {
      showToast('This plan is too large for one link.');
      return;
    }
    setPlanView(ev.people.length > 0 ? 'results' : 'pick');
    navigateHash(formatPlanHash(res.payload));
  }

  function handleOpenDemo() {
    navigateHash('#/demo');
  }

  function renderScreen() {
    if (route.screen === 'create') {
      return (
        <Create
          onCreated={handleCreated}
          onOpenRecent={handleOpenRecent}
          onOpenDemo={handleOpenDemo}
          onToast={showToast}
        />
      );
    }

    if (route.screen === 'plan') {
      const decoded = decodeEvent(route.payload);
      if (!decoded) {
        return <ErrorPanel onNewPlan={goHome} />;
      }

      let activeEvent = decoded;
      let activeHash = formatPlanHash(route.payload);

      if (decoded.id !== 'demo01') {
        const saved = getSavedPlan(decoded.id);
        if (saved) {
          const merged = mergeEvents(decoded, saved);
          if (!('error' in merged)) {
            activeEvent = merged;
            const reEncoded = encodeEvent(merged);
            if (reEncoded.ok) {
              activeHash = formatPlanHash(reEncoded.payload);
            }
          }
        }
      }

      const currentUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}${activeHash}`
          : activeHash;

      if (planView === 'results' && activeEvent.people.length > 0) {
        return (
          <Results
            event={activeEvent}
            currentUrl={currentUrl}
            onMerged={(_merged, newPayload) => {
              navigateHash(formatPlanHash(newPayload));
            }}
            onChangeSlots={() => setPlanView('pick')}
            onHome={goHome}
            onToast={showToast}
          />
        );
      }

      return (
        <Pick
          event={activeEvent}
          onSubmitted={(_updated, newPayload) => {
            setPlanView('results');
            navigateHash(formatPlanHash(newPayload));
          }}
          onSeeResults={() => {
            if (activeEvent.id !== 'demo01') {
              savePlan(activeEvent);
            }
            setPlanView('results');
          }}
          onHome={goHome}
          onToast={showToast}
        />
      );
    }

    return <ErrorPanel onNewPlan={goHome} />;
  }

  return (
    <ThemeContext.Provider
      value={{ theme, config: THEME_CONFIGS[theme], setTheme }}
    >
      <Panel>{renderScreen()}</Panel>

      <nav className="theme-switcher" aria-label="Theme">
        {THEME_IDS.map((id, idx) => (
          <React.Fragment key={id}>
            {idx > 0 ? <span aria-hidden="true">·</span> : null}
            <button
              type="button"
              className="theme-link"
              aria-current={theme === id ? 'true' : undefined}
              onClick={() => setTheme(id)}
            >
              {THEME_CONFIGS[id].label}
            </button>
          </React.Fragment>
        ))}
      </nav>

      <Toast message={toast} onHide={hideToast} />
    </ThemeContext.Provider>
  );
}
