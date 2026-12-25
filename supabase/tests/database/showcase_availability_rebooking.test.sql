-- IMP-071 pgTAP suite: portfolio limit, availability, favorites on cards, re-booking and
-- pending reviews. All fixtures roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(76);

-- Contracts.
select has_table('public', 'worker_daily_availability', 'daily availability table exists');
select ok((select relrowsecurity from pg_class where oid = 'public.worker_daily_availability'::regclass), 'daily availability has RLS enabled');
select ok(has_table_privilege('authenticated', 'public.worker_daily_availability', 'SELECT')
  and not has_table_privilege('authenticated', 'public.worker_daily_availability', 'INSERT')
  and not has_table_privilege('authenticated', 'public.worker_daily_availability', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.worker_daily_availability', 'DELETE')
  and not has_table_privilege('anon', 'public.worker_daily_availability', 'SELECT'), 'daily availability is only written through its RPC');
select ok(exists (select 1 from pg_trigger where tgrelid = 'public.worker_daily_availability'::regclass
  and tgname = 'backup_journal_worker_daily_availability'), 'daily availability is covered by the backup journal');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.get_my_worker_availability_today()'::regprocedure)
  and has_function_privilege('authenticated', 'public.get_my_worker_availability_today()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_my_worker_availability_today()', 'EXECUTE'), 'get_my_worker_availability_today is a pinned SECURITY DEFINER for authenticated only');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.set_my_worker_availability_today(boolean)'::regprocedure)
  and has_function_privilege('authenticated', 'public.set_my_worker_availability_today(boolean)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.set_my_worker_availability_today(boolean)', 'EXECUTE'), 'set_my_worker_availability_today is a pinned SECURITY DEFINER for authenticated only');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.set_my_worker_schedule(smallint[],time,time)'::regprocedure)
  and has_function_privilege('authenticated', 'public.set_my_worker_schedule(smallint[],time,time)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.set_my_worker_schedule(smallint[],time,time)', 'EXECUTE'), 'set_my_worker_schedule is a pinned SECURITY DEFINER for authenticated only');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.get_public_worker_summaries(uuid[])'::regprocedure)
  and has_function_privilege('authenticated', 'public.get_public_worker_summaries(uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_public_worker_summaries(uuid[])', 'EXECUTE'), 'get_public_worker_summaries is a pinned SECURITY DEFINER for authenticated only');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.list_my_favorite_worker_ids(uuid[])'::regprocedure)
  and has_function_privilege('authenticated', 'public.list_my_favorite_worker_ids(uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.list_my_favorite_worker_ids(uuid[])', 'EXECUTE'), 'list_my_favorite_worker_ids is a pinned SECURITY DEFINER for authenticated only');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.list_my_rebook_options(uuid[],uuid[])'::regprocedure)
  and has_function_privilege('authenticated', 'public.list_my_rebook_options(uuid[],uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.list_my_rebook_options(uuid[],uuid[])', 'EXECUTE'), 'list_my_rebook_options is a pinned SECURITY DEFINER for authenticated only');
select ok((select prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.list_my_pending_reviews(integer)'::regprocedure)
  and has_function_privilege('authenticated', 'public.list_my_pending_reviews(integer)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.list_my_pending_reviews(integer)', 'EXECUTE'), 'list_my_pending_reviews is a pinned SECURITY DEFINER for authenticated only');
select ok(not has_function_privilege('authenticated', 'private.worker_available_on(uuid,timestamp)', 'EXECUTE'), 'internal availability helper is not callable by clients');

-- Two customers, one suspended customer, two workers that get approved and one pending.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a7100000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'showcase-customer-a@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('a7100000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'showcase-customer-b@example.invalid', now(), '{"first_name":"Bruno","last_name":"Cliente"}'::jsonb),
  ('a7100000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'showcase-suspended@example.invalid', now(), '{"first_name":"Sara","last_name":"Cliente"}'::jsonb),
  ('a7100000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'showcase-worker-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Lopez"}'::jsonb),
  ('a7100000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'showcase-worker-b@example.invalid', now(), '{"first_name":"Omar","last_name":"Rojas"}'::jsonb),
  ('a7100000-0000-4000-8000-000000000012', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'showcase-worker-c@example.invalid', now(), '{"first_name":"Luis","last_name":"Vega"}'::jsonb);
update public.profiles set account_status = 'suspended' where id = 'a7100000-0000-4000-8000-000000000003';

select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000010","role":"authenticated"}', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('a7110000-0000-4000-8000-000000000010', 'a7100000-0000-4000-8000-000000000010', 'Especialista en instalaciones domiciliarias con trabajo ordenado y puntual.', 6, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values
  ('a7120000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Instalación y revisión eléctrica en domicilios.', 'fixed', 300, true),
  ('a7120000-0000-4000-8000-000000000110', 'a7110000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Revisión de tableros', 'Revisión completa de tableros eléctricos en domicilios.', 'fixed', 200, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('a7110000-0000-4000-8000-000000000010', 'SRID=4326;POINT(-63.18 -17.78)'::extensions.geography, 'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);

select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000011","role":"authenticated"}', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('a7110000-0000-4000-8000-000000000011', 'a7100000-0000-4000-8000-000000000011', 'Especialista en instalaciones domiciliarias con trabajo ordenado y puntual.', 6, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values
  ('a7120000-0000-4000-8000-000000000011', 'a7110000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Instalación y revisión eléctrica en domicilios.', 'fixed', 300, true),
  ('a7120000-0000-4000-8000-000000000111', 'a7110000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Revisión de tableros', 'Revisión completa de tableros eléctricos en domicilios.', 'fixed', 200, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('a7110000-0000-4000-8000-000000000011', 'SRID=4326;POINT(-63.18 -17.78)'::extensions.geography, 'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);

select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000012', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000012","role":"authenticated"}', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('a7110000-0000-4000-8000-000000000012', 'a7100000-0000-4000-8000-000000000012', 'Especialista en instalaciones domiciliarias con trabajo ordenado y puntual.', 6, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values
  ('a7120000-0000-4000-8000-000000000012', 'a7110000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Instalación y revisión eléctrica en domicilios.', 'fixed', 300, true),
  ('a7120000-0000-4000-8000-000000000112', 'a7110000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'Revisión de tableros', 'Revisión completa de tableros eléctricos en domicilios.', 'fixed', 200, true);
insert into public.worker_locations (worker_id, private_location, public_area_label, city, department, country_code, service_radius_m)
values ('a7110000-0000-4000-8000-000000000012', 'SRID=4326;POINT(-63.18 -17.78)'::extensions.geography, 'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 10000);
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
update public.worker_profiles set approval_status = 'approved' where id in ('a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000011');
update public.worker_profiles set approval_status = 'pending_approval' where id = 'a7110000-0000-4000-8000-000000000012';

-- Portfolio: an approved worker maintains their own photos, up to four.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select lives_ok($q$insert into storage.objects (bucket_id, name, metadata) values ('worker-portfolio', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000001/image.jpg', '{"mimetype":"image/jpeg"}'::jsonb)$q$, 'approved worker uploads an image to their own folder');
select throws_ok($q$insert into storage.objects (bucket_id, name, metadata) values ('worker-portfolio', 'a7110000-0000-4000-8000-000000000011/a7130000-0000-4000-8000-000000000002/image.jpg', '{"mimetype":"image/jpeg"}'::jsonb)$q$, '42501', null, 'approved worker cannot upload to another folder');
select lives_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000001', 'a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000001/image.jpg', 'Trabajo terminado', 1)$q$, 'approved worker publishes a photo');
select lives_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000002', 'a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000002/image.jpg', 'Trabajo terminado', 2)$q$, 'second photo is accepted');
select lives_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000003', 'a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000003/image.jpg', 'Trabajo terminado', 3)$q$, 'third photo is accepted');
select lives_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000004', 'a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000004/image.jpg', 'Trabajo terminado', 4)$q$, 'fourth photo is accepted');
select throws_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000005', 'a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000005/image.jpg', 'Trabajo terminado', 5)$q$, '22023', 'portfolio supports at most 4 items', 'fifth photo is rejected by the database');
select throws_ok($q$insert into storage.objects (bucket_id, name, metadata) values ('worker-portfolio', 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000005/image.jpg', '{"mimetype":"image/jpeg"}'::jsonb)$q$, '42501', null, 'storage rejects another upload when the portfolio is full');
select throws_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000006', 'a7110000-0000-4000-8000-000000000011', 'a7110000-0000-4000-8000-000000000011/a7130000-0000-4000-8000-000000000006/image.jpg', 'Trabajo terminado', 6)$q$, '42501', 'worker ownership required', 'worker cannot add photos to another worker');
update public.worker_portfolio_items set title = 'Título cambiado' where id = 'a7130000-0000-4000-8000-000000000001';
select is((select title from public.worker_portfolio_items where id = 'a7130000-0000-4000-8000-000000000001'), 'Trabajo terminado', 'published photos are not edited in place');
update public.worker_profiles set bio = 'Biografía cambiada después de la aprobación sin revisión administrativa.' where id = 'a7110000-0000-4000-8000-000000000010';
update public.worker_services set title = 'Servicio cambiado' where worker_id = 'a7110000-0000-4000-8000-000000000010';
select ok((select bio like 'Especialista%' from public.worker_profiles where id = 'a7110000-0000-4000-8000-000000000010')
  and not exists (select 1 from public.worker_services where title = 'Servicio cambiado'), 'bio and services stay locked after approval');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'worker-portfolio' and name = 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000001/image.jpg';
select is((select count(*)::integer from storage.objects where name = 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000001/image.jpg'), 1, 'a published photo keeps its file');
delete from public.worker_portfolio_items where id = 'a7130000-0000-4000-8000-000000000001';
select is((select count(*)::integer from public.worker_portfolio_items where worker_id = 'a7110000-0000-4000-8000-000000000010'), 3, 'approved worker deletes their own photo');
delete from storage.objects where bucket_id = 'worker-portfolio' and name = 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000001/image.jpg';
select is((select count(*)::integer from storage.objects where name = 'a7110000-0000-4000-8000-000000000010/a7130000-0000-4000-8000-000000000001/image.jpg'), 0, 'the file of a deleted photo can be cleaned');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000011","role":"authenticated"}', true);
select is((select count(*)::integer from public.worker_portfolio_items where worker_id = 'a7110000-0000-4000-8000-000000000010'), 0, 'another worker cannot read the table directly');
delete from public.worker_portfolio_items where worker_id = 'a7110000-0000-4000-8000-000000000010';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000012', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000012","role":"authenticated"}', true);
select throws_ok($q$insert into public.worker_portfolio_items (id, worker_id, storage_path, title, sort_order) values ('a7130000-0000-4000-8000-000000000007', 'a7110000-0000-4000-8000-000000000012', 'a7110000-0000-4000-8000-000000000012/a7130000-0000-4000-8000-000000000007/image.jpg', 'Trabajo terminado', 7)$q$, '55000', 'worker onboarding is read-only in the current state', 'pending worker cannot change photos');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select jsonb_array_length(portfolio) from public.get_public_worker_profile('a7110000-0000-4000-8000-000000000010')), 3, 'customers see the published photos and other workers could not delete them');

-- Availability of today. Schedules use a fixed local clock through the private helper.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select is((select is_available_today from public.get_my_worker_availability_today()), null::boolean, 'without schedule or answer nothing is claimed');
select lives_ok($q$select public.set_my_worker_schedule('{1,2,3,4,5,6}'::smallint[], '08:00', '18:00')$q$, 'approved worker sets the same hours for several days');
select is((select count(*)::integer from public.worker_availability where worker_id = 'a7110000-0000-4000-8000-000000000010'), 6, 'one range is stored per chosen day');
select lives_ok($q$select public.set_my_worker_schedule('{6}'::smallint[], '08:00', '12:00')$q$, 'one day can change on its own');
select ok((select count(*) = 6 and bool_and(case when day_of_week = 6 then end_time = '12:00' else end_time = '18:00' end)
  from public.worker_availability where worker_id = 'a7110000-0000-4000-8000-000000000010'), 'only the chosen day is replaced');
select lives_ok($q$select public.set_my_worker_schedule('{6}'::smallint[])$q$, 'one day can be cleared');
select is((select count(*)::integer from public.worker_availability where worker_id = 'a7110000-0000-4000-8000-000000000010'), 5, 'the cleared day has no hours');
select throws_ok($q$select public.set_my_worker_schedule('{7}'::smallint[], '08:00', '12:00')$q$, '22023', 'between 1 and 7 valid days are required', 'invalid day is rejected');
select throws_ok($q$select public.set_my_worker_schedule('{1}'::smallint[], '08:15', '12:00')$q$, '22023', 'availability must use 30-minute increments', 'schedule keeps the 30-minute rule');
select throws_ok($q$select public.set_my_worker_schedule('{1}'::smallint[], '08:00')$q$, '22023', 'start and end time must be supplied together', 'incomplete hours are rejected');
select throws_ok($q$insert into public.worker_availability (worker_id, day_of_week, start_time, end_time) values ('a7110000-0000-4000-8000-000000000010', 0, '08:00', '12:00')$q$, '42501', null, 'approved schedule changes go through the RPC');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
select ok(private.worker_available_on('a7110000-0000-4000-8000-000000000010', '2026-12-28 09:00'), 'Monday morning is available by schedule');
select ok(not private.worker_available_on('a7110000-0000-4000-8000-000000000010', '2026-12-28 18:30'), 'after the last hour the worker is not available today');
select ok(not private.worker_available_on('a7110000-0000-4000-8000-000000000010', '2026-12-27 09:00'), 'Sunday without hours is not available');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select results_eq($q$select * from public.set_my_worker_availability_today(false)$q$, $q$values (false, true)$q$, 'worker answers not available today');
select results_eq($q$select * from public.set_my_worker_availability_today(true)$q$, $q$values (true, true)$q$, 'worker answers available today');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select ok((select is_available_today from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010']::uuid[])), 'customers see the answer of today');
select is((select jsonb_array_length(availability) from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010']::uuid[])), 5, 'customers see the weekly schedule');
select is((select count(*)::integer from public.worker_daily_availability), 0, 'customers cannot read the internal table');
select throws_ok($q$select * from public.set_my_worker_availability_today(true)$q$, 'P0002', 'worker profile not found', 'an account without worker profile cannot answer');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
update public.worker_daily_availability set effective_on = effective_on - 1 where worker_id = 'a7110000-0000-4000-8000-000000000010';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select ok(not (select is_manual from public.get_my_worker_availability_today()), 'the answer expires on the next Bolivian day');
select ok(not (select is_manual from public.set_my_worker_availability_today(null)), 'worker can return to the weekly schedule');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000012', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000012","role":"authenticated"}', true);
select throws_ok($q$select * from public.set_my_worker_availability_today(true)$q$, '55000', 'worker onboarding is read-only in the current state', 'pending worker cannot change availability');

-- Completed work: four completed bookings of customer A with worker A, one scheduled,
-- one completed with worker B and one completed by customer B.
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
select ('a7140000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid,
  case when value = 7 then 'a7100000-0000-4000-8000-000000000002'::uuid else 'a7100000-0000-4000-8000-000000000001'::uuid end,
  case when value = 6 then 'a7110000-0000-4000-8000-000000000011'::uuid else 'a7110000-0000-4000-8000-000000000010'::uuid end,
  case when value = 6 then 'a7120000-0000-4000-8000-000000000011'::uuid else 'a7120000-0000-4000-8000-000000000010'::uuid end,
  'Trabajo de prueba ' || value, 'Santa Cruz', 'accepted'
from generate_series(1, 7) as value;
insert into public.service_request_locations (service_request_id, exact_location)
select id, 'SRID=4326;POINT(-63.18 -17.78)'::extensions.geography
from public.service_requests where id::text like 'a7140000-%';
insert into public.quotes (id, service_request_id, revision_number, amount_bob, status)
select ('a7150000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid,
  ('a7140000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid, 1, 300, 'accepted'
from generate_series(1, 7) as value;
insert into public.bookings (id, service_request_id, accepted_quote_id, customer_profile_id, worker_id,
  service_title_snapshot, agreed_price_bob, scheduled_at, status, started_at, completion_requested_at, completed_at)
select ('a7170000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid, request.id,
  ('a7150000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid, request.customer_profile_id, request.worker_id,
  'Instalación eléctrica', 300, now() - interval '1 day',
  case when value = 5 then 'scheduled' else 'completed' end,
  case when value <> 5 then now() - interval '20 hours' end,
  case when value <> 5 then now() - interval '19 hours' end,
  case when value <> 5 then now() - make_interval(hours => value) end
from generate_series(1, 7) as value
join public.service_requests as request on request.id = ('a7140000-0000-4000-8000-' || lpad(value::text, 12, '0'))::uuid;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select results_eq($q$select average_rating, review_count, completed_booking_count from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010']::uuid[])$q$,
  $q$values (null::numeric, 0::bigint, 5::bigint)$q$, 'completed work is counted before any review exists');
select is((select count(*)::integer from public.list_my_pending_reviews()), 5, 'customer owes one review per completed booking');
select is((select booking_id from public.list_my_pending_reviews(1)), 'a7170000-0000-4000-8000-000000000001'::uuid, 'the most recent completed work comes first');
select is((select worker_display_name from public.list_my_pending_reviews(1)), 'Ana L.', 'the worker name is minimized');
select lives_ok($q$select * from public.create_booking_review('a7170000-0000-4000-8000-000000000001', 5::smallint, null)$q$, 'customer reviews the first work');
select lives_ok($q$select * from public.create_booking_review('a7170000-0000-4000-8000-000000000002', 4::smallint, null)$q$, 'customer reviews the second work');
select ok(not exists (select 1 from public.list_my_pending_reviews() where booking_id in ('a7170000-0000-4000-8000-000000000001', 'a7170000-0000-4000-8000-000000000002')), 'reviewed work is no longer pending');
select results_eq($q$select average_rating, review_count, completed_booking_count from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010']::uuid[])$q$,
  $q$values (4.50::numeric, 2::bigint, 5::bigint)$q$, 'average, reviews and completed work come from real rows');
select ok((select summary.average_rating = reputation.average_rating and summary.review_count = reputation.review_count
  from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010']::uuid[]) as summary
  join public.get_public_worker_reputation('a7110000-0000-4000-8000-000000000010') as reputation using (worker_id)), 'summary matches the public reputation');
select is((select count(*)::integer from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000012']::uuid[])), 1, 'workers that are not public have no summary');
select throws_ok($q$select * from public.get_public_worker_summaries('{}'::uuid[])$q$, '22023', 'between 1 and 50 worker ids are required', 'summary batches are bounded');

-- Re-booking.
select results_eq($q$select booking_id, worker_id, service_id from public.list_my_rebook_options(array['a7170000-0000-4000-8000-000000000003', 'a7170000-0000-4000-8000-000000000005', 'a7170000-0000-4000-8000-000000000007']::uuid[])$q$,
  $q$values ('a7170000-0000-4000-8000-000000000003'::uuid, 'a7110000-0000-4000-8000-000000000010'::uuid, 'a7120000-0000-4000-8000-000000000010'::uuid)$q$, 'only own completed bookings can be re-booked, with their service');
select is((select booking_id from public.list_my_rebook_options(null, array['a7110000-0000-4000-8000-000000000010']::uuid[])), 'a7170000-0000-4000-8000-000000000001'::uuid, 'by worker, the latest completed booking is used');
select throws_ok($q$select * from public.list_my_rebook_options()$q$, '22023', 'between 1 and 50 ids are required', 're-booking lookup needs ids');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
alter table public.worker_services disable trigger user;
update public.worker_services set active = false where id = 'a7120000-0000-4000-8000-000000000010';
alter table public.worker_services enable trigger user;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select service_id from public.list_my_rebook_options(array['a7170000-0000-4000-8000-000000000003']::uuid[])), 'a7120000-0000-4000-8000-000000000110'::uuid, 'an inactive service falls back to the same category');

-- Favorites on cards.
select lives_ok($q$select * from public.add_worker_favorite('a7110000-0000-4000-8000-000000000010')$q$, 'customer saves a favorite');
select is(public.list_my_favorite_worker_ids(array['a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000011']::uuid[]), array['a7110000-0000-4000-8000-000000000010']::uuid[], 'only own favorites are marked');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is(public.list_my_favorite_worker_ids(array['a7110000-0000-4000-8000-000000000010', 'a7110000-0000-4000-8000-000000000011']::uuid[]), '{}'::uuid[], 'another customer does not see them');
select is((select count(*)::integer from public.list_my_pending_reviews()), 1, 'another customer only owes their own review');

-- Losing eligibility closes every public surface.
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);
update public.worker_profiles set approval_status = 'suspended' where id = 'a7110000-0000-4000-8000-000000000010';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::integer from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000010']::uuid[])), 0, 'suspended worker has no public summary');
select is((select count(*)::integer from public.list_my_rebook_options(array['a7170000-0000-4000-8000-000000000003']::uuid[])), 0, 'suspended worker cannot be re-booked');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000010', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select throws_ok($q$select public.set_my_worker_schedule('{1}'::smallint[], '08:00', '12:00')$q$, '55000', 'worker onboarding is read-only in the current state', 'suspended worker cannot change the schedule');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok($q$select * from public.get_public_worker_summaries(array['a7110000-0000-4000-8000-000000000011']::uuid[])$q$, '42501', 'active confirmed account required', 'suspended caller is rejected');
select throws_ok($q$select * from public.list_my_pending_reviews()$q$, '42501', 'active confirmed account required', 'suspended caller has no pending reviews');

reset role;
select * from finish();
rollback;
