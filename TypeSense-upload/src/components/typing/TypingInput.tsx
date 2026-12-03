import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type KeyboardEvent } from 'react';
import type { TypingEngine } from '../../lib/engine/typingEngine';

export type Shortcut = 'restart' | 'new' | 'pause';

export interface TypingInputHandle {
  focus(): void;
}

interface Props {
  engine: TypingEngine;
  disabled?: boolean;
  onShortcut: (s: Shortcut) => void;
  onKeystroke?: (correct: boolean) => void;
  onFocusChange: (focused: boolean) => void;
}

/** Characters kept in the textarea so mobile keyboards always have something to delete. */
const SENTINEL = '  ';

/**
 * Invisible textarea that captures keyboard input.
 *
 * Desktop: printable keys and Backspace are handled in `keydown` and the default is
 * prevented, so the textarea never changes and no input event fires.
 * Mobile / IME: virtual keyboards often report `Unidentified` in keydown; those
 * keystrokes are recovered from the `input` event by diffing against a sentinel value.
 */
export const TypingInput = forwardRef<TypingInputHandle, Props>(function TypingInput(
  { engine, disabled, onShortcut, onKeystroke, onFocusChange },
  ref,
) {
  const el = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false);

  useImperativeHandle(ref, () => ({ focus: () => el.current?.focus({ preventScroll: true }) }), []);

  const reset = () => {
    const t = el.current;
    if (!t) return;
    t.value = SENTINEL;
    t.setSelectionRange(SENTINEL.length, SENTINEL.length);
  };

  const typeChar = useCallback(
    (ch: string) => {
      const before = engine.getSnapshot().typed.length;
      const expected = engine.passage[before];
      if (engine.type(ch)) onKeystroke?.(ch === expected);
    },
    [engine, onKeystroke],
  );

  useEffect(reset, [engine]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || composing.current) return;
    const k = e.key;
    if (k === 'Tab') {
      e.preventDefault();
      onShortcut('restart');
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      onShortcut('pause');
      return;
    }
    if (k === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) onShortcut('new');
      return;
    }
    if (disabled) return;
    if (k === 'Backspace') {
      e.preventDefault();
      if (e.ctrlKey || e.altKey || e.metaKey) engine.backspaceWord();
      else engine.backspace();
      return;
    }
    const altGr = e.ctrlKey && e.altKey; // AltGr on Windows layouts produces real characters
    if ((e.ctrlKey || e.metaKey) && !altGr) {
      // block paste / cut shortcuts, allow everything else (e.g. reload, devtools)
      if (k.toLowerCase() === 'v' || k.toLowerCase() === 'x') e.preventDefault();
      return;
    }
    if (k.length === 1) {
      e.preventDefault();
      typeChar(k);
    }
  };

  /** Fallback path for virtual keyboards and IME. */
  const consumeValue = () => {
    const t = el.current;
    if (!t || disabled) return reset();
    const v = t.value;
    if (v.length < SENTINEL.length) {
      for (let i = v.length; i < SENTINEL.length; i++) engine.backspace();
    } else if (v.startsWith(SENTINEL)) {
      for (const ch of v.slice(SENTINEL.length).replace(/\n/g, '')) typeChar(ch);
    }
    reset();
  };

  return (
    <textarea
      ref={el}
      aria-label="Typing input. Start typing the passage shown."
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      inputMode="text"
      enterKeyHint="done"
      defaultValue={SENTINEL}
      className="absolute left-0 top-0 h-px w-px resize-none overflow-hidden border-0 p-0 opacity-0"
      onKeyDown={onKeyDown}
      onInput={() => {
        if (!composing.current) consumeValue();
      }}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={() => {
        composing.current = false;
        consumeValue();
      }}
      onPaste={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
    />
  );
});
