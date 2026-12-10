-- Chalkback schema.
--
-- Teachers (signed-in users) own quizzes and live sessions and read their own
-- class data through the Data API; row level security pins every teacher-facing
-- table to owner_id = auth.uid().
--
-- Students never touch the Data API. They join and answer through the app's
-- server routes, which write participants and answers as service_role. That is
-- why participants and answers have no insert/update/delete grant and no policy
-- for `anon` or `authenticated`: the browser cannot forge a class.
--
-- Questions are stored as jsonb on the quiz and snapshotted onto the session,
-- so editing a quiz never changes a session that is already running.

-- ---------------------------------------------------------------- quizzes
create table public.quizzes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default auth.uid() references auth."user" (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 160),
  language    text check (language is null or char_length(language) <= 16),
  source      text not null default 'manual' check (source in ('photo', 'text', 'sample', 'manual')),
  questions   jsonb not null default '[]'::jsonb
              check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index quizzes_owner_idx on public.quizzes (owner_id, updated_at desc);

alter table public.quizzes enable row level security;

create policy "quizzes_select_own" on public.quizzes for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "quizzes_insert_own" on public.quizzes for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "quizzes_update_own" on public.quizzes for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "quizzes_delete_own" on public.quizzes for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.quizzes to authenticated;

-- --------------------------------------------------------------- sessions
-- owner_id has no foreign key on purpose: the public demo session is owned by
-- the literal text 'demo', which matches no user, so no teacher can read or
-- change it through the Data API.
create table public.sessions (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default auth.uid(),
  quiz_id     uuid references public.quizzes (id) on delete set null,
  code        text not null check (code ~ '^[A-Z0-9]{4}$'),
  title       text not null check (char_length(title) between 1 and 160),
  questions   jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 60),
  status      text not null default 'live' check (status in ('live', 'ended')),
  started_at  timestamptz not null default now(),
  ended_at    timestamptz
);

-- A join code is unique among live sessions only, so codes come back into use.
create unique index sessions_live_code_idx on public.sessions (code) where status = 'live';
create index sessions_owner_idx on public.sessions (owner_id, started_at desc);

alter table public.sessions enable row level security;

create policy "sessions_select_own" on public.sessions for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "sessions_insert_own" on public.sessions for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "sessions_update_own" on public.sessions for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "sessions_delete_own" on public.sessions for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.sessions to authenticated;

-- ----------------------------------------------------------- participants
-- owner_id is copied from the session by the server so the teacher's policy is
-- a plain column comparison instead of a subquery per row.
create table public.participants (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions (id) on delete cascade,
  owner_id    text not null,
  name        text not null check (char_length(name) between 1 and 40),
  joined_at   timestamptz not null default now()
);

create index participants_session_idx on public.participants (session_id, joined_at);
create index participants_owner_idx on public.participants (owner_id);

alter table public.participants enable row level security;

create policy "participants_select_own" on public.participants for select
  to authenticated using ((select auth.uid()) = owner_id);

grant select on public.participants to authenticated;

-- ---------------------------------------------------------------- answers
create table public.answers (
  id              bigint generated always as identity primary key,
  session_id      uuid not null references public.sessions (id) on delete cascade,
  participant_id  uuid not null references public.participants (id) on delete cascade,
  owner_id        text not null,
  question_id     text not null check (char_length(question_id) between 1 and 40),
  response        text not null check (char_length(response) <= 500),
  is_correct      boolean not null,
  created_at      timestamptz not null default now(),
  unique (participant_id, question_id)
);

create index answers_session_idx on public.answers (session_id, id);
create index answers_owner_idx on public.answers (owner_id);

alter table public.answers enable row level security;

create policy "answers_select_own" on public.answers for select
  to authenticated using ((select auth.uid()) = owner_id);

grant select on public.answers to authenticated;
