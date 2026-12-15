-- NutriSip Admin & Config Backend Schema (Fase 1 & 2)
-- Jalankan di Supabase SQL Editor atau via `supabase db push`

-- 1. Profiles (Role-based access: editor / admin)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'editor' check (role in ('editor', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Helper functions for RLS (security definer agar tidak rekursif)
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid()
      and role in ('editor', 'admin')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- 2. Config Versions
create table if not exists public.config_versions (
  id uuid primary key default gen_random_uuid(),
  version integer not null unique check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  thresholds jsonb not null,
  score_bands jsonb not null,
  score_weights jsonb not null,
  colors jsonb not null,
  regulation_source text not null default 'Peraturan BPOM No. 10 Tahun 2026',
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists idx_config_versions_status_version
  on public.config_versions (status, version desc);

alter table public.config_versions enable row level security;

-- 3. Beverages Dataset
create table if not exists public.beverages (
  id text primary key,
  name text not null,
  aliases text[] not null default '{}',
  category text not null default 'Minuman Kemasan',
  sugar_per100 numeric not null check (sugar_per100 >= 0 and sugar_per100 <= 100),
  sodium_per100 numeric not null check (sodium_per100 >= 0 and sodium_per100 <= 10000),
  fat_per100 numeric not null check (fat_per100 >= 0 and fat_per100 <= 100),
  serving_size_ml numeric not null default 100 check (serving_size_ml > 0 and serving_size_ml <= 5000),
  servings_per_container numeric null check (servings_per_container is null or (servings_per_container > 0 and servings_per_container <= 1000)),
  package_size_ml numeric null check (package_size_ml is null or (package_size_ml > 0 and package_size_ml <= 10000)),
  sweetener text not null default 'unknown' check (sweetener in ('none', 'natural', 'artificial', 'unknown')),
  source text not null default 'manual',
  status text not null default 'draft' check (status in ('draft', 'published')),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create index if not exists idx_beverages_status on public.beverages (status);

alter table public.beverages enable row level security;

-- 4. Audit Log (append-only)
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor uuid references auth.users(id),
  actor_email text,
  action text not null,
  entity text not null,
  entity_id text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_created_at on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;

-- ============================================================
-- RLS POLICIES
-- ============================================================

-- PROFILES: user dapat membaca profil sendiri; admin dapat membaca/mengelola semua profil
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
  on public.profiles for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "profiles_admin_write" on public.profiles;
create policy "profiles_admin_write"
  on public.profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- CONFIG_VERSIONS:
-- Anon & authenticated hanya boleh SELECT versi published; staff boleh SELECT semua
drop policy if exists "config_select_published_or_staff" on public.config_versions;
create policy "config_select_published_or_staff"
  on public.config_versions for select
  to anon, authenticated
  using (status = 'published' or public.is_staff());

-- Editor & admin boleh membuat draft baru
drop policy if exists "config_staff_insert_draft" on public.config_versions;
create policy "config_staff_insert_draft"
  on public.config_versions for insert
  to authenticated
  with check (public.is_staff() and status = 'draft');

-- Editor hanya boleh mengubah draft; admin boleh mengubah/publish/archive
drop policy if exists "config_update_editor_draft_or_admin" on public.config_versions;
create policy "config_update_editor_draft_or_admin"
  on public.config_versions for update
  to authenticated
  using (
    public.is_admin()
    or (public.is_staff() and status = 'draft')
  )
  with check (
    public.is_admin()
    or (public.is_staff() and status = 'draft')
  );

-- Tidak ada policy DELETE untuk config_versions (riwayat tidak boleh dihapus)

-- BEVERAGES:
-- Anon hanya boleh SELECT beverages published; staff boleh SELECT semua
drop policy if exists "beverages_select_published_or_staff" on public.beverages;
create policy "beverages_select_published_or_staff"
  on public.beverages for select
  to anon, authenticated
  using (status = 'published' or public.is_staff());

drop policy if exists "beverages_staff_insert" on public.beverages;
create policy "beverages_staff_insert"
  on public.beverages for insert
  to authenticated
  with check (public.is_staff());

drop policy if exists "beverages_staff_update" on public.beverages;
create policy "beverages_staff_update"
  on public.beverages for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "beverages_admin_delete" on public.beverages;
create policy "beverages_admin_delete"
  on public.beverages for delete
  to authenticated
  using (public.is_admin());

-- AUDIT_LOG (append-only: hanya insert oleh staff & select oleh staff/admin; tidak ada update/delete)
drop policy if exists "audit_log_staff_insert" on public.audit_log;
create policy "audit_log_staff_insert"
  on public.audit_log for insert
  to authenticated
  with check (public.is_staff());

drop policy if exists "audit_log_admin_select" on public.audit_log;
create policy "audit_log_admin_select"
  on public.audit_log for select
  to authenticated
  using (public.is_staff());

-- ============================================================
-- SEED: Konfigurasi Awal v1 (Published)
-- ============================================================
insert into public.config_versions (
  version,
  status,
  thresholds,
  score_bands,
  score_weights,
  colors,
  regulation_source,
  note,
  published_at
) values (
  1,
  'published',
  '{"sugar":[0.5,6.0,12.5],"sodium":[5.0,120.0,500.0],"fat":[0.5,3.0,17.0]}'::jsonb,
  '{"A":{"min":90,"max":100},"B":{"min":70,"max":89},"C":{"min":40,"max":69},"D":{"min":0,"max":39}}'::jsonb,
  '{"A":{"sugar":4,"sodium":3,"fat":3},"B":{"sugar":8,"sodium":6,"fat":5},"C":{"sugar":13,"sodium":9,"fat":7},"D":{"sugar":18,"sodium":11,"fat":10}}'::jsonb,
  '{"A":{"bg":"#00873E","text":"#FFFFFF","tintLight":"rgba(0, 135, 62, 0.14)","tintDark":"rgba(76, 208, 138, 0.16)"},"B":{"bg":"#8BC34A","text":"#1B2A05","tintLight":"rgba(139, 195, 74, 0.22)","tintDark":"rgba(165, 217, 107, 0.16)"},"C":{"bg":"#F5B301","text":"#3A2A00","tintLight":"rgba(245, 179, 1, 0.18)","tintDark":"rgba(255, 201, 60, 0.16)"},"D":{"bg":"#D32F2F","text":"#FFFFFF","tintLight":"rgba(211, 47, 47, 0.14)","tintDark":"rgba(255, 107, 99, 0.16)"}}'::jsonb,
  'Peraturan BPOM No. 10 Tahun 2026',
  'Konfigurasi awal NutriSip sesuai ambang batas BPOM 10/2026.',
  now()
)
on conflict (version) do nothing;
