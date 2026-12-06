-- IMP-025 pgTAP suite: verificación gratuita del trabajador derivada de la aprobación (ADR-001).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(31);

-- Contract shape and least privilege.
select ok(to_regprocedure('public.get_public_worker_verifications(uuid[])') is not null,
  'free verification contract exists');
select ok((select prosecdef from pg_proc where oid = 'public.get_public_worker_verifications(uuid[])'::regprocedure),
  'free verification contract is SECURITY DEFINER');
select ok(exists (select 1 from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid = 'public.get_public_worker_verifications(uuid[])'::regprocedure and setting = 'search_path=""'),
  'free verification contract pins an empty search_path');
select is((select (array_length(proallargtypes, 1) - pronargs)::integer
  from pg_proc where oid = 'public.get_public_worker_verifications(uuid[])'::regprocedure), 2,
  'contract exposes only worker_id and is_verified');
select ok(has_function_privilege('authenticated', 'public.get_public_worker_verifications(uuid[])', 'EXECUTE'),
  'authenticated clients may read free verification');
select ok(not has_function_privilege('anon', 'public.get_public_worker_verifications(uuid[])', 'EXECUTE'),
  'anonymous clients cannot read free verification');
select ok(position('certification_memberships' in pg_get_functiondef('public.get_public_worker_verifications(uuid[])'::regprocedure)) = 0,
  'verification does not read certification memberships');

-- Legacy certification is closed to clients.
select ok(not has_function_privilege('authenticated', 'public.request_worker_certification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_my_worker_certification_state()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_public_worker_certifications(uuid[])', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.list_admin_certification_requests(text,timestamptz,uuid,integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_admin_certification_request(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.approve_certification_request(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.reject_certification_request(uuid)', 'EXECUTE'),
  'authenticated clients cannot execute any legacy certification RPC');

-- Fixtures: one client and six workers that differ only by approval/account state.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('f1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-client@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('f1000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-approved@example.invalid', now(), '{"first_name":"Ana","last_name":"Aprobada"}'::jsonb),
  ('f1000000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-pending@example.invalid', now(), '{"first_name":"Pablo","last_name":"Pendiente"}'::jsonb),
  ('f1000000-0000-4000-8000-000000000012', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-rejected@example.invalid', now(), '{"first_name":"Rita","last_name":"Rechazada"}'::jsonb),
  ('f1000000-0000-4000-8000-000000000013', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-suspended@example.invalid', now(), '{"first_name":"Saul","last_name":"Suspendido"}'::jsonb),
  ('f1000000-0000-4000-8000-000000000014', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-draft@example.invalid', now(), '{"first_name":"Dora","last_name":"Borrador"}'::jsonb),
  ('f1000000-0000-4000-8000-000000000015', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verif-blocked@example.invalid', now(), '{"first_name":"Bruno","last_name":"Bloqueado"}'::jsonb);

insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
select ('f2000000-0000-4000-8000-0000000000' || suffix)::uuid,
  ('f1000000-0000-4000-8000-0000000000' || suffix)::uuid,
  'Trabajador independiente con experiencia comprobable en instalaciones domiciliarias.', 5, 'draft'
from unnest(array['10', '11', '12', '13', '14', '15']) as suffix;

do $$
declare
  suffix text;
begin
  foreach suffix in array array['10', '11', '12', '13', '14', '15'] loop
    perform set_config('request.jwt.claim.sub', 'f1000000-0000-4000-8000-0000000000' || suffix, true);
    insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
    values (('f2000000-0000-4000-8000-0000000000' || suffix)::uuid, 'SRID=4326;POINT(-63.18 -17.78)'::extensions.geography,
      'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);
    insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob)
    values (('f3000000-0000-4000-8000-0000000000' || suffix)::uuid, ('f2000000-0000-4000-8000-0000000000' || suffix)::uuid,
      '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Instalación segura para hogares y comercios.', 'fixed', 250);
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

update public.worker_profiles set approval_status = 'approved'
where id in ('f2000000-0000-4000-8000-000000000010', 'f2000000-0000-4000-8000-000000000015');
update public.worker_profiles set approval_status = 'pending_approval' where id = 'f2000000-0000-4000-8000-000000000011';
update public.worker_profiles set approval_status = 'rejected' where id = 'f2000000-0000-4000-8000-000000000012';
update public.worker_profiles set approval_status = 'suspended' where id = 'f2000000-0000-4000-8000-000000000013';
update public.profiles set account_status = 'suspended' where id = 'f1000000-0000-4000-8000-000000000015';

-- Anonymous access.
set local role anon;
select throws_ok($sql$select * from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000010'::uuid])$sql$,
  '42501', 'permission denied for function get_public_worker_verifications', 'anonymous cannot read verification');
select throws_ok('select * from public.request_worker_certification()', '42501',
  'permission denied for function request_worker_certification', 'anonymous cannot request legacy certification');

-- Authenticated client reads verification.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'f1000000-0000-4000-8000-000000000001', true);
select is((select is_verified from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000010'::uuid])),
  true, 'approved worker with an active account is verified');
select is((select count(*)::integer from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000011'::uuid])),
  0, 'pending worker is not verified');
select is((select count(*)::integer from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000012'::uuid])),
  0, 'rejected worker is not verified');
select is((select count(*)::integer from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000013'::uuid])),
  0, 'suspended worker profile is not verified');
select is((select count(*)::integer from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000014'::uuid])),
  0, 'draft worker is not verified');
select is((select count(*)::integer from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000015'::uuid])),
  0, 'approved worker with a suspended account is not verified');
select is((select array_agg(worker_id order by worker_id) from public.get_public_worker_verifications(array[
    'f2000000-0000-4000-8000-000000000010', 'f2000000-0000-4000-8000-000000000011', 'f2000000-0000-4000-8000-000000000012',
    'f2000000-0000-4000-8000-000000000013', 'f2000000-0000-4000-8000-000000000014', 'f2000000-0000-4000-8000-000000000015',
    'f2999999-0000-4000-8000-000000000099']::uuid[])),
  array['f2000000-0000-4000-8000-000000000010'::uuid], 'mixed batch returns only the approved active worker');
select is((select count(*)::integer from public.get_public_worker_verifications(array[
    'f2000000-0000-4000-8000-000000000010', 'f2000000-0000-4000-8000-000000000010']::uuid[])),
  1, 'duplicate ids are returned once');
select ok(not exists (select 1 from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000010'::uuid]) row_data,
  lateral jsonb_object_keys(to_jsonb(row_data)) key where key not in ('worker_id', 'is_verified')),
  'output contains no field outside worker_id and is_verified');
select ok(not exists (select 1 from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000010'::uuid]) row_data
  where to_jsonb(row_data)::text ~ '"(price_bob|expires_at|starts_at|certification|membership)'),
  'verification has no price, expiration or certification fields');
select ok(not exists (select 1 from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000010'::uuid]) row_data
  where to_jsonb(row_data)::text ~ '"(approval_status|account_status|reviewed_by|admin|notes|rejection_reason|private_location|latitude|longitude|profile_id)"'),
  'verification exposes no approval history, admin identity, notes, location or account fields');
select throws_ok($sql$select * from public.get_public_worker_verifications(array[]::uuid[])$sql$,
  '22023', 'between 1 and 50 worker ids are required', 'empty batch is rejected');
select throws_ok($sql$select * from public.get_public_worker_verifications(array[null]::uuid[])$sql$,
  '22023', 'between 1 and 50 worker ids are required', 'null ids are rejected');
select throws_ok($sql$select * from public.get_public_worker_verifications(
    (select array_agg(gen_random_uuid()) from generate_series(1, 51)))$sql$,
  '22023', 'between 1 and 50 worker ids are required', 'batches above 50 ids are rejected');

-- Legacy certification requests cannot be created through client RPCs.
select set_config('request.jwt.claim.sub', 'f1000000-0000-4000-8000-000000000010', true);
select throws_ok('select * from public.request_worker_certification()', '42501',
  'permission denied for function request_worker_certification', 'approved worker cannot request legacy certification');
select throws_ok($sql$select * from public.get_public_worker_certifications(array['f2000000-0000-4000-8000-000000000010'::uuid])$sql$,
  '42501', 'permission denied for function get_public_worker_certifications', 'legacy public certification contract is closed');

-- A suspended caller cannot read verification.
select set_config('request.jwt.claim.sub', 'f1000000-0000-4000-8000-000000000015', true);
select throws_ok($sql$select * from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000010'::uuid])$sql$,
  '42501', 'active confirmed account required', 'suspended caller cannot read verification');

reset role;
select set_config('request.jwt.claim.sub', '', true);

-- No new legacy rows by any path; verification does not need memberships.
select throws_ok($sql$insert into public.certification_memberships (worker_id) values ('f2000000-0000-4000-8000-000000000010')$sql$,
  '55000', 'legacy certification memberships are closed; worker verification is granted by free admin approval (ADR-001)',
  'guard trigger blocks new legacy certification rows');
select is((select count(*)::integer from public.certification_memberships
  where worker_id = 'f2000000-0000-4000-8000-000000000010'), 0,
  'the verified worker has no certification membership');

-- A historical cancelled membership neither grants nor removes verification.
alter table public.certification_memberships disable trigger certification_memberships_block_new_rows;
insert into public.certification_memberships (worker_id, status)
values ('f2000000-0000-4000-8000-000000000011', 'cancelled');
alter table public.certification_memberships enable trigger certification_memberships_block_new_rows;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f1000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.get_public_worker_verifications(array['f2000000-0000-4000-8000-000000000011'::uuid])),
  0, 'historical certification data does not verify a pending worker');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select is((select count(*)::integer from public.certification_memberships
  where worker_id = 'f2000000-0000-4000-8000-000000000011'), 1,
  'historical certification rows remain preserved');

select * from finish();
rollback;
