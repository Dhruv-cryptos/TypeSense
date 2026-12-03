# TypeSense

**Type smarter. Improve faster.**

TypeSense is a typing practice and performance analytics app. It gives you live feedback while you type, works out accurate speed and accuracy figures, tracks which characters you miss, shows your weak spots on a QWERTY heatmap, and suggests what to practise next based on your saved results.

It works fully offline in LocalStorage with no setup. Optionally, sign in to sync results across devices: **Clerk** handles login and **Supabase** is the database.

## Quick start

Requirements: **Node.js 20.19+ or 22.12+** and npm.

```bash
cd typesense
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check (`tsc -b`) + production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests (Vitest): engine, metrics, storage, analytics, recommendations |
| `npm run typecheck` | TypeScript only |

`dist/` is a static site, so you can deploy it to Vercel, Netlify, GitHub Pages or any other static host. Routing is hash-based, so the host needs no rewrite rules.

## Cloud sync (Clerk login + Supabase database)

Optional. Without these keys the app runs local-only.

1. **Supabase tables.** In the Supabase dashboard, open SQL Editor → New query, paste [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates `attempts` and `preferences` with Row Level Security, so each user can only read and change their own rows.
2. **Clerk app.** Create an application at [dashboard.clerk.com](https://dashboard.clerk.com) and pick the sign-in methods you want (email, Google, GitHub and so on).
3. **Connect Clerk to Supabase.**
   - In Clerk, open the [Supabase integration setup](https://dashboard.clerk.com/setup/supabase), activate it and copy the Clerk domain it shows.
   - In Supabase, go to Authentication → Sign In / Providers → Third-Party Auth → Add provider → Clerk, and paste that domain.
4. **Env vars.** Copy `.env.example` to `.env.local` and fill in the three values:
   ```bash
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
   ```
   Only publishable keys go here. Never use the Supabase **secret** key in this app: anything in `VITE_*` ends up in the public JavaScript bundle. The app refuses to start if a secret key is put there.
5. Restart `npm run dev`, open **Settings → Cloud sync** and sign in.
6. When you deploy, set the same three variables in your host (for example Vercel → Project → Settings → Environment Variables), and add your production domain in Clerk.

**How sync works**

- LocalStorage stays the app's working copy, so typing and charts never wait on the network and the app works offline.
- **First sign-in:** every result already on the device is uploaded to the account.
- **New result:** it's saved locally first, then uploaded. If you're offline, it's uploaded on the next sync, which runs on sign-in, when the tab regains focus, when the network returns, or when you press Sync now.
- **Other devices:** each one pulls the full account history. A result deleted on one device stays deleted everywhere; stale copies are never re-uploaded.
- **Sign out:** account copies are removed from the device but stay in the cloud. Anything never uploaded is kept, so a different person signing in next never receives your data.
- **Code layout:**
  - `src/lib/storage/sync.ts` holds the sync logic and doesn't depend on any provider (tested in `sync.test.ts`).
  - `src/lib/storage/supabase.ts` handles the database access.
  - `src/auth/ClerkBridge.tsx` is the only file that knows about Clerk, so swapping login providers means replacing that one file.

## Features

- **Dashboard.** Shows a greeting, your totals, averages, personal best and total typing time. It also has WPM and accuracy trend charts, a 7-day activity chart, recent attempts, smart practice suggestions and quick actions. New users see empty states, not made-up numbers.
- **Practice.** A large monospace passage scrolls three lines at a time. Correct characters turn green, wrong ones red, untyped ones grey, and a caret marks your position. You get a live timer, WPM, accuracy and error count. Tests run for 30, 60 or 120 seconds at Beginner, Intermediate or Advanced difficulty. You can pause, resume, restart or load a new passage.
- **Results.** Shows gross and net WPM, accuracy, correct, incorrect and total keystrokes, your longest streak and the test duration. It also has a per-second performance graph, an errors-per-second chart, a correct-vs-incorrect donut, a personal-best comparison and a list of the mistakes you made.
- **Analytics.** Covers your WPM trend, accuracy trend, error frequency, most-mistyped characters, weakest keys, correct vs incorrect keystrokes, performance by difficulty, and your last N tests compared with the N before. It includes an interactive QWERTY heatmap: hover a key to see its stats, or click it to see which characters you typed instead (expected → typed) and to start a drill for that key.
- **History.** Lets you search, sort by date, WPM or accuracy, filter by difficulty, open a detail view, delete single attempts, or clear everything after a confirmation.
- **Settings.** Display name, theme (Dark, Midnight/OLED, Light), default duration and difficulty, sound effects, motion (System, Reduced, Full) and a full data reset.
- **Smart practice.** Rule-based suggestions built from your saved results. They cover weak-key drills (passages packed with words that use those keys), accuracy-first sessions, speed sprints, consistency, routine and moving up a level. Each suggestion shows the numbers behind it and starts the matching test in one click. Suggestions appear after 3 completed tests.

### Keyboard shortcuts (Practice)

| Key | Action |
| --- | --- |
| `Tab` | Restart the current passage |
| `Shift + Enter` | New passage |
| `Esc` | Pause / resume (typing also resumes) |
| `Ctrl/⌥ + Backspace` | Delete the previous word |

## How the numbers are calculated

All metrics come from the chronological record of keystrokes. Backspace never removes past mistakes.

| Metric | Formula |
| --- | --- |
| Gross WPM | printable keystrokes ÷ 5 ÷ elapsed minutes |
| Net WPM | correct keystrokes ÷ 5 ÷ elapsed minutes |
| Accuracy | correct ÷ total evaluated keystrokes × 100 |
| Longest streak | longest run of consecutive correct printable keystrokes (Backspace neither extends nor breaks a run) |

- Timing starts on the first printable keystroke. Paused time is excluded.
- A test ends when time runs out or the passage is finished. Elapsed time is capped at the test duration, and a keystroke that arrives after the deadline is rejected.
- If the duration or input is zero, every metric is 0. You never get `NaN` or `Infinity`.

## Architecture

```
supabase/schema.sql        Tables + Row Level Security (run once in Supabase)
src/
├── types/                 Domain interfaces (Attempt, TypingEvent, Preferences…)
├── lib/
│   ├── engine/            TypingEngine: framework-free, injectable clock
│   ├── metrics.ts         WPM / accuracy / streak / timeline / key stats
│   ├── attempts.ts        Builds a persisted Attempt from an engine result
│   ├── analytics.ts       Cross-attempt aggregation (trends, keys, difficulty…)
│   ├── recommendations.ts Rule-based practice recommendations
│   ├── passages.ts        Passage bank, seeded generator, focus-key drills
│   ├── keyboard.ts        QWERTY layout + char → physical key mapping
│   ├── storage/           Repository interfaces, LocalStorage, Supabase store, sync layer
│   ├── supabase/          Supabase client (database only; Clerk token attached)
│   ├── sound.ts           Web Audio click synth (no assets)
│   └── __tests__/         Vitest unit tests
├── auth/                  ClerkBridge: the only Clerk-aware file
├── state/                 AppStore (attempts + prefs + cloud state), hash router
├── components/            UI kit, charts, heatmap, layout, typing surface
└── pages/                 Dashboard, Practice, Results, Analytics, History, Settings
```

### Typing engine

`TypingEngine` is a plain TypeScript class with no React inside. It records a `CharEvent` (expected, actual, correct, time) for every printable key and a `BackspaceEvent` for every correction. Live counters update incrementally, so the live stats cost O(1) per read. It exposes `subscribe` and `getSnapshot` for React's `useSyncExternalStore`, and `finish()` is idempotent, so a result can only be submitted once. A fresh engine is created for every run, and nothing from an incomplete run is ever stored.

### Input handling

A hidden `<textarea>` captures input:

- On desktop, `keydown` handles printable keys and Backspace and cancels the default action, so the browser never edits the field.
- On mobile and with IME input, virtual keyboards often don't report usable keys. Those keystrokes are recovered from the `input` event by comparing the field against a known filler value.
- Paste, drop, cut and the context menu are blocked.

### Performance

- Typing state lives only on the Practice page, never in the global store.
- The passage is split into memoised word components, so a keystroke re-renders only the one or two words it affects.
- Line scrolling writes a CSS transform straight to the DOM.
- The live stats bar reads the engine's counters during render and has its own 200 ms clock tick.
- Animations never sit between a keystroke and the screen.

### Storage

Data is stored in versioned envelopes (`{ version, data }`) under `typesense.attempts` and `typesense.preferences`:

- Every record is validated on read, so invalid or corrupt entries are dropped and the app doesn't crash.
- Duplicate IDs are refused.
- Storage-full errors appear as a message on screen.
- History is capped at 500 attempts.
- Old schemas go through `migrateAttempts()`.

The app only talks to the async `AttemptRepository` / `PreferencesRepository` interfaces. In practice these are `SyncedAttemptRepository` and `SyncedPreferencesRepository`: a local cache plus an optional cloud store (see *Cloud sync* above).

### Accessibility and motion

- Every control is keyboard-reachable, and focus outlines are visible.
- Segmented controls are radio groups and toggles are switches.
- Modals close with Escape and return focus to where you were.
- The heatmap keys have descriptive labels.
- Reduced motion follows the OS setting by default and can be forced on or off in Settings. Both Framer Motion and CSS respect it.

## Tech stack

React 19, Vite 7, TypeScript, Tailwind CSS v4, Framer Motion, Recharts, Lucide React, LocalStorage and Vitest, plus the optional Clerk (`@clerk/react`) and Supabase (`@supabase/supabase-js`) for cloud sync.
