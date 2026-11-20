-- IMP-027 Fase 2 — pgTAP: reseñas con nombre o anónimas (RF-141..RF-145, TEST-530..TEST-553).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(24);

select has_column('public', 'reviews', 'is_anonymous', 'reviews stores the identity choice');
select col_not_null('public', 'reviews', 'is_anonymous', 'identity choice is mandatory');
select col_default_is('public', 'reviews', 'is_anonymous', 'false', 'existing and default reviews stay named');
select ok(to_regprocedure('public.create_booking_review(uuid,smallint,text)') is null,
  'the old three-argument overload no longer exists (no ambiguous call)');
select ok(to_regprocedure('public.get_admin_review_identity(uuid)') is not null, 'admin moderation contract exists');
select ok(not has_function_privilege('anon', 'public.get_admin_review_identity(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.review_public_display_name(uuid,boolean)', 'EXECUTE'),
  'anonymous and clients cannot reach identity helpers directly');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('e7000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rid-a@example.invalid', now(), '{"first_name":"Carla","last_name":"vargas"}'::jsonb),
  ('e7000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rid-b@example.invalid', now(), '{"first_name":"Bruno","last_name":"Paz"}'::jsonb),
  ('e7000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rid-worker@example.invalid', now(), '{"first_name":"Miguel","last_name":"Rojas"}'::jsonb),
  ('e7000000-0000-4000-8000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rid-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Revisor"}'::jsonb);
insert into public.user_roles (profile_id, role) values ('e7000000-0000-4000-8000-000000000020', 'admin');

select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000010', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('e7100000-0000-4000-8000-000000000010', 'e7000000-0000-4000-8000-000000000010',
  'Trabajador aprobado con servicios completados para reseñas reales.', 8, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('e7200000-0000-4000-8000-000000000010', 'e7100000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Servicio eléctrico completado y calificable.', 'fixed', 300, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('e7100000-0000-4000-8000-000000000010',
  extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);
select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'approved' where id = 'e7100000-0000-4000-8000-000000000010';

insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
values
  ('e7300000-0000-4000-8000-000000000001', 'e7000000-0000-4000-8000-000000000001', 'e7100000-0000-4000-8000-000000000010', 'e7200000-0000-4000-8000-000000000010', 'Trabajo con reseña nombrada', 'Santa Cruz', 'accepted'),
  ('e7300000-0000-4000-8000-000000000002', 'e7000000-0000-4000-8000-000000000002', 'e7100000-0000-4000-8000-000000000010', 'e7200000-0000-4000-8000-000000000010', 'Trabajo con reseña anónima', 'Santa Cruz', 'accepted');
insert into public.service_request_locations (service_request_id, exact_location, address_text)
select request.id, extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography, 'Dirección privada'
from public.service_requests as request where request.id::text like 'e7300000-%';
insert into public.quotes (id, service_request_id, revision_number, amount_bob, status)
values
  ('e7400000-0000-4000-8000-000000000001', 'e7300000-0000-4000-8000-000000000001', 1, 300, 'accepted'),
  ('e7400000-0000-4000-8000-000000000002', 'e7300000-0000-4000-8000-000000000002', 1, 300, 'accepted');
insert into public.bookings (
  id, service_request_id, accepted_quote_id, customer_profile_id, worker_id,
  service_title_snapshot, agreed_price_bob, scheduled_at, status, started_at, completion_requested_at, completed_at
)
select ('e7500000-0000-4000-8000-00000000000' || n)::uuid, ('e7300000-0000-4000-8000-00000000000' || n)::uuid,
  ('e7400000-0000-4000-8000-00000000000' || n)::uuid,
  ('e7000000-0000-4000-8000-00000000000' || n)::uuid, 'e7100000-0000-4000-8000-000000000010',
  'Servicio eléctrico', 300, now() - interval '1 day', 'completed',
  now() - interval '3 hours', now() - interval '2 hours', now() - interval '1 hour'
from generate_series(1, 2) as n;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000001', true);
select is((select is_anonymous from public.create_booking_review('e7500000-0000-4000-8000-000000000001', 5::smallint, 'Muy buen trabajo', false)),
  false, 'customer A publishes a named review');
select throws_ok($sql$select * from public.create_booking_review('e7500000-0000-4000-8000-000000000001', 4::smallint, 'Otra', true)$sql$,
  '23505', 'booking already has a review', 'one review per booking is preserved with the new choice');
select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000002', true);
select throws_ok($sql$select * from public.create_booking_review('e7500000-0000-4000-8000-000000000002', 4::smallint, 'x', null)$sql$,
  '22023', 'review identity choice is required', 'null identity choice is rejected');
select is((select is_anonymous from public.create_booking_review('e7500000-0000-4000-8000-000000000002', 3::smallint, 'Cumplió, pero tardó', true)),
  true, 'customer B publishes an anonymous review');

reset role;
create temporary table rid_ids as
  select id, booking_id from public.reviews where booking_id::text like 'e7500000-%';
grant select on rid_ids to authenticated;
set local role authenticated;

-- Salida pública.
select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000001', true);
select is((select review ->> 'reviewer_display_name'
  from public.get_public_worker_reputation('e7100000-0000-4000-8000-000000000010', 0, 10) reputation,
  jsonb_array_elements(reputation.reviews) review where (review ->> 'is_anonymous')::boolean = false),
  'Carla V.', 'named review shows first name and last initial computed in PostgreSQL');
select is((select review ->> 'reviewer_display_name'
  from public.get_public_worker_reputation('e7100000-0000-4000-8000-000000000010', 0, 10) reputation,
  jsonb_array_elements(reputation.reviews) review where (review ->> 'is_anonymous')::boolean),
  'Usuario anónimo', 'anonymous review shows Usuario anónimo');
select ok(not exists (select 1
  from public.get_public_worker_reputation('e7100000-0000-4000-8000-000000000010', 0, 10) reputation,
  jsonb_array_elements(reputation.reviews) review
  where review ?| array['booking_id','customer_id','customer_profile_id','profile_id','reviewer_id','first_name','last_name','email','phone','avatar_path','avatar_url']),
  'no review entry exposes identity fields');
select ok(not exists (select 1
  from public.get_public_worker_reputation('e7100000-0000-4000-8000-000000000010', 0, 10) reputation,
  jsonb_array_elements(reputation.reviews) review
  where (review ->> 'is_anonymous')::boolean and (review::text ilike '%Bruno%' or review::text ilike '%Paz%')),
  'anonymous entry contains neither name nor surname anywhere');
select is((select count(*)::integer
  from public.get_public_worker_reputation('e7100000-0000-4000-8000-000000000010', 0, 10) reputation,
  jsonb_array_elements(reputation.reviews) review,
  lateral jsonb_object_keys(review) key), 14,
  'each review entry has exactly seven allowlisted keys (reviewer_avatar_path added by IMP-029)');
select is((select review_count from public.get_public_worker_reputation('e7100000-0000-4000-8000-000000000010', 0, 10)),
  2::bigint, 'anonymous reviews still count in the aggregate');

-- Trabajador: no recibe el vínculo booking ↔ reseña anónima.
select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000010', true);
select is((select count(*)::integer from public.get_my_booking_review('e7500000-0000-4000-8000-000000000002')),
  0, 'worker cannot read an anonymous review from the booking');
select is((select count(*)::integer from public.get_my_booking_review('e7500000-0000-4000-8000-000000000001')),
  1, 'worker still reads a named review from the booking');
select ok(not exists (select 1 from public.list_my_notifications(null, null, 50)
    where notification_type = 'review_received' and navigation_target_type is not null
      and navigation_target_id = 'e7500000-0000-4000-8000-000000000002'),
  'anonymous review notification has no booking target');
select ok(exists (select 1 from public.list_my_notifications(null, null, 50)
    where notification_type = 'review_received' and navigation_target_id = 'e7500000-0000-4000-8000-000000000001'),
  'named review notification targets its booking');
select throws_ok($sql$select * from public.get_admin_review_identity((select id from rid_ids limit 1))$sql$,
  '42501', null, 'worker cannot use the admin identity contract');

select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000002', true);
select is((select is_anonymous from public.get_my_booking_review('e7500000-0000-4000-8000-000000000002')),
  true, 'the anonymous author still sees their own review');

-- Moderación.
select set_config('request.jwt.claim.sub', 'e7000000-0000-4000-8000-000000000020', true);
select is((select customer_profile_id from public.get_admin_review_identity(
  (select id from rid_ids where booking_id = 'e7500000-0000-4000-8000-000000000002'))),
  'e7000000-0000-4000-8000-000000000002'::uuid, 'active admin resolves anonymous identity for moderation');
select is((select is_anonymous from public.get_admin_review_identity(
  (select id from rid_ids where booking_id = 'e7500000-0000-4000-8000-000000000002'))),
  true, 'admin contract keeps the anonymity flag visible for moderation context');

select * from finish();
rollback;
