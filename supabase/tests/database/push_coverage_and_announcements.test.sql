-- MOD-11: Expanded push/notification coverage & admin platform announcements.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(17);

select has_table('public', 'platform_announcements', 'platform_announcements table exists');
select ok((select relrowsecurity and relforcerowsecurity from pg_class
  where oid = 'public.platform_announcements'::regclass), 'platform_announcements RLS is enabled and forced');
select ok(
  not has_table_privilege('authenticated', 'public.platform_announcements', 'SELECT')
  and not has_table_privilege('authenticated', 'public.platform_announcements', 'INSERT'),
  'authenticated users have no direct table privileges on platform_announcements');

-- Seed admin, customer, and approved worker
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('fb000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ann-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Uno"}'::jsonb),
  ('fb000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'ann-cust@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('fb000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000000', 'authenticated', 'authenticated', 'ann-work@example.invalid', now(), '{"first_name":"Diego","last_name":"Trabajador"}'::jsonb);

insert into public.user_roles (profile_id, role)
values ('fb000000-0000-4000-8000-000000000001', 'admin');

select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000003', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('fb100000-0000-4000-8000-000000000003', 'fb000000-0000-4000-8000-000000000003', 'Electricista en Santa Cruz con experiencia comprobada en instalaciones domiciliarias.', 5, 'draft');

insert into public.worker_locations (worker_id, private_location, public_location, department, city, public_area_label, country_code, service_radius_m)
values (
  'fb100000-0000-4000-8000-000000000003',
  extensions.st_setsrid(extensions.st_makepoint(-63.19, -17.77), 4326)::extensions.geography,
  extensions.st_setsrid(extensions.st_makepoint(-63.19, -17.77), 4326)::extensions.geography,
  'Santa Cruz', 'Santa Cruz de la Sierra', 'Equipetrol', 'BO', 5000
);

insert into public.worker_services (worker_id, category_id, title, description, pricing_type, price_bob, active)
values (
  'fb100000-0000-4000-8000-000000000003',
  (select id from public.service_categories where active limit 1),
  'Instalación eléctrica',
  'Instalaciones domiciliarias y mantenimiento general.',
  'fixed',
  150.00,
  true
);

insert into public.worker_availability (worker_id, day_of_week, start_time, end_time)
values ('fb100000-0000-4000-8000-000000000003', 1, '08:00', '18:00');
select public.submit_worker_profile_for_approval();
select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000001', true);
select public.approve_worker_submission((select id from public.worker_approval_requests where worker_id = 'fb100000-0000-4000-8000-000000000003' limit 1));

-- 1. Non-admin cannot publish or list announcements
select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000002', true);
select throws_ok($sql$select * from public.publish_platform_announcement('Novedad importante', 'Ahora tienes avisos en tiempo real para todo.', 'news', 'all')$sql$,
  '42501', 'administrator access required', 'non-admin cannot publish announcement');
select throws_ok($sql$select * from public.list_admin_platform_announcements(10)$sql$,
  '42501', 'administrator access required', 'non-admin cannot list admin announcements');

-- 2. Admin publishes announcement to workers only
select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000001', true);
select lives_ok($sql$select * from public.publish_platform_announcement(
  'Mejora para trabajadores',
  'Ya puedes recibir avisos cuando hay novedades o cambios importantes.',
  'update',
  'workers'
)$sql$, 'admin publishes workers-only announcement');

select is(
  (select count(*)::integer from public.notifications
   where profile_id = 'fb000000-0000-4000-8000-000000000003' and type = 'platform_announcement'),
  1, 'approved worker receives workers-only announcement');
select is(
  (select count(*)::integer from public.notifications
   where profile_id = 'fb000000-0000-4000-8000-000000000002' and type = 'platform_announcement'),
  0, 'customer does not receive workers-only announcement');

-- 3. Admin publishes announcement to all
select lives_ok($sql$select * from public.publish_platform_announcement(
  'Novedades en Contrátame!',
  'Sumamos mejoras generales en toda la plataforma para Santa Cruz.',
  'news',
  'all'
)$sql$, 'admin publishes global announcement');

select is(
  (select count(*)::integer from public.notifications
   where profile_id = 'fb000000-0000-4000-8000-000000000002' and type = 'platform_announcement'),
  1, 'customer receives global announcement');
select is(
  (select count(*)::integer from public.list_admin_platform_announcements(10)),
  2, 'admin lists published announcements');

-- 4. User report transition notifies reporter and resolves navigation target
select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000002', true);
select lives_ok($sql$select * from public.create_profile_report('fb100000-0000-4000-8000-000000000003', 'misleading_profile', 'Reporte de prueba con detalle suficiente para moderación.')$sql$,
  'customer creates profile report');

select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000001', true);
select lives_ok($sql$
  select * from public.transition_user_report(
    (select id from public.user_reports where reporter_profile_id = 'fb000000-0000-4000-8000-000000000002' limit 1),
    'under_review',
    null
  )
$sql$, 'admin moves report to under_review');

select lives_ok($sql$
  select * from public.transition_user_report(
    (select id from public.user_reports where reporter_profile_id = 'fb000000-0000-4000-8000-000000000002' limit 1),
    'resolved',
    'Caso verificado y resuelto correctamente por administración.'
  )
$sql$, 'admin resolves user report');

select is(
  (select count(*)::integer from public.notifications
   where profile_id = 'fb000000-0000-4000-8000-000000000002'
     and type in ('user_report_under_review', 'user_report_resolved')),
  2, 'reporter receives both under_review and resolved notifications');

select set_config('request.jwt.claim.sub', 'fb000000-0000-4000-8000-000000000002', true);
select is(
  (select navigation_target_type from public.get_my_notification(
    (select id from public.notifications where profile_id = 'fb000000-0000-4000-8000-000000000002' and type = 'user_report_resolved' limit 1)
  )),
  'user_report', 'report notification resolves to user_report navigation target');

-- 5. Account status change notifies user on suspend and reactivate
update public.profiles set account_status = 'suspended' where id = 'fb000000-0000-4000-8000-000000000002';
update public.profiles set account_status = 'active' where id = 'fb000000-0000-4000-8000-000000000002';
select is(
  (select count(*)::integer from public.notifications
   where profile_id = 'fb000000-0000-4000-8000-000000000002' and type = 'account_status_changed'),
  2, 'account status changes write account_status_changed notifications');

select * from finish();
rollback;
