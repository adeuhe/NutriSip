-- Fase 3: Antrean Kiriman Anonim (opt-in dari aplikasi pengguna)
create table if not exists public.submission_queue (
  id uuid primary key default gen_random_uuid(),
  product_name text not null check (char_length(trim(product_name)) between 2 and 120),
  serving_size_ml numeric not null check (serving_size_ml > 0 and serving_size_ml <= 5000),
  servings_per_container numeric null check (servings_per_container is null or (servings_per_container > 0 and servings_per_container <= 1000)),
  sugar_per_serving numeric not null check (sugar_per_serving >= 0 and sugar_per_serving <= 500),
  sodium_per_serving numeric not null check (sodium_per_serving >= 0 and sodium_per_serving <= 20000),
  fat_per_serving numeric not null check (fat_per_serving >= 0 and fat_per_serving <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_submission_queue_status on public.submission_queue (status, created_at desc);

alter table public.submission_queue enable row level security;

-- Anon tidak bisa SELECT/UPDATE/DELETE langsung; insert dari anon dilakukan lewat Edge Function (dengan rate limit)
-- Staff (editor/admin) boleh membaca & memperbarui status antrean
drop policy if exists "submission_queue_staff_select" on public.submission_queue;
create policy "submission_queue_staff_select"
  on public.submission_queue for select
  to authenticated
  using (public.is_staff());

drop policy if exists "submission_queue_staff_update" on public.submission_queue;
create policy "submission_queue_staff_update"
  on public.submission_queue for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());
