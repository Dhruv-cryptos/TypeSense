import { describe, expect, it } from 'vitest';
import { TypingEngine, type EngineResult } from '../engine/typingEngine';
import { buildAttempt, isSavable } from '../attempts';
import { computeMetrics } from '../metrics';

function makeClock(start = 1000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

function setup(passage = 'the cat', durationMs = 60_000) {
  const clock = makeClock();
  const engine = new TypingEngine({ passage, durationMs, now: clock.now });
  const results: EngineResult[] = [];
  engine.onFinish((r) => results.push(r));
  return { engine, clock, results };
}

describe('TypingEngine', () => {
  it('stays idle until the first printable keystroke, then starts timing', () => {
    const { engine, clock } = setup();
    clock.advance(5000);
    expect(engine.getStatus()).toBe('idle');
    expect(engine.elapsed()).toBe(0);
    engine.type('t');
    expect(engine.getStatus()).toBe('running');
    clock.advance(1500);
    expect(engine.elapsed()).toBe(1500);
  });

  it('ignores backspace and non-single characters before start', () => {
    const { engine } = setup();
    expect(engine.backspace()).toBe(false);
    expect(engine.type('Shift')).toBe(false);
    expect(engine.getStatus()).toBe('idle');
  });

  it('evaluates each keystroke against the expected character (case, space, punctuation)', () => {
    const { engine } = setup('Hi, 2u!');
    for (const ch of 'hi, 2u!') engine.type(ch);
    const chars = engine.getEvents().filter((e) => e.type === 'char');
    expect(chars.map((e) => (e.type === 'char' ? e.correct : null))).toEqual([false, true, true, true, true, true, true]);
  });

  it('keeps historical errors after Backspace corrections', () => {
    const { engine, clock } = setup('abc');
    engine.type('a');
    engine.type('x'); // wrong
    engine.backspace();
    engine.type('b');
    clock.advance(1000);
    engine.type('c'); // completes
    expect(engine.getStatus()).toBe('finished');
    const m = computeMetrics(engine.getEvents(), 1000);
    expect(m.totalKeystrokes).toBe(4);
    expect(m.correctKeystrokes).toBe(3);
    expect(m.incorrectKeystrokes).toBe(1);
    expect(m.backspaces).toBe(1);
    expect(m.accuracy).toBe(75);
  });

  it('typed buffer reflects corrections and word deletion', () => {
    const { engine } = setup('hello world');
    for (const ch of 'hello wor') engine.type(ch);
    expect(engine.getSnapshot().typed).toBe('hello wor');
    engine.backspaceWord();
    expect(engine.getSnapshot().typed).toBe('hello ');
    engine.backspaceWord();
    expect(engine.getSnapshot().typed).toBe('');
  });

  it('finishes on passage completion exactly once', () => {
    const { engine, clock, results } = setup('ab');
    engine.type('a');
    clock.advance(500);
    engine.type('b');
    engine.finish('timeout');
    engine.type('c');
    expect(results).toHaveLength(1);
    expect(results[0].reason).toBe('completed');
    expect(results[0].elapsedMs).toBe(500);
  });

  it('finishes on timeout and clamps elapsed time to the duration', () => {
    const { engine, clock, results } = setup('abcdef', 30_000);
    engine.type('a');
    clock.advance(31_000);
    engine.tick();
    expect(results).toHaveLength(1);
    expect(results[0].reason).toBe('timeout');
    expect(results[0].elapsedMs).toBe(30_000);
    expect(engine.type('b')).toBe(false);
  });

  it('a keystroke arriving after the deadline is rejected and triggers timeout', () => {
    const { engine, clock, results } = setup('abcdef', 1000);
    engine.type('a');
    clock.advance(1200);
    expect(engine.type('b')).toBe(false);
    expect(results[0].reason).toBe('timeout');
    expect(results[0].events.filter((e) => e.type === 'char')).toHaveLength(1);
  });

  it('pause excludes time from elapsed', () => {
    const { engine, clock } = setup('abcdef');
    engine.type('a');
    clock.advance(1000);
    engine.pause();
    clock.advance(10_000);
    expect(engine.elapsed()).toBe(1000);
    engine.resume();
    clock.advance(500);
    expect(engine.elapsed()).toBe(1500);
  });

  it('typing while paused resumes automatically', () => {
    const { engine } = setup('abc');
    engine.type('a');
    engine.pause();
    engine.type('b');
    expect(engine.getStatus()).toBe('running');
  });

  it('notifies subscribers and stops after dispose', () => {
    const { engine } = setup('abc');
    let calls = 0;
    engine.subscribe(() => calls++);
    engine.type('a');
    engine.dispose();
    engine.type('b');
    expect(calls).toBe(1);
  });

  it('does not save attempts with zero input', () => {
    const { engine, results } = setup('abc', 1000);
    engine.finish('timeout'); // idle → no-op
    expect(results).toHaveLength(0);
    const empty: EngineResult = { events: [], elapsedMs: 1000, reason: 'timeout', reached: '' };
    expect(isSavable(empty)).toBe(false);
  });

  it('builds a valid attempt from a run', () => {
    const { engine, clock, results } = setup('abc');
    engine.type('a');
    clock.advance(600);
    engine.type('x');
    clock.advance(600);
    engine.finish('timeout');
    expect(results).toHaveLength(1);
    const a = buildAttempt('id1', results[0], { duration: 60, difficulty: 'beginner' });
    expect(a.metrics.totalKeystrokes).toBe(2);
    expect(a.keyStats.b).toEqual({ attempts: 1, errors: 1 });
    expect(a.confusions[0]).toEqual({ expected: 'b', actual: 'x', count: 1 });
    expect(a.timeline.length).toBe(2);
  });
});
