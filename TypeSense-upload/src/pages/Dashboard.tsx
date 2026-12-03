import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Clock,
  Crosshair,
  Gauge,
  Keyboard,
  ListChecks,
  Rocket,
  Target,
  Timer,
  Trophy,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useMemo } from 'react';
import { BarsChart, C, TrendChart } from '../components/charts';
import { RecommendationsCard } from '../components/Recommendations';
import { Badge, Button, Card, CardHeader, EmptyState, StatCard } from '../components/ui';
import { dailyActivity, summarize, trend, weakestKeys } from '../lib/analytics';
import { DIFFICULTY_LABEL, formatDuration, greeting, relativeDate } from '../lib/format';
import { useApp } from '../state/AppStore';
import { navigate, practiceHref } from '../state/router';

export function DashboardPage() {
  const { attempts, prefs, ready } = useApp();
  const s = useMemo(() => summarize(attempts), [attempts]);
  const points = useMemo(() => trend(attempts, 20), [attempts]);
  const week = useMemo(() => dailyActivity(attempts, 7), [attempts]);
  const weak = useMemo(() => weakestKeys(attempts, 15, 3), [attempts]);
  const empty = ready && attempts.length === 0;
  const name = prefs.displayName.trim();
  const last = attempts[0];
  const weekTests = week.reduce((n, d) => n + d.tests, 0);
  const accMin = points.length ? Math.max(0, Math.floor(Math.min(...points.map((p) => p.accuracy)) / 5) * 5 - 5) : 0;

  const start = () => navigate(practiceHref({ duration: prefs.defaultDuration, difficulty: prefs.defaultDifficulty }));

  return (
    <div>
      {/* Welcome */}
      <Card className="relative mb-6 overflow-hidden p-6 sm:p-8" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_220px_at_85%_0%,color-mix(in_srgb,var(--ts-accent)_22%,transparent),transparent)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(var(--ts-grid)_1px,transparent_1px),linear-gradient(90deg,var(--ts-grid)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted">
              {greeting()}
              {name ? `, ${name}` : ''}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {empty ? 'Welcome to TypeSense' : last ? 'Ready for another round?' : 'Loading…'}
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
              {empty
                ? 'Take a one-minute test to set your baseline. Every statistic here comes from your own results.'
                : `Your last test: ${last?.metrics.netWpm} WPM at ${last?.metrics.accuracy}% accuracy, ${last ? relativeDate(last.createdAt) : ''}. ${
                    weekTests ? `${weekTests} test${weekTests === 1 ? '' : 's'} this week.` : 'No tests yet this week.'
                  }`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="lg" icon={Keyboard} onClick={start}>
              Start practice
            </Button>
            {!empty && (
              <Button variant="secondary" size="lg" icon={TrendingUp} onClick={() => navigate('analytics')}>
                Analytics
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard label="Tests completed" value={s.tests} icon={ListChecks} delay={0} display={empty ? '0' : undefined} />
        <StatCard label="Average WPM" value={s.avgWpm} decimals={1} icon={Gauge} tone="accent" delay={0.05} display={empty ? '—' : undefined} />
        <StatCard label="Avg accuracy" value={s.avgAccuracy} decimals={1} suffix="%" icon={Target} delay={0.1} display={empty ? '—' : undefined} />
        <StatCard label="Personal best" value={s.bestWpm} decimals={1} icon={Trophy} delay={0.15} display={empty ? '—' : undefined} hint={empty ? undefined : 'net WPM'} />
        <div className="col-span-2 h-full lg:col-span-1">
          <StatCard label="Typing time" display={empty ? '0s' : formatDuration(s.totalMs)} icon={Clock} delay={0.2} />
        </div>
      </div>

      {empty ? (
        <Card className="mt-4 p-6">
          <EmptyState
            icon={Rocket}
            title="No results yet"
            body="Charts, trends, a weekly activity view and personalised recommendations appear here after your first completed test."
            action={
              <Button variant="primary" icon={Keyboard} onClick={start}>
                Take your first test
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <CardHeader
                title="WPM progress"
                subtitle={`Last ${points.length} test${points.length === 1 ? '' : 's'}`}
                icon={TrendingUp}
                right={<Badge tone="accent">best {s.bestWpm}</Badge>}
              />
              <TrendChart
                data={points}
                x="n"
                xFormat={(v) => `#${v}`}
                labelFormat={(l) => `Test #${String(l)}`}
                series={[
                  { key: 'wpm', name: 'Net WPM', color: C.accent },
                  { key: 'raw', name: 'Gross WPM', color: C.faint, dashed: true },
                ]}
              />
            </Card>
            <Card className="p-5">
              <CardHeader title="Accuracy trend" subtitle="Per test" icon={Target} />
              <TrendChart
                data={points}
                x="n"
                xFormat={(v) => `#${v}`}
                labelFormat={(l) => `Test #${String(l)}`}
                yDomain={[accMin, 100]}
                series={[{ key: 'accuracy', name: 'Accuracy', color: C.success, unit: '%' }]}
              />
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="p-5">
              <CardHeader title="Weekly activity" subtitle="Tests per day, last 7 days" icon={CalendarDays} right={<Badge>{weekTests} tests</Badge>} />
              <BarsChart
                data={week}
                x="label"
                height={180}
                series={[{ key: 'tests', name: 'Tests', color: C.accent }]}
                colorFor={(d) => (d.tests ? C.accent : C.grid)}
              />
            </Card>

            <Card className="p-5">
              <CardHeader
                title="Recent attempts"
                icon={Activity}
                right={
                  <button type="button" onClick={() => navigate('history')} className="text-xs text-faint hover:text-fg">
                    View all
                  </button>
                }
              />
              <ul className="flex flex-col">
                {attempts.slice(0, 5).map((a, i) => (
                  <motion.li key={a.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                    <a
                      href={`#/results/${a.id}`}
                      className="-mx-2 flex items-center justify-between rounded-lg px-2 py-2.5 transition-colors hover:bg-surface"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium tabular">
                          {a.metrics.netWpm} <span className="text-xs font-normal text-faint">wpm</span>
                        </div>
                        <div className="truncate text-xs text-faint">
                          {a.focusKeys?.length ? 'Focus drill' : DIFFICULTY_LABEL[a.difficulty]} · {a.duration}s · {relativeDate(a.createdAt)}
                        </div>
                      </div>
                      <span
                        className={
                          a.metrics.accuracy >= 95 ? 'text-sm text-success tabular' : a.metrics.accuracy >= 90 ? 'text-sm text-fg tabular' : 'text-sm text-error tabular'
                        }
                      >
                        {a.metrics.accuracy}%
                      </span>
                    </a>
                  </motion.li>
                ))}
              </ul>
            </Card>

            <RecommendationsCard attempts={attempts} limit={2} compact />
          </div>
        </>
      )}

      {/* Quick actions */}
      <div className="mt-6">
        <div className="label mb-3">Quick practice</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction icon={Zap} title="30s sprint" body="Short burst for speed" onClick={() => navigate(practiceHref({ duration: 30, difficulty: prefs.defaultDifficulty }))} />
          <QuickAction icon={Timer} title="1 minute standard" body="The classic benchmark" onClick={() => navigate(practiceHref({ duration: 60, difficulty: 'intermediate' }))} />
          <QuickAction icon={Rocket} title="Advanced 2 min" body="Numbers, symbols, endurance" onClick={() => navigate(practiceHref({ duration: 120, difficulty: 'advanced' }))} />
          <QuickAction
            icon={Crosshair}
            title={weak.length ? `Drill ${weak.map((k) => k.key.toUpperCase()).join(' ')}` : 'Weak-key drill'}
            body={weak.length ? 'Targets your most-missed keys' : 'Unlocks after enough data'}
            disabled={!weak.length}
            onClick={() => navigate(practiceHref({ duration: 60, difficulty: prefs.defaultDifficulty, focusKeys: weak.map((k) => k.key) }))}
          />
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  title,
  body,
  onClick,
  disabled,
}: {
  icon: typeof Zap;
  title: string;
  body: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className="card group flex items-center gap-3 p-4 text-left transition-colors hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-accent-soft">
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-faint">{body}</span>
      </span>
      <ArrowRight size={15} className="text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
    </motion.button>
  );
}
