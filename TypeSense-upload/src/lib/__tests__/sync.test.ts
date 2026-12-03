import { describe, expect, it } from 'vitest';
import type { Attempt, Preferences } from '../../types';
import { LocalAttemptRepository, LocalPreferencesRepository, type KV } from '../storage/localStorage';
import { SyncLedger, SyncedAttemptRepository, SyncedPreferencesRepository, type RemoteAttemptStore, type RemotePreferencesStore } from '../storage/sync';
import { DEFAULT_PREFERENCES } from '../storage/validation';

function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

/** Shared "server": one map per user. */
function fakeCloud() {
  const db = new Map<string, Map<string, Attempt>>();
  let offline = false;
  const store = (userId: string): RemoteAttemptStore & { uploads: number } => {
    const rows = () => db.get(userId) ?? db.set(userId, new Map()).get(userId)!;
    const guard = () => {
      if (offline) throw new Error('offline');
    };
    return {
      userId,
      uploads: 0,
      async list() {
        guard();
        return [...rows().values()];
      },
      async addMany(xs) {
        guard();
        this.uploads += xs.length;
        for (const a of xs) if (!rows().has(a.id)) rows().set(a.id, a);
      },
      async remove(id) {
        guard();
        rows().delete(id);
      },
      async clear() {
        guard();
        rows().clear();
      },
    };
  };
  return { store, db, setOffline: (v: boolean) => (offline = v) };
}

let n = 0;
const attempt = (id = `a${++n}`): Attempt => ({
  id,
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, ++n)).toISOString(),
  difficulty: 'beginner',
  duration: 30,
  reason: 'timeout',
  passageExcerpt: 'x',
  metrics: { grossWpm: 40, netWpm: 38, accuracy: 95, correctKeystrokes: 95, incorrectKeystrokes: 5, totalKeystrokes: 100, backspaces: 1, longestStreak: 30, elapsedMs: 30000 },
  keyStats: {},
  confusions: [],
  timeline: [],
});

function device(cloud: ReturnType<typeof fakeCloud>) {
  const kv = memoryKV();
  const repo = new SyncedAttemptRepository(new LocalAttemptRepository(kv), new SyncLedger(kv));
  return { repo, signIn: (u: string) => repo.setRemote(cloud.store(u)) };
}

describe('SyncedAttemptRepository', () => {
  it('uploads data recorded before the first sign-in', async () => {
    const cloud = fakeCloud();
    const d = device(cloud);
    await d.repo.add(attempt('old1'));
    await d.repo.add(attempt('old2'));
    d.signIn('u1');
    expect(await d.repo.sync()).toEqual({ uploaded: 2, total: 2 });
    expect([...cloud.db.get('u1')!.keys()].sort()).toEqual(['old1', 'old2']);
  });

  it('syncs across devices', async () => {
    const cloud = fakeCloud();
    const a = device(cloud);
    const b = device(cloud);
    a.signIn('u1');
    b.signIn('u1');
    await a.repo.add(attempt('fromA'));
    await b.repo.sync();
    expect((await b.repo.list()).map((x) => x.id)).toEqual(['fromA']);
  });

  it('does not re-upload already synced attempts and does not resurrect deletions', async () => {
    const cloud = fakeCloud();
    const a = device(cloud);
    const b = device(cloud);
    a.signIn('u1');
    b.signIn('u1');
    await a.repo.add(attempt('x'));
    await b.repo.sync(); // B now caches x
    await a.repo.remove('x'); // deleted in cloud
    const r = await b.repo.sync();
    expect(r.uploaded).toBe(0);
    expect(await b.repo.list()).toEqual([]);
  });

  it('keeps offline attempts and uploads them on the next sync', async () => {
    const cloud = fakeCloud();
    const d = device(cloud);
    d.signIn('u1');
    cloud.setOffline(true);
    expect(await d.repo.add(attempt('off'))).toBe(true);
    expect((await d.repo.list()).map((x) => x.id)).toEqual(['off']);
    cloud.setOffline(false);
    expect((await d.repo.sync()).uploaded).toBe(1);
    expect(cloud.db.get('u1')!.has('off')).toBe(true);
  });

  it('a failed cloud delete leaves local data untouched', async () => {
    const cloud = fakeCloud();
    const d = device(cloud);
    d.signIn('u1');
    await d.repo.add(attempt('keep'));
    cloud.setOffline(true);
    await expect(d.repo.remove('keep')).rejects.toThrow();
    expect((await d.repo.list()).map((x) => x.id)).toEqual(['keep']);
  });

  it('sign-out removes cloud copies from the device but keeps unsynced work; next user gets only that', async () => {
    const cloud = fakeCloud();
    const d = device(cloud);
    d.signIn('u1');
    await d.repo.add(attempt('u1-a'));
    cloud.setOffline(true);
    await d.repo.add(attempt('pending'));
    cloud.setOffline(false);
    await d.repo.signOut('u1');
    expect((await d.repo.list()).map((x) => x.id)).toEqual(['pending']);
    d.signIn('u2');
    await d.repo.sync();
    expect([...cloud.db.get('u2')!.keys()]).toEqual(['pending']);
    expect(cloud.db.get('u2')!.has('u1-a')).toBe(false);
  });

  it('clear() wipes cloud and device', async () => {
    const cloud = fakeCloud();
    const d = device(cloud);
    d.signIn('u1');
    await d.repo.add(attempt());
    await d.repo.clear();
    expect(cloud.db.get('u1')!.size).toBe(0);
    expect(await d.repo.list()).toEqual([]);
  });
});

describe('SyncedPreferencesRepository', () => {
  const remote = (initial: Preferences | null): RemotePreferencesStore & { value: Preferences | null } => ({
    userId: 'u1',
    value: initial,
    async load() {
      return this.value;
    },
    async save(p) {
      this.value = p;
    },
    async clear() {
      this.value = null;
    },
  });

  it('cloud preferences win when they exist', async () => {
    const repo = new SyncedPreferencesRepository(new LocalPreferencesRepository(memoryKV()));
    repo.setRemote(remote({ ...DEFAULT_PREFERENCES, theme: 'light' }));
    expect((await repo.sync()).theme).toBe('light');
    expect((await repo.load()).theme).toBe('light');
  });

  it('uploads device preferences when the account has none', async () => {
    const local = new LocalPreferencesRepository(memoryKV());
    await local.save({ ...DEFAULT_PREFERENCES, displayName: 'N' });
    const repo = new SyncedPreferencesRepository(local);
    const r = remote(null);
    repo.setRemote(r);
    await repo.sync();
    expect(r.value?.displayName).toBe('N');
  });
});
