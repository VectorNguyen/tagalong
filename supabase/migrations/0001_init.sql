-- Tagalong schema (SRS §5). Run in the Supabase SQL editor or with `supabase db push`.

create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  join_code char(6) not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  alert_radius_m int not null default 100 check (alert_radius_m in (50, 100, 200)),
  ends_at timestamptz not null,
  status text not null default 'lobby' check (status in ('lobby', 'live', 'ended')),
  current_stop int not null default 0,
  created_at timestamptz not null default now(),
  check (ends_at <= created_at + interval '12 hours') -- FR-SES-01
);
-- a join code is unique among sessions that are not over
create unique index if not exists sessions_active_code on public.sessions (join_code) where status <> 'ended';

create table if not exists public.members (
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (session_id, user_id)
);

create table if not exists public.stops (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  position int not null,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  planned_at text,
  note text
);
create index if not exists stops_session on public.stops (session_id, position);

create table if not exists public.locations (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  accuracy_m real,
  battery_pct smallint,
  recorded_at timestamptz not null,
  source text not null default 'live' check (source in ('live', 'backfill'))
);
create index if not exists locations_session_time on public.locations (session_id, recorded_at);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('text', 'quick', 'system')),
  body text not null check (char_length(body) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists messages_session_time on public.messages (session_id, created_at);

create table if not exists public.recaps (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  share_slug text not null unique,
  stats_json jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------- Row Level Security (FR-PRIV-03) ----------
alter table public.sessions enable row level security;
alter table public.members enable row level security;
alter table public.stops enable row level security;
alter table public.locations enable row level security;
alter table public.messages enable row level security;
alter table public.recaps enable row level security;

create or replace function public.is_member(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m where m.session_id = sid and m.user_id = auth.uid());
$$;

create or replace function public.member_count(sid uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from public.members m where m.session_id = sid;
$$;

create or replace function public.is_owner(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sessions s where s.id = sid and s.owner_id = auth.uid());
$$;

-- Anyone with the 6-digit code may look the session up (join / view-only link).
create policy "sessions readable" on public.sessions for select using (true);
create policy "owner creates session" on public.sessions for insert with check (owner_id = auth.uid());
create policy "owner updates session" on public.sessions for update using (owner_id = auth.uid());

create policy "stops readable" on public.stops for select using (true);
create policy "owner writes stops" on public.stops for all using (public.is_owner(session_id)) with check (public.is_owner(session_id));

-- own row must be visible too: upsert (INSERT … ON CONFLICT) also checks SELECT policies
create policy "members see members" on public.members for select using (user_id = auth.uid() or public.is_member(session_id));
create policy "join yourself" on public.members for insert with check (
  user_id = auth.uid()
  and public.member_count(session_id) < 20 -- FR-SES-04
  and exists (select 1 from public.sessions s where s.id = session_id and s.status <> 'ended')
);
create policy "update own membership" on public.members for update using (user_id = auth.uid() or public.is_owner(session_id));
create policy "owner removes members" on public.members for delete using (public.is_owner(session_id));

create policy "members read locations" on public.locations for select using (public.is_member(session_id));
create policy "write own locations" on public.locations for insert with check (user_id = auth.uid() and public.is_member(session_id));

create policy "members read messages" on public.messages for select using (public.is_member(session_id));
create policy "write own messages" on public.messages for insert with check (
  public.is_member(session_id) and (user_id = auth.uid() or (kind = 'system' and user_id is null))
);

create policy "recaps are public" on public.recaps for select using (true);
create policy "owner writes recap" on public.recaps for all using (public.is_owner(session_id)) with check (public.is_owner(session_id));

-- ---------- Retention (FR-PRIV-02) ----------
-- End sessions whose time is up, and delete raw locations/messages 24 hours after a session ends.
create or replace function public.tagalong_retention() returns void
language sql security definer set search_path = public as $$
  update public.sessions set status = 'ended' where status <> 'ended' and ends_at < now();
  delete from public.locations l using public.sessions s
    where l.session_id = s.id and s.status = 'ended' and s.ends_at < now() - interval '24 hours';
  delete from public.messages m using public.sessions s
    where m.session_id = s.id and s.status = 'ended' and s.ends_at < now() - interval '24 hours';
$$;

select cron.schedule('tagalong-retention', '17 * * * *', $$select public.tagalong_retention()$$);

-- ---------- API access (RLS above still decides which rows) ----------
grant usage on schema public to anon, authenticated;
grant select on public.sessions, public.stops, public.recaps to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
