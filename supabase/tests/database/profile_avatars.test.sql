-- IMP-029 Fase 4 — pgTAP: avatares privados (RF-151..RF-157, RNF-091..RNF-092, TEST-580..TEST-605).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(30);

select is((select public from storage.buckets where id = 'avatars'), false, 'avatars bucket is private');
select is((select file_size_limit from storage.buckets where id = 'avatars'), 2097152::bigint, 'avatars bucket limits objects to 2 MB');
select is((select allowed_mime_types from storage.buckets where id = 'avatars'), array['image/jpeg', 'image/png', 'image/webp'], 'avatars bucket allows only images');
select ok((select prosecdef from pg_proc where oid = 'public.set_my_avatar(text)'::regprocedure), 'set_my_avatar is SECURITY DEFINER');
select ok(not has_function_privilege('anon', 'public.set_my_avatar(text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_worker_avatar_paths(uuid[])', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.review_public_avatar_path(uuid,boolean)', 'EXECUTE'),
  'anonymous callers and clients cannot reach avatar helpers');
select ok(not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
  and policyname like 'avatars_%' and cmd = 'UPDATE'), 'avatar objects are immutable (no UPDATE policy)');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('e9000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'av-a@example.invalid', now(), '{"first_name":"Carla","last_name":"vargas"}'::jsonb),
  ('e9000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'av-b@example.invalid', now(), '{"first_name":"Bruno","last_name":"Paz"}'::jsonb),
  ('e9000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'av-worker@example.invalid', now(), '{"first_name":"Miguel","last_name":"Rojas"}'::jsonb),
  ('e9000000-0000-4000-8000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'av-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Revisor"}'::jsonb);
insert into public.user_roles (profile_id, role) values ('e9000000-0000-4000-8000-000000000020', 'admin');

select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000010', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('e9100000-0000-4000-8000-000000000010', 'e9000000-0000-4000-8000-000000000010',
  'Trabajador aprobado con servicios completados para reseñas reales.', 8, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('e9200000-0000-4000-8000-000000000010', 'e9100000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Servicio eléctrico completado y calificable.', 'fixed', 300, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('e9100000-0000-4000-8000-000000000010',
  extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);
select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles set approval_status = 'approved' where id = 'e9100000-0000-4000-8000-000000000010';

insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
values
  ('e9300000-0000-4000-8000-000000000001', 'e9000000-0000-4000-8000-000000000001', 'e9100000-0000-4000-8000-000000000010', 'e9200000-0000-4000-8000-000000000010', 'Trabajo con reseña nombrada', 'Santa Cruz', 'accepted'),
  ('e9300000-0000-4000-8000-000000000002', 'e9000000-0000-4000-8000-000000000002', 'e9100000-0000-4000-8000-000000000010', 'e9200000-0000-4000-8000-000000000010', 'Trabajo con reseña anónima', 'Santa Cruz', 'accepted');
insert into public.service_request_locations (service_request_id, exact_location, address_text)
select request.id, extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography, 'Dirección privada'
from public.service_requests as request where request.id::text like 'e9300000-%';
insert into public.quotes (id, service_request_id, revision_number, amount_bob, status)
values
  ('e9400000-0000-4000-8000-000000000001', 'e9300000-0000-4000-8000-000000000001', 1, 300, 'accepted'),
  ('e9400000-0000-4000-8000-000000000002', 'e9300000-0000-4000-8000-000000000002', 1, 300, 'accepted');
insert into public.bookings (
  id, service_request_id, accepted_quote_id, customer_profile_id, worker_id,
  service_title_snapshot, agreed_price_bob, scheduled_at, status, started_at, completion_requested_at, completed_at
)
select ('e9500000-0000-4000-8000-00000000000' || n)::uuid, ('e9300000-0000-4000-8000-00000000000' || n)::uuid,
  ('e9400000-0000-4000-8000-00000000000' || n)::uuid,
  ('e9000000-0000-4000-8000-00000000000' || n)::uuid, 'e9100000-0000-4000-8000-000000000010',
  'Servicio eléctrico', 300, now() - interval '1 day', 'completed',
  now() - interval '3 hours', now() - interval '2 hours', now() - interval '1 hour'
from generate_series(1, 2) as n;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000001', true);
select is((select is_anonymous from public.create_booking_review('e9500000-0000-4000-8000-000000000001', 5::smallint, 'Muy buen trabajo', false)),
  false, 'customer A publishes a named review');
select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000002', true);
select is((select is_anonymous from public.create_booking_review('e9500000-0000-4000-8000-000000000002', 3::smallint, 'Cumplió, pero tardó', true)),
  true, 'customer B publishes an anonymous review');

reset role;
-- Objetos subidos (como postgres) en las carpetas de cada dueño.
insert into storage.objects (bucket_id, name) values
  ('avatars', 'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000001.jpg'),
  ('avatars', 'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000002.jpg'),
  ('avatars', 'e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg'),
  ('avatars', 'e9000000-0000-4000-8000-000000000002/a1000000-0000-4000-8000-000000000004.jpg'),
  ('avatars', 'e9000000-0000-4000-8000-000000000003/a1000000-0000-4000-8000-000000000005.jpg');
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values ('e9000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'av-c@example.invalid', now(), '{"first_name":"Clara","last_name":"Suárez"}'::jsonb)
on conflict (id) do nothing;
set local role authenticated;

-- Trabajador W.
select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000010', true);
select throws_ok($sql$select * from public.set_my_avatar('e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg')$sql$,
  '22023', 'avatar path must belong to the caller', 'cannot point the avatar at another user folder');
select throws_ok($sql$select * from public.set_my_avatar('e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-0000000000ff.jpg')$sql$,
  '22023', 'avatar object not found', 'cannot point the avatar at a missing object');
select throws_ok($sql$select * from public.set_my_avatar('https://example.invalid/foto.jpg')$sql$,
  '22023', 'avatar path must belong to the caller', 'URLs are rejected; only paths are stored');
select is((select previous_avatar_path from public.set_my_avatar('e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000001.jpg')),
  null, 'first avatar has no previous path');
select is((select previous_avatar_path from public.set_my_avatar('e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000002.jpg')),
  'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000001.jpg', 'replacing returns the previous path for cleanup');
select throws_ok($sql$insert into storage.objects (bucket_id, name) values ('avatars', 'e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-0000000000aa.jpg')$sql$,
  '42501', null, 'cannot upload into another user folder');
select lives_ok($sql$insert into storage.objects (bucket_id, name) values ('avatars', 'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-0000000000bb.jpg')$sql$,
  'can upload into the own folder');
select throws_ok(
  $sql$delete from storage.objects
    where bucket_id = 'avatars'
      and name = 'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000002.jpg'$sql$,
  '42501',
  'Direct deletion from storage tables is not allowed. Use the Storage API instead.',
  'raw SQL cannot bypass the Storage API deletion guard'
);
select is((select count(*)::integer from storage.objects
  where bucket_id = 'avatars' and name = 'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000002.jpg'),
  1, 'the current avatar cannot be deleted directly');

select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000001', true);
select lives_ok($sql$select * from public.set_my_avatar('e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg')$sql$, 'customer A sets an avatar');
select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000002', true);
select lives_ok($sql$select * from public.set_my_avatar('e9000000-0000-4000-8000-000000000002/a1000000-0000-4000-8000-000000000004.jpg')$sql$, 'customer B sets an avatar');

-- Lectura desde un tercero C.
select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000003', true);
select ok(private.can_read_avatar_object('e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000002.jpg'),
  'a public worker current avatar is readable');
select ok(not private.can_read_avatar_object('e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000001.jpg'),
  'a replaced worker avatar is not readable by others');
select ok(private.can_read_avatar_object('e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg'),
  'the avatar of a named reviewer is readable');
select ok(not private.can_read_avatar_object('e9000000-0000-4000-8000-000000000002/a1000000-0000-4000-8000-000000000004.jpg'),
  'the avatar of a customer with only anonymous reviews is not readable');
select ok(private.can_read_avatar_object('e9000000-0000-4000-8000-000000000003/a1000000-0000-4000-8000-000000000005.jpg'),
  'the owner can read objects in the own folder');
select is((select reviewer_avatar_path
  from (select review ->> 'reviewer_avatar_path' as reviewer_avatar_path, (review ->> 'is_anonymous')::boolean as anon
        from public.get_public_worker_reputation('e9100000-0000-4000-8000-000000000010', 0, 10) reputation,
        jsonb_array_elements(reputation.reviews) review) entries where entries.anon),
  null, 'anonymous reviews never carry an avatar path');
select is((select reviewer_avatar_path
  from (select review ->> 'reviewer_avatar_path' as reviewer_avatar_path, (review ->> 'is_anonymous')::boolean as anon
        from public.get_public_worker_reputation('e9100000-0000-4000-8000-000000000010', 0, 10) reputation,
        jsonb_array_elements(reputation.reviews) review) entries where not entries.anon),
  'e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg', 'named reviews carry the reviewer avatar path');
select is((select avatar_path from public.get_worker_avatar_paths(array['e9100000-0000-4000-8000-000000000010'::uuid])),
  'e9000000-0000-4000-8000-000000000010/a1000000-0000-4000-8000-000000000002.jpg', 'worker avatar projection returns the public worker path');
select throws_ok($sql$select * from public.get_worker_avatar_paths(array(select gen_random_uuid() from generate_series(1, 51)))$sql$,
  '22023', 'between 0 and 50 worker ids are allowed', 'worker avatar projection is bounded');

select set_config('request.jwt.claim.sub', 'e9000000-0000-4000-8000-000000000001', true);
select is(public.clear_my_avatar(), 'e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg', 'clear returns the previous path');
reset role;
select is((select avatar_path from public.profiles where id = 'e9000000-0000-4000-8000-000000000001'), null, 'clear removes the stored path');

select * from finish();
rollback;
