// Shared domain types for TypeSense.
// These are framework-agnostic: nothing here imports React.

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type TestDuration = 30 | 60 | 120;

export const DIFFICULTIES: readonly Difficulty[] = ['beginner', 'intermediate', 'advanced'];
export const DURATIONS: readonly TestDuration[] = [30, 60, 120];

/** One printable keystroke, evaluated against the expected character. */
export interface CharEvent {
  type: 'char';
  /** ms since test start (active time, pauses excluded) */
  t: number;
  /** position in the passage the keystroke was applied to */
  index: number;
  expected: string;
  actual: string;
  correct: boolean;
}

/** A correction. Never removes a CharEvent from history. */
export interface BackspaceEvent {
  type: 'backspace';
  t: number;
  /** position that was cleared */
  index: number;
}

export type TypingEvent = CharEvent | BackspaceEvent;

export type CompletionReason = 'timeout' | 'completed';

/** Per expected-character totals within one attempt. */
export interface KeyStat {
  /** times this character was expected */
  attempts: number;
  /** times it was typed wrongly */
  errors: number;
}

/** expected → actual mistake pair with count */
export interface ConfusionPair {
  expected: string;
  actual: string;
  count: number;
}

/** One-second bucket of the performance timeline. */
export interface SecondSample {
  second: number;
  /** cumulative net WPM up to this second */
  wpm: number;
  /** cumulative gross WPM up to this second */
  raw: number;
  /** errors made inside this second */
  errors: number;
}

export interface AttemptMetrics {
  grossWpm: number;
  netWpm: number;
  /** 0–100 */
  accuracy: number;
  correctKeystrokes: number;
  incorrectKeystrokes: number;
  totalKeystrokes: number;
  backspaces: number;
  longestStreak: number;
  elapsedMs: number;
}

/** A completed, saved test. Incomplete tests are never stored. */
export interface Attempt {
  id: string;
  /** ISO timestamp of completion */
  createdAt: string;
  difficulty: Difficulty;
  /** configured duration in seconds */
  duration: TestDuration;
  reason: CompletionReason;
  /** focus keys if this was a targeted drill */
  focusKeys?: string[];
  /** the portion of the passage that was reached */
  passageExcerpt: string;
  metrics: AttemptMetrics;
  keyStats: Record<string, KeyStat>;
  confusions: ConfusionPair[];
  timeline: SecondSample[];
}

export type ThemePreference = 'dark' | 'midnight' | 'light';
export type MotionPreference = 'system' | 'reduced' | 'full';

export interface Preferences {
  displayName: string;
  theme: ThemePreference;
  defaultDuration: TestDuration;
  defaultDifficulty: Difficulty;
  soundEffects: boolean;
  motion: MotionPreference;
}

export interface PracticeConfig {
  duration: TestDuration;
  difficulty: Difficulty;
  focusKeys?: string[];
}
