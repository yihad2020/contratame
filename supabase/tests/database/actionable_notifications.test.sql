-- IMP-026 Fase 1 — pgTAP: avisos accionables (RF-136..RF-140, TEST-500..TEST-519).
-- Todo se revierte al final.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(22);

-- Estructura y privilegios.
select ok(to_regprocedure('private.notify_quote_sent()') is not null, 'quote_sent trigger function exists');
select ok(to_regprocedure('private.notify_worker_approval_decision()') is not null, 'approval decision trigger function exists');
select ok(to_regprocedure('private.notification_navigation_target(uuid,text,uuid)') is not null, 'navigation allowlist helper exists');
select ok((select bool_and(prosecdef) from pg_proc where oid in (
  'private.notify_quote_sent()'::regprocedure,
  'private.notify_worker_approval_decision()'::regprocedure,
  'private.notification_navigation_target(uuid,text,uuid)'::regprocedure,
  'public.list_my_notifications(timestamptz,uuid,integer)'::regprocedure,
  'public.list_my_notifications_after(timestamptz,uuid,integer)'::regprocedure
)), 'new and replaced functions are SECURITY DEFINER');
select is((select count(*)::integer from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid in (
    'private.notify_quote_sent()'::regprocedure,
    'private.notify_worker_approval_decision()'::regprocedure,
    'private.notification_navigation_target(uuid,text,uuid)'::regprocedure,
    'public.list_my_notifications(timestamptz,uuid,integer)'::regprocedure,
    'public.list_my_notifications_after(timestamptz,uuid,integer)'::regprocedure
  ) and setting = 'search_path=""'), 5, 'all functions pin an empty search_path');
select ok(
  not has_function_privilege('authenticated', 'private.notify_quote_sent()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.notify_worker_approval_decision()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.notification_navigation_target(uuid,text,uuid)', 'EXECUTE'),
  'clients cannot execute private notification helpers');
select ok(not has_function_privilege('anon', 'public.list_my_notifications(timestamptz,uuid,integer)', 'EXECUTE'),
  'anonymous still cannot list notifications');
select ok(position('profesional' in lower(pg_get_functiondef('public.start_booking(uuid)'::regprocedure))) = 0
  and position('profesional' in lower(pg_get_functiondef('public.request_booking_completion(uuid)'::regprocedure))) = 0,
  'booking notification text no longer says profesional');

-- Fixtures.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('e5000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'act-customer@example.invalid', now(), '{"first_name":"Carla","last_name":"Cliente"}'::jsonb),
  ('e5000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'act-worker@example.invalid', now(), '{"first_name":"Miguel","last_name":"Rojas"}'::jsonb),
  ('e5000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'act-other@example.invalid', now(), '{"first_name":"Otro","last_name":"Usuario"}'::jsonb);

select set_config('request.jwt.claim.sub', 'e5000000-0000-4000-8000-000000000002', true);
insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values ('e5100000-0000-4000-8000-000000000002', 'e5000000-0000-4000-8000-000000000002',
  'Trabajador de electricidad con experiencia en instalaciones domiciliarias.', 6, 'draft');
insert into public.worker_services (id, worker_id, category_id, title, description, pricing_type, price_bob, active)
values ('e5200000-0000-4000-8000-000000000002', 'e5100000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001', 'Instalación eléctrica', 'Instalación eléctrica residencial cotizada.', 'quote', null, true);
select set_config('request.jwt.claim.sub', '', true);

-- Aprobación → notificación al dueño, sin revisor ni motivo.
update public.worker_profiles set approval_status = 'approved'
where id = 'e5100000-0000-4000-8000-000000000002';
select is((select count(*)::integer from public.notifications
  where profile_id = 'e5000000-0000-4000-8000-000000000002' and type = 'worker_profile_approved'
    and related_entity_type = 'worker_profile' and related_entity_id = 'e5100000-0000-4000-8000-000000000002'),
  1, 'approval creates one owner notification targeting the worker profile');
update public.worker_profiles set approval_status = 'approved'
where id = 'e5100000-0000-4000-8000-000000000002';
select is((select count(*)::integer from public.notifications
  where profile_id = 'e5000000-0000-4000-8000-000000000002' and type = 'worker_profile_approved'),
  1, 'unchanged approval status does not duplicate the notification');
select is((select count(*)::integer from public.notifications
  where type like 'worker_profile_%' and profile_id <> 'e5000000-0000-4000-8000-000000000002'),
  0, 'approval notification is not delivered to anyone else');

insert into public.service_requests (
  id, customer_profile_id, worker_id, worker_service_id, description,
  preferred_date, preferred_time, budget_reference_bob, job_area_label, status, expires_at
) values ('e5300000-0000-4000-8000-000000000001', 'e5000000-0000-4000-8000-000000000001',
  'e5100000-0000-4000-8000-000000000002', 'e5200000-0000-4000-8000-000000000002',
  'Solicitud para comprobar el aviso de cotización.', null, null, null, 'Equipetrol', 'pending', null);
insert into public.service_request_locations (service_request_id, exact_location, address_text)
values ('e5300000-0000-4000-8000-000000000001',
  extensions.st_setsrid(extensions.st_makepoint(-63.18, -17.78), 4326)::extensions.geography, 'Dirección privada');

-- quote_sent al cliente.
insert into public.quotes (id, service_request_id, revision_number, amount_bob, message, status)
values ('e5400000-0000-4000-8000-000000000001', 'e5300000-0000-4000-8000-000000000001', 1, 250, null, 'pending');
select is((select count(*)::integer from public.notifications
  where profile_id = 'e5000000-0000-4000-8000-000000000001' and type = 'quote_sent'
    and related_entity_type = 'service_request' and related_entity_id = 'e5300000-0000-4000-8000-000000000001'),
  1, 'a pending quote notifies the request customer');
select is((select count(*)::integer from public.notifications
  where type = 'quote_sent' and profile_id <> 'e5000000-0000-4000-8000-000000000001'),
  0, 'quote_sent is never delivered to the worker or a third party');
select ok(not exists (select 1 from public.notifications where type = 'quote_sent'
    and (body like '%250%' or body ilike '%dirección%')),
  'quote_sent body does not copy amount or private address');

-- Destinos seguros desde la RPC.
insert into public.notifications (id, profile_id, type, title, body, related_entity_type, related_entity_id)
values
  ('e5500000-0000-4000-8000-000000000001', 'e5000000-0000-4000-8000-000000000002', 'review_received', 'Nueva reseña recibida', 'Un cliente calificó un servicio completado.', 'review', 'e5600000-0000-4000-8000-000000000099'),
  ('e5500000-0000-4000-8000-000000000002', 'e5000000-0000-4000-8000-000000000002', 'unknown_type', 'Otro', 'Otro', 'payment', 'e5600000-0000-4000-8000-000000000098'),
  ('e5500000-0000-4000-8000-000000000003', 'e5000000-0000-4000-8000-000000000002', 'support_ticket_updated', 'Soporte', 'Tu consulta cambió de estado.', 'support_ticket', 'e5600000-0000-4000-8000-000000000097');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e5000000-0000-4000-8000-000000000001', true);
select is((select navigation_target_type from public.list_my_notifications(null, null, 50) where notification_type = 'quote_sent'),
  'service_request', 'quote_sent navigates to the service request');
select is((select count(*)::integer from public.list_my_notifications(null, null, 50)
  where notification_type like 'worker_profile_%'), 0, 'customer cannot list the worker approval notification');

select set_config('request.jwt.claim.sub', 'e5000000-0000-4000-8000-000000000002', true);
select is((select navigation_target_type from public.list_my_notifications(null, null, 50) where notification_type = 'worker_profile_approved'),
  'worker_profile', 'approval notification navigates to the own worker profile status');
select ok((select navigation_target_type is null and navigation_target_id is null
  from public.list_my_notifications(null, null, 50) where notification_id = 'e5500000-0000-4000-8000-000000000001'),
  'review notification without an owned review keeps a null target');
select ok((select navigation_target_type is null from public.list_my_notifications(null, null, 50)
  where notification_id = 'e5500000-0000-4000-8000-000000000002'),
  'unknown entity types never produce a navigation target');
select is((select navigation_target_type from public.list_my_notifications(null, null, 50)
  where notification_id = 'e5500000-0000-4000-8000-000000000003'),
  'support_ticket', 'support ticket entity is an allowlisted target');

select set_config('request.jwt.claim.sub', 'e5000000-0000-4000-8000-000000000003', true);
select is((select count(*)::integer from public.list_my_notifications(null, null, 50)), 0,
  'a third account lists none of these notifications');
select throws_ok($sql$insert into public.notifications (profile_id, type, title, body) values ('e5000000-0000-4000-8000-000000000003', 'quote_sent', 'x', 'y')$sql$,
  '42501', null, 'clients still cannot insert notifications directly');

select * from finish();
rollback;
