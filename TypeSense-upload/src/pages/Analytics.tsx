import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Gauge, Keyboard, Layers, LineChart, MousePointerClick, Scale, Target, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BarsChart, C, DonutChart, TrendChart } from '../components/charts';
import { KeyboardHeatmap } from '../components/KeyboardHeatmap';
import { RecommendationsCard } from '../components/Recommendations';
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Segmented, cx } from '../components/ui';
import { byDifficulty, charStats, compareRecent, keyAggregates, mostMistyped, summarize, trend, weakestKeys } from '../lib/analytics';
import { DIFFICULTY_LABEL } from '../lib/format';
import { charToKey, displayChar } from '../lib/keyboard';
import { useApp } from '../state/AppStore';
import { navigate, practiceHref } from '../state/router';
import type { Attempt } from '../types';

type Range = 'all' | '30' | '10';

export function AnalyticsPage() {
  const { attempts, ready } = useApp();
  const [range, setRange] = useState<Range>('all');
  const scoped = useMemo<Attempt[]>(() => (range === 'all' ? attempts : attempts.slice(0, Number(range))), [attempts, range]);

  if (!ready) return null;
  if (!attempts.length)
    return (
      <>
        <PageHeader title="Analytics" subtitle="Character-level insight into how you type" />
        <Card className="p-6">
          <EmptyState
            icon={BarChart3}
            title="No data to analyse yet"
            body="Complete a test and TypeSense will chart your speed, accuracy, weakest keys and a keyboard heatmap built from your real keystrokes."
            action={
              <Button variant="primary" icon={Keyboard} onClick={() => navigate('practice')}>
                Start a test
              </Button>
            }
          />
        </Card>
      </>
    );

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle={`Based on ${scoped.length} completed test${scoped.length === 1 ? '' : 's'}`}
        right={
          <Segmented
            label="Range"
            value={range}
            onChange={setRange}
            options={[
              { value: 'all', label: 'All time' },
              { value: '30', label: 'Last 30' },
              { value: '10', label: 'Last 10' },
            ]}
          />
        }
      />
      <AnalyticsBody attempts={scoped} />
    </>
  );
}

function AnalyticsBody({ attempts }: { attempts: Attempt[] }) {
  const s = useMemo(() => summarize(attempts), [attempts]);
  const points = useMemo(() => trend(attempts), [attempts]);
  const mistyped = useMemo(() => mostMistyped(attempts, 10), [attempts]);
  const weak = useMemo(() => weakestKeys(attempts, 15, 6), [attempts]);
  const keys = useMemo(() => keyAggregates(attempts), [attempts]);
  const levels = useMemo(() => byDifficulty(attempts), [attempts]);
  const cmp = useMemo(() => compareRecent(attempts), [attempts]);
  const chars = useMemo(() => charStats(attempts), [attempts]);
  const [selected, setSelected] = useState<string | null>(null);
  const sel = selected ? keys.get(selected) : undefined;
  const accMin = Math.max(0, Math.floor(Math.min(...points.map((p) => p.accuracy)) / 5) * 5 - 5);
  const variants = useMemo(
    () => (selected ? chars.filter((c) => charToKey(c.char) === selected) : []),
    [chars, selected],
  );

  return (
    <div className="flex flex-col gap-4">
      {/* 1 + 2: trends */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <CardHeader title="WPM trend" subtitle="Net and gross speed per test" icon={LineChart} />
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
          <CardHeader title="Accuracy trend" subtitle="Percentage of correct keystrokes" icon={Target} />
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

      {/* Heatmap */}
      <Card className="p-5 sm:p-6">
        <CardHeader
          title="Keyboard heatmap"
          subtitle="Colour intensity = error rate per key across all selected tests. Click a key for details."
          icon={Keyboard}
          right={<Badge tone="accent">{keys.size} keys tracked</Badge>}
        />
        <KeyboardHeatmap stats={keys} selected={selected} onSelect={setSelected} />
        <AnimatePresence initial={false}>
          {selected && (
            <motion.div
              key="detail"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-5 grid gap-4 rounded-xl border border-line bg-surface/60 p-4 md:grid-cols-[200px_1fr]">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="grid size-12 place-items-center rounded-xl border border-line-strong bg-card font-mono text-xl">
                      {displayChar(selected)}
                    </span>
                    <div>
                      <div className="text-sm font-medium">Key {selected === ' ' ? 'space' : selected.toUpperCase()}</div>
                      <div className="text-xs text-faint">{sel ? `${sel.rate}% error rate` : 'No keystrokes yet'}</div>
                    </div>
                  </div>
                  {sel && (
                    <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg border border-line bg-card p-2">
                        <dt className="text-faint">Typed</dt>
                        <dd className="mt-0.5 text-base font-semibold tabular">{sel.attempts}</dd>
                      </div>
                      <div className="rounded-lg border border-line bg-card p-2">
                        <dt className="text-faint">Errors</dt>
                        <dd className="mt-0.5 text-base font-semibold text-error tabular">{sel.errors}</dd>
                      </div>
                    </dl>
                  )}
                  {variants.length > 1 && (
                    <div className="mt-3 text-xs text-faint">
                      {variants.map((v) => (
                        <div key={v.char} className="flex justify-between py-0.5">
                          <span className="font-mono text-muted">“{displayChar(v.char)}”</span>
                          <span className="tabular">
                            {v.errors}/{v.attempts}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <div className="label mb-2">Expected → typed instead</div>
                  {sel?.confusions.length ? (
                    <div className="flex flex-wrap gap-2">
                      {sel.confusions.slice(0, 12).map((c) => (
                        <div key={c.expected + c.actual} className="flex items-center gap-2 rounded-lg border border-line bg-card px-2.5 py-1.5 font-mono text-sm">
                          <span className="text-success">{displayChar(c.expected)}</span>
                          <ArrowRight size={12} className="text-faint" />
                          <span className="text-error">{displayChar(c.actual)}</span>
                          <span className="ml-1 text-xs text-faint">×{c.count}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">{sel ? 'No mistakes on this key. Nice.' : 'Type this key in a test to collect data.'}</p>
                  )}
                  {sel && sel.errors > 0 && /^[a-z]$/.test(selected) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-4"
                      icon={MousePointerClick}
                      onClick={() => navigate(practiceHref({ duration: 60, focusKeys: [selected] }))}
                    >
                      Drill this key
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* 3, 4, 5 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <CardHeader title="Error frequency" subtitle="Incorrect keystrokes per test" icon={TriangleAlert} />
          <BarsChart data={points} x="n" labelFormat={(l) => `Test #${String(l)}`} series={[{ key: 'errors', name: 'Errors', color: C.error }]} />
        </Card>
        <Card className="p-5">
          <CardHeader title="Most mistyped characters" subtitle="Total errors, all tests" icon={BarChart3} />
          {mistyped.length ? (
            <BarsChart
              data={mistyped.map((m) => ({ ...m, label: displayChar(m.char) }))}
              x="label"
              layout="vertical"
              height={Math.max(160, mistyped.length * 26)}
              series={[{ key: 'errors', name: 'Errors', color: C.error }]}
              colorFor={(_, i) => (i < 3 ? C.error : 'color-mix(in srgb, var(--ts-error) 55%, transparent)')}
            />
          ) : (
            <EmptyState compact icon={Target} title="No mistakes recorded" body="Every keystroke so far was correct." />
          )}
        </Card>
        <Card className="p-5">
          <CardHeader title="Weakest keys" subtitle="Highest error rate (min. 15 keystrokes)" icon={Scale} />
          {weak.length ? (
            <ul className="flex flex-col gap-2.5">
              {weak.map((k) => (
                <li key={k.key}>
                  <button type="button" onClick={() => setSelected(k.key)} className="w-full text-left">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className="kbd">{k.key === ' ' ? 'space' : k.key}</span>
                        <span className="text-faint">
                          {k.errors}/{k.attempts}
                        </span>
                      </span>
                      <span className="tabular font-medium text-error">{k.rate}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                      <motion.div
                        className="h-full rounded-full bg-error"
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (k.rate / (weak[0].rate || 1)) * 100)}%` }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact icon={Scale} title="Not enough data" body="Keys need at least 15 keystrokes with an error to rank here." />
          )}
        </Card>
      </div>

      {/* 6, 7, 8 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <CardHeader title="Correct vs incorrect" subtitle="All evaluated keystrokes" icon={Target} />
          <DonutChart
            data={[
              { name: 'Correct', value: s.totalCorrect, color: C.success },
              { name: 'Incorrect', value: s.totalIncorrect, color: C.error },
            ]}
            center={
              <div>
                <div className="text-xl font-semibold tabular">{(s.totalCorrect + s.totalIncorrect).toLocaleString()}</div>
                <div className="text-[11px] text-faint">keystrokes</div>
              </div>
            }
          />
          <div className="mt-2 flex justify-center gap-4 text-xs text-muted">
            <span>
              <span className="text-success">●</span> {s.totalCorrect.toLocaleString()} correct
            </span>
            <span>
              <span className="text-error">●</span> {s.totalIncorrect.toLocaleString()} incorrect
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader title="Performance by difficulty" subtitle="Average net WPM" icon={Layers} />
          <BarsChart
            data={levels.map((l) => ({ ...l, label: DIFFICULTY_LABEL[l.difficulty] }))}
            x="label"
            series={[{ key: 'avgWpm', name: 'Avg WPM', color: C.accent }]}
            labelFormat={(l, p) => {
              const row = p as { tests: number; avgAccuracy: number } | undefined;
              return `${String(l)} · ${row?.tests ?? 0} tests · ${row?.avgAccuracy ?? 0}% acc`;
            }}
          />
        </Card>

        <Card className="p-5">
          <CardHeader title="Historical comparison" subtitle={cmp ? `Last ${cmp.windowSize} vs previous ${cmp.windowSize} tests` : 'Recent vs earlier'} icon={Gauge} />
          {cmp ? (
            <div className="flex flex-col gap-2.5">
              <CompareRow label="Net WPM" now={cmp.recent.wpm} before={cmp.previous.wpm} />
              <CompareRow label="Accuracy" now={cmp.recent.accuracy} before={cmp.previous.accuracy} suffix="%" />
              <CompareRow label="Errors / test" now={cmp.recent.errors} before={cmp.previous.errors} lowerIsBetter />
            </div>
          ) : (
            <EmptyState compact icon={Gauge} title="Need two tests" body="Comparison appears after your second completed test." />
          )}
        </Card>
      </div>

      <RecommendationsCard attempts={attempts} limit={4} />
    </div>
  );
}

function CompareRow({
  label,
  now,
  before,
  suffix = '',
  lowerIsBetter,
}: {
  label: string;
  now: number;
  before: number;
  suffix?: string;
  lowerIsBetter?: boolean;
}) {
  const diff = Math.round((now - before) * 10) / 10;
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  const Icon = diff >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-xl border border-line bg-surface/60 p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-faint">{label}</span>
        {diff !== 0 && (
          <span className={cx('flex items-center gap-0.5 text-xs font-medium tabular', good ? 'text-success' : 'text-error')}>
            <Icon size={13} />
            {diff > 0 ? '+' : ''}
            {diff}
            {suffix}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-lg font-semibold tabular">
          {now}
          {suffix}
        </span>
        <span className="text-xs text-faint tabular">
          from {before}
          {suffix}
        </span>
      </div>
    </div>
  );
}
