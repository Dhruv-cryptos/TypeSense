import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../types';
import { byDifficulty, compareRecent, dailyActivity, keyAggregates, mostMistyped, summarize, weakestKeys } from '../analytics';
import { charToKey } from '../keyboard';
import { buildDrill, buildPassage } from '../passages';
import { recommend } from '../recommendations';
import { ATTEMPTS_KEY, LocalAttemptRepository, LocalPreferencesRepository, PREFS_KEY, type KV } from '../storage/localStorage';

function memoryKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

let seq = 0;
function attempt(over: Partial<Attempt> & { wpm?: number; acc?: number } = {}): Attempt {
  const wpm = over.wpm ?? 40;
  const acc = over.acc ?? 95;
  seq++;
  return {
    id: over.id ?? `a${seq}`,
    createdAt: over.createdAt ?? new Date(Date.UTC(2026, 0, 1, 0, seq)).toISOString(),
    difficulty: over.difficulty ?? 'intermediate',
    duration: 60,
    reason: 'timeout',
    passageExcerpt: 'x',
    metrics: {
      grossWpm: wpm + 2,
      netWpm: wpm,
      accuracy: acc,
      correctKeystrokes: 200,
      incorrectKeystrokes: 10,
      totalKeystrokes: 210,
      backspaces: 3,
      longestStreak: 50,
      elapsedMs: 60_000,
    },
    keyStats: over.keyStats ?? { e: { attempts: 40, errors: 8 }, E: { attempts: 2, errors: 1 }, a: { attempts: 30, errors: 0 } },
    confusions: over.confusions ?? [{ expected: 'e', actual: 'r', count: 8 }],
    timeline: [{ second: 1, wpm, raw: wpm, errors: 0 }],
  };
}

describe('LocalAttemptRepository', () => {
  it('round-trips attempts in a versioned envelope', async () => {
    const kv = memoryKV();
    const repo = new LocalAttemptRepository(kv);
    await repo.add(attempt({ id: 'x1' }));
    expect(JSON.parse(kv.data.get(ATTEMPTS_KEY)!).version).toBe(1);
    expect((await repo.list()).map((a) => a.id)).toEqual(['x1']);
  });

  it('prevents duplicate submissions', async () => {
    const repo = new LocalAttemptRepository(memoryKV());
    const a = attempt({ id: 'dup' });
    expect(await repo.add(a)).toBe(true);
    expect(await repo.add(a)).toBe(false);
    expect(await repo.list()).toHaveLength(1);
  });

  it('survives corrupt JSON and drops invalid records', async () => {
    const kv = memoryKV();
    kv.setItem(ATTEMPTS_KEY, '{not json');
    const repo = new LocalAttemptRepository(kv);
    expect(await repo.list()).toEqual([]);
    kv.setItem(ATTEMPTS_KEY, JSON.stringify({ version: 1, data: [attempt({ id: 'ok' }), { id: 'bad' }, null] }));
    expect((await repo.list()).map((a) => a.id)).toEqual(['ok']);
  });

  it('rejects incomplete attempts', async () => {
    const repo = new LocalAttemptRepository(memoryKV());
    const bad = attempt();
    bad.metrics.totalKeystrokes = 0;
    await expect(repo.add(bad)).rejects.toThrow();
  });

  it('removes and clears', async () => {
    const repo = new LocalAttemptRepository(memoryKV());
    await repo.add(attempt({ id: 'r1' }));
    await repo.add(attempt({ id: 'r2' }));
    await repo.remove('r1');
    expect((await repo.list()).map((a) => a.id)).toEqual(['r2']);
    await repo.clear();
    expect(await repo.list()).toEqual([]);
  });

  it('preferences fall back to defaults field-by-field', async () => {
    const kv = memoryKV();
    kv.setItem(PREFS_KEY, JSON.stringify({ version: 1, data: { theme: 'neon', defaultDuration: 30, soundEffects: 'yes' } }));
    const p = await new LocalPreferencesRepository(kv).load();
    expect(p.theme).toBe('dark');
    expect(p.defaultDuration).toBe(30);
    expect(p.soundEffects).toBe(false);
  });
});

describe('analytics', () => {
  it('summarizes real attempts', () => {
    const s = summarize([attempt({ wpm: 40 }), attempt({ wpm: 60, id: 'best' })]);
    expect(s).toMatchObject({ tests: 2, avgWpm: 50, bestWpm: 60, bestAttemptId: 'best', totalMs: 120_000 });
    expect(summarize([])).toMatchObject({ tests: 0, avgWpm: 0, bestWpm: 0, bestAttemptId: null });
  });

  it('maps characters to physical keys', () => {
    expect(charToKey('E')).toBe('e');
    expect(charToKey('?')).toBe('/');
    expect(charToKey('"')).toBe("'");
    expect(charToKey(' ')).toBe(' ');
    expect(charToKey('é')).toBeNull();
  });

  it('aggregates errors per key including shifted variants', () => {
    const keys = keyAggregates([attempt(), attempt()]);
    expect(keys.get('e')).toMatchObject({ attempts: 84, errors: 18 });
    expect(keys.get('e')!.confusions[0]).toMatchObject({ expected: 'e', actual: 'r', count: 16 });
    expect(mostMistyped([attempt()])[0].char).toBe('e');
    expect(weakestKeys([attempt()])[0].key).toBe('e');
  });

  it('groups by difficulty and compares periods', () => {
    const list = [attempt({ wpm: 30 }), attempt({ wpm: 30 }), attempt({ wpm: 50 }), attempt({ wpm: 50, difficulty: 'advanced' })];
    expect(byDifficulty(list).find((d) => d.difficulty === 'advanced')).toMatchObject({ tests: 1, avgWpm: 50 });
    expect(compareRecent(list)).toMatchObject({ windowSize: 2, recent: { wpm: 50 }, previous: { wpm: 30 } });
    expect(compareRecent([attempt()])).toBeNull();
  });

  it('daily activity buckets by local day', () => {
    const today = new Date(2026, 5, 10, 12);
    const days = dailyActivity([attempt({ createdAt: new Date(2026, 5, 10, 9).toISOString() })], 7, today);
    expect(days).toHaveLength(7);
    expect(days[6].tests).toBe(1);
    expect(days[6].minutes).toBe(1);
  });
});

describe('recommendations & passages', () => {
  it('returns nothing without enough history', () => {
    expect(recommend([attempt()])).toEqual([]);
  });

  it('recommends drills and accuracy work from real stats', () => {
    const recs = recommend([attempt({ acc: 85 }), attempt({ acc: 86 }), attempt({ acc: 88 })], new Date(2026, 0, 1));
    const ids = recs.map((r) => r.id);
    expect(ids).toContain('weak-keys');
    expect(ids).toContain('accuracy');
    expect(recs.find((r) => r.id === 'weak-keys')!.action.config.focusKeys).toEqual(['e']);
  });

  it('recommends speed work for accurate but slow typists', () => {
    const recs = recommend([attempt({ wpm: 25, acc: 98, keyStats: {}, confusions: [] }), attempt({ wpm: 26, acc: 98 }), attempt({ wpm: 27, acc: 97 })]);
    expect(recs.map((r) => r.id)).toContain('speed');
  });

  it('builds deterministic passages long enough for the duration', () => {
    const a = buildPassage('beginner', 60, 42);
    expect(a).toBe(buildPassage('beginner', 60, 42));
    expect(a.length).toBeGreaterThanOrEqual(850);
    const drill = buildDrill(['q', 'z'], 30, 7);
    const words = drill.split(' ');
    const withFocus = words.filter((w) => /[qz]/.test(w)).length;
    expect(withFocus / words.length).toBeGreaterThan(0.5);
  });
});
