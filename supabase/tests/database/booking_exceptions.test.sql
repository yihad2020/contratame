-- MOD-17 — structural, security, contract and behavioral checks.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(129);

select has_table('public','booking_reschedule_proposals','reschedule proposals exist');
select has_table('public','booking_schedule_history','schedule history exists');
select has_table('public','booking_cases','booking cases exist');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.booking_cases'::regclass),'booking cases force RLS');
select ok(not has_table_privilege('authenticated','public.booking_cases','INSERT') and not has_table_privilege('authenticated','public.booking_cases','UPDATE'),'clients cannot write cases directly');

select ok(to_regprocedure('public.cancel_booking(uuid,text)') is not null,'cancel RPC exists');
select ok(to_regprocedure('public.propose_booking_reschedule(uuid,timestamp with time zone)') is not null,'propose RPC exists');
select ok(to_regprocedure('public.respond_booking_reschedule(uuid,text)') is not null,'respond RPC exists');
select ok(to_regprocedure('public.withdraw_booking_reschedule(uuid)') is not null,'withdraw RPC exists');
select ok(to_regprocedure('public.report_booking_no_show(uuid)') is not null,'no-show RPC exists');
select ok(to_regprocedure('public.create_booking_dispute(uuid,text,text)') is not null,'dispute RPC exists');
select ok(to_regprocedure('public.get_my_booking_operations(uuid)') is not null,'participant operations RPC exists');
select ok(to_regprocedure('public.list_admin_booking_cases(text,text,timestamp with time zone,uuid,integer)') is not null,'admin list RPC exists');
select ok(to_regprocedure('public.transition_booking_case(uuid,text,text)') is not null,'admin transition RPC exists');
select ok(has_function_privilege('authenticated','public.cancel_booking(uuid,text)','EXECUTE') and not has_function_privilege('anon','public.cancel_booking(uuid,text)','EXECUTE'),'cancel RPC has minimum grant');
select ok(position('FOR UPDATE' in upper(pg_get_functiondef('public.cancel_booking(uuid,text)'::regprocedure)))>0,'cancel locks booking');
select ok(position('FOR UPDATE' in upper(pg_get_functiondef('public.respond_booking_reschedule(uuid,text)'::regprocedure)))>0,'reschedule response locks state');
select ok(position('30 minutes' in pg_get_functiondef('public.report_booking_no_show(uuid)'::regprocedure))>0,'no-show enforces grace period');
select ok(position('backup.capture_row_change' in pg_get_triggerdef((select oid from pg_trigger where tgname='backup_journal_booking_cases')))>0,'cases join transactional backup');

-- ---------------------------------------------------------------------------
-- Behavioral coverage. Every fixture and mutation rolls back with this test.
-- Identities: 0001 customer A, 0002 unrelated customer B, 0010 worker A owner,
-- 0011 worker B owner, 0020 administrator.
-- ---------------------------------------------------------------------------

create function pg_temp.act_as(p_profile uuid) returns void language sql as $f$
  select set_config('request.jwt.claim.sub', coalesce(p_profile::text, ''), true);
  select set_config('request.jwt.claims', case when p_profile is null then '' else jsonb_build_object('sub', p_profile, 'role', 'authenticated')::text end, true);
$f$;

create function pg_temp.booking_id(p_n integer) returns uuid language sql immutable as $f$
  select ('d7500000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$f$;

create function pg_temp.make_booking(p_n integer, p_status text, p_scheduled_at timestamptz, p_customer uuid default 'd7000000-0000-4000-8000-000000000001', p_worker uuid default 'd7100000-0000-4000-8000-000000000010') returns uuid language plpgsql as $f$
declare
  request_id uuid := ('d7300000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid;
  quote_id uuid := ('d7400000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid;
  new_booking uuid := pg_temp.booking_id(p_n);
  service_id uuid := case when p_worker = 'd7100000-0000-4000-8000-000000000010' then 'd7200000-0000-4000-8000-000000000010'::uuid else 'd7200000-0000-4000-8000-000000000011'::uuid end;
begin
  perform pg_temp.act_as(null);
  insert into public.service_requests (id, customer_profile_id, worker_id, worker_service_id, description, job_area_label, status)
  values (request_id, p_customer, p_worker, service_id, 'Trabajo de prueba MOD-17 numero ' || p_n, 'Equipetrol', 'accepted');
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
  ('d7000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mod17-customer-a@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('d7000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mod17-customer-b@example.invalid', now(), '{"first_name":"Bruno","last_name":"Ajeno"}'::jsonb),
  ('d7000000-0000-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mod17-worker-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Tecnica"}'::jsonb),
  ('d7000000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mod17-worker-b@example.invalid', now(), '{"first_name":"Omar","last_name":"Otro"}'::jsonb),
  ('d7000000-0000-4000-8000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mod17-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Prueba"}'::jsonb);

select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('d7100000-0000-4000-8000-000000000010', 'd7000000-0000-4000-8000-000000000010', 'Trabajador asignado a las pruebas de excepciones de contratacion.', 8, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('d7200000-0000-4000-8000-000000000010', 'd7100000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Instalacion electrica', 'Instalacion electrica residencial cotizada.', 'quote', null, true);

select pg_temp.act_as('d7000000-0000-4000-8000-000000000011');
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('d7100000-0000-4000-8000-000000000011', 'd7000000-0000-4000-8000-000000000011', 'Trabajador ajeno para comprobar el aislamiento de contrataciones.', 5, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('d7200000-0000-4000-8000-000000000011', 'd7100000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Reparacion electrica', 'Reparacion asignada a un trabajador distinto.', 'quote', null, true);

select pg_temp.act_as(null);
update public.worker_profiles set approval_status = 'approved'
where id in ('d7100000-0000-4000-8000-000000000010', 'd7100000-0000-4000-8000-000000000011');
insert into public.user_roles (profile_id, role) values ('d7000000-0000-4000-8000-000000000020', 'admin');

select pg_temp.make_booking(1, 'scheduled', now() + interval '5 days');
select pg_temp.make_booking(2, 'scheduled', now() + interval '6 days');
select pg_temp.make_booking(3, 'completed', now() - interval '2 days');
select pg_temp.make_booking(4, 'scheduled', now() + interval '7 days');
select pg_temp.make_booking(5, 'scheduled', now() + interval '8 days');
select pg_temp.make_booking(6, 'scheduled', now() + interval '9 days');
select pg_temp.make_booking(7, 'scheduled', now() - interval '29 minutes');
select pg_temp.make_booking(8, 'scheduled', now() - interval '31 minutes');
select pg_temp.make_booking(9, 'scheduled', now() - interval '2 hours');
select pg_temp.make_booking(10, 'completed', now() - interval '3 days');
select pg_temp.make_booking(11, 'in_progress', now() - interval '1 hour');
select pg_temp.make_booking(12, 'scheduled', now() + interval '10 days');

create temp table mod17_ids (k text primary key, v uuid);

-- ===== Cancellation =====
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
insert into mod17_ids select 'p1', proposal_id from public.propose_booking_reschedule(pg_temp.booking_id(1), now() + interval '12 days');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.cancel_booking(%L, 'muy corto')$q$, pg_temp.booking_id(1)), '22023', 'cancellation reason must contain between 10 and 500 characters', 'cancellation rejects a reason shorter than 10 characters');
select throws_ok(format($q$select * from public.cancel_booking(%L, null)$q$, pg_temp.booking_id(1)), '22023', 'cancellation reason must contain between 10 and 500 characters', 'cancellation rejects a missing reason');
select throws_ok(format($q$select * from public.cancel_booking(%L, %L)$q$, pg_temp.booking_id(1), repeat('x', 501)), '22023', 'cancellation reason must contain between 10 and 500 characters', 'cancellation rejects a reason longer than 500 characters');
select pg_temp.act_as(null);
select is((select status from public.bookings where id = pg_temp.booking_id(1)), 'scheduled', 'failed cancellation leaves the booking scheduled');
select is((select status from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p1')), 'pending', 'failed cancellation leaves the pending proposal untouched');
select is((select count(*)::integer from public.booking_status_history where booking_id = pg_temp.booking_id(1) and new_status = 'cancelled'), 0, 'failed cancellation writes no cancellation history');
select is((select count(*)::integer from public.notifications where related_entity_id = pg_temp.booking_id(1) and type = 'booking_cancelled'), 0, 'failed cancellation sends no cancellation notification');
select is((select count(*)::integer from public.audit_logs where entity_id = pg_temp.booking_id(1) and action = 'booking.cancelled'), 0, 'failed cancellation writes no cancellation audit');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000002');
select throws_ok(format($q$select * from public.cancel_booking(%L, 'Motivo de un cliente ajeno')$q$, pg_temp.booking_id(1)), '42501', 'booking participation required', 'unrelated customer cannot cancel');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000011');
select throws_ok(format($q$select * from public.cancel_booking(%L, 'Motivo de un trabajador ajeno')$q$, pg_temp.booking_id(1)), '42501', 'booking participation required', 'unrelated worker cannot cancel');
select pg_temp.act_as(null);
select is((select status from public.bookings where id = pg_temp.booking_id(1)), 'scheduled', 'rejected non-participant cancellation leaves the booking scheduled');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select is((select booking_status from public.cancel_booking(pg_temp.booking_id(1), '  El cliente   ya no necesita el trabajo  ')), 'cancelled', 'customer cancels a scheduled booking');
select pg_temp.act_as(null);
select results_eq(format($q$select status, cancelled_by_profile_id, cancellation_reason, cancelled_at is not null from public.bookings where id = %L$q$, pg_temp.booking_id(1)),
  $$values ('cancelled'::text, 'd7000000-0000-4000-8000-000000000001'::uuid, 'El cliente ya no necesita el trabajo'::text, true)$$, 'cancellation stores status, actor, normalized reason and time');
select is((select status from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p1')), 'withdrawn', 'cancellation withdraws the pending reschedule proposal');
select results_eq(format($q$select previous_status, new_status, changed_by_profile_id, note from public.booking_status_history where booking_id = %L and new_status = 'cancelled'$q$, pg_temp.booking_id(1)),
  $$values ('scheduled'::text, 'cancelled'::text, 'd7000000-0000-4000-8000-000000000001'::uuid, 'El cliente ya no necesita el trabajo'::text)$$, 'cancellation writes status history with actor and reason');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_cancelled'$q$, pg_temp.booking_id(1)),
  $$values ('d7000000-0000-4000-8000-000000000010'::uuid)$$, 'customer cancellation notifies the assigned worker');
select results_eq(format($q$select actor_profile_id, metadata ->> 'reason' from public.audit_logs where entity_id = %L and action = 'booking.cancelled'$q$, pg_temp.booking_id(1)),
  $$values ('d7000000-0000-4000-8000-000000000001'::uuid, 'El cliente ya no necesita el trabajo'::text)$$, 'cancellation writes an audit entry with the reason');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.cancel_booking(%L, 'Segundo intento de cancelar')$q$, pg_temp.booking_id(1)), '55000', 'booking is not cancellable', 'an already cancelled booking cannot be cancelled again');
select pg_temp.act_as(null);
select is((select count(*)::integer from public.audit_logs where entity_id = pg_temp.booking_id(1) and action = 'booking.cancelled'), 1, 'repeated cancellation adds no second audit entry');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select is((select booking_status from public.cancel_booking(pg_temp.booking_id(2), 'El trabajador tuvo una emergencia')), 'cancelled', 'assigned worker cancels a scheduled booking');
select pg_temp.act_as(null);
select is((select cancelled_by_profile_id from public.bookings where id = pg_temp.booking_id(2)), 'd7000000-0000-4000-8000-000000000010'::uuid, 'worker cancellation stores the worker as actor');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_cancelled'$q$, pg_temp.booking_id(2)),
  $$values ('d7000000-0000-4000-8000-000000000001'::uuid)$$, 'worker cancellation notifies the customer');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.cancel_booking(%L, 'Intento sobre trabajo completado')$q$, pg_temp.booking_id(3)), '55000', 'booking is not cancellable', 'a completed booking cannot be cancelled');
select pg_temp.act_as(null);
select is((select status from public.bookings where id = pg_temp.booking_id(3)), 'completed', 'rejected cancellation leaves the completed booking unchanged');

-- ===== Rescheduling =====
create temp table mod17_sched as select id, scheduled_at from public.bookings where id in (pg_temp.booking_id(4), pg_temp.booking_id(5));

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.propose_booking_reschedule(%L, now() - interval '1 day')$q$, pg_temp.booking_id(4)), '22023', 'reschedule date must be in the future', 'proposal rejects a past date');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000002');
select throws_ok(format($q$select * from public.propose_booking_reschedule(%L, now() + interval '20 days')$q$, pg_temp.booking_id(4)), '42501', 'booking participation required', 'unrelated customer cannot propose a reschedule');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
insert into mod17_ids select 'p4', proposal_id from public.propose_booking_reschedule(pg_temp.booking_id(4), '2099-11-01 14:30:00+00');
select pg_temp.act_as(null);
select is((select proposed_by_profile_id from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p4')), 'd7000000-0000-4000-8000-000000000001'::uuid, 'customer proposal is stored by the customer');
select is((select status from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p4')), 'pending', 'new proposal is pending');
select is((select scheduled_at from public.bookings where id = pg_temp.booking_id(4)), (select scheduled_at from mod17_sched where id = pg_temp.booking_id(4)), 'proposal does not change the booking date before acceptance');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_reschedule_proposed'$q$, pg_temp.booking_id(4)),
  $$values ('d7000000-0000-4000-8000-000000000010'::uuid)$$, 'proposal notifies the counterpart');
select is((select count(*)::integer from public.audit_logs where entity_id = pg_temp.booking_id(4) and action = 'booking.reschedule_proposed'), 1, 'proposal writes an audit entry');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.propose_booking_reschedule(%L, '2099-11-02 14:30:00+00')$q$, pg_temp.booking_id(4)), '23505', null, 'a second pending proposal for the same booking is rejected');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select throws_ok(format($q$select * from public.propose_booking_reschedule(%L, '2099-11-03 14:30:00+00')$q$, pg_temp.booking_id(4)), '23505', null, 'the counterpart cannot open a parallel pending proposal');
select pg_temp.act_as(null);
select is((select count(*)::integer from public.booking_reschedule_proposals where booking_id = pg_temp.booking_id(4) and status = 'pending'), 1, 'duplicate proposal attempts leave exactly one pending proposal');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.respond_booking_reschedule(%L, 'accepted')$q$, pg_temp.booking_id(4)), '42501', 'counterpart response required', 'proposer cannot accept their own proposal');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000002');
select throws_ok(format($q$select * from public.respond_booking_reschedule(%L, 'accepted')$q$, pg_temp.booking_id(4)), '42501', 'booking participation required', 'unrelated customer cannot respond to a proposal');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select throws_ok(format($q$select * from public.respond_booking_reschedule(%L, 'maybe')$q$, pg_temp.booking_id(4)), '22023', 'invalid reschedule decision', 'response rejects an unknown decision');
select pg_temp.act_as(null);
select is((select status from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p4')), 'pending', 'rejected responses leave the proposal pending');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select is((select proposal_status from public.respond_booking_reschedule(pg_temp.booking_id(4), 'accepted')), 'accepted', 'counterpart accepts the proposal');
select pg_temp.act_as(null);
select is((select scheduled_at from public.bookings where id = pg_temp.booking_id(4)), '2099-11-01 14:30:00+00'::timestamptz, 'acceptance updates the booking date');
select results_eq(format($q$select previous_scheduled_at, new_scheduled_at, changed_by_profile_id, accepted_by_profile_id, proposal_id from public.booking_schedule_history where booking_id = %L$q$, pg_temp.booking_id(4)),
  format($q$values (%L::timestamptz, '2099-11-01 14:30:00+00'::timestamptz, 'd7000000-0000-4000-8000-000000000001'::uuid, 'd7000000-0000-4000-8000-000000000010'::uuid, %L::uuid)$q$, (select scheduled_at from mod17_sched where id = pg_temp.booking_id(4)), (select v from mod17_ids where k = 'p4')), 'acceptance preserves schedule history with previous date, proposer and responder');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_reschedule_accepted'$q$, pg_temp.booking_id(4)),
  $$values ('d7000000-0000-4000-8000-000000000001'::uuid)$$, 'acceptance notifies the proposer');
select is((select count(*)::integer from public.audit_logs where entity_id = pg_temp.booking_id(4) and action = 'booking.reschedule_accepted'), 1, 'acceptance writes an audit entry');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select throws_ok(format($q$select * from public.respond_booking_reschedule(%L, 'rejected')$q$, pg_temp.booking_id(4)), 'P0002', 'pending reschedule proposal not found', 'responding again after acceptance is rejected as stale');

-- rejection
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
insert into mod17_ids select 'p5', proposal_id from public.propose_booking_reschedule(pg_temp.booking_id(5), '2099-11-05 14:30:00+00');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select is((select proposal_status from public.respond_booking_reschedule(pg_temp.booking_id(5), 'rejected')), 'rejected', 'customer rejects the worker proposal');
select pg_temp.act_as(null);
select is((select scheduled_at from public.bookings where id = pg_temp.booking_id(5)), (select scheduled_at from mod17_sched where id = pg_temp.booking_id(5)), 'rejection keeps the original booking date');
select is((select count(*)::integer from public.booking_schedule_history where booking_id = pg_temp.booking_id(5)), 0, 'rejection writes no schedule history');
select results_eq(format($q$select status, responded_by_profile_id from public.booking_reschedule_proposals where id = %L$q$, (select v from mod17_ids where k = 'p5')),
  $$values ('rejected'::text, 'd7000000-0000-4000-8000-000000000001'::uuid)$$, 'rejection records the responder');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_reschedule_rejected'$q$, pg_temp.booking_id(5)),
  $$values ('d7000000-0000-4000-8000-000000000010'::uuid)$$, 'rejection notifies the proposer');
select is((select count(*)::integer from public.audit_logs where entity_id = pg_temp.booking_id(5) and action = 'booking.reschedule_rejected'), 1, 'rejection writes an audit entry');

-- withdrawal
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.withdraw_booking_reschedule(%L)$q$, pg_temp.booking_id(6)), '42501', 'pending proposal ownership required', 'withdrawal without a pending proposal is rejected');
insert into mod17_ids select 'p6', proposal_id from public.propose_booking_reschedule(pg_temp.booking_id(6), '2099-11-06 14:30:00+00');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select throws_ok(format($q$select * from public.withdraw_booking_reschedule(%L)$q$, pg_temp.booking_id(6)), '42501', 'pending proposal ownership required', 'counterpart cannot withdraw a proposal they did not make');
select pg_temp.act_as(null);
select is((select status from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p6')), 'pending', 'rejected withdrawal leaves the proposal pending');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select is((select proposal_status from public.withdraw_booking_reschedule(pg_temp.booking_id(6))), 'withdrawn', 'proposer withdraws the pending proposal');
select pg_temp.act_as(null);
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_reschedule_withdrawn'$q$, pg_temp.booking_id(6)),
  $$values ('d7000000-0000-4000-8000-000000000010'::uuid)$$, 'withdrawal notifies the counterpart');
select is((select count(*)::integer from public.audit_logs where entity_id = pg_temp.booking_id(6) and action = 'booking.reschedule_withdrawn'), 1, 'withdrawal writes an audit entry');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select lives_ok(format($q$select * from public.propose_booking_reschedule(%L, '2099-11-07 14:30:00+00')$q$, pg_temp.booking_id(6)), 'a new proposal is allowed after withdrawal');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.propose_booking_reschedule(%L, '2099-11-08 14:30:00+00')$q$, pg_temp.booking_id(3)), '55000', 'booking is not reschedulable', 'a completed booking cannot be rescheduled');

-- ===== No-show boundary =====
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select is((select can_report_no_show from public.get_my_booking_operations(pg_temp.booking_id(7))), false, 'operations hide no-show before 30 minutes');
select throws_ok(format($q$select * from public.report_booking_no_show(%L)$q$, pg_temp.booking_id(7)), '55000', 'no-show cannot be reported yet', 'no-show is blocked before 30 minutes after scheduled_at');
select pg_temp.act_as(null);
select is((select count(*)::integer from public.booking_cases where booking_id = pg_temp.booking_id(7)), 0, 'blocked no-show creates no case');
select is((select count(*)::integer from public.notifications where related_entity_id = pg_temp.booking_id(7) and type = 'booking_no_show_reported'), 0, 'blocked no-show sends no notification');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select is((select can_report_no_show from public.get_my_booking_operations(pg_temp.booking_id(8))), true, 'operations allow no-show after 30 minutes');
insert into mod17_ids select 'ns8', case_id from public.report_booking_no_show(pg_temp.booking_id(8));
select pg_temp.act_as(null);
select results_eq(format($q$select case_type, status, reporter_profile_id, reported_profile_id from public.booking_cases where id = %L$q$, (select v from mod17_ids where k = 'ns8')),
  $$values ('no_show'::text, 'open'::text, 'd7000000-0000-4000-8000-000000000001'::uuid, 'd7000000-0000-4000-8000-000000000010'::uuid)$$, 'no-show report opens a case against the counterpart');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_no_show_reported'$q$, pg_temp.booking_id(8)),
  $$values ('d7000000-0000-4000-8000-000000000010'::uuid)$$, 'no-show report notifies the reported counterpart');
select is((select count(*)::integer from public.audit_logs where entity_id = (select v from mod17_ids where k = 'ns8') and action = 'booking.no_show_reported'), 1, 'no-show report writes an audit entry');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.report_booking_no_show(%L)$q$, pg_temp.booking_id(8)), '23505', null, 'the same participant cannot report the same no-show twice');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000002');
select throws_ok(format($q$select * from public.report_booking_no_show(%L)$q$, pg_temp.booking_id(9)), '42501', 'booking participation required', 'unrelated customer cannot report a no-show');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
insert into mod17_ids select 'p8', proposal_id from public.propose_booking_reschedule(pg_temp.booking_id(8), '2099-12-01 10:00:00+00');
insert into mod17_ids select 'ns9', case_id from public.report_booking_no_show(pg_temp.booking_id(9));

-- ===== Administrative no-show decisions =====
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'resolved', 'Nota administrativa suficiente')$q$, (select v from mod17_ids where k = 'ns8')), '42501', 'administrator access required', 'participant cannot moderate a no-show case');
select throws_ok(format($q$select * from public.list_admin_booking_cases()$q$), '42501', 'administrator access required', 'participant cannot list admin cases');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000020');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'resolved', 'corta')$q$, (select v from mod17_ids where k = 'ns8')), '22023', 'invalid case decision', 'resolution requires notes of 10 to 1000 characters');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'under_review', 'Notas no permitidas aqui')$q$, (select v from mod17_ids where k = 'ns8')), '22023', 'invalid case decision', 'moving to review does not accept resolution notes');
select pg_temp.act_as(null);
select is((select status from public.booking_cases where id = (select v from mod17_ids where k = 'ns8')), 'open', 'invalid admin decisions leave the case open');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000020');
select is((select case_status from public.transition_booking_case((select v from mod17_ids where k = 'ns8'), 'under_review')), 'under_review', 'admin moves the no-show case to review');
select is((select case_status from public.transition_booking_case((select v from mod17_ids where k = 'ns8'), 'resolved', 'Inasistencia confirmada tras revisar el caso')), 'resolved', 'admin confirms the no-show');
select pg_temp.act_as(null);
select results_eq(format($q$select status, cancellation_reason, cancelled_by_profile_id from public.bookings where id = %L$q$, pg_temp.booking_id(8)),
  $$values ('cancelled'::text, 'Inasistencia confirmada por administración'::text, 'd7000000-0000-4000-8000-000000000020'::uuid)$$, 'confirmed no-show cancels the scheduled booking');
select is((select status from public.booking_reschedule_proposals where id = (select v from mod17_ids where k = 'p8')), 'withdrawn', 'confirmed no-show withdraws the pending reschedule proposal');
select is((select count(*)::integer from public.booking_status_history where booking_id = pg_temp.booking_id(8) and previous_status = 'scheduled' and new_status = 'cancelled' and changed_by_profile_id = 'd7000000-0000-4000-8000-000000000020'), 1, 'confirmed no-show writes cancellation history by the admin');
select is((select count(distinct profile_id)::integer from public.notifications where related_entity_id = pg_temp.booking_id(8) and type = 'booking_case_resolved'), 2, 'confirmed no-show notifies both participants');
select is((select count(*)::integer from public.audit_logs where entity_id = (select v from mod17_ids where k = 'ns8') and action = 'booking_case.resolved' and actor_profile_id = 'd7000000-0000-4000-8000-000000000020'), 1, 'confirmed no-show writes an admin audit entry');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000020');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'dismissed', 'Intento posterior sobre caso cerrado')$q$, (select v from mod17_ids where k = 'ns8')), '55000', 'case transition is stale or not allowed', 'a resolved case cannot transition again');

select is((select case_status from public.transition_booking_case((select v from mod17_ids where k = 'ns9'), 'dismissed', 'No hay evidencia suficiente de inasistencia')), 'dismissed', 'admin dismisses a no-show case');
select pg_temp.act_as(null);
select is((select status from public.bookings where id = pg_temp.booking_id(9)), 'scheduled', 'dismissed no-show leaves the booking scheduled');
select is((select count(distinct profile_id)::integer from public.notifications where related_entity_id = pg_temp.booking_id(9) and type = 'booking_case_dismissed'), 2, 'dismissed no-show notifies both participants');
select is((select count(*)::integer from public.audit_logs where entity_id = (select v from mod17_ids where k = 'ns9') and action = 'booking_case.dismissed'), 1, 'dismissed no-show writes an audit entry');

-- ===== Disputes =====
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'service_quality', 'Descripcion suficientemente larga para la disputa')$q$, pg_temp.booking_id(12)), '55000', 'booking does not accept disputes', 'a scheduled booking does not accept disputes');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'service_quality', 'muy corta')$q$, pg_temp.booking_id(10)), '22023', 'invalid dispute content', 'dispute rejects a short description');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'unknown', 'Descripcion suficientemente larga para la disputa')$q$, pg_temp.booking_id(10)), '22023', 'invalid dispute content', 'dispute rejects an unknown category');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000002');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'agreement', 'Descripcion suficientemente larga para la disputa')$q$, pg_temp.booking_id(10)), '42501', 'booking participation required', 'unrelated customer cannot open a dispute');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
insert into mod17_ids select 'd10', case_id from public.create_booking_dispute(pg_temp.booking_id(10), 'service_quality', '  El trabajo quedo   incompleto y con fallas visibles  ');
select pg_temp.act_as(null);
select results_eq(format($q$select case_type, status, dispute_category, description, reported_profile_id from public.booking_cases where id = %L$q$, (select v from mod17_ids where k = 'd10')),
  $$values ('dispute'::text, 'open'::text, 'service_quality'::text, 'El trabajo quedo incompleto y con fallas visibles'::text, 'd7000000-0000-4000-8000-000000000010'::uuid)$$, 'dispute is stored open with normalized description');
select results_eq(format($q$select profile_id from public.notifications where related_entity_id = %L and type = 'booking_dispute_opened'$q$, pg_temp.booking_id(10)),
  $$values ('d7000000-0000-4000-8000-000000000010'::uuid)$$, 'dispute notifies the counterpart');
select is((select count(*)::integer from public.audit_logs where entity_id = (select v from mod17_ids where k = 'd10') and action = 'booking.dispute_opened'), 1, 'dispute writes an audit entry');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'communication', 'Otra descripcion suficientemente larga para duplicar')$q$, pg_temp.booking_id(10)), '23505', null, 'a second open dispute by the same participant is rejected');
select pg_temp.act_as(null);
select is((select count(*)::integer from public.booking_cases where booking_id = pg_temp.booking_id(10) and case_type = 'dispute'), 1, 'duplicate dispute leaves a single dispute');

create temp table mod17_snapshot as
select (select status from public.bookings where id = pg_temp.booking_id(10)) as booking_status,
       (select count(*) from public.reviews) as reviews,
       (select string_agg(account_status, ',' order by id) from public.profiles where id::text like 'd7000000-0000-4000-8000-%') as accounts;

select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
select throws_ok(format($q$select * from public.transition_booking_case(%L, 'under_review')$q$, (select v from mod17_ids where k = 'd10')), '42501', 'administrator access required', 'worker cannot moderate a dispute');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000020');
select is((select case_status from public.transition_booking_case((select v from mod17_ids where k = 'd10'), 'under_review')), 'under_review', 'admin moves the dispute to review');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select throws_ok(format($q$select * from public.create_booking_dispute(%L, 'other', 'Disputa paralela mientras la anterior esta en revision')$q$, pg_temp.booking_id(10)), '23505', null, 'a dispute under review still blocks a parallel dispute');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000020');
select is((select case_status from public.transition_booking_case((select v from mod17_ids where k = 'd10'), 'resolved', 'Caso revisado y resuelto por administracion')), 'resolved', 'admin resolves the dispute');
select pg_temp.act_as(null);
select is((select status from public.bookings where id = pg_temp.booking_id(10)), (select booking_status from mod17_snapshot), 'resolving a dispute does not change the booking status');
select is((select count(*) from public.reviews), (select reviews from mod17_snapshot), 'resolving a dispute does not change reviews');
select is((select string_agg(account_status, ',' order by id) from public.profiles where id::text like 'd7000000-0000-4000-8000-%'), (select accounts from mod17_snapshot), 'resolving a dispute does not change accounts');
select is((select count(distinct profile_id)::integer from public.notifications where related_entity_id = pg_temp.booking_id(10) and type = 'booking_case_resolved'), 2, 'dispute resolution notifies both participants');
select results_eq(format($q$select status, resolution_notes from public.booking_cases where id = %L$q$, (select v from mod17_ids where k = 'd10')),
  $$values ('resolved'::text, 'Caso revisado y resuelto por administracion'::text)$$, 'dispute resolution stores the resolution notes');

select pg_temp.act_as('d7000000-0000-4000-8000-000000000010');
insert into mod17_ids select 'd11', case_id from public.create_booking_dispute(pg_temp.booking_id(11), 'agreement', 'No hubo acuerdo sobre el alcance del trabajo realizado');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000020');
select is((select case_status from public.transition_booking_case((select v from mod17_ids where k = 'd11'), 'dismissed', 'La disputa fue desestimada por falta de sustento')), 'dismissed', 'admin dismisses a dispute directly from open');
select pg_temp.act_as(null);
select is((select status from public.bookings where id = pg_temp.booking_id(11)), 'in_progress', 'dismissing a dispute does not change the booking status');
select is((select count(*)::integer from public.audit_logs where entity_id = (select v from mod17_ids where k = 'd11') and action = 'booking_case.dismissed'), 1, 'dispute dismissal writes an audit entry');

-- participant visibility of own operations
select pg_temp.act_as('d7000000-0000-4000-8000-000000000001');
select is((select can_cancel from public.get_my_booking_operations(pg_temp.booking_id(1))), false, 'operations report a cancelled booking cannot be cancelled');
select is((select cancellation_reason from public.get_my_booking_operations(pg_temp.booking_id(1))), 'El cliente ya no necesita el trabajo', 'operations expose the saved cancellation reason');
select is(jsonb_array_length((select schedule_history from public.get_my_booking_operations(pg_temp.booking_id(4)))), 1, 'operations expose the accepted schedule history');
select pg_temp.act_as('d7000000-0000-4000-8000-000000000002');
select is((select count(*)::integer from public.get_my_booking_operations(pg_temp.booking_id(4))), 0, 'unrelated customer sees no booking operations');

select * from finish();
rollback;
