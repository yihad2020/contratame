-- WhatsApp contact RPC pgTAP suite. All fixtures roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(13);

select ok(to_regprocedure('public.get_public_worker_whatsapp_contact(uuid)') is not null,
  'WhatsApp contact RPC exists');
select ok((select prosecdef from pg_proc where oid = 'public.get_public_worker_whatsapp_contact(uuid)'::regprocedure),
  'WhatsApp contact RPC is SECURITY DEFINER');
select ok(exists (select 1 from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid = 'public.get_public_worker_whatsapp_contact(uuid)'::regprocedure
    and setting = 'search_path=""'), 'WhatsApp contact RPC has an empty search_path');
select ok(has_function_privilege('authenticated', 'public.get_public_worker_whatsapp_contact(uuid)', 'EXECUTE'),
  'authenticated clients may execute the WhatsApp contact RPC');
select ok(not has_function_privilege('anon', 'public.get_public_worker_whatsapp_contact(uuid)', 'EXECUTE'),
  'anonymous clients cannot execute the WhatsApp contact RPC');
select is((select (array_length(proallargtypes, 1) - pronargs)::integer
  from pg_proc where oid = 'public.get_public_worker_profile(uuid)'::regprocedure), 11,
  'MOD-05 profile RPC keeps its eleven-column allowlist without contact data');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-customer@example.invalid', now(), '{"first_name":"Cliente","last_name":"Activo"}'::jsonb),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-suspended@example.invalid', now(), '{"first_name":"Cliente","last_name":"Suspendido"}'::jsonb),
  ('60000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-worker@example.invalid', now(), '{"first_name":"Ana","last_name":"Lopez","phone":"+591 700-00000"}'::jsonb),
  ('60000000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-draft@example.invalid', now(), '{"first_name":"Luis","last_name":"Rojas","phone":"+59171111111"}'::jsonb),
  ('60000000-0000-4000-8000-000000000012', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-nophone@example.invalid', now(), '{"first_name":"Marta","last_name":"Vega"}'::jsonb);

update public.profiles set account_status = 'suspended'
where id = '60000000-0000-4000-8000-000000000002';

insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values
  ('61000000-0000-4000-8000-000000000010', '60000000-0000-4000-8000-000000000010', 'Especialista en instalaciones electricas residenciales con trabajo responsable.', 8, 'draft'),
  ('61000000-0000-4000-8000-000000000011', '60000000-0000-4000-8000-000000000011', 'Plomero con experiencia en reparaciones domiciliarias y mantenimiento general.', 4, 'draft'),
  ('61000000-0000-4000-8000-000000000012', '60000000-0000-4000-8000-000000000012', 'Limpieza de hogares y oficinas con atencion cuidadosa y puntual en cada visita.', 3, 'draft');

-- Create private child data through the real owner/state guards while draft.
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000010","role":"authenticated"}', true);
insert into public.worker_locations (
  worker_id, private_location, public_location, public_area_label, city, department, country_code, service_radius_m
) values ('61000000-0000-4000-8000-000000000010', 'SRID=4326;POINT(-63.1800 -17.7800)'::extensions.geography, null,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 12000);
insert into public.worker_services (worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('61000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Servicio de prueba', 'Servicio activo para la prueba de contacto.', 'fixed', 100, true);

select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000011","role":"authenticated"}', true);
insert into public.worker_locations (
  worker_id, private_location, public_location, public_area_label, city, department, country_code, service_radius_m
) values ('61000000-0000-4000-8000-000000000011', 'SRID=4326;POINT(-63.1800 -17.7800)'::extensions.geography, null,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 12000);
insert into public.worker_services (worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('61000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Servicio de prueba', 'Servicio activo para la prueba de contacto.', 'fixed', 100, true);

select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000012', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000012","role":"authenticated"}', true);
insert into public.worker_locations (
  worker_id, private_location, public_location, public_area_label, city, department, country_code, service_radius_m
) values ('61000000-0000-4000-8000-000000000012', 'SRID=4326;POINT(-63.1800 -17.7800)'::extensions.geography, null,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 12000);
insert into public.worker_services (worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('61000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'Servicio de prueba', 'Servicio activo para la prueba de contacto.', 'fixed', 100, true);

select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

update public.worker_profiles set approval_status = 'approved'
where id in ('61000000-0000-4000-8000-000000000010', '61000000-0000-4000-8000-000000000012');

set local role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000010'), '+59170000000',
  'active customer receives the normalized phone of an eligible worker');
select is(public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000012'), null,
  'eligible worker without phone returns null');
select is(public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000011'), null,
  'worker that is not approved returns null');
select is(public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000099'), null,
  'unknown worker returns null');

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
update public.worker_profiles set approval_status = 'suspended'
where id = '61000000-0000-4000-8000-000000000010';
set local role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000010'), null,
  'suspended worker no longer exposes a phone');
set local role authenticated;

select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000010')$$,
  '42501', 'active confirmed account required', 'suspended caller is rejected');

reset role;
set local role anon;
select throws_ok(
  $$select public.get_public_worker_whatsapp_contact('61000000-0000-4000-8000-000000000010')$$,
  '42501', null, 'anonymous caller cannot execute the RPC');

select * from finish();
rollback;
