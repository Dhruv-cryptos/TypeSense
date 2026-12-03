import type { Attempt, Preferences } from '../../types';
import { DIFFICULTIES, DURATIONS } from '../../types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

export function isAttempt(v: unknown): v is Attempt {
  if (!isObj(v)) return false;
  if (!isStr(v.id) || !v.id) return false;
  if (!isStr(v.createdAt) || Number.isNaN(Date.parse(v.createdAt))) return false;
  if (!DIFFICULTIES.includes(v.difficulty as never)) return false;
  if (!DURATIONS.includes(v.duration as never)) return false;
  if (v.reason !== 'timeout' && v.reason !== 'completed') return false;
  if (!isStr(v.passageExcerpt)) return false;
  if (v.focusKeys !== undefined && !(Array.isArray(v.focusKeys) && v.focusKeys.every(isStr))) return false;
  const m = v.metrics;
  if (!isObj(m)) return false;
  for (const k of [
    'grossWpm',
    'netWpm',
    'accuracy',
    'correctKeystrokes',
    'incorrectKeystrokes',
    'totalKeystrokes',
    'backspaces',
    'longestStreak',
    'elapsedMs',
  ]) {
    if (!isNum(m[k]) || (m[k] as number) < 0) return false;
  }
  if (m.totalKeystrokes === 0 || m.elapsedMs === 0) return false; // never a completed attempt
  if (!isObj(v.keyStats)) return false;
  for (const s of Object.values(v.keyStats)) if (!isObj(s) || !isNum(s.attempts) || !isNum(s.errors)) return false;
  if (!Array.isArray(v.confusions)) return false;
  for (const c of v.confusions) if (!isObj(c) || !isStr(c.expected) || !isStr(c.actual) || !isNum(c.count)) return false;
  if (!Array.isArray(v.timeline)) return false;
  for (const s of v.timeline) if (!isObj(s) || !isNum(s.second) || !isNum(s.wpm) || !isNum(s.raw) || !isNum(s.errors)) return false;
  return true;
}

export const DEFAULT_PREFERENCES: Preferences = {
  displayName: '',
  theme: 'dark',
  defaultDuration: 60,
  defaultDifficulty: 'intermediate',
  soundEffects: false,
  motion: 'system',
};

/** Merge a possibly-partial / corrupt object onto defaults, field by field. */
export function sanitizePreferences(v: unknown): Preferences {
  const p = { ...DEFAULT_PREFERENCES };
  if (!isObj(v)) return p;
  if (isStr(v.displayName)) p.displayName = v.displayName.slice(0, 40);
  if (v.theme === 'dark' || v.theme === 'midnight' || v.theme === 'light') p.theme = v.theme;
  if (DURATIONS.includes(v.defaultDuration as never)) p.defaultDuration = v.defaultDuration as Preferences['defaultDuration'];
  if (DIFFICULTIES.includes(v.defaultDifficulty as never))
    p.defaultDifficulty = v.defaultDifficulty as Preferences['defaultDifficulty'];
  if (typeof v.soundEffects === 'boolean') p.soundEffects = v.soundEffects;
  if (v.motion === 'system' || v.motion === 'reduced' || v.motion === 'full') p.motion = v.motion;
  return p;
}
