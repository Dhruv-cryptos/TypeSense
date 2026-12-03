import type { Attempt, Preferences } from '../../types';

/**
 * Persistence contract. The app only talks to these interfaces, so a remote
 * backend (e.g. Supabase) can replace the LocalStorage implementation later
 * without touching UI code. Methods are async for that reason.
 */
export interface AttemptRepository {
  list(): Promise<Attempt[]>;
  /** Idempotent: adding an id that already exists is a no-op returning false. */
  add(attempt: Attempt): Promise<boolean>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface PreferencesRepository {
  load(): Promise<Preferences>;
  save(prefs: Preferences): Promise<void>;
  clear(): Promise<void>;
}

export class StorageError extends Error {
  constructor(
    message: string,
    readonly kind: 'quota' | 'unavailable' | 'unknown',
  ) {
    super(message);
    this.name = 'StorageError';
  }
}
