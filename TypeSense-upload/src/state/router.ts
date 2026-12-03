import { useSyncExternalStore } from 'react';

/** Minimal hash router — no extra dependency, works on any static host. */
export type RouteName = 'dashboard' | 'practice' | 'results' | 'analytics' | 'history' | 'settings';

export interface Route {
  name: RouteName;
  /** path params, e.g. results/:id */
  param?: string;
  query: URLSearchParams;
  /** stable key for page transitions */
  key: string;
}

const NAMES: RouteName[] = ['dashboard', 'practice', 'results', 'analytics', 'history', 'settings'];

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  const [first, second] = path.split('/');
  const name = NAMES.includes(first as RouteName) ? (first as RouteName) : 'dashboard';
  return { name, param: second ? decodeURIComponent(second) : undefined, query: new URLSearchParams(qs), key: name };
}

let currentHash = typeof window !== 'undefined' ? window.location.hash : '';
let current = parseHash(currentHash);

function subscribe(cb: () => void) {
  const handler = () => {
    currentHash = window.location.hash;
    current = parseHash(currentHash);
    cb();
  };
  window.addEventListener('hashchange', handler);
  // The hash may have changed between module load and this subscription (e.g. during hydration).
  if (window.location.hash !== currentHash) handler();
  return () => window.removeEventListener('hashchange', handler);
}

export function useRoute(): Route {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
}

export function navigate(to: string): void {
  const target = to.startsWith('#') ? to : `#/${to.replace(/^\//, '')}`;
  if (window.location.hash === target) {
    // same hash: still notify (e.g. "new practice" with identical config)
    currentHash = target;
    current = parseHash(target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
  window.scrollTo({ top: 0 });
}

export function practiceHref(cfg: { duration?: number; difficulty?: string; focusKeys?: string[] }): string {
  const q = new URLSearchParams();
  if (cfg.duration) q.set('t', String(cfg.duration));
  if (cfg.difficulty) q.set('level', cfg.difficulty);
  if (cfg.focusKeys?.length) q.set('focus', cfg.focusKeys.join(''));
  const s = q.toString();
  return `practice${s ? `?${s}` : ''}`;
}
