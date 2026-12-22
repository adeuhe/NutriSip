-- Migrasi 003: Profil & Riwayat Pindaian per Akun (User-Isolated via Supabase Auth + RLS)

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null,
  age integer,
  gender text,
  height_cm numeric,
  weight_kg numeric,
  health_focus text not null default 'umum',
  daily_sugar_limit numeric not null default 50,
  daily_sodium_limit numeric not null default 2000,
  is_configured boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile"
  on public.user_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own profile" on public.user_profiles;
create policy "Users can delete own profile"
  on public.user_profiles for delete
  using (auth.uid() = user_id);

create table if not exists public.user_scan_history (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_name text not null,
  scanned_at timestamptz not null default now(),
  serving_size_ml numeric not null default 100,
  servings_per_container numeric,
  package_size_ml numeric,
  total_package_sugar numeric not null default 0,
  sugar_per100 numeric not null default 0,
  sodium_per100 numeric not null default 0,
  fat_per100 numeric not null default 0,
  sugar_level text,
  sodium_level text,
  fat_level text,
  overall_grade text,
  overall_color text,
  score numeric,
  config_version integer default 1,
  status_text text,
  verification text default 'manual'
);

create index if not exists idx_user_scan_history_user_time
  on public.user_scan_history (user_id, scanned_at desc);

alter table public.user_scan_history enable row level security;

drop policy if exists "Users can view own scans" on public.user_scan_history;
create policy "Users can view own scans"
  on public.user_scan_history for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own scans" on public.user_scan_history;
create policy "Users can insert own scans"
  on public.user_scan_history for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own scans" on public.user_scan_history;
create policy "Users can delete own scans"
  on public.user_scan_history for delete
  using (auth.uid() = user_id);

