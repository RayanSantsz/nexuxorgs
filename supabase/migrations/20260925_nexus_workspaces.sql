-- Execute once in the Supabase SQL editor for the existing project.
-- The existing clients/projects/tasks/etc. tables are left intact. Their rows
-- are imported into this workspace when each owner next signs in.
create table if not exists public.nexus_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  version bigint not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  constraint nexus_workspaces_data_is_object check (jsonb_typeof(data) = 'object')
);

alter table public.nexus_workspaces enable row level security;
revoke all on public.nexus_workspaces from anon;
grant select, insert, update on public.nexus_workspaces to authenticated;

drop policy if exists nexus_workspaces_select on public.nexus_workspaces;
drop policy if exists nexus_workspaces_insert on public.nexus_workspaces;
drop policy if exists nexus_workspaces_update on public.nexus_workspaces;

create policy nexus_workspaces_select on public.nexus_workspaces
  for select to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt()->>'aal') = 'aal2');

create policy nexus_workspaces_insert on public.nexus_workspaces
  for insert to authenticated
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'aal') = 'aal2');

create policy nexus_workspaces_update on public.nexus_workspaces
  for update to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt()->>'aal') = 'aal2')
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'aal') = 'aal2');
