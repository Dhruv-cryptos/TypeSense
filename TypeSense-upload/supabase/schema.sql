-- TypeSense — Supabase schema (database only; login is handled by Clerk)
-- Run once in: Supabase Dashboard → SQL Editor → New query → paste → Run.
--
-- Clerk session tokens are verified by Supabase (Third-Party Auth). The Clerk user id
-- (e.g. "user_2abc…") arrives as the JWT "sub" claim, so rows are keyed by that text id
-- and Row Level Security only lets a user see and change their own rows.

-- ── attempts ───────────────────────────────────────────────────
create table if not exists public.attempts (
  user_id     text        not null default (auth.jwt() ->> 'sub'),
  id          text        not null,
  created_at  timestamptz not null,
  difficulty  text        not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  net_wpm     real        not null,
  accuracy    real        not null,
  data        jsonb       not null,           -- full Attempt object (validated in the app)
  inserted_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists attempts_user_created_idx on public.attempts (user_id, created_at desc);

alter table public.attempts enable row level security;

drop policy if exists "attempts: read own"   on public.attempts;
drop policy if exists "attempts: insert own" on public.attempts;
drop policy if exists "attempts: update own" on public.attempts;
drop policy if exists "attempts: delete own" on public.attempts;

create policy "attempts: read own"   on public.attempts for select to authenticated using ((select auth.jwt() ->> 'sub') = user_id);
create policy "attempts: insert own" on public.attempts for insert to authenticated with check ((select auth.jwt() ->> 'sub') = user_id);
create policy "attempts: update own" on public.attempts for update to authenticated using ((select auth.jwt() ->> 'sub') = user_id) with check ((select auth.jwt() ->> 'sub') = user_id);
create policy "attempts: delete own" on public.attempts for delete to authenticated using ((select auth.jwt() ->> 'sub') = user_id);

-- ── preferences ────────────────────────────────────────────────
create table if not exists public.preferences (
  user_id    text        primary key default (auth.jwt() ->> 'sub'),
  data       jsonb       not null,
  updated_at timestamptz not null default now()
);

alter table public.preferences enable row level security;

drop policy if exists "preferences: read own"   on public.preferences;
drop policy if exists "preferences: insert own" on public.preferences;
drop policy if exists "preferences: update own" on public.preferences;
drop policy if exists "preferences: delete own" on public.preferences;

create policy "preferences: read own"   on public.preferences for select to authenticated using ((select auth.jwt() ->> 'sub') = user_id);
create policy "preferences: insert own" on public.preferences for insert to authenticated with check ((select auth.jwt() ->> 'sub') = user_id);
create policy "preferences: update own" on public.preferences for update to authenticated using ((select auth.jwt() ->> 'sub') = user_id) with check ((select auth.jwt() ->> 'sub') = user_id);
create policy "preferences: delete own" on public.preferences for delete to authenticated using ((select auth.jwt() ->> 'sub') = user_id);
