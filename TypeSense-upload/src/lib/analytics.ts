import type { Attempt, ConfusionPair, Difficulty } from '../types';
import { DIFFICULTIES } from '../types';
import { charToKey } from './keyboard';
import { mean, round1, stdev } from './metrics';

/** Oldest → newest */
export function chronological(attempts: readonly Attempt[]): Attempt[] {
  return [...attempts].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export interface Summary {
  tests: number;
  avgWpm: number;
  avgAccuracy: number;
  bestWpm: number;
  bestAttemptId: string | null;
  totalMs: number;
  totalCorrect: number;
  totalIncorrect: number;
}

export function summarize(attempts: readonly Attempt[]): Summary {
  let best: Attempt | null = null;
  let totalMs = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  for (const a of attempts) {
    totalMs += a.metrics.elapsedMs;
    totalCorrect += a.metrics.correctKeystrokes;
    totalIncorrect += a.metrics.incorrectKeystrokes;
    if (!best || a.metrics.netWpm > best.metrics.netWpm) best = a;
  }
  return {
    tests: attempts.length,
    avgWpm: round1(mean(attempts.map((a) => a.metrics.netWpm))),
    avgAccuracy: round1(mean(attempts.map((a) => a.metrics.accuracy))),
    bestWpm: best ? best.metrics.netWpm : 0,
    bestAttemptId: best ? best.id : null,
    totalMs,
    totalCorrect,
    totalIncorrect,
  };
}

/** Best net WPM among attempts strictly before `attempt` (for PB comparison). */
export function previousBest(attempts: readonly Attempt[], attempt: Attempt): number | null {
  const prior = attempts.filter((a) => a.id !== attempt.id && a.createdAt < attempt.createdAt);
  if (!prior.length) return null;
  return Math.max(...prior.map((a) => a.metrics.netWpm));
}

export interface TrendPoint {
  n: number;
  id: string;
  date: string;
  wpm: number;
  raw: number;
  accuracy: number;
  errors: number;
  difficulty: Difficulty;
}

export function trend(attempts: readonly Attempt[], limit?: number): TrendPoint[] {
  const list = chronological(attempts);
  const sliced = limit ? list.slice(-limit) : list;
  const offset = list.length - sliced.length;
  return sliced.map((a, i) => ({
    n: offset + i + 1,
    id: a.id,
    date: a.createdAt,
    wpm: a.metrics.netWpm,
    raw: a.metrics.grossWpm,
    accuracy: a.metrics.accuracy,
    errors: a.metrics.incorrectKeystrokes,
    difficulty: a.difficulty,
  }));
}

export interface DayActivity {
  /** yyyy-mm-dd local */
  key: string;
  label: string;
  tests: number;
  minutes: number;
}

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dailyActivity(attempts: readonly Attempt[], days = 7, today = new Date()): DayActivity[] {
  const out: DayActivity[] = [];
  const index = new Map<string, DayActivity>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const item: DayActivity = {
      key: localKey(d),
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      tests: 0,
      minutes: 0,
    };
    out.push(item);
    index.set(item.key, item);
  }
  for (const a of attempts) {
    const item = index.get(localKey(new Date(a.createdAt)));
    if (item) {
      item.tests++;
      item.minutes = round1(item.minutes + a.metrics.elapsedMs / 60000);
    }
  }
  return out;
}

// ── character / key level analytics ──

export interface CharErrorRow {
  char: string;
  attempts: number;
  errors: number;
  /** 0–100 */
  rate: number;
}

/** Totals per expected character across all attempts. */
export function charStats(attempts: readonly Attempt[]): CharErrorRow[] {
  const map = new Map<string, { attempts: number; errors: number }>();
  for (const a of attempts) {
    for (const [ch, s] of Object.entries(a.keyStats)) {
      const m = map.get(ch) ?? { attempts: 0, errors: 0 };
      m.attempts += s.attempts;
      m.errors += s.errors;
      map.set(ch, m);
    }
  }
  return [...map.entries()].map(([char, s]) => ({
    char,
    attempts: s.attempts,
    errors: s.errors,
    rate: s.attempts ? round1((s.errors / s.attempts) * 100) : 0,
  }));
}

export function mostMistyped(attempts: readonly Attempt[], limit = 10): CharErrorRow[] {
  return charStats(attempts)
    .filter((r) => r.errors > 0)
    .sort((a, b) => b.errors - a.errors || b.rate - a.rate)
    .slice(0, limit);
}

export interface KeyAggregate {
  key: string;
  attempts: number;
  errors: number;
  rate: number;
  /** expected→actual mistakes whose expected char lives on this key */
  confusions: ConfusionPair[];
}

export function mergeConfusions(attempts: readonly Attempt[]): ConfusionPair[] {
  const map = new Map<string, ConfusionPair>();
  for (const a of attempts) {
    for (const c of a.confusions) {
      const k = c.expected + '\u0000' + c.actual;
      const p = map.get(k);
      if (p) p.count += c.count;
      else map.set(k, { ...c });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

/** Aggregate stats per physical key (e.g. 'a' and 'A' both map to key 'a'). */
export function keyAggregates(attempts: readonly Attempt[]): Map<string, KeyAggregate> {
  const out = new Map<string, KeyAggregate>();
  for (const row of charStats(attempts)) {
    const key = charToKey(row.char);
    if (!key) continue;
    const agg = out.get(key) ?? { key, attempts: 0, errors: 0, rate: 0, confusions: [] };
    agg.attempts += row.attempts;
    agg.errors += row.errors;
    out.set(key, agg);
  }
  for (const c of mergeConfusions(attempts)) {
    const key = charToKey(c.expected);
    const agg = key ? out.get(key) : undefined;
    if (agg) agg.confusions.push(c);
  }
  for (const agg of out.values()) agg.rate = agg.attempts ? round1((agg.errors / agg.attempts) * 100) : 0;
  return out;
}

/** Keys ranked by error rate, requiring enough samples to be meaningful. */
export function weakestKeys(attempts: readonly Attempt[], minAttempts = 15, limit = 8): KeyAggregate[] {
  return [...keyAggregates(attempts).values()]
    .filter((k) => k.attempts >= minAttempts && k.errors > 0)
    .sort((a, b) => b.rate - a.rate || b.errors - a.errors)
    .slice(0, limit);
}

export interface DifficultyRow {
  difficulty: Difficulty;
  tests: number;
  avgWpm: number;
  avgAccuracy: number;
  bestWpm: number;
}

export function byDifficulty(attempts: readonly Attempt[]): DifficultyRow[] {
  return DIFFICULTIES.map((d) => {
    const xs = attempts.filter((a) => a.difficulty === d);
    return {
      difficulty: d,
      tests: xs.length,
      avgWpm: round1(mean(xs.map((a) => a.metrics.netWpm))),
      avgAccuracy: round1(mean(xs.map((a) => a.metrics.accuracy))),
      bestWpm: xs.length ? Math.max(...xs.map((a) => a.metrics.netWpm)) : 0,
    };
  });
}

export interface PeriodComparison {
  windowSize: number;
  recent: { wpm: number; accuracy: number; errors: number };
  previous: { wpm: number; accuracy: number; errors: number };
}

/** Compare the latest N attempts against the N before them. Needs ≥ 2 attempts. */
export function compareRecent(attempts: readonly Attempt[], maxWindow = 5): PeriodComparison | null {
  const list = chronological(attempts);
  if (list.length < 2) return null;
  const windowSize = Math.min(maxWindow, Math.floor(list.length / 2));
  const recent = list.slice(-windowSize);
  const previous = list.slice(-windowSize * 2, -windowSize);
  const pack = (xs: Attempt[]) => ({
    wpm: round1(mean(xs.map((a) => a.metrics.netWpm))),
    accuracy: round1(mean(xs.map((a) => a.metrics.accuracy))),
    errors: round1(mean(xs.map((a) => a.metrics.incorrectKeystrokes))),
  });
  return { windowSize, recent: pack(recent), previous: pack(previous) };
}

/** Coefficient of variation (stdev / mean) of net WPM over recent attempts. */
export function wpmVariability(attempts: readonly Attempt[], last = 10): number {
  const xs = chronological(attempts)
    .slice(-last)
    .map((a) => a.metrics.netWpm);
  const m = mean(xs);
  return m > 0 ? stdev(xs) / m : 0;
}
