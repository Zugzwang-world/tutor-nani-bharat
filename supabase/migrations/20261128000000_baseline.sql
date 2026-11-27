-- Baseline schema for Tutor Nani Bharat, written 28 Nov 2026: the schema of record.
-- Five tables, their indexes, Realtime on four of them, and the public `audio` bucket.
-- Prototype: row level security is off; the browser reads with the publishable key, and every write goes
-- through the app's API routes with the secret key. Every statement is idempotent, so the file can run on a
-- database that already has the schema.

-- The five agent files (persona, planner, brain, heartbeat, parent). Every change is a new version row.
create table if not exists public.agent_files (
  id bigint generated always as identity primary key,
  child_id text not null,
  name text not null check (name in ('persona', 'planner', 'brain', 'heartbeat', 'parent')),
  version int not null,
  content text not null,
  changed_by text,
  change_note text,
  created_at timestamptz not null default now(),
  unique (child_id, name, version)
);
create index if not exists agent_files_latest on public.agent_files (child_id, name, version desc);

-- The parents' group chat: parents, the agents (bots) and system lines.
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  child_id text not null,
  sender text not null,
  sender_kind text not null check (sender_kind in ('parent', 'bot', 'system')),
  text text not null default '',
  audio_url text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists messages_child_created on public.messages (child_id, created_at desc);

-- One row per child turn: talk, a fired routine job, a call or a song, with its cues and timings.
create table if not exists public.turns (
  id bigint generated always as identity primary key,
  child_id text not null,
  session_id text,
  kind text not null default 'talk' check (kind in ('talk', 'job', 'call', 'song')),
  child_text text,
  nani_text text,
  cues jsonb not null default '[]'::jsonb,
  file_versions jsonb not null default '{}'::jsonb,
  timings jsonb not null default '{}'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists turns_child_created on public.turns (child_id, created_at desc);

-- Each routine job fires once per child per due time, even with several child pages open.
create unique index if not exists turns_job_once
  on public.turns (child_id, (meta->>'jobKey'), (meta->>'dueAt'))
  where kind = 'job';

-- The demo clock offset and the presenter's switches, one row per child.
create table if not exists public.demo_state (
  child_id text primary key,
  clock_offset_ms bigint not null default 0,
  show_timings boolean not null default false,
  updated_at timestamptz not null default now()
);

-- The progress report: one row per child per day. `data` follows ProgressDayData in apps/web/lib/types.ts.
-- Past days come from content/progress-seed.json (restored by /api/reset); today is built live by /api/progress.
create table if not exists public.progress_days (
  child_id text not null,
  day date not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (child_id, day)
);

alter table public.agent_files disable row level security;
alter table public.messages disable row level security;
alter table public.turns disable row level security;
alter table public.demo_state disable row level security;
alter table public.progress_days disable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select on public.agent_files, public.messages, public.turns, public.demo_state, public.progress_days to anon, authenticated;
grant all on public.agent_files, public.messages, public.turns, public.demo_state, public.progress_days to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Realtime: postgres_changes on four tables (full rows on update and delete).
alter table public.messages replica identity full;
alter table public.agent_files replica identity full;
alter table public.turns replica identity full;
alter table public.demo_state replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array['messages', 'agent_files', 'turns', 'demo_state'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Pre-made and cached audio (Nani's lines, sounds, voice notes), served publicly.
insert into storage.buckets (id, name, public)
values ('audio', 'audio', true)
on conflict (id) do update set public = true;
