begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(13);

select has_function('public', 'mark_all_my_notifications_read', array[]::text[],
  'bulk notification read contract exists');
select function_returns('public', 'mark_all_my_notifications_read', array[]::text[], 'setof record',
  'bulk contract returns a controlled record');
select is((select prosecdef from pg_proc where oid = 'public.mark_all_my_notifications_read()'::regprocedure), true,
  'bulk contract is SECURITY DEFINER');
select ok(exists (
  select 1
  from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid = 'public.mark_all_my_notifications_read()'::regprocedure
    and setting = 'search_path=""'
), 'bulk contract pins an empty search path');
select ok(has_function_privilege('authenticated', 'public.mark_all_my_notifications_read()', 'EXECUTE'),
  'authenticated can execute the controlled contract');
select ok(not has_function_privilege('anon', 'public.mark_all_my_notifications_read()', 'EXECUTE'),
  'anonymous cannot execute the contract');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('b1500000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bulk-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Avisos"}'::jsonb),
  ('b1500000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bulk-b@example.invalid', now(), '{"first_name":"Beto","last_name":"Avisos"}'::jsonb),
  ('b1500000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bulk-blocked@example.invalid', now(), '{"first_name":"Sonia","last_name":"Avisos"}'::jsonb);

update public.profiles set account_status = 'suspended'
where id = 'b1500000-0000-4000-8000-000000000003';

insert into public.notifications (id, profile_id, type, title, body, read_at, created_at)
values
  ('b1510000-0000-4000-8000-000000000001', 'b1500000-0000-4000-8000-000000000001', 'message_received', 'Aviso A1', 'Contenido seguro.', null, now() - interval '3 minutes'),
  ('b1510000-0000-4000-8000-000000000002', 'b1500000-0000-4000-8000-000000000001', 'message_received', 'Aviso A2', 'Contenido seguro.', null, now() - interval '2 minutes'),
  ('b1510000-0000-4000-8000-000000000003', 'b1500000-0000-4000-8000-000000000001', 'message_received', 'Aviso A3', 'Contenido seguro.', now() - interval '1 minute', now() - interval '1 minute'),
  ('b1510000-0000-4000-8000-000000000004', 'b1500000-0000-4000-8000-000000000002', 'message_received', 'Aviso B1', 'Contenido seguro.', null, now());

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($sql$select * from public.mark_all_my_notifications_read()$sql$,
  '42501', 'permission denied for function mark_all_my_notifications_read',
  'anonymous cannot mark notifications');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000003', true);
select throws_ok($sql$select * from public.mark_all_my_notifications_read()$sql$,
  '42501', 'active confirmed account required', 'suspended account is rejected');

select set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000001', true);
select is((select notifications_marked from public.mark_all_my_notifications_read()), 2::bigint,
  'caller marks exactly their two unread notifications');
select is((select count(*)::bigint from public.notifications where profile_id = 'b1500000-0000-4000-8000-000000000001' and read_at is null), 0::bigint,
  'all caller notifications are now read');
select set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000002', true);
select is(public.get_my_notification_unread_count(), 1::bigint,
  'another recipient remains unchanged');
select set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000001', true);
select is((select notifications_marked from public.mark_all_my_notifications_read()), 0::bigint,
  'repeating the operation is idempotent');
select is(public.get_my_notification_unread_count(), 0::bigint,
  'canonical unread count agrees after the transition');

select * from finish();
rollback;
