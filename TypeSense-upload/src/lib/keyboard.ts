// Physical QWERTY (US ANSI) layout and character → key mapping.

export interface KeyDef {
  id: string;
  label: string;
  shift?: string;
  /** width in key units (1 = standard key) */
  w?: number;
  /** modifier / non-typing keys are rendered but never carry data */
  inert?: boolean;
}

export const KEYBOARD_ROWS: KeyDef[][] = [
  [
    { id: '`', label: '`', shift: '~' },
    { id: '1', label: '1', shift: '!' },
    { id: '2', label: '2', shift: '@' },
    { id: '3', label: '3', shift: '#' },
    { id: '4', label: '4', shift: '$' },
    { id: '5', label: '5', shift: '%' },
    { id: '6', label: '6', shift: '^' },
    { id: '7', label: '7', shift: '&' },
    { id: '8', label: '8', shift: '*' },
    { id: '9', label: '9', shift: '(' },
    { id: '0', label: '0', shift: ')' },
    { id: '-', label: '-', shift: '_' },
    { id: '=', label: '=', shift: '+' },
    { id: 'backspace', label: 'delete', w: 2, inert: true },
  ],
  [
    { id: 'tab', label: 'tab', w: 1.5, inert: true },
    ...'qwertyuiop'.split('').map((c) => ({ id: c, label: c })),
    { id: '[', label: '[', shift: '{' },
    { id: ']', label: ']', shift: '}' },
    { id: '\\', label: '\\', shift: '|', w: 1.5 },
  ],
  [
    { id: 'caps', label: 'caps', w: 1.75, inert: true },
    ...'asdfghjkl'.split('').map((c) => ({ id: c, label: c })),
    { id: ';', label: ';', shift: ':' },
    { id: "'", label: "'", shift: '"' },
    { id: 'enter', label: 'return', w: 2.25, inert: true },
  ],
  [
    { id: 'lshift', label: 'shift', w: 2.25, inert: true },
    ...'zxcvbnm'.split('').map((c) => ({ id: c, label: c })),
    { id: ',', label: ',', shift: '<' },
    { id: '.', label: '.', shift: '>' },
    { id: '/', label: '/', shift: '?' },
    { id: 'rshift', label: 'shift', w: 2.75, inert: true },
  ],
  [{ id: ' ', label: 'space', w: 6.25 }],
];

const SHIFT_TO_BASE: Record<string, string> = {};
for (const row of KEYBOARD_ROWS) for (const k of row) if (k.shift) SHIFT_TO_BASE[k.shift] = k.id;

/** Map a typed/expected character to the physical key that produces it. */
export function charToKey(ch: string): string | null {
  if (ch === ' ') return ' ';
  if (/^[a-z]$/.test(ch)) return ch;
  if (/^[A-Z]$/.test(ch)) return ch.toLowerCase();
  if (/^[0-9]$/.test(ch)) return ch;
  if (SHIFT_TO_BASE[ch]) return SHIFT_TO_BASE[ch];
  for (const row of KEYBOARD_ROWS) for (const k of row) if (!k.inert && k.id === ch) return k.id;
  return null;
}

/** Visible rendering of a character (space, etc.) for analytics labels. */
export function displayChar(ch: string): string {
  if (ch === ' ') return '␣';
  if (ch === '\n') return '↵';
  return ch;
}
