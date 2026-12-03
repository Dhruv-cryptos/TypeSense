import { memo, useLayoutEffect, useMemo, useRef } from 'react';

interface Token {
  text: string;
  start: number;
}

/** Split into words, each carrying its trailing space, so lines wrap at word boundaries. */
export function tokenize(passage: string): Token[] {
  const out: Token[] = [];
  const re = /\S+\s*|\s+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(passage))) out.push({ text: m[0], start: m.index });
  return out;
}

interface WordProps {
  text: string;
  /** characters the user has typed for this word (may be shorter than text) */
  typed: string;
  /** cursor position inside this word, or -1 */
  cursor: number;
}

/** Memoised: only words whose typed slice or cursor changed re-render on a keystroke. */
const Word = memo(function Word({ text, typed, cursor }: WordProps) {
  const chars = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const t = typed[i];
    const s = t === undefined ? 'u' : t === ch ? 'c' : 'x';
    chars.push(
      <span
        key={i}
        className="ts-char"
        data-s={s}
        data-cur={i === cursor ? '' : undefined}
        data-space={ch === ' ' ? '' : undefined}
      >
        {ch}
      </span>,
    );
  }
  return <span className="inline-block whitespace-pre">{chars}</span>;
});

export const LINE_HEIGHT_EM = 1.75;
const VISIBLE_LINES = 3;

/**
 * Renders the passage in a 3-line window that scrolls as the cursor advances.
 * Scrolling is applied directly to the DOM (transform) so it never triggers React work.
 */
export const PassageView = memo(function PassageView({
  passage,
  typed,
  dimmed,
}: {
  passage: string;
  typed: string;
  dimmed?: boolean;
}) {
  const tokens = useMemo(() => tokenize(passage), [passage]);
  const inner = useRef<HTMLDivElement>(null);
  const outer = useRef<HTMLDivElement>(null);
  const lastShift = useRef(-1);
  const cursor = typed.length;

  useLayoutEffect(() => {
    const el = inner.current;
    const box = outer.current;
    if (!el || !box) return;
    const cur = el.querySelector<HTMLElement>('[data-cur]');
    const lineHeight = parseFloat(getComputedStyle(box).fontSize) * LINE_HEIGHT_EM;
    const top = cur ? cur.offsetTop : 0;
    const line = Math.round(top / lineHeight);
    const shift = Math.max(0, line - 1) * lineHeight;
    if (shift !== lastShift.current) {
      lastShift.current = shift;
      el.style.transform = `translate3d(0, ${-shift}px, 0)`;
    }
  }, [cursor, passage]);

  // reset scroll when the passage changes
  useLayoutEffect(() => {
    lastShift.current = -1;
  }, [passage]);

  return (
    <div
      ref={outer}
      className="relative overflow-hidden font-mono text-[19px] tracking-[0.01em] sm:text-[23px] lg:text-[26px]"
      style={{ height: `${VISIBLE_LINES * LINE_HEIGHT_EM}em`, lineHeight: LINE_HEIGHT_EM }}
    >
      <div
        ref={inner}
        className={dimmed ? 'opacity-40 blur-[3px] transition-[filter,opacity] duration-200' : 'transition-[filter,opacity,transform] duration-200 ease-out'}
        aria-hidden="true"
      >
        {tokens.map((tok) => {
          const end = tok.start + tok.text.length;
          // only words that intersect the typed region or contain the cursor get a non-empty slice
          const typedSlice = tok.start < cursor ? typed.slice(tok.start, Math.min(end, cursor)) : '';
          const cur = cursor >= tok.start && cursor < end ? cursor - tok.start : -1;
          return <Word key={tok.start} text={tok.text} typed={typedSlice} cursor={cur} />;
        })}
      </div>
    </div>
  );
});
