import type { Attempt, Preferences } from '../../types';
import { type AttemptRepository, type PreferencesRepository, StorageError } from './repository';
import { isAttempt, sanitizePreferences } from './validation';

export const SCHEMA_VERSION = 1;
export const ATTEMPTS_KEY = 'typesense.attempts';
export const PREFS_KEY = 'typesense.preferences';
/** Hard cap so LocalStorage never overflows; oldest attempts are dropped first. */
export const MAX_ATTEMPTS = 500;

interface Envelope<T> {
  version: number;
  data: T;
}

/** Minimal Storage subset so tests can inject an in-memory store. */
export type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): KV | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // e.g. privacy mode blocks access
  }
}

function readEnvelope(kv: KV | null, key: string): Envelope<unknown> | null {
  if (!kv) return null;
  let raw: string | null;
  try {
    raw = kv.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed && 'version' in parsed && 'data' in parsed) {
      return parsed as Envelope<unknown>;
    }
    return null;
  } catch {
    console.warn(`[TypeSense] Ignoring corrupt data in "${key}"`);
    return null;
  }
}

function writeEnvelope(kv: KV | null, key: string, data: unknown): void {
  if (!kv) throw new StorageError('Local storage is unavailable in this browser.', 'unavailable');
  try {
    kv.setItem(key, JSON.stringify({ version: SCHEMA_VERSION, data } satisfies Envelope<unknown>));
  } catch (e) {
    const quota = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
    throw new StorageError(
      quota ? 'Storage is full. Delete some history to continue saving.' : 'Could not save data.',
      quota ? 'quota' : 'unknown',
    );
  }
}

/**
 * Upgrade older envelopes to the current schema.
 * v1 is the first version; future versions add cases here.
 */
export function migrateAttempts(env: Envelope<unknown>): unknown[] {
  switch (env.version) {
    case 1:
      return Array.isArray(env.data) ? env.data : [];
    default:
      // Unknown (future) version: refuse to guess.
      console.warn(`[TypeSense] Unsupported attempts schema v${env.version}`);
      return [];
  }
}

export class LocalAttemptRepository implements AttemptRepository {
  constructor(private readonly kv: KV | null = defaultStorage()) {}

  private readAll(): Attempt[] {
    const env = readEnvelope(this.kv, ATTEMPTS_KEY);
    if (!env) return [];
    const rows = migrateAttempts(env);
    const valid = rows.filter(isAttempt);
    if (valid.length !== rows.length) {
      console.warn(`[TypeSense] Dropped ${rows.length - valid.length} invalid attempt record(s)`);
    }
    // de-duplicate by id defensively
    const seen = new Set<string>();
    return valid.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  }

  async list(): Promise<Attempt[]> {
    return this.readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async add(attempt: Attempt): Promise<boolean> {
    if (!isAttempt(attempt)) throw new StorageError('Refusing to store an invalid attempt.', 'unknown');
    const all = this.readAll();
    if (all.some((a) => a.id === attempt.id)) return false;
    all.push(attempt);
    all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    writeEnvelope(this.kv, ATTEMPTS_KEY, all.slice(-MAX_ATTEMPTS));
    return true;
  }

  /** Replace the whole cache (used after pulling the cloud copy). Invalid rows are dropped. */
  async replaceAll(attempts: Attempt[]): Promise<void> {
    const seen = new Set<string>();
    const valid = attempts
      .filter((a) => isAttempt(a) && !seen.has(a.id) && (seen.add(a.id), true))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    writeEnvelope(this.kv, ATTEMPTS_KEY, valid.slice(-MAX_ATTEMPTS));
  }

  async remove(id: string): Promise<void> {
    writeEnvelope(
      this.kv,
      ATTEMPTS_KEY,
      this.readAll().filter((a) => a.id !== id),
    );
  }

  async clear(): Promise<void> {
    try {
      this.kv?.removeItem(ATTEMPTS_KEY);
    } catch {
      /* ignore */
    }
  }
}

export class LocalPreferencesRepository implements PreferencesRepository {
  constructor(private readonly kv: KV | null = defaultStorage()) {}

  async load(): Promise<Preferences> {
    const env = readEnvelope(this.kv, PREFS_KEY);
    return sanitizePreferences(env?.data);
  }

  async save(prefs: Preferences): Promise<void> {
    writeEnvelope(this.kv, PREFS_KEY, sanitizePreferences(prefs));
  }

  async clear(): Promise<void> {
    try {
      this.kv?.removeItem(PREFS_KEY);
    } catch {
      /* ignore */
    }
  }
}

/** Synchronous preference read used before first paint to avoid a theme flash. */
export function readPreferencesSync(kv: KV | null = defaultStorage()): Preferences {
  return sanitizePreferences(readEnvelope(kv, PREFS_KEY)?.data);
}
