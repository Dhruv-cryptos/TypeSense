import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, ChevronRight, History as HistoryIcon, Keyboard, Search, SearchX, Trash2 } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Badge, Button, Card, ConfirmModal, EmptyState, Modal, PageHeader, Segmented, cx } from '../components/ui';
import { DIFFICULTY_LABEL, formatDate, formatDuration } from '../lib/format';
import { useApp } from '../state/AppStore';
import { navigate } from '../state/router';
import type { Attempt, Difficulty } from '../types';
import { ResultsView } from './Results';

type SortKey = 'date' | 'wpm' | 'accuracy';
type Filter = 'all' | Difficulty;

export function HistoryPage() {
  const { attempts, ready, deleteAttempt, clearHistory } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [open, setOpen] = useState<Attempt | null>(null);
  const [toDelete, setToDelete] = useState<Attempt | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = attempts.filter((a) => {
      if (filter !== 'all' && a.difficulty !== filter) return false;
      if (!q) return true;
      const hay = [
        formatDate(a.createdAt),
        new Date(a.createdAt).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
        a.difficulty,
        `${a.duration}s`,
        String(a.metrics.netWpm),
        a.focusKeys?.length ? `drill ${a.focusKeys.join(' ')}` : '',
        a.passageExcerpt.slice(0, 160),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    const val = (a: Attempt) => (sort.key === 'wpm' ? a.metrics.netWpm : sort.key === 'accuracy' ? a.metrics.accuracy : Date.parse(a.createdAt));
    return list.sort((a, b) => (sort.dir === 'desc' ? val(b) - val(a) : val(a) - val(b)));
  }, [attempts, query, filter, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }));

  if (!ready) return null;

  return (
    <>
      <PageHeader
        title="History"
        subtitle={attempts.length ? `${attempts.length} completed test${attempts.length === 1 ? '' : 's'}` : 'Every completed test is saved here'}
        right={
          attempts.length > 0 && (
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmClear(true)}>
              Clear history
            </Button>
          )
        }
      />

      {!attempts.length ? (
        <Card className="p-6">
          <EmptyState
            icon={HistoryIcon}
            title="No attempts yet"
            body="Your completed tests will appear here with speed, accuracy and error details."
            action={
              <Button variant="primary" icon={Keyboard} onClick={() => navigate('practice')}>
                Start a test
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* toolbar */}
          <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
            <label className="relative flex-1 md:max-w-xs">
              <span className="sr-only">Search history</span>
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search date, level, WPM, text…"
                className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-fg placeholder:text-faint focus:border-accent/50 focus:outline-none"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                size="sm"
                label="Filter by difficulty"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'beginner', label: 'Beginner' },
                  { value: 'intermediate', label: 'Intermediate' },
                  { value: 'advanced', label: 'Advanced' },
                ]}
              />
              <div className="flex items-center gap-1 text-xs md:hidden">
                <span className="text-faint">Sort:</span>
                {(['date', 'wpm', 'accuracy'] as SortKey[]).map((k) => (
                  <SortButton key={k} k={k} sort={sort} onClick={() => toggleSort(k)} />
                ))}
              </div>
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState compact icon={SearchX} title="No matching attempts" body="Try a different search or filter." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="hidden text-left md:table-header-group">
                  <tr className="border-b border-line text-xs text-faint">
                    <Th>
                      <SortButton k="date" sort={sort} onClick={() => toggleSort('date')} />
                    </Th>
                    <Th>
                      <SortButton k="wpm" sort={sort} onClick={() => toggleSort('wpm')} />
                    </Th>
                    <Th>
                      <SortButton k="accuracy" sort={sort} onClick={() => toggleSort('accuracy')} />
                    </Th>
                    <Th>Duration</Th>
                    <Th>Difficulty</Th>
                    <Th>Errors</Th>
                    <Th className="w-24 text-right">
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {rows.map((a) => (
                      <motion.tr
                        key={a.id}
                        layout="position"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, x: -12 }}
                        onClick={() => setOpen(a)}
                        className="group cursor-pointer border-b border-line last:border-0 hover:bg-surface/70"
                      >
                        {/* mobile: stacked cell */}
                        <td className="px-4 py-3 md:hidden" colSpan={6}>
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium tabular">
                                {a.metrics.netWpm} wpm · <span className={accColor(a.metrics.accuracy)}>{a.metrics.accuracy}%</span>
                              </div>
                              <div className="mt-0.5 text-xs text-faint">
                                {formatDate(a.createdAt)} · {a.duration}s · {DIFFICULTY_LABEL[a.difficulty]} · {a.metrics.incorrectKeystrokes} errors
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 text-muted md:table-cell">{formatDate(a.createdAt)}</td>
                        <td className="hidden px-4 py-3 font-medium tabular md:table-cell">{a.metrics.netWpm}</td>
                        <td className={cx('hidden px-4 py-3 tabular md:table-cell', accColor(a.metrics.accuracy))}>{a.metrics.accuracy}%</td>
                        <td className="hidden px-4 py-3 text-muted tabular md:table-cell">{formatDuration(a.metrics.elapsedMs)}</td>
                        <td className="hidden px-4 py-3 md:table-cell">
                          {a.focusKeys?.length ? <Badge tone="accent">Drill {a.focusKeys.join('').toUpperCase()}</Badge> : <Badge>{DIFFICULTY_LABEL[a.difficulty]}</Badge>}
                        </td>
                        <td className="hidden px-4 py-3 tabular text-muted md:table-cell">{a.metrics.incorrectKeystrokes}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              aria-label="Delete attempt"
                              onClick={(e) => {
                                e.stopPropagation();
                                setToDelete(a);
                              }}
                              className="grid size-8 place-items-center rounded-lg text-faint opacity-100 transition hover:bg-error/10 hover:text-error md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
                            >
                              <Trash2 size={15} />
                            </button>
                            <ChevronRight size={16} className="text-faint" />
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title="Attempt details" wide>
        {open && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted">
              <Badge>{formatDate(open.createdAt)}</Badge>
              <Badge>{DIFFICULTY_LABEL[open.difficulty]}</Badge>
              <Badge>{open.duration}s</Badge>
              <Badge tone={open.reason === 'completed' ? 'success' : 'default'}>{open.reason === 'completed' ? 'Completed passage' : 'Timed out'}</Badge>
            </div>
            <ResultsView attempt={open} attempts={attempts} embedded />
            {open.passageExcerpt && (
              <div className="mt-4 rounded-xl border border-line bg-surface/60 p-4">
                <div className="label mb-2">Text reached</div>
                <p className="font-mono text-xs leading-relaxed text-muted">{open.passageExcerpt}</p>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={() => {
                  setToDelete(open);
                }}
              >
                Delete
              </Button>
              <Button variant="primary" size="sm" onClick={() => navigate(`results/${open.id}`)}>
                Open full results
              </Button>
            </div>
          </>
        )}
      </Modal>

      <ConfirmModal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this attempt?"
        body={toDelete ? `${toDelete.metrics.netWpm} WPM on ${formatDate(toDelete.createdAt)}. This can't be undone.` : ''}
        confirmLabel="Delete attempt"
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteAttempt(toDelete.id);
          if (open?.id === toDelete.id) setOpen(null);
        }}
      />
      <ConfirmModal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all history?"
        body={`This permanently deletes all ${attempts.length} saved attempts and resets your analytics. Settings are kept.`}
        confirmLabel="Clear history"
        onConfirm={clearHistory}
      />
    </>
  );
}

function accColor(acc: number) {
  return acc >= 95 ? 'text-success' : acc >= 90 ? 'text-fg' : 'text-error';
}

function Th({ children, className }: { children: ReactNode; className?: string }) {
  return <th className={cx('px-4 py-3 font-medium', className)}>{children}</th>;
}

function SortButton({ k, sort, onClick }: { k: SortKey; sort: { key: SortKey; dir: 'asc' | 'desc' }; onClick: () => void }) {
  const active = sort.key === k;
  const label = k === 'date' ? 'Date' : k === 'wpm' ? 'WPM' : 'Accuracy';
  const Icon = sort.dir === 'desc' ? ArrowDown : ArrowUp;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={`Sort by ${label}`}
      className={cx('inline-flex items-center gap-1 rounded-md px-1 py-0.5 hover:text-fg', active ? 'text-fg' : 'text-faint')}
    >
      {label}
      {active && <Icon size={12} />}
    </button>
  );
}
