-- Test RLS: Membuktikan role `anon` TIDAK dapat menulis ke tabel admin/config
-- Jalankan di psql / Supabase SQL Editor setelah migrasi 001 & 002

begin;

-- Simulasikan koneksi anon
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';

-- 1. Anon boleh SELECT config published
do $$
declare
  cnt int;
begin
  select count(*) into cnt from public.config_versions where status = 'published';
  if cnt < 1 then
    raise exception 'Expected at least 1 published config visible to anon';
  end if;
end $$;

-- 2. Anon TIDAK boleh INSERT ke config_versions
do $$
begin
  insert into public.config_versions (version, status, thresholds, score_bands, score_weights, colors)
  values (999, 'published', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb);
  raise exception 'SECURITY FAILURE: anon was able to insert into config_versions!';
exception when insufficient_privilege then
  raise notice 'PASS: anon blocked from inserting into config_versions';
end $$;

-- 3. Anon TIDAK boleh UPDATE config_versions
do $$
declare
  affected int;
begin
  update public.config_versions set note = 'hacked' where version = 1;
  get diagnostics affected = row_count;
  if affected > 0 then
    raise exception 'SECURITY FAILURE: anon updated config_versions!';
  end if;
  raise notice 'PASS: anon blocked from updating config_versions';
exception when insufficient_privilege then
  raise notice 'PASS: anon blocked from updating config_versions';
end $$;

-- 4. Anon TIDAK boleh INSERT ke beverages
do $$
begin
  insert into public.beverages (id, name, sugar_per100, sodium_per100, fat_per100, status)
  values ('hack-1', 'Hack Drink', 0, 0, 0, 'published');
  raise exception 'SECURITY FAILURE: anon was able to insert into beverages!';
exception when insufficient_privilege then
  raise notice 'PASS: anon blocked from inserting into beverages';
end $$;

-- 5. Anon TIDAK boleh INSERT atau SELECT audit_log
do $$
begin
  insert into public.audit_log (action, entity, entity_id)
  values ('hack', 'config', '1');
  raise exception 'SECURITY FAILURE: anon was able to insert into audit_log!';
exception when insufficient_privilege then
  raise notice 'PASS: anon blocked from inserting into audit_log';
end $$;

-- 6. Anon TIDAK boleh INSERT ke submission_queue langsung (harus via Edge Function)
do $$
begin
  insert into public.submission_queue (product_name, serving_size_ml, sugar_per_serving, sodium_per_serving, fat_per_serving)
  values ('Test', 200, 10, 10, 0);
  raise exception 'SECURITY FAILURE: anon was able to insert directly into submission_queue!';
exception when insufficient_privilege then
  raise notice 'PASS: anon blocked from direct insert into submission_queue';
end $$;

rollback;
