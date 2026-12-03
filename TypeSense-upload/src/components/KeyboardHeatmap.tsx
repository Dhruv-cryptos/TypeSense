import { AnimatePresence, motion } from 'framer-motion';
import { memo, useMemo, useState } from 'react';
import type { KeyAggregate } from '../lib/analytics';
import { KEYBOARD_ROWS, displayChar, type KeyDef } from '../lib/keyboard';
import { cx } from './ui';

interface Props {
  stats: Map<string, KeyAggregate>;
  selected: string | null;
  onSelect: (key: string | null) => void;
}

function keyBackground(intensity: number): string {
  if (intensity <= 0) return 'var(--ts-surface)';
  // low = violet tint, high = coral
  const pct = Math.round(18 + intensity * 62);
  const hue = intensity > 0.5 ? 'var(--ts-error)' : 'var(--ts-accent)';
  return `color-mix(in srgb, ${hue} ${pct}%, var(--ts-surface))`;
}

export const KeyboardHeatmap = memo(function KeyboardHeatmap({ stats, selected, onSelect }: Props) {
  const [hover, setHover] = useState<string | null>(null);

  const maxRate = useMemo(() => {
    let m = 0;
    for (const s of stats.values()) if (s.attempts >= 3 && s.rate > m) m = s.rate;
    return m;
  }, [stats]);

  const intensity = (k: KeyDef) => {
    const s = stats.get(k.id);
    if (!s || !s.errors || !maxRate) return 0;
    return Math.min(1, s.rate / maxRate);
  };

  const hovered = hover ? stats.get(hover) : undefined;

  return (
    <div className="relative">
      <div className="overflow-x-auto pb-1">
        <div className="mx-auto flex min-w-[620px] max-w-[860px] flex-col gap-1.5" role="grid" aria-label="Keyboard error heatmap">
          {KEYBOARD_ROWS.map((row, ri) => (
            <div key={ri} role="row" className={cx('flex gap-1.5', ri === 4 && 'justify-center')}>
              {row.map((k) => {
                const s = stats.get(k.id);
                const inten = intensity(k);
                const isSel = selected === k.id;
                const label = k.id === ' ' ? 'space' : k.label;
                return (
                  <motion.button
                    key={k.id}
                    type="button"
                    role="gridcell"
                    disabled={k.inert}
                    aria-pressed={isSel}
                    aria-label={
                      k.inert
                        ? label
                        : `${label}: ${s ? `${s.errors} errors in ${s.attempts} keystrokes, ${s.rate}% error rate` : 'no data yet'}`
                    }
                    onMouseEnter={() => !k.inert && setHover(k.id)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => !k.inert && setHover(k.id)}
                    onBlur={() => setHover(null)}
                    onClick={() => !k.inert && onSelect(isSel ? null : k.id)}
                    whileHover={k.inert ? undefined : { y: -2 }}
                    whileTap={k.inert ? undefined : { y: 1 }}
                    style={{
                      flex: `${k.w ?? 1} 1 0`,
                      maxWidth: ri === 4 ? '58%' : undefined,
                      background: k.inert ? 'transparent' : keyBackground(inten),
                    }}
                    className={cx(
                      'relative flex h-11 min-w-0 flex-col items-start justify-between rounded-lg border px-1.5 py-1 text-left font-mono transition-[border-color,box-shadow]',
                      k.inert ? 'cursor-default border-line/60 text-faint/60' : 'cursor-pointer border-line hover:border-line-strong',
                      isSel && 'border-accent-soft shadow-[0_0_0_1px_var(--ts-accent-soft),0_0_18px_var(--ts-accent-glow)]',
                      inten > 0.55 ? 'text-white' : 'text-muted',
                    )}
                  >
                    <span className="text-[9px] leading-none opacity-60">{k.shift ?? ''}</span>
                    <span className={cx('leading-none', k.label.length > 1 ? 'text-[10px]' : 'text-[13px]')}>{label}</span>
                    {!k.inert && s && s.errors > 0 && (
                      <span className="absolute right-1 top-1 text-[9px] leading-none tabular opacity-80">{s.errors}</span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* legend + live hover readout (fixed height: no layout shift) */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[11px] text-faint">
          <span>Fewer errors</span>
          <div className="flex gap-0.5">
            {[0, 0.2, 0.4, 0.6, 0.8, 1].map((i) => (
              <span key={i} className="h-2.5 w-5 rounded-sm border border-line" style={{ background: keyBackground(i) }} />
            ))}
          </div>
          <span>More errors</span>
        </div>
        <div className="h-5 text-xs text-muted" aria-live="polite">
          <AnimatePresence mode="wait">
            {hover && (
              <motion.span key={hover} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <span className="font-mono text-fg">{displayChar(hover)}</span>{' '}
                {hovered
                  ? `· ${hovered.attempts} keystrokes · ${hovered.errors} errors · ${hovered.rate}% error rate`
                  : '· no data yet'}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
});
