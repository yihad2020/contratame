-- MOD-13 pgTAP suite (LEGACY): historical certification entity preserved and closed.
-- IMP-025 / ADR-001 superseded the paid-certification flow. Request, approval,
-- rejection and public certification RPCs are no longer executable by clients and
-- new rows are blocked, so the former end-to-end flow assertions were retired.
-- The structural assertions below remain to prove historical data is preserved.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(32);

-- Frozen entity and least-privilege contracts.
select has_table('public', 'certification_memberships', 'certification membership materializes the frozen entity');
select columns_are('public', 'certification_memberships', array[
  'id','worker_id','status','price_bob','starts_at','expires_at','created_at','updated_at'
], 'certification membership contains exactly the frozen columns');
select col_is_pk('public', 'certification_memberships', 'id', 'membership id is the primary key');
select fk_ok('public', 'certification_memberships', 'worker_id', 'public', 'worker_profiles', 'id',
  'membership references the frozen worker profile');
select col_has_default('public', 'certification_memberships', 'status', 'PostgreSQL owns initial status');
select col_has_default('public', 'certification_memberships', 'price_bob', 'PostgreSQL owns the fixed offer price');
select ok(exists (select 1 from pg_trigger where tgrelid = 'public.certification_memberships'::regclass
  and tgname = 'certification_memberships_set_updated_at' and not tgisinternal), 'updated_at is server maintained');
select has_index('public', 'certification_memberships', 'certification_memberships_one_pending_idx',
  'one pending request is enforced per worker');
select has_index('public', 'certification_memberships', 'certification_memberships_one_active_idx',
  'one active certification is enforced per worker');
select has_index('public', 'certification_memberships', 'certification_memberships_worker_created_idx',
  'worker history has a deterministic index');
select has_index('public', 'certification_memberships', 'certification_memberships_status_created_idx',
  'admin status listing has an index');
select ok((select relrowsecurity from pg_class where oid = 'public.certification_memberships'::regclass),
  'certification memberships have RLS enabled');
select ok(not has_table_privilege('authenticated', 'public.certification_memberships', 'SELECT,INSERT,UPDATE,DELETE'),
  'authenticated clients have no direct membership privileges');
select ok(
  to_regprocedure('public.get_my_worker_certification_state()') is not null
  and to_regprocedure('public.request_worker_certification()') is not null
  and to_regprocedure('public.get_public_worker_certifications(uuid[])') is not null
  and to_regprocedure('public.list_admin_certification_requests(text,timestamptz,uuid,integer)') is not null
  and to_regprocedure('public.get_admin_certification_request(uuid)') is not null
  and to_regprocedure('public.approve_certification_request(uuid)') is not null
  and to_regprocedure('public.reject_certification_request(uuid)') is not null,
  'all MOD-13 RPC contracts exist');
select ok((select bool_and(prosecdef) from pg_proc where oid in (
  'public.get_my_worker_certification_state()'::regprocedure,
  'public.request_worker_certification()'::regprocedure,
  'public.get_public_worker_certifications(uuid[])'::regprocedure,
  'public.list_admin_certification_requests(text,timestamptz,uuid,integer)'::regprocedure,
  'public.get_admin_certification_request(uuid)'::regprocedure,
  'public.approve_certification_request(uuid)'::regprocedure,
  'public.reject_certification_request(uuid)'::regprocedure
)), 'all MOD-13 RPCs are SECURITY DEFINER');
select is((select count(*)::integer from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid in (
    'public.get_my_worker_certification_state()'::regprocedure,
    'public.request_worker_certification()'::regprocedure,
    'public.get_public_worker_certifications(uuid[])'::regprocedure,
    'public.list_admin_certification_requests(text,timestamptz,uuid,integer)'::regprocedure,
    'public.get_admin_certification_request(uuid)'::regprocedure,
    'public.approve_certification_request(uuid)'::regprocedure,
    'public.reject_certification_request(uuid)'::regprocedure
  ) and setting = 'search_path=""'), 7, 'all MOD-13 RPCs pin an empty search_path');

select ok(not has_function_privilege('authenticated', 'public.get_my_worker_certification_state()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.request_worker_certification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_public_worker_certifications(uuid[])', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.list_admin_certification_requests(text,timestamptz,uuid,integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_admin_certification_request(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.approve_certification_request(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.reject_certification_request(uuid)', 'EXECUTE'),
  'IMP-025 revokes authenticated execution of every legacy MOD-13 RPC');
select ok(not has_function_privilege('anon', 'public.get_my_worker_certification_state()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.request_worker_certification()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_public_worker_certifications(uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.list_admin_certification_requests(text,timestamptz,uuid,integer)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_admin_certification_request(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.approve_certification_request(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.reject_certification_request(uuid)', 'EXECUTE'),
  'anonymous receives no MOD-13 execution');
select ok(to_regclass('public.payment_transactions') is null,
  'no electronic payment transactions are materialized');
select ok(not exists (
  select 1 from information_schema.columns
  where table_schema = 'public' and table_name in ('profiles','worker_profiles') and column_name = 'is_certified'
), 'no canonical certification boolean is stored');
select ok(exists (select 1 from pg_trigger where tgrelid = 'public.certification_memberships'::regclass
  and tgname = 'certification_memberships_block_new_rows' and not tgisinternal and tgenabled <> 'D'),
  'IMP-025 guard trigger blocks new legacy rows');
select ok(obj_description('public.certification_memberships'::regclass, 'pg_class') like 'LEGACY%',
  'the legacy table is explicitly marked as LEGACY');
select is((select count(*)::integer from pg_proc where oid in (
    'public.get_my_worker_certification_state()'::regprocedure,
    'public.request_worker_certification()'::regprocedure,
    'public.get_public_worker_certifications(uuid[])'::regprocedure,
    'public.list_admin_certification_requests(text,timestamptz,uuid,integer)'::regprocedure,
    'public.get_admin_certification_request(uuid)'::regprocedure,
    'public.approve_certification_request(uuid)'::regprocedure,
    'public.reject_certification_request(uuid)'::regprocedure
  ) and obj_description(oid, 'pg_proc') like 'LEGACY%'), 7,
  'every legacy MOD-13 RPC is explicitly marked as LEGACY');

-- Fixtures: administrator and one approved public worker.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('d1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cert-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Legado"}'::jsonb),
  ('d1000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cert-normal@example.invalid', now(), '{"first_name":"Cliente","last_name":"Normal"}'::jsonb),
  ('d1000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cert-worker-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Trabajadora"}'::jsonb);

insert into public.user_roles (profile_id, role)
values ('d1000000-0000-4000-8000-000000000001', 'admin');

insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('d2000000-0000-4000-8000-000000000010', 'd1000000-0000-4000-8000-000000000010',
  'Trabajo responsable con experiencia comprobable en instalaciones eléctricas.', 8, 'draft');

select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000010', true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('d2000000-0000-4000-8000-000000000010', 'SRID=4326;POINT(-63.18 -17.78)'::extensions.geography,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob)
values ('d3000000-0000-4000-8000-000000000010', 'd2000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Instalación segura para hogares y comercios.', 'fixed', 250);

select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'approved'
where id = 'd2000000-0000-4000-8000-000000000010';

-- Clients can no longer reach the legacy flow.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000010', true);
select throws_ok('select * from public.request_worker_certification()', '42501',
  'permission denied for function request_worker_certification', 'approved worker cannot create a certification request');
select throws_ok('select * from public.get_my_worker_certification_state()', '42501',
  'permission denied for function get_my_worker_certification_state', 'worker cannot read legacy certification state');
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', true);
select throws_ok($sql$select * from public.get_public_worker_certifications(array['d2000000-0000-4000-8000-000000000010'::uuid])$sql$,
  '42501', 'permission denied for function get_public_worker_certifications', 'clients cannot read legacy public certification');
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', true);
select throws_ok('select * from public.list_admin_certification_requests(null,null,null,30)', '42501',
  'permission denied for function list_admin_certification_requests', 'administrator client cannot list legacy requests');
select throws_ok($sql$select * from public.approve_certification_request('d4000000-0000-4000-8000-000000000001'::uuid)$sql$, '42501',
  'permission denied for function approve_certification_request', 'administrator client cannot approve legacy requests');
select throws_ok($sql$select * from public.reject_certification_request('d4000000-0000-4000-8000-000000000001'::uuid)$sql$, '42501',
  'permission denied for function reject_certification_request', 'administrator client cannot reject legacy requests');
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- New rows are blocked even for the table owner; historical rows are preserved.
select throws_ok($sql$insert into public.certification_memberships (worker_id) values ('d2000000-0000-4000-8000-000000000010')$sql$,
  '55000', 'legacy certification memberships are closed; worker verification is granted by free admin approval (ADR-001)',
  'no new legacy certification rows can be inserted');
alter table public.certification_memberships disable trigger certification_memberships_block_new_rows;
insert into public.certification_memberships (worker_id, status, starts_at, expires_at)
values ('d2000000-0000-4000-8000-000000000010', 'expired', now() - interval '13 months', now() - interval '1 month');
alter table public.certification_memberships enable trigger certification_memberships_block_new_rows;
select is((select count(*)::integer from public.certification_memberships
  where worker_id = 'd2000000-0000-4000-8000-000000000010' and status = 'expired'), 1,
  'historical certification rows remain readable by the owner');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', true);
select is((select is_verified from public.get_public_worker_verifications(array['d2000000-0000-4000-8000-000000000010'::uuid])),
  true, 'an expired historical certification does not remove free verification');
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
