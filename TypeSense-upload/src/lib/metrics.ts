import type {
  AttemptMetrics,
  CharEvent,
  ConfusionPair,
  KeyStat,
  SecondSample,
  TypingEvent,
} from '../types';

const isChar = (e: TypingEvent): e is CharEvent => e.type === 'char';

/** words-per-minute from a keystroke count; safe for zero duration */
export function wpm(keystrokes: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || keystrokes <= 0) return 0;
  return keystrokes / 5 / (elapsedMs / 60000);
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Core result metrics.
 * Gross WPM = printable keystrokes / 5 / minutes
 * Net WPM   = correct keystrokes / 5 / minutes
 * Accuracy  = correct / evaluated × 100
 * Longest streak = max run of consecutive correct printable keystrokes
 *                  (backspaces are not printable and neither extend nor break a run)
 */
export function computeMetrics(events: readonly TypingEvent[], elapsedMs: number): AttemptMetrics {
  let correct = 0;
  let incorrect = 0;
  let backspaces = 0;
  let streak = 0;
  let longest = 0;
  for (const e of events) {
    if (e.type === 'backspace') {
      backspaces++;
      continue;
    }
    if (e.correct) {
      correct++;
      streak++;
      if (streak > longest) longest = streak;
    } else {
      incorrect++;
      streak = 0;
    }
  }
  const total = correct + incorrect;
  const safeElapsed = Math.max(0, elapsedMs);
  return {
    grossWpm: round1(wpm(total, safeElapsed)),
    netWpm: round1(wpm(correct, safeElapsed)),
    accuracy: total > 0 ? round1((correct / total) * 100) : 0,
    correctKeystrokes: correct,
    incorrectKeystrokes: incorrect,
    totalKeystrokes: total,
    backspaces,
    longestStreak: longest,
    elapsedMs: Math.round(safeElapsed),
  };
}

/** Per expected-character attempt / error counts. */
export function computeKeyStats(events: readonly TypingEvent[]): Record<string, KeyStat> {
  const out: Record<string, KeyStat> = {};
  for (const e of events) {
    if (!isChar(e)) continue;
    const s = (out[e.expected] ??= { attempts: 0, errors: 0 });
    s.attempts++;
    if (!e.correct) s.errors++;
  }
  return out;
}

/** expected → actual pairs, most frequent first */
export function computeConfusions(events: readonly TypingEvent[]): ConfusionPair[] {
  const map = new Map<string, ConfusionPair>();
  for (const e of events) {
    if (!isChar(e) || e.correct) continue;
    const k = e.expected + '\u0000' + e.actual;
    const p = map.get(k);
    if (p) p.count++;
    else map.set(k, { expected: e.expected, actual: e.actual, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

/** One sample per elapsed second for the performance graph. */
export function computeTimeline(events: readonly TypingEvent[], elapsedMs: number): SecondSample[] {
  const seconds = Math.ceil(elapsedMs / 1000);
  if (seconds <= 0) return [];
  const correctPer = new Array<number>(seconds).fill(0);
  const totalPer = new Array<number>(seconds).fill(0);
  const errPer = new Array<number>(seconds).fill(0);
  for (const e of events) {
    if (!isChar(e)) continue;
    const s = Math.min(seconds - 1, Math.floor(e.t / 1000));
    totalPer[s]++;
    if (e.correct) correctPer[s]++;
    else errPer[s]++;
  }
  const out: SecondSample[] = [];
  let c = 0;
  let t = 0;
  for (let i = 0; i < seconds; i++) {
    c += correctPer[i];
    t += totalPer[i];
    const ms = Math.min(elapsedMs, (i + 1) * 1000);
    out.push({ second: i + 1, wpm: round1(wpm(c, ms)), raw: round1(wpm(t, ms)), errors: errPer[i] });
  }
  return out;
}

export function mean(xs: readonly number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function stdev(xs: readonly number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}
