-- IMP-028 Fase 3 — pgTAP: perspectiva de trabajador (RF-146..RF-150, TEST-560..TEST-577).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

select ok(to_regprocedure('public.get_my_worker_mode_eligibility()') is not null, 'eligibility contract exists');
select ok((select prosecdef from pg_proc where oid = 'public.get_my_worker_mode_eligibility()'::regprocedure), 'eligibility is SECURITY DEFINER');
select ok(not has_function_privilege('anon', 'public.get_my_worker_mode_eligibility()', 'EXECUTE'), 'anonymous cannot query eligibility');
select is((select pronargs::integer from pg_proc
  where oid = 'public.get_my_worker_mode_eligibility()'::regprocedure), 0,
  'eligibility accepts no client-supplied role or id');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
select ('e8000000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'persp-' || n || '@example.invalid', now(), jsonb_build_object('first_name', 'Usuario' || n, 'last_name', 'Prueba')
from generate_series(1, 6) as n;
-- 1 cliente sin perfil; 2 aprobado; 3 borrador; 4 pendiente; 5 rechazado; 6 aprobado y luego suspendido.

select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000002', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
select ('e8100000-0000-4000-8000-00000000000' || n)::uuid, ('e8000000-0000-4000-8000-00000000000' || n)::uuid,
  'Trabajador de prueba para comprobar la perspectiva de trabajo en la aplicación.', 3, 'draft'
from generate_series(2, 6) as n;
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000006', true);
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('e8200000-0000-4000-8000-000000000006', 'e8100000-0000-4000-8000-000000000006',
  '00000000-0000-4000-8000-000000000001', 'Plomería', 'Servicio de plomería para prueba de perspectiva.', 'quote', null, true);
select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'approved' where id in ('e8100000-0000-4000-8000-000000000002', 'e8100000-0000-4000-8000-000000000006');
update public.worker_profiles set approval_status = 'pending_approval' where id = 'e8100000-0000-4000-8000-000000000004';
update public.worker_profiles set approval_status = 'rejected' where id = 'e8100000-0000-4000-8000-000000000005';

insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
values ('e8300000-0000-4000-8000-000000000001', 'e8000000-0000-4000-8000-000000000001', 'e8100000-0000-4000-8000-000000000006',
  'e8200000-0000-4000-8000-000000000006', 'Solicitud para comprobar la bandeja del trabajador.', 'Centro', 'pending');
insert into public.service_request_locations (service_request_id, exact_location, address_text)
values ('e8300000-0000-4000-8000-000000000001', extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography, 'Dirección privada');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000001', true);
select is((select is_eligible from public.get_my_worker_mode_eligibility()), false, 'customer without worker profile is not eligible');
select is((select count(*)::integer from public.list_my_service_requests('customer', 0, 12)), 1, 'customer perspective lists sent requests');
select is((select count(*)::integer from public.list_my_service_requests('worker', 0, 12)), 0, 'customer gets no worker inbox');

select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000002', true);
select is((select is_eligible from public.get_my_worker_mode_eligibility()), true, 'approved worker is eligible');
select is((select worker_id from public.get_my_worker_mode_eligibility()), 'e8100000-0000-4000-8000-000000000002'::uuid, 'eligibility returns only the own worker id');
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000003', true);
select is((select is_eligible from public.get_my_worker_mode_eligibility()), false, 'draft worker is not eligible');
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000004', true);
select is((select is_eligible from public.get_my_worker_mode_eligibility()), false, 'pending worker is not eligible');
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000005', true);
select is((select is_eligible from public.get_my_worker_mode_eligibility()), false, 'rejected worker is not eligible');

select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000006', true);
select is((select count(*)::integer from public.list_my_service_requests('worker', 0, 12)), 1, 'approved worker sees the received request');
select is((select count(*)::integer from public.list_my_service_requests('customer', 0, 12)), 0, 'approved worker in customer perspective sees no received requests');

reset role;
select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'suspended' where id = 'e8100000-0000-4000-8000-000000000006';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000006', true);
select is((select is_eligible from public.get_my_worker_mode_eligibility()), false, 'suspended worker loses eligibility');
select is((select count(*)::integer from public.list_my_service_requests('worker', 0, 12)), 0, 'suspended worker no longer lists the worker inbox');
select is((select count(*)::integer from public.list_my_bookings('worker', 0, 12)), 0, 'suspended worker no longer lists worker bookings');

reset role;
select set_config('request.jwt.claim.sub', '', true);
update public.profiles set account_status = 'suspended' where id = 'e8000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'e8000000-0000-4000-8000-000000000002', true);
select throws_ok($sql$select * from public.get_my_worker_mode_eligibility()$sql$, '42501', 'active confirmed account required',
  'suspended account cannot query eligibility');

select * from finish();
rollback;
