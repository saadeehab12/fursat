export type Route =
  | { screen: 'landing' }
  | { screen: 'create' }
  | { screen: 'demo' }
  | { screen: 'plan'; kind: 'p' | 'g' | 's' | 'z'; payload: string }
  | { screen: 'not_found' };

export function parseHash(hash: string): Route {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  if (clean === '' || clean === '/') {
    return { screen: 'landing' };
  }
  if (clean === '/create') {
    return { screen: 'create' };
  }
  if (clean === '/demo') {
    return { screen: 'demo' };
  }
  for (const kind of ['p', 'g', 's', 'z'] as const) {
    const prefix = `/${kind}/`;
    if (clean.startsWith(prefix)) {
      const payload = clean.slice(prefix.length).split(/[?#]/)[0] ?? '';
      if (payload.length > 0) {
        return { screen: 'plan', kind, payload };
      }
      return { screen: 'not_found' };
    }
  }
  return { screen: 'not_found' };
}

export function formatPlanHash(
  payload: string,
  kind: 'p' | 'g' | 's' | 'z' = 'p',
): string {
  return `#/${kind}/${payload}`;
}

export function navigateHash(hash: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (replace) {
    window.history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}
