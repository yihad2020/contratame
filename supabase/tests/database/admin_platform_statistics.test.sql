-- MOD-16 — Aggregated administrative platform statistics.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select has_function('public', 'get_admin_platform_statistics', array[]::text[],
  'administrative statistics RPC exists');
select function_returns('public', 'get_admin_platform_statistics', array[]::text[], 'jsonb',
  'statistics RPC returns a single aggregate document');
select ok((select prosecdef from pg_proc where oid = 'public.get_admin_platform_statistics()'::regprocedure),
  'statistics RPC is SECURITY DEFINER');
select is((select count(*)::integer from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid = 'public.get_admin_platform_statistics()'::regprocedure
    and setting = 'search_path=""'), 1, 'statistics RPC pins an empty search path');
select ok(
  has_function_privilege('authenticated', 'public.get_admin_platform_statistics()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_admin_platform_statistics()', 'EXECUTE'),
  'only authenticated sessions may invoke the admin-guarded RPC');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('b1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats-admin@example.invalid', now(), '{"first_name":"Ada","last_name":"Admin"}'::jsonb),
  ('b1000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats-worker@example.invalid', now(), '{"first_name":"Walter","last_name":"Worker"}'::jsonb),
  ('b1000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats-customer-one@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('b1000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats-customer-two@example.invalid', now(), '{"first_name":"Celia","last_name":"Cliente"}'::jsonb);

insert into public.user_roles (profile_id, role)
values ('b1000000-0000-4000-8000-000000000001', 'admin');

update public.profiles
set created_at = date_trunc('week', now() at time zone 'America/La_Paz') at time zone 'America/La_Paz'
where id in (
  'b1000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000002',
  'b1000000-0000-4000-8000-000000000003'
);
update public.profiles
set created_at = (date_trunc('week', now() at time zone 'America/La_Paz') - interval '1 week') at time zone 'America/La_Paz'
where id = 'b1000000-0000-4000-8000-000000000004';

insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values (
  'b2000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000002',
  'Trabajador de prueba para validar estadísticas agregadas del panel.',
  5,
  'draft'
);

select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', true);
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob)
values (
  'b3000000-0000-4000-8000-000000000001',
  'b2000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  'Diagnóstico eléctrico',
  'Diagnóstico y reparación eléctrica.',
  'quote',
  null
);

update public.worker_profiles
set approval_status = 'approved'
where id = 'b2000000-0000-4000-8000-000000000001';

insert into public.service_requests (
  id, customer_profile_id, worker_id, worker_service_id, description,
  job_area_label, status, created_at
)
values
  ('b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000003', 'b2000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001', 'Primera solicitud de prueba.', 'Equipetrol', 'accepted', now()),
  ('b4000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000003', 'b2000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001', 'Segunda solicitud de prueba.', ' equipetrol ', 'pending', now()),
  ('b4000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000004', 'b2000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001', 'Tercera solicitud de prueba.', 'Centro', 'pending', now());

insert into public.quotes (
  id, service_request_id, revision_number, amount_bob, message, status
)
values (
  'b5000000-0000-4000-8000-000000000001',
  'b4000000-0000-4000-8000-000000000001',
  1,
  150,
  'Cotización aceptada de prueba.',
  'accepted'
);

insert into public.bookings (
  id, service_request_id, accepted_quote_id, customer_profile_id, worker_id,
  service_title_snapshot, agreed_price_bob, scheduled_at, status, completed_at
)
values (
  'b6000000-0000-4000-8000-000000000001',
  'b4000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000003',
  'b2000000-0000-4000-8000-000000000001',
  'Diagnóstico eléctrico',
  150,
  now() - interval '1 day',
  'completed',
  now()
);

insert into public.reviews (booking_id, rating, comment, is_anonymous)
values ('b6000000-0000-4000-8000-000000000001', 5, 'Buen servicio.', false);

select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.get_admin_platform_statistics()$$,
  '42501', 'admin access required', 'a normal user cannot read platform statistics');

select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
select is((public.get_admin_platform_statistics() #>> '{summary,new_users_current_week}')::integer, 2,
  'new non-administrative users in the current Bolivia week are counted');
select is((public.get_admin_platform_statistics() #>> '{summary,repeat_customers}')::integer, 1,
  'customers with more than one request are counted once');
select is((public.get_admin_platform_statistics() #>> '{summary,customers_with_requests}')::integer, 2,
  'customers with requests are distinct');
select is((public.get_admin_platform_statistics() #>> '{summary,total_requests}')::integer, 3,
  'all service requests are counted');
select is((public.get_admin_platform_statistics() #>> '{summary,approved_workers}')::integer, 1,
  'approved worker profiles are counted');
select is((public.get_admin_platform_statistics() #>> '{summary,total_bookings}')::integer, 1,
  'bookings are counted');
select is((public.get_admin_platform_statistics() #>> '{summary,completed_bookings}')::integer, 1,
  'completed bookings are counted');
select is((public.get_admin_platform_statistics() #>> '{summary,request_to_booking_rate}')::numeric, 33.3::numeric,
  'request-to-booking conversion is calculated');
select is((public.get_admin_platform_statistics() #>> '{summary,booking_completion_rate}')::numeric, 100.0::numeric,
  'booking completion rate is calculated');
select is((public.get_admin_platform_statistics() #>> '{summary,average_rating}')::numeric, 5.00::numeric,
  'average review rating is calculated');
select is((public.get_admin_platform_statistics() #>> '{demanded_areas,0,request_count}')::integer, 2,
  'area demand is grouped case-insensitively after trimming');
select is((public.get_admin_platform_statistics() #>> '{demanded_categories,0,category_name}'), 'Electricidad',
  'category demand follows the requested worker service');
select is(jsonb_array_length(public.get_admin_platform_statistics() -> 'weekly_new_users'), 8,
  'the weekly trend always contains eight calendar weeks');

select * from finish();
rollback;
