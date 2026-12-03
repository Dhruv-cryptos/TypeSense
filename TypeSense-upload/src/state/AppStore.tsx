import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Attempt, Preferences } from '../types';
import { LocalAttemptRepository, LocalPreferencesRepository, readPreferencesSync } from '../lib/storage/localStorage';
import { SupabaseAttemptStore, SupabasePreferencesStore } from '../lib/storage/supabase';
import { SyncLedger, SyncedAttemptRepository, SyncedPreferencesRepository } from '../lib/storage/sync';
import { DEFAULT_PREFERENCES } from '../lib/storage/validation';
import { setSupabaseTokenGetter, supabase } from '../lib/supabase/client';

interface Toast {
  id: number;
  tone: 'info' | 'error' | 'success';
  message: string;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

/** Implemented by an auth provider bridge (Clerk). Keeps the store provider-agnostic. */
export interface AuthAdapter {
  user: { id: string; email: string } | null;
  getToken: () => Promise<string | null>;
  openSignIn: () => void;
  signOut: () => Promise<void>;
}

export interface CloudState {
  /** Supabase + an auth provider are configured */
  enabled: boolean;
  user: { id: string; email: string } | null;
  status: SyncStatus;
  lastSyncedAt: Date | null;
  error: string | null;
}

interface AppState {
  ready: boolean;
  /** newest first */
  attempts: Attempt[];
  prefs: Preferences;
  toasts: Toast[];
  cloud: CloudState;
  saveAttempt(a: Attempt): Promise<boolean>;
  deleteAttempt(id: string): Promise<void>;
  clearHistory(): Promise<void>;
  updatePrefs(patch: Partial<Preferences>): void;
  resetAll(): Promise<void>;
  notify(message: string, tone?: Toast['tone']): void;
  dismissToast(id: number): void;
  /** wired by the auth bridge; null when no auth provider is configured */
  connectAuth(adapter: AuthAdapter | null): void;
  signIn(): void;
  signOut(): Promise<void>;
  syncNow(): Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

// Module singletons: one storage stack per tab.
const localAttempts = new LocalAttemptRepository();
const localPrefs = new LocalPreferencesRepository();
const ledger = new SyncLedger(typeof window !== 'undefined' ? window.localStorage : null);
const attemptRepo = new SyncedAttemptRepository(localAttempts, ledger);
const prefsRepo = new SyncedPreferencesRepository(localPrefs);

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [prefs, setPrefs] = useState<Preferences>(() => readPreferencesSync());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [cloud, setCloud] = useState<CloudState>({
    enabled: false,
    user: null,
    status: 'local',
    lastSyncedAt: null,
    error: null,
  });
  const userIdRef = useRef<string | null>(null);
  const authRef = useRef<AuthAdapter | null>(null);

  const notify = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, tone, message }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const refresh = useCallback(async () => setAttempts(await attemptRepo.list()), []);

  // initial local load
  useEffect(() => {
    let alive = true;
    Promise.all([attemptRepo.list(), prefsRepo.load()])
      .then(([a, p]) => {
        if (!alive) return;
        setAttempts(a);
        setPrefs(p);
      })
      .catch(() => notify('Could not load saved data.', 'error'))
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [notify]);

  /** Upload pending local data, pull the account's data, refresh UI. */
  const runSync = useCallback(
    async (opts: { announce?: boolean } = {}) => {
      if (!attemptRepo.connected) return;
      setCloud((c) => ({ ...c, status: 'syncing', error: null }));
      try {
        const [res, p] = await Promise.all([attemptRepo.sync(), prefsRepo.sync()]);
        setPrefs(p);
        await refresh();
        setCloud((c) => ({ ...c, status: 'synced', lastSyncedAt: new Date(), error: null }));
        if (res.uploaded > 0) notify(`Uploaded ${res.uploaded} result${res.uploaded === 1 ? '' : 's'} to your account.`, 'success');
        else if (opts.announce) notify('Everything is in sync.', 'success');
      } catch (e) {
        const message = errMsg(e, 'Sync failed.');
        setCloud((c) => ({ ...c, status: 'error', error: message }));
        notify(`Sync failed — your results are still saved on this device. ${message}`, 'error');
      }
    },
    [refresh, notify],
  );

  /** Called by the auth bridge on every auth state change. */
  const connectAuth = useCallback(
    (adapter: AuthAdapter | null) => {
      authRef.current = adapter;
      const db = supabase;
      setCloud((c) => (c.enabled === !!(db && adapter) ? c : { ...c, enabled: !!(db && adapter) }));
      if (!db) return;
      setSupabaseTokenGetter(adapter?.user ? adapter.getToken : null);
      const user = adapter?.user ?? null;
      const id = user?.id ?? null;
      if (id === userIdRef.current) {
        if (user) setCloud((c) => (c.user && c.user.email !== user.email ? { ...c, user: { ...c.user, email: user.email } } : c));
        return;
      }
      userIdRef.current = id;
      if (user && id) {
        attemptRepo.setRemote(new SupabaseAttemptStore(db, id));
        prefsRepo.setRemote(new SupabasePreferencesStore(db, id));
        setCloud((c) => ({ ...c, user: { id, email: user.email } }));
        void runSync();
      } else {
        attemptRepo.setRemote(null);
        prefsRepo.setRemote(null);
        setCloud((c) => ({ ...c, user: null, status: 'local', lastSyncedAt: null, error: null }));
      }
    },
    [runSync],
  );

  // re-sync when the tab regains focus or the network comes back
  useEffect(() => {
    if (!supabase) return;
    let last = 0;
    const maybe = () => {
      if (!attemptRepo.connected || document.hidden || Date.now() - last < 30_000) return;
      last = Date.now();
      void runSync();
    };
    window.addEventListener('online', maybe);
    document.addEventListener('visibilitychange', maybe);
    return () => {
      window.removeEventListener('online', maybe);
      document.removeEventListener('visibilitychange', maybe);
    };
  }, [runSync]);

  const saveAttempt = useCallback(
    async (a: Attempt) => {
      try {
        const added = await attemptRepo.add(a);
        if (added) await refresh();
        return added;
      } catch (e) {
        notify(errMsg(e, 'Could not save this attempt.'), 'error');
        return false;
      }
    },
    [refresh, notify],
  );

  const deleteAttempt = useCallback(
    async (id: string) => {
      try {
        await attemptRepo.remove(id);
        await refresh();
        notify('Attempt deleted.', 'success');
      } catch (e) {
        notify(errMsg(e, 'Could not delete this attempt.'), 'error');
      }
    },
    [refresh, notify],
  );

  const clearHistory = useCallback(async () => {
    try {
      await attemptRepo.clear();
      setAttempts([]);
      notify(attemptRepo.connected ? 'History cleared on all your devices.' : 'History cleared.', 'success');
    } catch (e) {
      notify(errMsg(e, 'Could not clear history.'), 'error');
    }
  }, [notify]);

  const updatePrefs = useCallback(
    (patch: Partial<Preferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        prefsRepo.save(next).catch(() => notify('Settings saved on this device, but not to your account.', 'error'));
        return next;
      });
    },
    [notify],
  );

  const resetAll = useCallback(async () => {
    try {
      await attemptRepo.clear();
      await prefsRepo.clear();
      setAttempts([]);
      setPrefs(DEFAULT_PREFERENCES);
      notify('All data reset.', 'success');
    } catch (e) {
      notify(errMsg(e, 'Could not reset data.'), 'error');
    }
  }, [notify]);

  const signIn = useCallback(() => authRef.current?.openSignIn(), []);

  const signOut = useCallback(async () => {
    const uid = userIdRef.current;
    // forget account copies on this device first, then end the session
    if (uid) await attemptRepo.signOut(uid);
    prefsRepo.setRemote(null);
    await authRef.current?.signOut();
    await refresh();
    notify('Signed out. Your results stay safe in your account.', 'success');
  }, [refresh, notify]);

  const syncNow = useCallback(() => runSync({ announce: true }), [runSync]);

  // apply theme + motion classes to <html>
  useEffect(() => {
    const el = document.documentElement;
    el.classList.remove('theme-dark', 'theme-midnight', 'theme-light', 'reduce-motion', 'motion-system');
    el.classList.add(`theme-${prefs.theme}`);
    if (prefs.motion === 'reduced') el.classList.add('reduce-motion');
    if (prefs.motion === 'system') el.classList.add('motion-system');
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', prefs.theme === 'light' ? '#F6F7FB' : prefs.theme === 'midnight' ? '#000000' : '#08090D');
  }, [prefs.theme, prefs.motion]);

  const value = useMemo<AppState>(
    () => ({
      ready,
      attempts,
      prefs,
      toasts,
      cloud,
      saveAttempt,
      deleteAttempt,
      clearHistory,
      updatePrefs,
      resetAll,
      notify,
      dismissToast,
      connectAuth,
      signIn,
      signOut,
      syncNow,
    }),
    [ready, attempts, prefs, toasts, cloud, saveAttempt, deleteAttempt, clearHistory, updatePrefs, resetAll, notify, dismissToast, connectAuth, signIn, signOut, syncNow],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <AppStoreProvider>');
  return v;
}
