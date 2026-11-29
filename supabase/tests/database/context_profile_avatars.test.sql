-- IMP-037 / RF-158 / RNF-093 — contextual counterpart avatars.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(13);

select ok(to_regprocedure('public.get_context_avatar_paths(text,uuid[])') is not null,
  'context avatar contract exists');
select ok((select prosecdef from pg_proc
  where oid = 'public.get_context_avatar_paths(text,uuid[])'::regprocedure),
  'context avatar contract is SECURITY DEFINER');
select ok((select proconfig @> array['search_path=""'] from pg_proc
  where oid = 'public.get_context_avatar_paths(text,uuid[])'::regprocedure),
  'context avatar contract pins an empty search_path');
select ok(
  has_function_privilege('authenticated', 'public.get_context_avatar_paths(text,uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_context_avatar_paths(text,uuid[])', 'EXECUTE'),
  'only authenticated clients can execute the context avatar contract');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('e6000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'avatar-context-customer@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('e6000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'avatar-context-worker@example.invalid', now(), '{"first_name":"Walter","last_name":"Trabajador"}'::jsonb),
  ('e6000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'avatar-context-outsider@example.invalid', now(), '{"first_name":"Olga","last_name":"Externa"}'::jsonb);

select set_config('request.jwt.claim.sub', 'e6000000-0000-4000-8000-000000000002', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('e6100000-0000-4000-8000-000000000002', 'e6000000-0000-4000-8000-000000000002',
  'Trabajador de prueba para comprobar avatares entre participantes autorizados.', 5, 'draft');
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('e6100000-0000-4000-8000-000000000002',
  extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography,
  'Centro', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('e6200000-0000-4000-8000-000000000002', 'e6100000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica',
  'Servicio eléctrico para comprobar el contexto autorizado.', 'quote', null, true);

select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'approved'
where id = 'e6100000-0000-4000-8000-000000000002';
update public.profiles set avatar_path = case id
  when 'e6000000-0000-4000-8000-000000000001'::uuid then 'e6000000-0000-4000-8000-000000000001/a6000000-0000-4000-8000-000000000001.jpg'
  when 'e6000000-0000-4000-8000-000000000002'::uuid then 'e6000000-0000-4000-8000-000000000002/a6000000-0000-4000-8000-000000000002.jpg'
  else avatar_path end
where id in ('e6000000-0000-4000-8000-000000000001', 'e6000000-0000-4000-8000-000000000002');

insert into public.service_requests (
  id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status
) values (
  'e6300000-0000-4000-8000-000000000001', 'e6000000-0000-4000-8000-000000000001',
  'e6100000-0000-4000-8000-000000000002', 'e6200000-0000-4000-8000-000000000002',
  'Solicitud para comprobar avatares de contraparte.', 'Centro', 'pending'
);
insert into public.service_request_locations (service_request_id, exact_location, address_text)
values ('e6300000-0000-4000-8000-000000000001',
  extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography,
  'Dirección privada');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e6000000-0000-4000-8000-000000000001', true);
select is((select avatar_path from public.get_context_avatar_paths(
  'request', array['e6300000-0000-4000-8000-000000000001'::uuid])),
  'e6000000-0000-4000-8000-000000000002/a6000000-0000-4000-8000-000000000002.jpg',
  'customer receives only the worker avatar path');
select ok(private.can_read_avatar_object(
  'e6000000-0000-4000-8000-000000000002/a6000000-0000-4000-8000-000000000002.jpg'),
  'customer can read the request counterpart avatar object');

select set_config('request.jwt.claim.sub', 'e6000000-0000-4000-8000-000000000002', true);
select is((select avatar_path from public.get_context_avatar_paths(
  'request', array['e6300000-0000-4000-8000-000000000001'::uuid])),
  'e6000000-0000-4000-8000-000000000001/a6000000-0000-4000-8000-000000000001.jpg',
  'worker receives only the customer avatar path');
select ok(private.can_read_avatar_object(
  'e6000000-0000-4000-8000-000000000001/a6000000-0000-4000-8000-000000000001.jpg'),
  'worker can read the request counterpart avatar object');

select set_config('request.jwt.claim.sub', 'e6000000-0000-4000-8000-000000000003', true);
select is((select count(*)::integer from public.get_context_avatar_paths(
  'request', array['e6300000-0000-4000-8000-000000000001'::uuid])), 0,
  'unrelated account receives no context avatar row');
select ok(not private.can_read_avatar_object(
  'e6000000-0000-4000-8000-000000000001/a6000000-0000-4000-8000-000000000001.jpg'),
  'unrelated account cannot read a private customer avatar');
select throws_ok($sql$select * from public.get_context_avatar_paths(
  'unknown', array[]::uuid[])$sql$, '22023', 'invalid avatar context type',
  'invalid context type fails closed');
select throws_ok($sql$select * from public.get_context_avatar_paths(
  'request', array(select gen_random_uuid() from generate_series(1, 51)))$sql$,
  '22023', 'between 0 and 50 non-null context ids are allowed',
  'context lookup is bounded');

reset role;
set local role anon;
select throws_ok($sql$select * from public.get_context_avatar_paths(
  'request', array[]::uuid[])$sql$, '42501',
  'permission denied for function get_context_avatar_paths',
  'anonymous caller cannot inspect context avatars');

select * from finish();
rollback;
