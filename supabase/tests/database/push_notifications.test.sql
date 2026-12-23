-- IMP-064 / MOD-11: device registration and canonical push opening.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(29);

select has_table('public', 'device_push_tokens', 'push token registry exists');
select columns_are('public', 'device_push_tokens', array[
  'id','profile_id','token','platform','device_id','last_seen_at','revoked_at','created_at'
], 'push token registry matches the documented frozen entity');
select fk_ok('public', 'device_push_tokens', 'profile_id', 'public', 'profiles', 'id',
  'push token owner references profiles');
select col_is_pk('public', 'device_push_tokens', 'id', 'push token has UUID primary key');
select col_is_unique('public', 'device_push_tokens', 'token', 'Expo token is globally unique');
select has_index('public', 'device_push_tokens', 'device_push_tokens_active_profile_idx',
  'active device lookup has a recipient index');
select ok((select relrowsecurity and relforcerowsecurity from pg_class
  where oid = 'public.device_push_tokens'::regclass), 'RLS is enabled and forced');
select ok(
  not has_table_privilege('authenticated', 'public.device_push_tokens', 'SELECT')
  and not has_table_privilege('authenticated', 'public.device_push_tokens', 'INSERT')
  and not has_table_privilege('authenticated', 'public.device_push_tokens', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.device_push_tokens', 'DELETE'),
  'mobile clients have no direct token table privileges');
select ok(
  to_regprocedure('public.register_my_push_token(text,text,text)') is not null
  and to_regprocedure('public.revoke_my_push_token(text)') is not null
  and to_regprocedure('public.get_my_notification(uuid)') is not null,
  'controlled push contracts exist');
select ok((select bool_and(prosecdef) from pg_proc where oid in (
  'public.register_my_push_token(text,text,text)'::regprocedure,
  'public.revoke_my_push_token(text)'::regprocedure,
  'public.get_my_notification(uuid)'::regprocedure
)), 'push contracts are SECURITY DEFINER');
select is((select count(*)::integer from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid in (
    'public.register_my_push_token(text,text,text)'::regprocedure,
    'public.revoke_my_push_token(text)'::regprocedure,
    'public.get_my_notification(uuid)'::regprocedure
  ) and setting = 'search_path=""'), 3, 'push contracts pin an empty search_path');
select ok(
  has_function_privilege('authenticated', 'public.register_my_push_token(text,text,text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.revoke_my_push_token(text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.get_my_notification(uuid)', 'EXECUTE'),
  'authenticated users receive only controlled execution');
select ok(
  not has_function_privilege('anon', 'public.register_my_push_token(text,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.revoke_my_push_token(text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_my_notification(uuid)', 'EXECUTE'),
  'anonymous users cannot execute push contracts');
select ok(not exists (
  select 1 from pg_proc procedure, unnest(procedure.proargnames) argument_name
  where procedure.oid in (
    'public.register_my_push_token(text,text,text)'::regprocedure,
    'public.revoke_my_push_token(text)'::regprocedure,
    'public.get_my_notification(uuid)'::regprocedure
  ) and argument_name in ('p_profile_id','p_title','p_body','p_read_at')
), 'client contracts cannot choose recipient or notification content');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('fa000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'push-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Cliente"}'::jsonb),
  ('fa000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'push-b@example.invalid', now(), '{"first_name":"Beto","last_name":"Trabajador"}'::jsonb),
  ('fa000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'push-blocked@example.invalid', now(), '{"first_name":"Bloqueada","last_name":"Cuenta"}'::jsonb);
update public.profiles set account_status = 'suspended'
where id = 'fa000000-0000-4000-8000-000000000003';

select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select lives_ok($sql$select public.register_my_push_token(
  'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android', null
)$sql$, 'active confirmed owner registers an Android Expo token');
select is((select count(*)::integer from public.device_push_tokens
  where profile_id = 'fa000000-0000-4000-8000-000000000001' and revoked_at is null),
  1, 'registration stores one active owner token');
select lives_ok($sql$select public.register_my_push_token(
  'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android', null
)$sql$, 'repeated registration is idempotent');
select is((select count(*)::integer from public.device_push_tokens
  where token = 'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]'), 1, 'repeated registration does not duplicate token');
select throws_ok($sql$select public.register_my_push_token(
  'ExpoPushToken[bbbbbbbbbbbbbbbbbbbbbb]', 'ios', null
)$sql$, '22023', 'unsupported push platform', 'unsupported platform is rejected');
select throws_ok($sql$select public.register_my_push_token(
  'not-a-token', 'android', null
)$sql$, '22023', 'invalid Expo push token', 'malformed push token is rejected');
select ok(public.revoke_my_push_token('ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]'),
  'owner revokes an active token');
select ok(not public.revoke_my_push_token('ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]'),
  'repeated revocation reports no additional transition');
select lives_ok($sql$select public.register_my_push_token(
  'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android', null
)$sql$, 'registration reactivates the same device');

select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000002', true);
select lives_ok($sql$select public.register_my_push_token(
  'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android', null
)$sql$, 'the same installed app can safely move to the newly authenticated owner');
select is((select profile_id from public.device_push_tokens
  where token = 'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]'),
  'fa000000-0000-4000-8000-000000000002'::uuid, 'token no longer targets the previous signed-out account');

insert into public.notifications (id, profile_id, type, title, body)
values
  ('fa100000-0000-4000-8000-000000000001', 'fa000000-0000-4000-8000-000000000001', 'message_received', 'Nuevo mensaje', 'Tienes un mensaje nuevo.'),
  ('fa100000-0000-4000-8000-000000000002', 'fa000000-0000-4000-8000-000000000002', 'message_received', 'Nuevo mensaje', 'Tienes un mensaje nuevo.');

select is((select count(*)::integer from public.get_my_notification('fa100000-0000-4000-8000-000000000002')),
  1, 'recipient opens its canonical pushed notification');
select is((select count(*)::integer from public.get_my_notification('fa100000-0000-4000-8000-000000000001')),
  0, 'recipient cannot open another account notification');

select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000003', true);
select throws_ok($sql$select public.register_my_push_token(
  'ExpoPushToken[cccccccccccccccccccccc]', 'android', null
)$sql$, '42501', 'active confirmed account required', 'suspended account cannot register a token');

select set_config('request.jwt.claim.sub', '', true);
select throws_ok($sql$select public.get_my_notification('fa100000-0000-4000-8000-000000000002')$sql$,
  '42501', 'active confirmed account required', 'anonymous cannot open a pushed notification');

select * from finish();
rollback;
