import { AnimatePresence, animate, motion, type HTMLMotionProps } from 'framer-motion';
import { X, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useApp } from '../state/AppStore';

export function cx(...xs: (string | false | null | undefined)[]): string {
  return xs.filter(Boolean).join(' ');
}

// ── reduced motion ──────────────────────────────────────────────
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
function subscribeMq(cb: () => void) {
  mq?.addEventListener('change', cb);
  return () => mq?.removeEventListener('change', cb);
}
/** True when the user (settings) or OS asks for reduced motion. */
export function useReduceMotion(): boolean {
  const { prefs } = useApp();
  const system = useSyncExternalStore(
    subscribeMq,
    () => !!mq?.matches,
    () => false,
  );
  return prefs.motion === 'reduced' || (prefs.motion === 'system' && system);
}

// ── Card ────────────────────────────────────────────────────────
export function Card({
  className,
  children,
  interactive,
  ...rest
}: HTMLMotionProps<'div'> & { interactive?: boolean }) {
  return (
    <motion.div
      className={cx('card', interactive && 'transition-colors hover:border-line-strong', className)}
      whileHover={interactive ? { y: -2 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function CardHeader({
  title,
  subtitle,
  icon: Icon,
  right,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-surface text-muted">
            <Icon size={14} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold tracking-tight">{title}</h3>
          {subtitle && <p className="truncate text-xs text-faint">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

// ── Button ──────────────────────────────────────────────────────
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white shadow-[0_0_0_1px_rgba(255,255,255,0.1)_inset,0_8px_24px_-8px_var(--ts-accent-glow)] hover:brightness-110',
  secondary: 'border border-line bg-card text-fg hover:border-line-strong hover:bg-card-hover',
  ghost: 'text-muted hover:bg-card hover:text-fg',
  danger: 'border border-error/30 bg-error/10 text-error hover:bg-error/15',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className,
  children,
  ...rest
}: HTMLMotionProps<'button'> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; icon?: LucideIcon }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background,border,color,filter] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-12 px-6 text-sm',
        buttonStyles[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {children as ReactNode}
    </motion.button>
  );
}

// ── Segmented control ───────────────────────────────────────────
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  disabled,
  size = 'md',
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('inline-flex rounded-xl border border-line bg-surface p-1', disabled && 'opacity-50')}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              e.preventDefault();
              const i = options.findIndex((x) => x.value === value);
              const next = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length];
              onChange(next.value);
            }}
            className={cx(
              'relative rounded-lg font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-xs sm:text-sm',
              active ? 'text-fg' : 'text-faint hover:text-muted',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg border border-line-strong bg-card shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── AnimatedNumber ──────────────────────────────────────────────
/** Counts up to `value` by writing to the DOM directly (no re-render per frame). */
export function AnimatedNumber({
  value,
  decimals = 0,
  suffix = '',
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  const reduce = useReduceMotion();
  const fmt = (n: number) =>
    n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = fmt(value);
      prev.current = value;
      return;
    }
    const controls = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => (el.textContent = fmt(v)),
    });
    prev.current = value;
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce, decimals, suffix]);

  return (
    <span ref={ref} className={cx('tabular', className)}>
      {fmt(reduce ? value : 0)}
    </span>
  );
}

// ── StatCard ────────────────────────────────────────────────────
export function StatCard({
  label,
  value,
  decimals = 0,
  suffix,
  display,
  icon: Icon,
  hint,
  tone = 'default',
  delay = 0,
}: {
  label: string;
  value?: number;
  decimals?: number;
  suffix?: string;
  /** pre-formatted value instead of an animated number */
  display?: string;
  icon?: LucideIcon;
  hint?: ReactNode;
  tone?: 'default' | 'accent' | 'success' | 'error';
  delay?: number;
}) {
  const toneCls = { default: 'text-fg', accent: 'text-accent-soft', success: 'text-success', error: 'text-error' }[tone];
  return (
    <Card
      interactive
      className="h-full p-4 sm:p-5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {Icon && <Icon size={15} className="text-faint" />}
      </div>
      <div className={cx('mt-3 text-2xl font-semibold tracking-tight sm:text-[28px]', toneCls)}>
        {display ?? <AnimatedNumber value={value ?? 0} decimals={decimals} suffix={suffix} />}
      </div>
      {hint && <div className="mt-1.5 text-xs text-faint">{hint}</div>}
    </Card>
  );
}

// ── EmptyState ──────────────────────────────────────────────────
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cx('flex flex-col items-center justify-center text-center', compact ? 'py-8' : 'py-14')}>
      <div className="relative mb-4">
        <div className="absolute inset-0 rounded-2xl bg-accent/20 blur-xl" />
        <div className="relative grid size-12 place-items-center rounded-2xl border border-line-strong bg-surface text-accent-soft">
          <Icon size={20} />
        </div>
      </div>
      <h4 className="text-sm font-semibold">{title}</h4>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ── Badge ───────────────────────────────────────────────────────
export function Badge({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'accent' | 'success' | 'error' | 'warning' }) {
  const cls = {
    default: 'border-line bg-surface text-muted',
    accent: 'border-accent/30 bg-accent/10 text-accent-soft',
    success: 'border-success/30 bg-success/10 text-success',
    error: 'border-error/30 bg-error/10 text-error',
    warning: 'border-warning/30 bg-warning/10 text-warning',
  }[tone];
  return <span className={cx('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium', cls)}>{children}</span>;
}

// ── Modal ───────────────────────────────────────────────────────
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => panel.current?.focus(), 30);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className={cx(
              'card relative max-h-[88vh] w-full overflow-y-auto rounded-b-none p-5 outline-none sm:rounded-2xl sm:p-6',
              wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
            )}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold tracking-tight">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-fg"
              >
                <X size={16} />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  body: string;
  confirmLabel: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
              onClose();
            }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

// ── Toasts ──────────────────────────────────────────────────────
export function Toaster() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex flex-col items-end gap-2 lg:bottom-6">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            onClick={() => dismissToast(t.id)}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24 }}
            className={cx(
              'glass pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm shadow-xl',
              t.tone === 'error' ? 'border-error/30 text-error' : t.tone === 'success' ? 'border-success/25 text-fg' : 'border-line text-fg',
            )}
          >
            <span
              className={cx('size-1.5 rounded-full', t.tone === 'error' ? 'bg-error' : t.tone === 'success' ? 'bg-success' : 'bg-accent')}
            />
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}
