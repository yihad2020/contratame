begin;
select plan(20);

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
      and policyname = 'profiles_select_admin'
  ),
  'admin profile-wide RLS policy is removed'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'worker_approval_requests'
      and policyname = 'worker_approval_requests_select_admin'
  ),
  'approval history has an explicit admin-only SELECT policy'
);
select ok(has_function_privilege('authenticated', 'public.get_my_latest_worker_rejection_reason()', 'EXECUTE'),
  'authenticated worker may invoke the narrow rejection-reason RPC');
select ok(not has_function_privilege('anon', 'public.get_my_latest_worker_rejection_reason()', 'EXECUTE'),
  'anonymous caller cannot invoke the rejection-reason RPC');
select ok(has_function_privilege('authenticated', 'public.get_admin_worker_identities(uuid[])', 'EXECUTE'),
  'authenticated caller may reach the admin-guarded identity RPC');
select ok(not has_function_privilege('anon', 'public.get_admin_worker_identities(uuid[])', 'EXECUTE'),
  'anonymous caller cannot invoke the admin identity RPC');
select is(
  (select proconfig from pg_proc where oid = 'public.get_my_latest_worker_rejection_reason()'::regprocedure),
  array['search_path=""']::text[],
  'rejection-reason RPC fixes an empty search_path'
);
select is(
  (select proconfig from pg_proc where oid = 'public.get_admin_worker_identities(uuid[])'::regprocedure),
  array['search_path=""']::text[],
  'admin identity RPC fixes an empty search_path'
);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('f1600000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hardening-admin@example.invalid', now(), '{"first_name":"Ana","last_name":"Admin"}'::jsonb),
  ('f1600000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hardening-worker@example.invalid', now(), '{"first_name":"Walter","last_name":"Worker","phone":"+59170000001"}'::jsonb),
  ('f1600000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hardening-other@example.invalid', now(), '{"first_name":"Olga","last_name":"Other"}'::jsonb),
  ('f1600000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hardening-suspended@example.invalid', now(), '{"first_name":"Sara","last_name":"Suspendida"}'::jsonb);

insert into public.user_roles (profile_id, role, granted_by_profile_id)
values ('f1600000-0000-4000-8000-000000000001', 'admin', null);
update public.profiles set account_status = 'suspended'
where id = 'f1600000-0000-4000-8000-000000000004';

insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values
  ('f1610000-0000-4000-8000-000000000001', 'f1600000-0000-4000-8000-000000000002', 'Trabajo profesional documentado para comprobar el aislamiento final.', 5, 'rejected'),
  ('f1610000-0000-4000-8000-000000000002', 'f1600000-0000-4000-8000-000000000004', 'Trabajo profesional documentado para comprobar una cuenta suspendida.', 4, 'rejected');

insert into public.worker_approval_requests (
  id, worker_id, status, profile_snapshot, submitted_at,
  reviewed_at, reviewed_by_profile_id, rejection_reason, admin_notes
)
values
  ('f1620000-0000-4000-8000-000000000001', 'f1610000-0000-4000-8000-000000000001', 'rejected', '{}', now() - interval '1 minute', now(), 'f1600000-0000-4000-8000-000000000001', 'Debe completar la evidencia.', 'Nota interna que el trabajador no debe leer.'),
  ('f1620000-0000-4000-8000-000000000002', 'f1610000-0000-4000-8000-000000000002', 'rejected', '{}', now(), now(), 'f1600000-0000-4000-8000-000000000001', 'Debe corregir la información.', 'Otra nota interna.');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f1600000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.worker_approval_requests), 0,
  'worker cannot query raw approval-history rows');
select is(public.get_my_latest_worker_rejection_reason(), 'Debe completar la evidencia.',
  'worker receives only the latest own rejection reason');
select is((select count(*)::integer from public.profiles where id = 'f1600000-0000-4000-8000-000000000001'), 0,
  'worker cannot read the admin profile');
select throws_ok(
  $$select * from public.get_admin_worker_identities(array['f1600000-0000-4000-8000-000000000002'::uuid])$$,
  '42501', 'admin access required',
  'non-admin cannot use the admin identity contract'
);

select set_config('request.jwt.claim.sub', 'f1600000-0000-4000-8000-000000000004', true);
select throws_ok(
  'select public.get_my_latest_worker_rejection_reason()',
  '42501', 'active confirmed account required',
  'suspended worker cannot read even the narrow rejection reason'
);

select set_config('request.jwt.claim.sub', 'f1600000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.profiles), 1,
  'admin direct profile SELECT remains limited to the own row');
select is(
  (select count(*)::integer from public.get_admin_worker_identities(
    array[
      'f1600000-0000-4000-8000-000000000002'::uuid,
      'f1600000-0000-4000-8000-000000000003'::uuid
    ]
  )),
  1,
  'admin identity RPC returns only profiles linked to approval history'
);
select is(
  (select to_jsonb(identity_row) from public.get_admin_worker_identities(
    array['f1600000-0000-4000-8000-000000000002'::uuid]
  ) as identity_row),
  '{"id":"f1600000-0000-4000-8000-000000000002","last_name":"Worker","first_name":"Walter"}'::jsonb,
  'admin identity contract exposes exactly id and names, not phone or account metadata'
);
select throws_ok(
  $$select * from public.get_admin_worker_identities(array[]::uuid[])$$,
  '22023', 'between 1 and 50 profile ids are required',
  'admin identity RPC rejects an empty request'
);
select throws_ok(
  $$select * from public.get_admin_worker_identities(array_fill('f1600000-0000-4000-8000-000000000002'::uuid, array[51]))$$,
  '22023', 'between 1 and 50 profile ids are required',
  'admin identity RPC bounds batch size'
);
select throws_ok(
  $$select * from public.get_admin_worker_identities(array[null::uuid])$$,
  '22023', 'between 1 and 50 profile ids are required',
  'admin identity RPC rejects null identifiers'
);
select is((select count(*)::integer from public.worker_approval_requests), 2,
  'admin retains authorized approval-history access');

reset role;
select * from finish();
rollback;
