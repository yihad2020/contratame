-- Functional activity and audit separation.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select has_table('public', 'activity_events', 'functional activity has its own table');
select columns_are('public', 'activity_events', array[
  'id','profile_id','module','action','screen','client_session_id','platform','app_version','created_at'
], 'activity events contain only minimized structured fields');
select col_is_pk('public', 'activity_events', 'id', 'activity event identity is the primary key');
select fk_ok('public', 'activity_events', 'profile_id', 'public', 'profiles', 'id',
  'activity actor references profiles');
select has_index('public', 'activity_events', 'activity_events_profile_created_idx',
  'actor history has a deterministic index');
select has_index('public', 'activity_events', 'activity_events_module_action_created_idx',
  'module analysis has an index');
select ok((select relrowsecurity from pg_class where oid = 'public.activity_events'::regclass),
  'activity events have RLS enabled');
select ok(
  not has_table_privilege('authenticated', 'public.activity_events', 'SELECT')
  and not has_table_privilege('authenticated', 'public.activity_events', 'INSERT')
  and not has_table_privilege('authenticated', 'public.activity_events', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.activity_events', 'DELETE'),
  'authenticated clients have no direct table access');
select ok(
  not has_table_privilege('anon', 'public.activity_events', 'SELECT')
  and not has_table_privilege('anon', 'public.activity_events', 'INSERT'),
  'anonymous clients have no activity access');
select has_function('public', 'record_activity_event', array['text','text','text','uuid','text','text'],
  'controlled activity writer exists');
select has_function('public', 'admin_list_activity_events', array['uuid','text','text','timestamptz','bigint','integer'],
  'admin activity reader exists');
select ok((select bool_and(prosecdef) from pg_proc where oid in (
  'public.record_activity_event(text,text,text,uuid,text,text)'::regprocedure,
  'public.admin_list_activity_events(uuid,text,text,timestamptz,bigint,integer)'::regprocedure
)), 'activity RPCs are SECURITY DEFINER');
select is((select count(*)::integer from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid in (
    'public.record_activity_event(text,text,text,uuid,text,text)'::regprocedure,
    'public.admin_list_activity_events(uuid,text,text,timestamptz,bigint,integer)'::regprocedure
  ) and setting = 'search_path=""'), 2, 'activity RPCs pin an empty search_path');
select ok(
  has_function_privilege('authenticated', 'public.record_activity_event(text,text,text,uuid,text,text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.admin_list_activity_events(uuid,text,text,timestamptz,bigint,integer)', 'EXECUTE'),
  'authenticated receives only the controlled RPCs');
select ok(
  not has_function_privilege('anon', 'public.record_activity_event(text,text,text,uuid,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.admin_list_activity_events(uuid,text,text,timestamptz,bigint,integer)', 'EXECUTE'),
  'anonymous cannot execute activity RPCs');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'activity-user@example.invalid', now(), '{"first_name":"Ana","last_name":"Actividad"}'::jsonb),
  ('a1000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'activity-admin@example.invalid', now(), '{"first_name":"Adriana","last_name":"Admin"}'::jsonb),
  ('a1000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'activity-suspended@example.invalid', now(), '{"first_name":"Sonia","last_name":"Suspendida"}'::jsonb),
  ('a1000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'activity-unconfirmed@example.invalid', null, '{"first_name":"Uriel","last_name":"Pendiente"}'::jsonb);

update public.profiles set account_status = 'suspended'
where id = 'a1000000-0000-4000-8000-000000000003';
insert into public.user_roles (profile_id, role)
values ('a1000000-0000-4000-8000-000000000002', 'admin');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
select is(
  public.record_activity_event('home', 'module_viewed', 'home',
    'a2000000-0000-4000-8000-000000000001', 'android', '1.0.0'),
  true,
  'an active user records an allowlisted event');
select is((select profile_id from public.activity_events limit 1),
  'a1000000-0000-4000-8000-000000000001'::uuid,
  'the server derives the actor from auth.uid');
select is((select platform from public.activity_events limit 1), 'android',
  'the event stores only the normalized platform');
select is(
  public.record_activity_event('home', 'module_viewed', 'home',
    'a2000000-0000-4000-8000-000000000001', 'android', '1.0.0'),
  false,
  'an immediate duplicate is suppressed');
select is((select count(*)::integer from public.activity_events), 1,
  'duplicate suppression avoids free-plan write amplification');
select is(
  public.record_activity_event('marketplace', 'detail_opened', 'worker_detail',
    'a2000000-0000-4000-8000-000000000001', 'android', '1.0.0'),
  true,
  'a distinct relevant interaction is retained');
select throws_ok(
  $$select public.record_activity_event('marketplace', 'detail_opened', 'worker/secret-id',
      'a2000000-0000-4000-8000-000000000001', 'android', '1.0.0')$$,
  '23514', null, 'arbitrary screen values are rejected');
select throws_ok(
  $$select public.record_activity_event('home', 'module_viewed', 'home', null, 'android', '1.0.0')$$,
  '22023', 'client session is required', 'a client session is mandatory');
select throws_ok(
  $$select * from public.admin_list_activity_events()$$,
  '42501', 'admin access required', 'a normal user cannot read the activity register');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.record_activity_event('home', 'module_viewed', 'home',
      'a2000000-0000-4000-8000-000000000003', 'android', '1.0.0')$$,
  '42501', 'active confirmed account required', 'a suspended account cannot record activity');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
select throws_ok(
  $$select public.record_activity_event('home', 'module_viewed', 'home',
      'a2000000-0000-4000-8000-000000000004', 'android', '1.0.0')$$,
  '42501', 'active confirmed account required', 'an unconfirmed account cannot record activity');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.admin_list_activity_events()), 2,
  'an active administrator can inspect the minimized functional history');
select is((select display_name from public.admin_list_activity_events(p_limit => 1)), 'Ana Actividad',
  'admin output identifies the profile without exposing email or phone');
select throws_ok(
  $$select * from public.admin_list_activity_events(p_limit => 201)$$,
  '22023', 'limit must be between 1 and 200', 'admin reads remain bounded');

select * from finish();
rollback;
