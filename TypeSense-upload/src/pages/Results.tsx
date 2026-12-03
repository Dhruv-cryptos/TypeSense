import { motion } from 'framer-motion';
import { ArrowRight, BarChart3, CheckCircle2, Clock, Flame, Gauge, Keyboard, RotateCcw, Target, Trophy, XCircle, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { BarsChart, C, DonutChart, TrendChart } from '../components/charts';
import { AnimatedNumber, Badge, Button, Card, CardHeader, EmptyState, StatCard } from '../components/ui';
import { previousBest } from '../lib/analytics';
import { DIFFICULTY_LABEL, formatDate, formatDuration } from '../lib/format';
import { displayChar } from '../lib/keyboard';
import { round1 } from '../lib/metrics';
import { useApp } from '../state/AppStore';
import { navigate, practiceHref } from '../state/router';
import type { Attempt } from '../types';

export function ResultsPage({ id }: { id?: string }) {
  const { attempts, ready } = useApp();
  const attempt = attempts.find((a) => a.id === id);
  if (!ready) return null;
  if (!attempt)
    return (
      <Card className="p-6">
        <EmptyState
          icon={Target}
          title="Result not found"
          body="This attempt may have been deleted. Completed tests are listed in your history."
          action={
            <Button variant="primary" icon={Keyboard} onClick={() => navigate('practice')}>
              Start a test
            </Button>
          }
        />
      </Card>
    );
  return <ResultsView attempt={attempt} attempts={attempts} />;
}

export function ResultsView({ attempt, attempts, embedded }: { attempt: Attempt; attempts: Attempt[]; embedded?: boolean }) {
  const m = attempt.metrics;
  const prevBest = useMemo(() => previousBest(attempts, attempt), [attempts, attempt]);
  const isPb = prevBest === null ? attempts.length > 0 : m.netWpm > prevBest;
  const delta = prevBest !== null ? round1(m.netWpm - prevBest) : null;
  const retry = () =>
    navigate(practiceHref({ duration: attempt.duration, difficulty: attempt.difficulty, focusKeys: attempt.focusKeys }));

  return (
    <div>
      {!embedded && (
        <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={attempt.reason === 'completed' ? 'success' : 'default'}>
                {attempt.reason === 'completed' ? 'Passage completed' : 'Time up'}
              </Badge>
              <Badge>{attempt.focusKeys?.length ? `Drill · ${attempt.focusKeys.join(' ').toUpperCase()}` : DIFFICULTY_LABEL[attempt.difficulty]}</Badge>
              <Badge>{attempt.duration}s test</Badge>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-[28px]">Test results</h1>
            <p className="mt-1 text-sm text-muted">{formatDate(attempt.createdAt)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={BarChart3} onClick={() => navigate('analytics')}>
              Detailed analytics
            </Button>
            <Button variant="primary" icon={RotateCcw} onClick={retry}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {/* hero */}
      <Card
        className="relative overflow-hidden p-6 sm:p-8"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <div className="label">Net speed</div>
            <div className="mt-2 flex items-end gap-3">
              <span className="bg-gradient-to-b from-fg to-muted bg-clip-text text-6xl font-semibold tracking-tighter text-transparent sm:text-7xl">
                <AnimatedNumber value={m.netWpm} decimals={1} />
              </span>
              <span className="mb-2 text-lg text-muted">wpm</span>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {isPb ? (
                <motion.span
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.5, type: 'spring' }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-warning/30 bg-warning/10 px-2.5 py-1 font-medium text-warning"
                >
                  <Trophy size={14} /> {prevBest === null ? 'First result — your baseline' : 'New personal best'}
                </motion.span>
              ) : null}
              {delta !== null && (
                <span className="text-muted">
                  {delta >= 0 ? '+' : ''}
                  {delta} wpm vs previous best ({prevBest})
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <MiniStat icon={Target} label="Accuracy" value={`${m.accuracy}%`} />
            <MiniStat icon={Gauge} label="Gross WPM" value={String(m.grossWpm)} />
            <MiniStat icon={Flame} label="Best streak" value={`${m.longestStreak} keys`} />
            <MiniStat icon={Clock} label="Duration" value={formatDuration(m.elapsedMs)} />
          </div>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Gross WPM" value={m.grossWpm} decimals={1} icon={Zap} delay={0.05} />
        <StatCard label="Net WPM" value={m.netWpm} decimals={1} icon={Gauge} tone="accent" delay={0.1} />
        <StatCard label="Accuracy" value={m.accuracy} decimals={1} suffix="%" icon={Target} delay={0.15} />
        <StatCard label="Longest streak" value={m.longestStreak} icon={Flame} delay={0.2} hint="consecutive correct keys" />
        <StatCard label="Correct keystrokes" value={m.correctKeystrokes} icon={CheckCircle2} tone="success" delay={0.25} />
        <StatCard label="Incorrect keystrokes" value={m.incorrectKeystrokes} icon={XCircle} tone="error" delay={0.3} />
        <StatCard label="Total evaluated" value={m.totalKeystrokes} icon={Keyboard} delay={0.35} hint={`${m.backspaces} corrections`} />
        <StatCard label="Test duration" display={formatDuration(m.elapsedMs)} icon={Clock} delay={0.4} hint={`of ${attempt.duration}s`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <CardHeader title="Performance over time" subtitle="Cumulative net and raw WPM per second" icon={BarChart3} />
          {attempt.timeline.length > 1 ? (
            <TrendChart
              data={attempt.timeline}
              x="second"
              height={240}
              xFormat={(v) => `${v}s`}
              labelFormat={(l) => `Second ${String(l)}`}
              series={[
                { key: 'wpm', name: 'Net WPM', color: C.accent },
                { key: 'raw', name: 'Raw WPM', color: C.faint, dashed: true },
              ]}
            />
          ) : (
            <EmptyState compact icon={BarChart3} title="Too short to chart" body="Tests longer than a second get a timeline." />
          )}
          {attempt.timeline.some((t) => t.errors > 0) && (
            <div className="mt-2">
              <div className="label mb-1">Errors per second</div>
              <BarsChart data={attempt.timeline} x="second" height={80} series={[{ key: 'errors', name: 'Errors', color: C.error }]} />
            </div>
          )}
        </Card>

        <Card className="p-5">
          <CardHeader title="Keystroke distribution" subtitle="Correct vs incorrect" icon={Target} />
          <DonutChart
            data={[
              { name: 'Correct', value: m.correctKeystrokes, color: C.success },
              { name: 'Incorrect', value: m.incorrectKeystrokes, color: C.error },
            ]}
            center={
              <div>
                <div className="text-2xl font-semibold tabular">{m.accuracy}%</div>
                <div className="text-[11px] text-faint">accuracy</div>
              </div>
            }
          />
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <Legend color={C.success} label="Correct" value={m.correctKeystrokes} />
            <Legend color={C.error} label="Incorrect" value={m.incorrectKeystrokes} />
          </div>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <CardHeader title="Mistakes in this test" subtitle="Expected → what you typed (kept even if corrected)" icon={XCircle} />
        {attempt.confusions.length ? (
          <div className="flex flex-wrap gap-2">
            {attempt.confusions.slice(0, 16).map((c) => (
              <div key={c.expected + c.actual} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-sm">
                <span className="text-success">{displayChar(c.expected)}</span>
                <ArrowRight size={12} className="text-faint" />
                <span className="text-error">{displayChar(c.actual)}</span>
                <span className="ml-1 text-xs text-faint">×{c.count}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No mistakes. A flawless run.</p>
        )}
      </Card>

      {!embedded && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="primary" size="lg" icon={RotateCcw} onClick={retry}>
            Retry same settings
          </Button>
          <Button variant="secondary" size="lg" icon={BarChart3} onClick={() => navigate('analytics')}>
            Detailed analytics
          </Button>
        </div>
      )}
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Target; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface/60 p-3.5">
      <div className="flex items-center gap-1.5 text-[11px] text-faint">
        <Icon size={12} /> {label}
      </div>
      <div className="mt-1.5 text-lg font-semibold tabular">{value}</div>
    </div>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-line bg-surface/60 px-2.5 py-2">
      <span className="flex items-center gap-1.5 text-muted">
        <span className="size-2 rounded-full" style={{ background: color }} />
        {label}
      </span>
      <span className="tabular font-medium">{value}</span>
    </div>
  );
}
