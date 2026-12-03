import { AnimatePresence, motion } from 'framer-motion';
import { Crosshair, Keyboard, Pause, Play, RotateCcw, Shuffle, Target } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Badge, Button, Card, Segmented, cx } from '../components/ui';
import { PassageView } from '../components/typing/PassageView';
import { TypingInput, type Shortcut, type TypingInputHandle } from '../components/typing/TypingInput';
import { buildAttempt, isSavable, newId } from '../lib/attempts';
import { TypingEngine, type EngineResult, type LiveStats } from '../lib/engine/typingEngine';
import { DIFFICULTY_LABEL, formatClock } from '../lib/format';
import { passageFor } from '../lib/passages';
import { playKey } from '../lib/sound';
import { useApp } from '../state/AppStore';
import { navigate, type Route } from '../state/router';
import { DIFFICULTIES, DURATIONS, type Difficulty, type PracticeConfig, type TestDuration } from '../types';

function configFromRoute(route: Route, fallback: PracticeConfig): PracticeConfig {
  const t = Number(route.query.get('t'));
  const lvl = route.query.get('level');
  const focus = (route.query.get('focus') ?? '').replace(/[^a-z;,./'[\]-]/gi, '').toLowerCase();
  return {
    duration: (DURATIONS as readonly number[]).includes(t) ? (t as TestDuration) : fallback.duration,
    difficulty: DIFFICULTIES.includes(lvl as Difficulty) ? (lvl as Difficulty) : fallback.difficulty,
    focusKeys: focus ? [...new Set(focus.split(''))].slice(0, 6) : undefined,
  };
}

/** Live readout. Owns its own ticking so the passage never re-renders for the timer. */
const LiveStatsBar = memo(function LiveStatsBar({ engine }: { engine: TypingEngine }) {
  // Re-renders on every keystroke via the engine snapshot, and on a 200 ms tick for the clock.
  // Stats are read straight from the engine's O(1) counters during render — no effect-driven state.
  const snap = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (snap.status !== 'running') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 200);
    return () => window.clearInterval(id);
  }, [engine, snap.status]);
  const s: LiveStats = engine.getLiveStats();

  const pct = engine.durationMs ? (s.elapsedMs / engine.durationMs) * 100 : 0;
  const started = snap.status !== 'idle';
  const items = [
    { label: 'Time', value: formatClock(s.remainingMs), tone: s.remainingMs <= 5000 && started ? 'text-warning' : 'text-fg' },
    { label: 'WPM', value: started ? Math.round(s.netWpm).toString() : '—', tone: 'text-accent-soft' },
    { label: 'Accuracy', value: started && s.total ? `${Math.round(s.accuracy)}%` : '—', tone: 'text-fg' },
    { label: 'Errors', value: String(s.incorrect), tone: s.incorrect ? 'text-error' : 'text-fg' },
  ];
  return (
    <div>
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {items.map((it) => (
          <div key={it.label} className="rounded-xl border border-line bg-surface/60 px-3 py-2.5 sm:px-4 sm:py-3">
            <div className="label">{it.label}</div>
            <div className={cx('mt-1 font-mono text-lg font-medium tabular sm:text-2xl', it.tone)}>{it.value}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label="Time elapsed" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent to-accent-soft transition-[width] duration-200 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
});

export function PracticePage({ route }: { route: Route }) {
  const { prefs, saveAttempt, notify } = useApp();
  const initial = useMemo(
    () => configFromRoute(route, { duration: prefs.defaultDuration, difficulty: prefs.defaultDifficulty }),
    // route identity changes on every navigation (even to the same URL)
    [route, prefs.defaultDuration, prefs.defaultDifficulty],
  );
  const [config, setConfig] = useState<PracticeConfig>(initial);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [run, setRun] = useState(0);
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const input = useRef<TypingInputHandle>(null);

  useEffect(() => {
    setConfig(initial);
    setSeed(Math.floor(Math.random() * 1e9));
  }, [initial]);

  const passage = useMemo(() => passageFor(config, seed), [config, seed]);

  // A fresh engine per (passage, run). Typing state lives only here — never in global state.
  const engine = useMemo(
    () => new TypingEngine({ passage, durationMs: config.duration * 1000 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [passage, config.duration, run],
  );
  const snap = useSyncExternalStore(engine.subscribe, engine.getSnapshot);

  // timer: poll for timeout while running; cleaned up on engine change / unmount
  useEffect(() => {
    if (snap.status !== 'running') return;
    const id = window.setInterval(() => engine.tick(), 50);
    return () => window.clearInterval(id);
  }, [engine, snap.status]);

  // auto-pause when the tab is hidden so the clock stays honest
  useEffect(() => {
    const onVis = () => document.hidden && engine.pause();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [engine]);

  // finish → build + save attempt exactly once → results
  const configRef = useRef(config);
  configRef.current = config;
  const soundRef = useRef(prefs.soundEffects);
  soundRef.current = prefs.soundEffects;
  useEffect(() => {
    const attemptId = newId();
    let submitted = false;
    const off = engine.onFinish(async (result: EngineResult) => {
      if (submitted) return;
      submitted = true;
      if (soundRef.current) playKey('done');
      if (!isSavable(result)) {
        notify('No keystrokes recorded — nothing was saved.');
        return;
      }
      setSaving(true);
      const attempt = buildAttempt(attemptId, result, configRef.current);
      const ok = await saveAttempt(attempt);
      setSaving(false);
      if (ok) navigate(`results/${attemptId}`);
      else setSaveFailed(true);
    });
    setSaveFailed(false);
    return () => {
      off(); // timers are cleared by their own effects; nothing can submit after unmount
    };
  }, [engine, saveAttempt, notify]);

  // keep focus on the input
  useEffect(() => {
    const t = window.setTimeout(() => input.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [engine]);

  // if focus is lost, the first printable key re-focuses the input
  useEffect(() => {
    if (focused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [role="radiogroup"], button, a')) return;
      if (e.key.length === 1 || e.key === 'Tab') input.current?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [focused]);

  const restart = useCallback(() => {
    setRun((r) => r + 1);
  }, []);
  const newPassage = useCallback(() => {
    setSeed(Math.floor(Math.random() * 1e9));
  }, []);
  const togglePause = useCallback(() => {
    if (engine.getStatus() === 'running') engine.pause();
    else if (engine.getStatus() === 'paused') {
      engine.resume();
      input.current?.focus();
    }
  }, [engine]);

  const onShortcut = useCallback(
    (s: Shortcut) => {
      if (s === 'restart') restart();
      else if (s === 'new') newPassage();
      else togglePause();
    },
    [restart, newPassage, togglePause],
  );

  const onKeystroke = useCallback((ok: boolean) => {
    if (soundRef.current) playKey(ok ? 'ok' : 'error');
  }, []);

  const locked = snap.status === 'running' || snap.status === 'paused';
  const update = (patch: Partial<PracticeConfig>) => {
    setConfig((c) => ({ ...c, ...patch }));
    setSeed(Math.floor(Math.random() * 1e9));
  };

  return (
    <div className="mx-auto max-w-[1040px]">
      {/* Toolbar — fades while typing to stay distraction-free */}
      <motion.div
        animate={{ opacity: snap.status === 'running' ? 0.25 : 1 }}
        transition={{ duration: 0.25 }}
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Test duration"
            value={config.duration}
            disabled={locked}
            onChange={(d) => update({ duration: d })}
            options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))}
          />
          {config.focusKeys?.length ? (
            <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent-soft">
              <Crosshair size={14} />
              Focus drill: <span className="font-mono uppercase tracking-wider">{config.focusKeys.join(' ')}</span>
              <button
                type="button"
                className="ml-1 text-faint underline-offset-2 hover:text-fg hover:underline disabled:opacity-40"
                disabled={locked}
                onClick={() => update({ focusKeys: undefined })}
              >
                exit
              </button>
            </div>
          ) : (
            <Segmented
              label="Difficulty"
              value={config.difficulty}
              disabled={locked}
              onChange={(d) => update({ difficulty: d })}
              options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))}
            />
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            icon={snap.status === 'paused' ? Play : Pause}
            disabled={!locked}
            onClick={togglePause}
          >
            {snap.status === 'paused' ? 'Resume' : 'Pause'}
          </Button>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={restart} aria-label="Restart test">
            Restart
          </Button>
          <Button size="sm" variant="secondary" icon={Shuffle} onClick={newPassage} aria-label="New passage">
            New
          </Button>
        </div>
      </motion.div>

      <LiveStatsBar engine={engine} />

      <Card
        className={cx(
          'relative mt-5 cursor-text p-5 sm:p-8 lg:p-10',
          snap.status === 'running' && 'ts-running',
          focused && snap.status !== 'paused' && 'border-line-strong',
        )}
        onClick={() => input.current?.focus()}
      >
        <TypingInput
          ref={input}
          engine={engine}
          disabled={snap.status === 'finished'}
          onShortcut={onShortcut}
          onKeystroke={onKeystroke}
          onFocusChange={setFocused}
        />
        <PassageView passage={passage} typed={snap.typed} dimmed={(!focused && snap.status !== 'finished') || snap.status === 'paused'} />

        <AnimatePresence>
          {snap.status === 'paused' ? (
            <motion.div
              key="paused"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 grid place-items-center"
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <Badge tone="accent">
                  <Pause size={11} /> Paused
                </Badge>
                <p className="text-sm text-muted">
                  Press <span className="kbd">Esc</span> or any key to resume
                </p>
              </div>
            </motion.div>
          ) : !focused && snap.status !== 'finished' ? (
            <motion.div
              key="focus"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 grid place-items-center"
            >
              <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-card/90 px-4 py-2.5 text-sm text-muted shadow-xl">
                <Target size={15} className="text-accent-soft" />
                <span className="hidden sm:inline">Click here or press any key to focus</span>
                <span className="sm:hidden">Tap to start typing</span>
              </div>
            </motion.div>
          ) : null}
          {(snap.status === 'finished' || saving) && (
            <motion.div
              key="done"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 grid place-items-center rounded-2xl bg-card/80 backdrop-blur-sm"
            >
              {saveFailed ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <p className="text-sm text-error">This result could not be saved.</p>
                  <Button size="sm" icon={RotateCcw} onClick={restart}>
                    Try again
                  </Button>
                </div>
              ) : (
                <div className="text-sm text-muted">
                  {snap.reason === 'completed' ? 'Passage complete.' : 'Time!'} Calculating results…
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* hints */}
      <div className="mt-6 hidden flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-faint sm:flex">
        <span className="flex items-center gap-1.5">
          <span className="kbd">tab</span> restart
        </span>
        <span className="flex items-center gap-1.5">
          <span className="kbd">shift</span>+<span className="kbd">enter</span> new passage
        </span>
        <span className="flex items-center gap-1.5">
          <span className="kbd">esc</span> pause / resume
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <span className="kbd">{navigator.platform.includes('Mac') ? '⌥' : 'ctrl'}</span>+<span className="kbd">⌫</span> delete word
        </span>
      </div>

      {snap.status === 'idle' && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-faint">
          <Keyboard size={13} /> The timer starts on your first keystroke · {config.focusKeys?.length ? 'Focus drill' : DIFFICULTY_LABEL[config.difficulty]} ·{' '}
          {config.duration}s
        </motion.p>
      )}
    </div>
  );
}
