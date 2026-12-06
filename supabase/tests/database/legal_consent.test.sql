-- IMP-032 Fase 7 — pgTAP: aceptación versionada (RF-177..RF-184, RNF-099..RNF-100, TEST-690..TEST-705).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

select has_table('public', 'legal_document_versions', 'legal_document_versions exists');
select has_table('public', 'legal_acceptances', 'legal_acceptances exists');
select ok((select relrowsecurity from pg_class where oid = 'public.legal_acceptances'::regclass)
  and (select relrowsecurity from pg_class where oid = 'public.legal_document_versions'::regclass), 'RLS is enabled');
select ok(not has_table_privilege('authenticated', 'public.legal_acceptances', 'SELECT')
  and not has_table_privilege('authenticated', 'public.legal_acceptances', 'INSERT')
  and not has_table_privilege('anon', 'public.legal_document_versions', 'SELECT'), 'no direct table access');
select ok(not has_function_privilege('anon', 'public.accept_current_legal_documents(text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_my_legal_acceptance_status()', 'EXECUTE'), 'anonymous callers cannot use consent RPCs');
select ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc
  where proname in ('accept_current_legal_documents', 'get_my_legal_acceptance_status') and pronamespace = 'public'::regnamespace),
  'consent RPCs are SECURITY DEFINER with an empty search_path');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('eb000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'legal-a@example.invalid', now(),
   '{"first_name":"Ana","last_name":"Legal","legal_acceptance":{"terms_version":"2026-11-21-borrador","privacy_version":"2026-11-21-borrador"}}'::jsonb),
  ('eb000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'legal-b@example.invalid', now(),
   '{"first_name":"Beto","last_name":"Antiguo"}'::jsonb),
  ('eb000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'legal-c@example.invalid', now(),
   '{"first_name":"Caro","last_name":"Falsa","legal_acceptance":{"terms_version":"inventada","privacy_version":"2026-11-21-borrador"}}'::jsonb);

select is((select count(*)::integer from public.legal_acceptances where profile_id = 'eb000000-0000-4000-8000-000000000001' and source = 'sign_up'),
  2, 'sign-up acceptance is recorded server-side for both documents');
select is((select count(*)::integer from public.legal_acceptances where profile_id = 'eb000000-0000-4000-8000-000000000002'),
  0, 'a sign-up without acceptance records nothing and is not blocked');
select is((select array_agg(document order by document) from public.legal_acceptances where profile_id = 'eb000000-0000-4000-8000-000000000003'),
  array['privacy'], 'unknown versions are never recorded');
select throws_ok($sql$update public.legal_acceptances set version = 'x' where profile_id = 'eb000000-0000-4000-8000-000000000001'$sql$,
  '42501', 'legal acceptances are immutable', 'acceptances are immutable');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'eb000000-0000-4000-8000-000000000001', true);
select is((public.get_my_legal_acceptance_status() -> 'terms' ->> 'accepted')::boolean, true, 'status reports the accepted current version');

select set_config('request.jwt.claim.sub', 'eb000000-0000-4000-8000-000000000002', true);
select is((public.get_my_legal_acceptance_status() -> 'privacy' ->> 'accepted')::boolean, false, 'status reports missing acceptance');
select throws_ok($sql$select public.accept_current_legal_documents('2025-01-01', '2026-11-21-borrador')$sql$,
  '22023', 'legal document version is not current', 'non-current versions are rejected');
select is((public.accept_current_legal_documents('2026-11-21-borrador', '2026-11-21-borrador') -> 'terms' ->> 'accepted')::boolean,
  true, 'in-app acceptance of the current versions');
select lives_ok($sql$select public.accept_current_legal_documents('2026-11-21-borrador', '2026-11-21-borrador')$sql$, 'acceptance is idempotent');

reset role;
update public.profiles set account_status = 'suspended' where id = 'eb000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'eb000000-0000-4000-8000-000000000003', true);
select throws_ok($sql$select public.accept_current_legal_documents('2026-11-21-borrador', '2026-11-21-borrador')$sql$,
  '42501', 'active confirmed account required', 'suspended accounts cannot accept');

select * from finish();
rollback;
