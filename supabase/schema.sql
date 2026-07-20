create extension if not exists "pgcrypto";

do $$ begin
  create type public.web_hug_role as enum ('trainee', 'instructor', 'admin');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  role public.web_hug_role not null default 'trainee',
  detailed_roles jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  team_code text unique not null,
  team_name text not null,
  state jsonb not null,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.training_sessions enable row level security;

drop policy if exists "profiles read self" on public.profiles;
create policy "profiles read self" on public.profiles for select to authenticated using (id = auth.uid());

drop policy if exists "sessions authenticated read" on public.training_sessions;
create policy "sessions authenticated read" on public.training_sessions for select to authenticated using (true);
drop policy if exists "sessions authenticated insert" on public.training_sessions;
create policy "sessions authenticated insert" on public.training_sessions for insert to authenticated with check (true);
drop policy if exists "sessions authenticated update" on public.training_sessions;
create policy "sessions authenticated update" on public.training_sessions for update to authenticated using (true) with check (true);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists training_sessions_touch_updated_at on public.training_sessions;
create trigger training_sessions_touch_updated_at before update on public.training_sessions for each row execute function public.touch_updated_at();

do $$ begin
  alter publication supabase_realtime add table public.training_sessions;
exception when duplicate_object then null;
end $$;
