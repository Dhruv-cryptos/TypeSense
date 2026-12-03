import { describe, expect, it } from 'vitest';
import type { TypingEvent } from '../../types';
import { computeConfusions, computeKeyStats, computeMetrics, computeTimeline, wpm } from '../metrics';

const c = (t: number, expected: string, actual: string): TypingEvent => ({
  type: 'char',
  t,
  index: 0,
  expected,
  actual,
  correct: expected === actual,
});
const bs = (t: number): TypingEvent => ({ type: 'backspace', t, index: 0 });

describe('metrics', () => {
  it('computes gross / net WPM and accuracy from the formulas', () => {
    // 60 keystrokes in 30 s: 50 correct, 10 wrong
    const events: TypingEvent[] = [];
    for (let i = 0; i < 50; i++) events.push(c(i * 100, 'a', 'a'));
    for (let i = 0; i < 10; i++) events.push(c(5000 + i * 100, 'a', 'b'));
    const m = computeMetrics(events, 30_000);
    expect(m.grossWpm).toBe(24); // 60/5/0.5
    expect(m.netWpm).toBe(20); // 50/5/0.5
    expect(m.accuracy).toBeCloseTo(83.3, 1);
    expect(m.totalKeystrokes).toBe(60);
  });

  it('handles zero duration and zero input safely', () => {
    expect(computeMetrics([], 0)).toMatchObject({ grossWpm: 0, netWpm: 0, accuracy: 0, longestStreak: 0 });
    expect(computeMetrics([c(0, 'a', 'a')], 0).grossWpm).toBe(0);
    expect(wpm(10, -5)).toBe(0);
    expect(Number.isFinite(computeMetrics([c(0, 'a', 'b')], 1).netWpm)).toBe(true);
  });

  it('longest streak counts consecutive correct keystrokes chronologically', () => {
    const ev = [c(0, 'a', 'a'), c(1, 'a', 'a'), c(2, 'a', 'x'), bs(3), c(4, 'a', 'a'), c(5, 'a', 'a'), bs(6), c(7, 'a', 'a')];
    expect(computeMetrics(ev, 1000).longestStreak).toBe(3);
  });

  it('aggregates key stats and confusion pairs', () => {
    const ev = [c(0, 'e', 'r'), c(1, 'e', 'r'), c(2, 'e', 'e'), c(3, 'T', 't')];
    expect(computeKeyStats(ev)).toEqual({ e: { attempts: 3, errors: 2 }, T: { attempts: 1, errors: 1 } });
    expect(computeConfusions(ev)[0]).toEqual({ expected: 'e', actual: 'r', count: 2 });
  });

  it('timeline produces one cumulative sample per second', () => {
    const ev = [c(100, 'a', 'a'), c(900, 'a', 'b'), c(1500, 'a', 'a')];
    const tl = computeTimeline(ev, 2000);
    expect(tl).toHaveLength(2);
    expect(tl[0]).toMatchObject({ second: 1, errors: 1, wpm: 12, raw: 24 });
    expect(tl[1]).toMatchObject({ second: 2, errors: 0, wpm: 12, raw: 18 });
  });
});
