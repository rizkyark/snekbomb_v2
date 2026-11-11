create table if not exists public.weekly_bake_tasks (
  id uuid primary key default gen_random_uuid(),
  production_date date not null,
  menu_name text not null check (char_length(trim(menu_name)) between 1 and 120),
  quantity integer not null default 1 check (quantity between 1 and 10000),
  unit text not null default 'pcs' check (char_length(trim(unit)) between 1 and 20),
  notes text not null default '' check (char_length(notes) <= 300),
  is_done boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists weekly_bake_tasks_production_date_idx
  on public.weekly_bake_tasks(production_date, is_done, created_at);

alter table public.weekly_bake_tasks enable row level security;
revoke all on public.weekly_bake_tasks from anon;
grant select, insert, update, delete on public.weekly_bake_tasks to authenticated, service_role;

drop policy if exists "admins manage weekly bake tasks" on public.weekly_bake_tasks;
create policy "admins manage weekly bake tasks"
  on public.weekly_bake_tasks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
