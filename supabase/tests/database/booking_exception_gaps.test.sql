-- IMP-073 / MOD-17 — inasistencias tras cancelar y autoría de los casos.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(33);

select ok(not has_function_privilege('anon','public.get_my_booking_operations(uuid)','EXECUTE') and has_function_privilege('authenticated','public.get_my_booking_operations(uuid)','EXECUTE'), 'operations RPC keeps its minimum grant');
select ok(not has_function_privilege('anon','public.transition_booking_case(uuid,text,text)','EXECUTE') and has_function_privilege('authenticated','public.transition_booking_case(uuid,text,text)','EXECUTE'), 'case transition RPC keeps its minimum grant');

create function pg_temp.act_as(p_profile uuid) returns void language sql as $f$
  select set_config('request.jwt.claim.sub', coalesce(p_profile::text, ''), true);
  select set_config('request.jwt.claims', case when p_profile is null then '' else jsonb_build_object('sub', p_profile, 'role', 'authenticated')::text end, true);
$f$;

create function pg_temp.booking_id(p_n integer) returns uuid language sql immutable as $f$
  select ('d8500000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$f$;

create function pg_temp.make_booking(p_n integer, p_status text, p_scheduled_at timestamptz, p_customer uuid default 'd8000000-0000-4000-8000-000000000001', p_worker uuid default 'd8100000-0000-4000-8000-000000000010') returns uuid language plpgsql as $f$
declare
  request_id uuid := ('d8300000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid;
  quote_id uuid := ('d8400000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid;
  new_booking uuid := pg_temp.booking_id(p_n);
  service_id uuid := case when p_worker = 'd8100000-0000-4000-8000-000000000010' then 'd8200000-0000-4000-8000-000000000010'::uuid else 'd8200000-0000-4000-8000-000000000011'::uuid end;
begin
  perform pg_temp.act_as(null);
  insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
  values (request_id, p_customer, p_worker, service_id, 'Trabajo de prueba IMP-073 numero ' || p_n, 'Equipetrol', 'accepted');
  insert into public.quotes (id, service_request_id, revision_number, amount_bob, message, status)
  values (quote_id, request_id, 1, 100 + p_n, 'Cotizacion aceptada de prueba.', 'accepted');
  insert into public.bookings (id, service_request_id, accepted_quote_id, customer_profile_id, worker_id, service_title_snapshot, agreed_price_bob, scheduled_at, status, started_at, completion_requested_at, completed_at)
  values (new_booking, request_id, quote_id, p_customer, p_worker, 'Instalacion electrica', 100 + p_n, p_scheduled_at, p_status,
    case when p_status in ('in_progress','completion_pending','completed') then now() - interval '3 hours' end,
    case when p_status in ('completion_pending','completed') then now() - interval '2 hours' end,
    case when p_status = 'completed' then now() - interval '1 hour' end);
  insert into public.booking_status_history (booking_id, previous_status, new_status, changed_by_profile_id)
  values (new_booking, null, 'scheduled', p_customer);
  return new_booking;
end; $f$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('d8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp073-customer-a@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('d8000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp073-customer-b@example.invalid', now(), '{"first_name":"Bruno","last_name":"Ajeno"}'::jsonb),
  ('d8000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp073-worker-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Tecnica"}'::jsonb),
  ('d8000000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp073-worker-b@example.invalid', now(), '{"first_name":"Omar","last_name":"Otro"}'::jsonb),
  ('d8000000-0000-4000-8000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'imp073-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Prueba"}'::jsonb);

select pg_temp.act_as('d8000000-0000-4000-8000-000000000010');
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('d8100000-0000-4000-8000-000000000010', 'd8000000-0000-4000-8000-000000000010', 'Trabajador asignado a las pruebas de excepciones de contratacion.', 8, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('d8200000-0000-4000-8000-000000000010', 'd8100000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Instalacion electrica', 'Instalacion electrica residencial cotizada.', 'quote', null, true);

select pg_temp.act_as('d8000000-0000-4000-8000-000000000011');
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('d8100000-0000-4000-8000-000000000011', 'd8000000-0000-4000-8000-000000000011', 'Trabajador ajeno para comprobar el aislamiento de contrataciones.', 5, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('d8200000-0000-4000-8000-000000000011', 'd8100000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Reparacion electrica', 'Reparacion asignada a un trabajador distinto.', 'quote', null, true);

select pg_temp.act_as(null);
update public.worker_profiles set approval_status = 'approved'
where id in ('d8100000-0000-4000-8000-000000000010', 'd8100000-0000-4000-8000-000000000011');
insert into public.user_roles (profile_id, role) values ('d8000000-0000-4000-8000-000000000020', 'admin');

select pg_temp.make_booking(1, 'scheduled', now() - interval '2 hours');
select pg_temp.make_booking(2, 'scheduled', now() - interval '2 hours');
select pg_temp.make_booking(3, 'scheduled', now() - interval '2 hours');
select pg_temp.make_booking(4, 'scheduled', now() - interval '2 hours');
select pg_temp.make_booking(5, 'scheduled', now() - interval '2 hours');
select pg_temp.make_booking(6, 'completed', now() - interval '2 days');

create temp table imp073_ids (k text primary key, v uuid);

-- ===== Cancelar después del reporte no evita la decisión =====
select pg_temp.act_as('d8000000-0000-4000-8000-000000000001');
insert into imp073_ids select 'ns1', case_id from public.report_booking_no_show(pg_temp.booking_id(1));
insert into imp073_ids select 'ns2', case_id from public.report_booking_no_show(pg_temp.booking_id(2));
insert into imp073_ids select 'ns3', case_id from public.report_booking_no_show(pg_temp.booking_id(3));
insert into imp073_ids select 'ns4', case_id from public.report_booking_no_show(pg_temp.booking_id(4));
select pg_temp.act_as('d8000000-0000-4000-8000-000000000010');
select lives_ok(format($q$select * from public.cancel_booking(%L, 'Cancelo porque no pude asistir')$q$, pg_temp.booking_id(1)), 'the reported worker can still cancel the scheduled booking');
select lives_ok(format($q$select * from public.cancel_booking(%L, 'Cancelo porque no pude asistir')$q$, pg_temp.booking_id(2)), 'a second reported booking is cancelled too');
select lives_ok(format($q$select * from public.start_booking(%L)$q$, pg_temp.booking_id(3)), 'a reported booking can still be started');

select throws_ok(format($q$select * from public.transition_booking_case(%L, 'resolved', 'Inasistencia confirmada con evidencia')$q$, (select v from imp073_ids where k = 'ns1')), '42501', 'administrator access required', 'a participant cannot confirm the no-show');
select pg_temp.act_as('d8000000-0000-4000-8000-000000000020');
select is((select case_status from public.transition_booking_case((select v from imp073_ids where k = 'ns1'), 'under_review')), 'under_review', 'admin reviews a no-show of a cancelled booking');
select is((select case_status from public.transition_booking_case((select v from imp073_ids where k = 'ns1'), 'resolved', 'Inasistencia confirmada con evidencia')), 'resolved', 'admin confirms a no-show after the booking was cancelled');
select is((select case_status from public.transition_booking_case((select v from imp073_ids where k = 'ns2'), 'dismissed', 'No existe evidencia suficiente')), 'dismissed', 'admin dismisses a no-show after the booking was cancelled');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'resolved', 'Inasistencia confirmada con evidencia')$q$, (select v from imp073_ids where k = 'ns3')), '55000', 'booking changed before no-show decision', 'a started booking cannot be confirmed as a no-show');
select is((select case_status from public.transition_booking_case((select v from imp073_ids where k = 'ns4'), 'resolved', 'Inasistencia confirmada con evidencia')), 'resolved', 'admin confirms a no-show of a booking still scheduled');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'resolved', 'Inasistencia confirmada otra vez')$q$, (select v from imp073_ids where k = 'ns1')), '55000', 'case transition is stale or not allowed', 'a resolved no-show cannot be decided twice');
select pg_temp.act_as(null);
select results_eq(format($q$select status, cancelled_by_profile_id, cancellation_reason from public.bookings where id = %L$q$, pg_temp.booking_id(1)),
  $$values ('cancelled'::text, 'd8000000-0000-4000-8000-000000000010'::uuid, 'Cancelo porque no pude asistir'::text)$$, 'the original cancellation is preserved');
select is((select count(*)::integer from public.booking_status_history where booking_id = pg_temp.booking_id(1) and new_status = 'cancelled'), 1, 'the decision adds no second cancellation to the history');
select results_eq(format($q$select status, resolution_notes from public.booking_cases where id = %L$q$, (select v from imp073_ids where k = 'ns1')),
  $$values ('resolved'::text, 'Inasistencia confirmada con evidencia'::text)$$, 'the case stores the decision and its notes');
select is((select count(distinct profile_id)::integer from public.notifications where related_entity_id = pg_temp.booking_id(1) and type = 'booking_case_resolved'), 2, 'both participants are notified of the decision');
select is((select count(*)::integer from public.audit_logs where entity_id = (select v from imp073_ids where k = 'ns1') and action = 'booking_case.resolved'), 1, 'the decision writes an audit entry');
select results_eq(format($q$select status, cancelled_by_profile_id, cancellation_reason from public.bookings where id = %L$q$, pg_temp.booking_id(4)),
  $$values ('cancelled'::text, 'd8000000-0000-4000-8000-000000000020'::uuid, 'Inasistencia confirmada por administración'::text)$$, 'a scheduled booking is still cancelled by the decision');
select is((select count(*)::integer from public.booking_status_history where booking_id = pg_temp.booking_id(4) and new_status = 'cancelled'), 1, 'that cancellation is recorded once');
select is((select status from public.bookings where id = pg_temp.booking_id(3)), 'in_progress', 'the rejected decision leaves the started booking untouched');
select is((select status from public.booking_cases where id = (select v from imp073_ids where k = 'ns3')), 'open', 'the rejected decision leaves its case open');

-- ===== Cada participante distingue su propio caso =====
select pg_temp.act_as('d8000000-0000-4000-8000-000000000001');
select lives_ok(format($q$select * from public.report_booking_no_show(%L)$q$, pg_temp.booking_id(5)), 'the customer reports a no-show');
select is((select my_cases -> 0 ->> 'reported_by_me' from public.get_my_booking_operations(pg_temp.booking_id(5))), 'true', 'the reporter sees the case as their own');
select pg_temp.act_as('d8000000-0000-4000-8000-000000000010');
select is((select my_cases -> 0 ->> 'reported_by_me' from public.get_my_booking_operations(pg_temp.booking_id(5))), 'false', 'the counterpart sees it as not their own');
select is((select can_report_no_show from public.get_my_booking_operations(pg_temp.booking_id(5))), true, 'the counterpart may still report');
select is((select count(*)::integer from public.get_my_booking_operations(pg_temp.booking_id(5)), jsonb_array_elements(my_cases) as item where item ?| array['reporter_profile_id','reported_profile_id','resolution_notes']), 0, 'cases expose neither profile identifiers nor admin notes');
select lives_ok(format($q$select * from public.report_booking_no_show(%L)$q$, pg_temp.booking_id(5)), 'the counterpart can file their own no-show');
select results_eq(format($q$select item ->> 'reported_by_me', count(*)::integer from public.get_my_booking_operations(%L), jsonb_array_elements(my_cases) as item group by 1 order by 1$q$, pg_temp.booking_id(5)),
  $$values ('false'::text, 1), ('true'::text, 1)$$, 'each participant sees one own and one counterpart case');

select lives_ok(format($q$select * from public.create_booking_dispute(%L, 'agreement', 'No hubo acuerdo sobre el alcance del trabajo')$q$, pg_temp.booking_id(6)), 'the worker opens a dispute');
select pg_temp.act_as('d8000000-0000-4000-8000-000000000001');
select is((select my_cases -> 0 ->> 'reported_by_me' from public.get_my_booking_operations(pg_temp.booking_id(6))), 'false', 'the customer sees that dispute as not their own');
select lives_ok(format($q$select * from public.create_booking_dispute(%L, 'service_quality', 'El trabajo no quedó como se había acordado')$q$, pg_temp.booking_id(6)), 'the customer can open their own dispute');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'service_quality', 'El trabajo no quedó como se había acordado')$q$, pg_temp.booking_id(6)), '23505', null, 'the same participant cannot open two active disputes');
select pg_temp.act_as('d8000000-0000-4000-8000-000000000002');
select is((select count(*)::integer from public.get_my_booking_operations(pg_temp.booking_id(5))), 0, 'an unrelated account sees no cases');

select * from finish();
rollback;
