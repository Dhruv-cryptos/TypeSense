import type { Attempt, PracticeConfig } from '../types';
import type { EngineResult } from './engine/typingEngine';
import { computeConfusions, computeKeyStats, computeMetrics, computeTimeline } from './metrics';

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Minimum input required for a test to count as a completed attempt. */
export function isSavable(result: EngineResult): boolean {
  return result.elapsedMs > 0 && result.events.some((e) => e.type === 'char');
}

/** Build a persisted Attempt from a finished engine run. */
export function buildAttempt(
  id: string,
  result: EngineResult,
  config: PracticeConfig,
  completedAt: Date = new Date(),
): Attempt {
  return {
    id,
    createdAt: completedAt.toISOString(),
    difficulty: config.difficulty,
    duration: config.duration,
    reason: result.reason,
    ...(config.focusKeys?.length ? { focusKeys: config.focusKeys } : {}),
    passageExcerpt: result.reached.slice(0, 600),
    metrics: computeMetrics(result.events, result.elapsedMs),
    keyStats: computeKeyStats(result.events),
    confusions: computeConfusions(result.events).slice(0, 40),
    timeline: computeTimeline(result.events, result.elapsedMs),
  };
}
