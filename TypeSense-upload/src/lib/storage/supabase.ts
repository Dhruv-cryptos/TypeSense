import type { SupabaseClient } from '@supabase/supabase-js';
import type { Attempt, Preferences } from '../../types';
import { StorageError } from './repository';
import type { RemoteAttemptStore, RemotePreferencesStore } from './sync';
import { isAttempt, sanitizePreferences } from './validation';

function fail(action: string, error: { message: string } | null): never {
  throw new StorageError(`Cloud ${action} failed${error?.message ? `: ${error.message}` : ''}`, 'unknown');
}

const toRow = (userId: string, a: Attempt) => ({
  user_id: userId,
  id: a.id,
  created_at: a.createdAt,
  difficulty: a.difficulty,
  net_wpm: a.metrics.netWpm,
  accuracy: a.metrics.accuracy,
  data: a,
});

/** Attempts table, scoped to one signed-in user (RLS enforces this server-side too). */
export class SupabaseAttemptStore implements RemoteAttemptStore {
  constructor(
    private readonly db: SupabaseClient,
    readonly userId: string,
  ) {}

  async list(): Promise<Attempt[]> {
    const out: Attempt[] = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      const { data, error } = await this.db
        .from('attempts')
        .select('data')
        .eq('user_id', this.userId)
        .order('created_at', { ascending: false })
        .range(from, from + page - 1);
      if (error) fail('read', error);
      const rows = (data ?? []) as { data: unknown }[];
      for (const r of rows) if (isAttempt(r.data)) out.push(r.data);
      if (rows.length < page) break;
    }
    return out;
  }

  async addMany(attempts: Attempt[]): Promise<void> {
    for (let i = 0; i < attempts.length; i += 200) {
      const chunk = attempts.slice(i, i + 200).map((a) => toRow(this.userId, a));
      const { error } = await this.db.from('attempts').upsert(chunk, { onConflict: 'user_id,id', ignoreDuplicates: true });
      if (error) fail('upload', error);
    }
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.db.from('attempts').delete().eq('user_id', this.userId).eq('id', id);
    if (error) fail('delete', error);
  }

  async clear(): Promise<void> {
    const { error } = await this.db.from('attempts').delete().eq('user_id', this.userId);
    if (error) fail('clear', error);
  }
}

export class SupabasePreferencesStore implements RemotePreferencesStore {
  constructor(
    private readonly db: SupabaseClient,
    readonly userId: string,
  ) {}

  async load(): Promise<Preferences | null> {
    const { data, error } = await this.db.from('preferences').select('data').eq('user_id', this.userId).maybeSingle();
    if (error) fail('read', error);
    return data ? sanitizePreferences((data as { data: unknown }).data) : null;
  }

  async save(prefs: Preferences): Promise<void> {
    const { error } = await this.db
      .from('preferences')
      .upsert({ user_id: this.userId, data: prefs, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) fail('save', error);
  }

  async clear(): Promise<void> {
    const { error } = await this.db.from('preferences').delete().eq('user_id', this.userId);
    if (error) fail('clear', error);
  }
}
