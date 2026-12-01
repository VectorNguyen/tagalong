-- Fix: creating or joining a group failed with "new row violates row-level security policy for table members".
-- Upsert (INSERT … ON CONFLICT) also checks SELECT policies, and a user is not a member until that row exists.
drop policy if exists "members see members" on public.members;
create policy "members see members" on public.members for select using (user_id = auth.uid() or public.is_member(session_id));
