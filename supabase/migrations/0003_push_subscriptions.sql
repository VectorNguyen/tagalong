-- Web Push: a device subscribes once per group, so alerts reach members even when the tab is closed.

create table if not exists public.push_subscriptions (
  session_id uuid not null references public.sessions (id) on delete cascade,
  endpoint text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  lang text not null default 'vi' check (lang in ('vi', 'en')),
  created_at timestamptz not null default now(),
  primary key (session_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

-- Each member manages only their own device subscriptions, and only in groups they belong to.
create policy "read own push" on public.push_subscriptions for select using (user_id = auth.uid());
create policy "add own push" on public.push_subscriptions for insert
  with check (user_id = auth.uid() and public.is_member(session_id));
create policy "update own push" on public.push_subscriptions for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member(session_id));
create policy "remove own push" on public.push_subscriptions for delete using (user_id = auth.uid());

-- Who to notify: other members' devices in a group the caller belongs to.
-- `targets` limits it to some members (e.g. the friend being called back); null means everyone else.
create or replace function public.push_targets(sid uuid, targets uuid[] default null)
returns table (user_id uuid, endpoint text, p256dh text, auth text, lang text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.endpoint, p.p256dh, p.auth, p.lang
  from public.push_subscriptions p
  join public.sessions s on s.id = p.session_id
  where p.session_id = sid
    and s.status = 'live'
    and public.is_member(sid)
    and p.user_id <> auth.uid()
    and (targets is null or p.user_id = any (targets));
$$;

revoke all on function public.push_targets(uuid, uuid[]) from public;
grant execute on function public.push_targets(uuid, uuid[]) to authenticated;

-- Subscriptions of ended groups are removed by the hourly retention job.
create or replace function public.tagalong_push_cleanup() returns void
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions p using public.sessions s
    where p.session_id = s.id and s.status = 'ended';
$$;

select cron.schedule('tagalong-push-cleanup', '23 * * * *', $$select public.tagalong_push_cleanup()$$);
