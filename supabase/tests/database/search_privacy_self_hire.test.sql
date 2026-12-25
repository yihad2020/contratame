-- IMP-072 pgTAP suite: approximate search distance and self-hire guards. Everything rolls back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(34);

-- Contracts.
select ok(position('private_location' in pg_get_functiondef('public.search_marketplace_workers(text,uuid,text,text,double precision,double precision,integer,text,numeric,numeric,smallint,smallint,text,integer,integer)'::regprocedure)) = 0,
  'marketplace search never reads the private location');
select ok(has_function_privilege('authenticated', 'public.search_marketplace_workers(text,uuid,text,text,double precision,double precision,integer,text,numeric,numeric,smallint,smallint,text,integer,integer)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.search_marketplace_workers(text,uuid,text,text,double precision,double precision,integer,text,numeric,numeric,smallint,smallint,text,integer,integer)', 'EXECUTE'),
  'marketplace search keeps its grants');
select ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where oid in (
    'private.prevent_self_hire()'::regprocedure, 'private.prevent_self_review()'::regprocedure)),
  'both guards are SECURITY DEFINER with an empty search_path');
select ok(not has_function_privilege('authenticated', 'private.prevent_self_hire()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.prevent_self_review()', 'EXECUTE')
  and not has_function_privilege('anon', 'private.prevent_self_hire()', 'EXECUTE')
  and not has_function_privilege('anon', 'private.prevent_self_review()', 'EXECUTE'),
  'clients cannot execute the guards');
select has_trigger('public', 'service_requests', 'service_requests_prevent_self_hire', 'requests have the self-hire guard');
select has_trigger('public', 'bookings', 'bookings_prevent_self_hire', 'bookings have the self-hire guard');
select has_trigger('public', 'reviews', 'reviews_prevent_self_review', 'reviews have the self-review guard');

-- One customer and two approved workers.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a7000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp072-customer@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('a7000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp072-worker-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Trabajadora"}'::jsonb),
  ('a7000000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp072-worker-b@example.invalid', now(), '{"first_name":"Luis","last_name":"Trabajador"}'::jsonb);

-- Both private points share a cell whose public centre is (-63.17, -17.77).
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000010', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('a7100000-0000-4000-8000-000000000010', 'a7000000-0000-4000-8000-000000000010', 'Trabajadora aprobada para comprobar la privacidad de la distancia.', 8, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('a7200000-0000-4000-8000-000000000010', 'a7100000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Instalación imp072', 'Instalación eléctrica residencial de prueba.', 'fixed', 180, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('a7100000-0000-4000-8000-000000000010', 'SRID=4326;POINT(-63.1790 -17.7790)', 'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 15000);

select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000011', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('a7100000-0000-4000-8000-000000000011', 'a7000000-0000-4000-8000-000000000011', 'Trabajador aprobado con una cobertura corta para la prueba.', 4, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('a7200000-0000-4000-8000-000000000011', 'a7100000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Cobertura imp072', 'Servicio eléctrico con cobertura de un kilómetro.', 'hourly', 60, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('a7100000-0000-4000-8000-000000000011', 'SRID=4326;POINT(-63.1790 -17.7790)', 'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 1000);

select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'approved'
where id in ('a7100000-0000-4000-8000-000000000010', 'a7100000-0000-4000-8000-000000000011');

create temporary table imp072_expected as
select
  round(extensions.st_distance(public_location, 'SRID=4326;POINT(-63.1790 -17.7790)'::extensions.geography))::integer as from_private_point,
  round(extensions.st_distance(public_location, 'SRID=4326;POINT(-63.2000 -17.8000)'::extensions.geography))::integer as from_far_point,
  round(extensions.st_distance(private_location, 'SRID=4326;POINT(-63.2000 -17.8000)'::extensions.geography))::integer as real_far_distance
from public.worker_locations where worker_id = 'a7100000-0000-4000-8000-000000000010';
create temporary table imp072_requests (label text primary key, id uuid not null);
grant select, insert on imp072_expected, imp072_requests to authenticated;

select ok((select from_private_point > 1000 and from_far_point <> real_far_distance from imp072_expected),
  'the fixture separates the private and public points by more than one kilometre');

-- Distance.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000001', true);

select is((select distance_m from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.7790, p_longitude => -63.1790)),
  (select from_private_point from imp072_expected), 'standing on the private point returns the distance to the public point');
select is((select distance_m from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.8, p_longitude => -63.2)),
  (select from_far_point from imp072_expected), 'another origin also measures from the public point');
select isnt((select distance_m from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.8, p_longitude => -63.2)),
  (select real_far_distance from imp072_expected), 'the real distance is never returned');

-- Search radius.
select is((select count(*)::integer from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.7790, p_longitude => -63.1790, p_radius_m => 1000)), 0,
  'a radius around the private point does not reveal the worker');
select is((select count(*)::integer from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.77, p_longitude => -63.17, p_radius_m => 1000)), 1,
  'the same radius around the public point includes the worker');

-- Worker coverage.
select is((select count(*)::integer from public.search_marketplace_workers(p_query => 'Cobertura imp072', p_latitude => -17.7790, p_longitude => -63.1790)), 0,
  'the coverage radius is not measured from the private point');
select is((select count(*)::integer from public.search_marketplace_workers(p_query => 'Cobertura imp072', p_latitude => -17.77, p_longitude => -63.17)), 1,
  'the coverage radius is measured from the public point');
select is((select count(*)::integer from public.search_marketplace_workers(p_query => 'Cobertura imp072')), 1,
  'searching without a location is unchanged');

-- Moving the private point inside its cell must not change anything observable.
reset role;
select set_config('request.jwt.claim.sub', '', true);
alter table public.worker_locations disable trigger validate_worker_location;
update public.worker_locations
set private_location = 'SRID=4326;POINT(-63.1620 -17.7615)',
    public_location = private.approximate_worker_location('SRID=4326;POINT(-63.1620 -17.7615)')
where worker_id = 'a7100000-0000-4000-8000-000000000010';
alter table public.worker_locations enable trigger validate_worker_location;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000001', true);
select is((select distance_m from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.7790, p_longitude => -63.1790)),
  (select from_private_point from imp072_expected), 'the distance is identical after moving within the cell (first origin)');
select is((select distance_m from public.search_marketplace_workers(p_query => 'Instalación imp072', p_latitude => -17.8, p_longitude => -63.2)),
  (select from_far_point from imp072_expected), 'the distance is identical after moving within the cell (second origin)');

-- A worker cannot request their own service.
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000010', true);
select throws_ok($sql$select * from public.create_service_request(
  'a7100000-0000-4000-8000-000000000010', 'a7200000-0000-4000-8000-000000000010', 'Solicitud a mi propio perfil', 'Centro', -17.78, -63.18, null, null, null, null)$sql$,
  '42501', 'self service request is not allowed', 'a worker cannot request their own service');
reset role;
select is((select count(*)::integer from public.service_requests where worker_id = 'a7100000-0000-4000-8000-000000000010'), 0,
  'the rejected request leaves no row');
select is((select count(*)::integer from public.notifications where profile_id = 'a7000000-0000-4000-8000-000000000010' and type = 'service_request_created'), 0,
  'the rejected request sends no notification');

-- Hiring somebody else still works, for customers and for workers.
set local role authenticated;
insert into imp072_requests select 'worker', request_id from public.create_service_request(
  'a7100000-0000-4000-8000-000000000011', 'a7200000-0000-4000-8000-000000000011', 'Un trabajador contrata a otro', 'Centro', -17.78, -63.18, null, null, null, null);
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000001', true);
insert into imp072_requests select 'customer', request_id from public.create_service_request(
  'a7100000-0000-4000-8000-000000000010', 'a7200000-0000-4000-8000-000000000010', 'Solicitud normal de una clienta', 'Centro', -17.78, -63.18, null, null, null, null);
reset role;
select set_config('request.jwt.claim.sub', '', true);
select is((select status from public.service_requests where id = (select id from imp072_requests where label = 'worker')), 'pending',
  'a worker can still hire another worker');
select is((select status from public.service_requests where id = (select id from imp072_requests where label = 'customer')), 'pending',
  'a customer can still hire the worker');

-- The tables reject it even for privileged writers.
select throws_ok($sql$insert into public.service_requests (customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
  values ('a7000000-0000-4000-8000-000000000010', 'a7100000-0000-4000-8000-000000000010', 'a7200000-0000-4000-8000-000000000010', 'Inserción directa', 'Centro', 'pending')$sql$,
  '42501', 'self service request is not allowed', 'a direct insert is rejected');
select throws_ok($sql$update public.service_requests set customer_profile_id = 'a7000000-0000-4000-8000-000000000010'
  where id = (select id from imp072_requests where label = 'customer')$sql$,
  '42501', 'self service request is not allowed', 'an existing request cannot be turned into a self-hire');

-- Rows created before this migration: a completed self-booking and an accepted self-request.
alter table public.service_requests disable trigger service_requests_prevent_self_hire;
alter table public.bookings disable trigger bookings_prevent_self_hire;
insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
select ('a7300000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid,
  case when value = 3 then 'a7000000-0000-4000-8000-000000000001'::uuid else 'a7000000-0000-4000-8000-000000000010'::uuid end,
  'a7100000-0000-4000-8000-000000000010', 'a7200000-0000-4000-8000-000000000010', 'Trabajo anterior ' || value, 'Centro', 'accepted'
from generate_series(1, 3) as value;
insert into public.quotes (id, service_request_id, revision_number, amount_bob, status)
select ('a7400000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid,
  ('a7300000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid, 1, 180, 'accepted'
from generate_series(1, 3) as value;
insert into public.bookings (id, service_request_id, accepted_quote_id, customer_profile_id, worker_id, service_title_snapshot, agreed_price_bob, scheduled_at, status, started_at, completion_requested_at, completed_at)
select replace(request.id::text, 'a73', 'a75')::uuid, request.id, replace(request.id::text, 'a73', 'a74')::uuid, request.customer_profile_id, request.worker_id,
  'Instalación imp072', 180, now() - interval '1 day', 'completed', now() - interval '3 hours', now() - interval '2 hours', now() - interval '1 hour'
from public.service_requests as request where request.id in ('a7300000-0000-4000-8000-000000000001', 'a7300000-0000-4000-8000-000000000003');
alter table public.service_requests enable trigger service_requests_prevent_self_hire;
alter table public.bookings enable trigger bookings_prevent_self_hire;

select throws_ok($sql$insert into public.bookings (id, service_request_id, accepted_quote_id, customer_profile_id, worker_id, service_title_snapshot, agreed_price_bob, scheduled_at, status, started_at, completion_requested_at, completed_at)
select replace(request.id::text, 'a73', 'a75')::uuid, request.id, replace(request.id::text, 'a73', 'a74')::uuid, request.customer_profile_id, request.worker_id,
  'Instalación imp072', 180, now() - interval '1 day', 'completed', now() - interval '3 hours', now() - interval '2 hours', now() - interval '1 hour'
from public.service_requests as request where request.id = 'a7300000-0000-4000-8000-000000000002'$sql$,
  '42501', 'self service request is not allowed', 'an earlier self-request cannot become a booking');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000010', true);
select throws_ok($sql$select * from public.create_booking_review('a7500000-0000-4000-8000-000000000001', 5::smallint, 'Excelente', false)$sql$,
  '42501', 'self review is not allowed', 'a worker cannot review an earlier self-booking');
select is((select count(*)::integer from public.list_my_pending_reviews()), 0, 'a self-booking is not offered for review');
select is((select count(*)::integer from public.list_my_rebook_options(p_booking_ids => array['a7500000-0000-4000-8000-000000000001']::uuid[])), 0,
  'a self-booking is not offered for re-booking');

select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.list_my_pending_reviews()), 1, 'the real customer still sees the pending review');
select is((select count(*)::integer from public.list_my_rebook_options(p_booking_ids => array['a7500000-0000-4000-8000-000000000003']::uuid[])), 1,
  'the real customer can still re-book');
select lives_ok($sql$select * from public.create_booking_review('a7500000-0000-4000-8000-000000000003', 5::smallint, 'Buen trabajo', false)$sql$,
  'the real customer can still review');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select is((select count(*)::integer from public.reviews where booking_id = 'a7500000-0000-4000-8000-000000000001'), 0, 'no self-review was stored');
select is((select count(*)::integer from public.reviews where booking_id = 'a7500000-0000-4000-8000-000000000003'), 1, 'the real review was stored');

select * from finish();
rollback;
