import type { Attempt, PracticeConfig } from '../types';
import { chronological, dailyActivity, summarize, weakestKeys, wpmVariability } from './analytics';
import { displayChar } from './keyboard';
import { mean, round1 } from './metrics';

export type RecommendationKind = 'weak-keys' | 'accuracy' | 'speed' | 'consistency' | 'routine' | 'level-up';

export interface Recommendation {
  id: RecommendationKind;
  title: string;
  /** why — always grounded in the user's numbers */
  evidence: string;
  advice: string;
  action: { label: string; config: PracticeConfig };
  /** higher = shown first */
  priority: number;
}

export const MIN_ATTEMPTS_FOR_RECOMMENDATIONS = 3;

/**
 * Rule-based recommendations computed only from saved attempts.
 * Returns [] until there is enough history to say something real.
 */
export function recommend(attempts: readonly Attempt[], now = new Date()): Recommendation[] {
  if (attempts.length < MIN_ATTEMPTS_FOR_RECOMMENDATIONS) return [];
  const recent = chronological(attempts).slice(-10);
  const s = summarize(recent);
  const recs: Recommendation[] = [];
  const typicalDifficulty = recent[recent.length - 1].difficulty;

  // 1. Weak keys → targeted drill
  const weak = weakestKeys(attempts, 15, 3).filter((k) => k.rate >= 5 && /^[a-z]$/.test(k.key));
  if (weak.length) {
    const keys = weak.map((k) => k.key);
    const top = weak[0];
    const pair = top.confusions[0];
    recs.push({
      id: 'weak-keys',
      title: `Drill ${keys.map((k) => k.toUpperCase()).join(', ')}`,
      evidence:
        `${displayChar(top.key).toUpperCase()} is missed ${top.rate}% of the time (${top.errors} of ${top.attempts})` +
        (pair ? `, most often typed as “${displayChar(pair.actual)}”.` : '.'),
      advice: 'A drill packed with words that use these keys builds the missing muscle memory faster than general text.',
      action: { label: 'Start focused drill', config: { duration: 60, difficulty: typicalDifficulty, focusKeys: keys } },
      priority: 50 + top.rate,
    });
  }

  // 2. Low accuracy → slow down
  if (s.avgAccuracy < 92) {
    recs.push({
      id: 'accuracy',
      title: 'Slow down to speed up',
      evidence: `Your recent accuracy averages ${s.avgAccuracy}%, so about ${round1(100 - s.avgAccuracy)} in every 100 keystrokes are mistakes.`,
      advice: 'Aim for 96%+ before pushing pace. Type at a rhythm where you rarely need Backspace.',
      action: { label: 'Accuracy session', config: { duration: 60, difficulty: 'beginner' } },
      priority: 60 + (92 - s.avgAccuracy),
    });
  }

  // 3. Accurate but slow → speed sprints
  if (s.avgAccuracy >= 95 && s.avgWpm < 45) {
    recs.push({
      id: 'speed',
      title: 'Build speed with sprints',
      evidence: `You're accurate (${s.avgAccuracy}%) but averaging ${s.avgWpm} WPM.`,
      advice: 'Short 30-second bursts at a slightly uncomfortable pace teach your fingers a faster rhythm without fatigue.',
      action: { label: 'Start 30s sprint', config: { duration: 30, difficulty: typicalDifficulty } },
      priority: 40,
    });
  }

  // 4. Inconsistent results
  const cv = wpmVariability(attempts);
  if (recent.length >= 5 && cv > 0.15) {
    const wpms = recent.map((a) => a.metrics.netWpm);
    recs.push({
      id: 'consistency',
      title: 'Even out your sessions',
      evidence: `Your last ${recent.length} results range from ${Math.min(...wpms)} to ${Math.max(...wpms)} WPM (±${Math.round(cv * 100)}%).`,
      advice: 'Several short sessions a day beat one long one. Warm up with an easy passage before going for a score.',
      action: { label: 'Quick 30s warm-up', config: { duration: 30, difficulty: 'beginner' } },
      priority: 30 + cv * 50,
    });
  }

  // 5. Routine — little practice this week
  const week = dailyActivity(attempts, 7, now);
  const activeDays = week.filter((d) => d.tests > 0).length;
  if (activeDays <= 2) {
    recs.push({
      id: 'routine',
      title: 'Make it a daily habit',
      evidence: `You practised on ${activeDays} of the last 7 days.`,
      advice: 'Ten minutes a day compounds quickly. Short, frequent practice is what makes typing automatic.',
      action: { label: 'Start today’s session', config: { duration: 60, difficulty: typicalDifficulty } },
      priority: 20,
    });
  }

  // 6. Ready for a harder level
  if (typicalDifficulty !== 'advanced' && s.avgAccuracy >= 96 && s.avgWpm >= 50) {
    const next = typicalDifficulty === 'beginner' ? 'intermediate' : 'advanced';
    recs.push({
      id: 'level-up',
      title: `Try ${next} passages`,
      evidence: `You average ${s.avgWpm} WPM at ${s.avgAccuracy}% on ${typicalDifficulty} text.`,
      advice: 'Capitals, punctuation and numbers are where real-world typing slows down. Train them now.',
      action: { label: `Try ${next}`, config: { duration: 60, difficulty: next } },
      priority: 25,
    });
  }

  return recs.sort((a, b) => b.priority - a.priority);
}

/** Helper for UI copy: average net WPM over the recent window. */
export function recentAverage(attempts: readonly Attempt[], last = 10): number {
  return round1(mean(chronological(attempts).slice(-last).map((a) => a.metrics.netWpm)));
}
