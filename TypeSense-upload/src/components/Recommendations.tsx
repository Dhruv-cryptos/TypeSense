import { motion } from 'framer-motion';
import { ArrowRight, Lightbulb, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { MIN_ATTEMPTS_FOR_RECOMMENDATIONS, recommend } from '../lib/recommendations';
import { navigate, practiceHref } from '../state/router';
import type { Attempt } from '../types';
import { Card, CardHeader, EmptyState } from './ui';

export function RecommendationsCard({ attempts, limit = 3, compact }: { attempts: Attempt[]; limit?: number; compact?: boolean }) {
  const recs = useMemo(() => recommend(attempts).slice(0, limit), [attempts, limit]);
  const remaining = MIN_ATTEMPTS_FOR_RECOMMENDATIONS - attempts.length;
  return (
    <Card className="p-5">
      <CardHeader title="Smart practice" subtitle="Based on your actual results" icon={Sparkles} />
      {remaining > 0 ? (
        <EmptyState
          compact
          icon={Lightbulb}
          title="Recommendations unlock soon"
          body={`Complete ${remaining} more test${remaining === 1 ? '' : 's'} so TypeSense has enough data to suggest what to practise.`}
        />
      ) : recs.length === 0 ? (
        <EmptyState
          compact
          icon={Lightbulb}
          title="You're in great shape"
          body="No weak spots stand out right now. Keep a steady routine and try longer tests to push endurance."
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {recs.map((r, i) => (
            <motion.li
              key={r.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 * i }}
            >
              <button
                type="button"
                onClick={() => navigate(practiceHref(r.action.config))}
                className="group w-full rounded-xl border border-line bg-surface/60 p-3.5 text-left transition-colors hover:border-accent/40 hover:bg-accent/5"
              >
                <div className={compact ? 'flex flex-col gap-2' : 'flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4'}>
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{r.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{r.evidence}</p>
                    {!compact && <p className="mt-1 text-xs leading-relaxed text-faint">{r.advice}</p>}
                  </div>
                  <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-accent-soft">
                    {r.action.label}
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            </motion.li>
          ))}
        </ul>
      )}
    </Card>
  );
}
