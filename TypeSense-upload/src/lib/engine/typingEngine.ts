import type { CharEvent, CompletionReason, TypingEvent } from '../../types';

export type EngineStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface EngineSnapshot {
  status: EngineStatus;
  /** characters currently typed (after corrections); typed.length is the cursor */
  typed: string;
  /** monotonically increasing; changes on every state mutation */
  version: number;
  reason: CompletionReason | null;
}

export interface LiveStats {
  elapsedMs: number;
  remainingMs: number;
  correct: number;
  incorrect: number;
  total: number;
  netWpm: number;
  accuracy: number;
}

export interface EngineResult {
  events: readonly TypingEvent[];
  elapsedMs: number;
  reason: CompletionReason;
  /** passage text reached by the cursor at finish */
  reached: string;
}

export interface EngineOptions {
  passage: string;
  durationMs: number;
  /** injectable clock — defaults to performance.now */
  now?: () => number;
}

type Listener = () => void;

/**
 * Framework-independent typing engine.
 *
 * - Timing starts on the first printable keystroke.
 * - Every printable keystroke becomes a CharEvent evaluated against the expected
 *   character; Backspace is recorded as its own event and never erases history.
 * - Counters are maintained incrementally so live stats are O(1).
 * - finish() is idempotent; onFinish fires exactly once.
 */
export class TypingEngine {
  readonly passage: string;
  readonly durationMs: number;
  private readonly now: () => number;

  private events: TypingEvent[] = [];
  private typedChars: string[] = [];
  private status: EngineStatus = 'idle';
  private reason: CompletionReason | null = null;
  private startedAt = 0;
  private pausedAt = 0;
  private pausedTotal = 0;
  private finalElapsed = 0;
  private version = 0;
  private correct = 0;
  private incorrect = 0;
  private listeners = new Set<Listener>();
  private finishListeners = new Set<(r: EngineResult) => void>();
  private snapshot: EngineSnapshot;

  constructor(opts: EngineOptions) {
    if (!opts.passage) throw new Error('TypingEngine requires a non-empty passage');
    this.passage = opts.passage;
    this.durationMs = opts.durationMs;
    this.now = opts.now ?? (() => performance.now());
    this.snapshot = this.buildSnapshot();
  }

  // ── subscriptions (compatible with React's useSyncExternalStore) ──
  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  onFinish(fn: (r: EngineResult) => void): () => void {
    this.finishListeners.add(fn);
    return () => this.finishListeners.delete(fn);
  }

  getSnapshot = (): EngineSnapshot => this.snapshot;

  getStatus(): EngineStatus {
    return this.status;
  }

  getEvents(): readonly TypingEvent[] {
    return this.events;
  }

  // ── input ──
  /** Apply one printable character. Returns false if ignored. */
  type(char: string): boolean {
    if (char.length !== 1) return false;
    if (this.status === 'finished') return false;
    if (this.status === 'idle') this.start();
    else if (this.status === 'paused') this.resume();
    if (this.checkTimeout()) return false;

    const index = this.typedChars.length;
    if (index >= this.passage.length) return false;
    const expected = this.passage[index];
    const correct = char === expected;
    const ev: CharEvent = { type: 'char', t: this.elapsed(), index, expected, actual: char, correct };
    this.events.push(ev);
    this.typedChars.push(char);
    if (correct) this.correct++;
    else this.incorrect++;

    if (this.typedChars.length >= this.passage.length) {
      this.finish('completed');
      return true;
    }
    this.emit();
    return true;
  }

  /** Remove the last typed character. Historical mistakes are preserved. */
  backspace(): boolean {
    if (this.status !== 'running' && this.status !== 'paused') return false;
    if (this.status === 'paused') this.resume();
    if (this.checkTimeout()) return false;
    if (this.typedChars.length === 0) return false;
    this.typedChars.pop();
    this.events.push({ type: 'backspace', t: this.elapsed(), index: this.typedChars.length });
    this.emit();
    return true;
  }

  /** Ctrl/Alt+Backspace: delete back to the start of the current word. */
  backspaceWord(): number {
    let removed = 0;
    // first eat trailing spaces, then the word
    while (this.typedChars.length > 0 && this.typedChars[this.typedChars.length - 1] === ' ') {
      if (!this.backspace()) return removed;
      removed++;
    }
    while (this.typedChars.length > 0 && this.typedChars[this.typedChars.length - 1] !== ' ') {
      if (!this.backspace()) return removed;
      removed++;
    }
    return removed;
  }

  // ── lifecycle ──
  pause(): void {
    if (this.status !== 'running') return;
    if (this.checkTimeout()) return;
    this.pausedAt = this.now();
    this.status = 'paused';
    this.emit();
  }

  resume(): void {
    if (this.status !== 'paused') return;
    this.pausedTotal += this.now() - this.pausedAt;
    this.status = 'running';
    this.emit();
  }

  /** Called periodically by the UI; finishes the test on timeout. */
  tick(): void {
    this.checkTimeout();
  }

  finish(reason: CompletionReason): void {
    if (this.status === 'finished' || this.status === 'idle') return;
    if (this.status === 'paused') this.resume();
    this.finalElapsed = Math.min(this.rawElapsed(), this.durationMs);
    this.status = 'finished';
    this.reason = reason;
    this.emit();
    const result: EngineResult = {
      events: this.events.slice(),
      elapsedMs: this.finalElapsed,
      reason,
      reached: this.passage.slice(0, this.typedChars.length),
    };
    this.finishListeners.forEach((fn) => fn(result));
    this.finishListeners.clear();
  }

  /** Stop listening for everything — call on unmount. */
  dispose(): void {
    this.listeners.clear();
    this.finishListeners.clear();
  }

  // ── stats ──
  elapsed(): number {
    if (this.status === 'idle') return 0;
    if (this.status === 'finished') return this.finalElapsed;
    return Math.min(this.rawElapsed(), this.durationMs);
  }

  getLiveStats(): LiveStats {
    const elapsedMs = this.elapsed();
    const total = this.correct + this.incorrect;
    const minutes = elapsedMs / 60000;
    return {
      elapsedMs,
      remainingMs: Math.max(0, this.durationMs - elapsedMs),
      correct: this.correct,
      incorrect: this.incorrect,
      total,
      netWpm: minutes > 0 ? this.correct / 5 / minutes : 0,
      accuracy: total > 0 ? (this.correct / total) * 100 : 100,
    };
  }

  // ── internals ──
  private start(): void {
    this.startedAt = this.now();
    this.pausedTotal = 0;
    this.status = 'running';
  }

  private rawElapsed(): number {
    const end = this.status === 'paused' ? this.pausedAt : this.now();
    return Math.max(0, end - this.startedAt - this.pausedTotal);
  }

  private checkTimeout(): boolean {
    if (this.status === 'running' && this.rawElapsed() >= this.durationMs) {
      this.finish('timeout');
      return true;
    }
    return this.status === 'finished';
  }

  private buildSnapshot(): EngineSnapshot {
    return { status: this.status, typed: this.typedChars.join(''), version: this.version, reason: this.reason };
  }

  private emit(): void {
    this.version++;
    this.snapshot = this.buildSnapshot();
    this.listeners.forEach((fn) => fn());
  }
}
