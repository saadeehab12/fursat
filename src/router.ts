export type Route =
  | { screen: 'create' }
  | { screen: 'demo' }
  | { screen: 'plan'; payload: string }
  | { screen: 'not_found' };

export function parseHash(hash: string): Route {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  if (clean === '' || clean === '/') {
    return { screen: 'create' };
  }
  if (clean === '/demo') {
    return { screen: 'demo' };
  }
  if (clean.startsWith('/g/')) {
    const payload = clean.slice(3).split(/[?#]/)[0] ?? '';
    if (payload.length > 0) {
      return { screen: 'plan', payload };
    }
    return { screen: 'not_found' };
  }
  return { screen: 'not_found' };
}

export function formatPlanHash(payload: string): string {
  return `#/g/${payload}`;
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
