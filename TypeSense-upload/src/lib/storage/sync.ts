import type { Attempt, Preferences } from '../../types';
import type { KV, LocalAttemptRepository, LocalPreferencesRepository } from './localStorage';
import { StorageError, type AttemptRepository, type PreferencesRepository } from './repository';

/** What the sync layer needs from a cloud backend (Supabase implements this). */
export interface RemoteAttemptStore {
  readonly userId: string;
  list(): Promise<Attempt[]>;
  /** idempotent upload — existing ids are ignored */
  addMany(attempts: Attempt[]): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface RemotePreferencesStore {
  readonly userId: string;
  load(): Promise<Preferences | null>;
  save(prefs: Preferences): Promise<void>;
  clear(): Promise<void>;
}

export const LEDGER_KEY = 'typesense.synced';

/**
 * Remembers which local attempts are already in the cloud for which user,
 * so a deletion on another device is never resurrected by re-uploading a stale copy.
 */
export class SyncLedger {
  constructor(private readonly kv: KV | null) {}

  private read(): { userId: string; ids: string[] } | null {
    try {
      const raw = this.kv?.getItem(LEDGER_KEY);
      const v = raw ? JSON.parse(raw) : null;
      return v && typeof v.userId === 'string' && Array.isArray(v.ids) ? v : null;
    } catch {
      return null;
    }
  }

  ids(userId: string): Set<string> {
    const v = this.read();
    return new Set(v && v.userId === userId ? v.ids : []);
  }

  set(userId: string, ids: Iterable<string>): void {
    try {
      this.kv?.setItem(LEDGER_KEY, JSON.stringify({ userId, ids: [...ids] }));
    } catch {
      /* ledger is an optimisation; failure only means a harmless re-upload */
    }
  }

  add(userId: string, id: string): void {
    const s = this.ids(userId);
    s.add(id);
    this.set(userId, s);
  }

  clear(): void {
    try {
      this.kv?.removeItem(LEDGER_KEY);
    } catch {
      /* ignore */
    }
  }
}

export interface SyncResult {
  uploaded: number;
  total: number;
}

/**
 * Local-first attempt repository.
 *
 * LocalStorage is always the source the UI reads from, so the app works offline
 * and instantly. When signed in, the cloud is the source of truth:
 *  - new attempts are written locally, then uploaded (retried on next sync if offline);
 *  - sync() uploads attempts this device hasn't uploaded yet (e.g. everything recorded
 *    before the first sign-in), then replaces the local cache with the cloud copy.
 */
export class SyncedAttemptRepository implements AttemptRepository {
  private remote: RemoteAttemptStore | null = null;

  constructor(
    private readonly local: LocalAttemptRepository,
    private readonly ledger: SyncLedger,
  ) {}

  setRemote(remote: RemoteAttemptStore | null): void {
    this.remote = remote;
  }

  get connected(): boolean {
    return this.remote !== null;
  }

  async sync(): Promise<SyncResult> {
    const remote = this.remote;
    if (!remote) return { uploaded: 0, total: (await this.local.list()).length };
    const uploadedIds = this.ledger.ids(remote.userId);
    const pending = (await this.local.list()).filter((a) => !uploadedIds.has(a.id));
    if (pending.length) await remote.addMany(pending);
    const all = await remote.list();
    if (this.remote !== remote) throw new StorageError('Account changed during sync.', 'unknown');
    await this.local.replaceAll(all);
    this.ledger.set(
      remote.userId,
      all.map((a) => a.id),
    );
    return { uploaded: pending.length, total: all.length };
  }

  list(): Promise<Attempt[]> {
    return this.local.list();
  }

  async add(attempt: Attempt): Promise<boolean> {
    const added = await this.local.add(attempt);
    const remote = this.remote;
    if (added && remote) {
      try {
        await remote.addMany([attempt]);
        this.ledger.add(remote.userId, attempt.id);
      } catch {
        // stays pending; the next sync() uploads it
      }
    }
    return added;
  }

  async remove(id: string): Promise<void> {
    if (this.remote) await this.remote.remove(id); // throws → nothing removed locally either
    await this.local.remove(id);
  }

  async clear(): Promise<void> {
    if (this.remote) await this.remote.clear();
    await this.local.clear();
    this.ledger.clear();
  }

  /**
   * On sign-out, forget cloud copies on this device (they're safe in the account)
   * but keep anything that never got uploaded.
   */
  async signOut(userId: string): Promise<void> {
    const uploaded = this.ledger.ids(userId);
    const keep = (await this.local.list()).filter((a) => !uploaded.has(a.id));
    await this.local.replaceAll(keep);
    this.ledger.clear();
    this.remote = null;
  }
}

/** Preferences: always saved locally; mirrored to the cloud when signed in. */
export class SyncedPreferencesRepository implements PreferencesRepository {
  private remote: RemotePreferencesStore | null = null;

  constructor(private readonly local: LocalPreferencesRepository) {}

  setRemote(remote: RemotePreferencesStore | null): void {
    this.remote = remote;
  }

  load(): Promise<Preferences> {
    return this.local.load();
  }

  /** Cloud prefs win if they exist; otherwise this device's prefs are uploaded. */
  async sync(): Promise<Preferences> {
    const local = await this.local.load();
    if (!this.remote) return local;
    const cloud = await this.remote.load();
    if (cloud) {
      await this.local.save(cloud);
      return cloud;
    }
    await this.remote.save(local);
    return local;
  }

  async save(prefs: Preferences): Promise<void> {
    await this.local.save(prefs);
    await this.remote?.save(prefs);
  }

  async clear(): Promise<void> {
    await this.local.clear();
    await this.remote?.clear();
  }
}
