begin;

select plan(21);

-- Final local-only integration journey. The identities use the reserved fa00 range
-- and the transaction is rolled back, so this suite never becomes application data.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('fa000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'journey-customer@example.invalid', now(), '{"first_name":"Claudia","last_name":"Cliente"}'::jsonb),
  ('fa000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'journey-worker@example.invalid', now(), '{"first_name":"Mario","last_name":"Trabajador"}'::jsonb),
  ('fa000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'journey-admin@example.invalid', now(), '{"first_name":"Ada","last_name":"Administradora"}'::jsonb),
  ('fa000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'journey-outsider@example.invalid', now(), '{"first_name":"Olga","last_name":"Ajena"}'::jsonb);

insert into public.user_roles (profile_id, role, granted_by_profile_id)
values ('fa000000-0000-4000-8000-000000000003', 'admin', null);

insert into public.worker_profiles (id, profile_id, bio, years_experience, approval_status)
values (
  'fa100000-0000-4000-8000-000000000001',
  'fa000000-0000-4000-8000-000000000002',
  'Realizo instalaciones eléctricas residenciales con atención responsable y segura.',
  6,
  'draft'
);

select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000002', true);
insert into public.worker_services (
  id, worker_id, category_id, title, description, pricing_type, price_bob, active
)
values (
  'fa200000-0000-4000-8000-000000000001',
  'fa100000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  'Instalación eléctrica residencial',
  'Diagnóstico e instalación eléctrica para viviendas en Santa Cruz.',
  'quote', null, true
);

insert into public.worker_locations (
  worker_id, private_location, public_area_label, city, department, country_code, service_radius_m
)
values (
  'fa100000-0000-4000-8000-000000000001',
  'SRID=4326;POINT(-63.1800 -17.7800)'::extensions.geography,
  'Equipetrol', 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', 12000
);

insert into public.worker_availability (id, worker_id, day_of_week, start_time, end_time)
values (
  'fa300000-0000-4000-8000-000000000001',
  'fa100000-0000-4000-8000-000000000001',
  1, '08:00', '17:00'
);

select set_config('request.jwt.claim.sub', '', true);
update public.worker_profiles
set approval_status = 'pending_approval'
where id = 'fa100000-0000-4000-8000-000000000001';

insert into public.worker_approval_requests (id, worker_id, profile_snapshot, submitted_at)
values (
  'fa400000-0000-4000-8000-000000000001',
  'fa100000-0000-4000-8000-000000000001',
  '{"snapshot_version":1,"professional_profile":{"bio":"Realizo instalaciones eléctricas residenciales con atención responsable y segura.","years_experience":6},"services":[{"title":"Instalación eléctrica residencial"}],"location":{"public_area_label":"Equipetrol","city":"Santa Cruz de la Sierra","department":"Santa Cruz","service_radius_m":12000},"availability":[{"day_of_week":1,"start_time":"08:00","end_time":"17:00"}],"portfolio":[]}'::jsonb,
  now()
);

set local role authenticated;

-- A normal customer cannot perform the administrative decision.
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $sql$select public.approve_worker_submission('fa400000-0000-4000-8000-000000000001')$sql$,
  '42501', 'admin access required',
  'customer cannot approve a worker submission'
);

-- The administrator approves the free verification workflow.
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000003', true);
select lives_ok(
  $sql$select public.approve_worker_submission('fa400000-0000-4000-8000-000000000001')$sql$,
  'administrator approves the worker submission'
);
select is(
  (select approval_status from public.worker_profiles where id = 'fa100000-0000-4000-8000-000000000001'),
  'approved',
  'approval makes the worker eligible for the marketplace'
);
reset role;
select is(
  (select count(*)::integer from public.audit_logs
    where action = 'worker_approval.approved'
      and entity_id = 'fa400000-0000-4000-8000-000000000001'),
  1,
  'approval leaves one auditable administrative event'
);

-- The customer discovers the approved worker and creates a private request.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select ok(
  exists (
    select 1 from public.search_marketplace_workers(p_query => 'instalación eléctrica residencial', p_limit => 20)
    where worker_id = 'fa100000-0000-4000-8000-000000000001'
  ),
  'approved worker appears in marketplace discovery'
);

create temporary table final_journey_ids (
  key text primary key,
  id uuid not null
);
grant select, insert, update, delete on final_journey_ids to authenticated;

insert into final_journey_ids (key, id)
select 'request', request_id
from public.create_service_request(
  'fa100000-0000-4000-8000-000000000001',
  'fa200000-0000-4000-8000-000000000001',
  'Necesito revisar e instalar un tablero eléctrico residencial.',
  'Equipetrol Norte',
  -17.7812, -63.1818,
  '2027-02-15', '10:30', 450,
  'Calle de prueba privada'
);

select is(
  (select status from public.get_my_service_request((select id from final_journey_ids where key = 'request'))),
  'pending',
  'customer request begins in pending state'
);
-- Exact address is hidden before a commercial agreement.
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000002', true);
select ok(
  (select exact_latitude is null and exact_longitude is null and address_text is null
    from public.get_my_service_request((select id from final_journey_ids where key = 'request'))),
  'worker cannot see exact customer location before booking'
);

insert into final_journey_ids (key, id)
select 'quote', quote_id
from public.create_service_request_quote(
  (select id from final_journey_ids where key = 'request'),
  425.50,
  'Incluye diagnóstico, mano de obra y materiales básicos.',
  '2027-02-10', '18:00'
);

reset role;
select is(
  (select status from public.quotes where id = (select id from final_journey_ids where key = 'quote')),
  'pending',
  'assigned worker creates the current quote'
);

-- The customer accepts the quote; the booking is created atomically.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
insert into final_journey_ids (key, id)
select 'booking', booking_id
from public.accept_service_request_quote(
  (select id from final_journey_ids where key = 'quote'),
  '2027-02-15', '10:30'
);

reset role;
select is(
  (select status from public.bookings where id = (select id from final_journey_ids where key = 'booking')),
  'scheduled',
  'accepted quote creates one scheduled booking'
);
select is(
  (select agreed_price_bob from public.bookings where id = (select id from final_journey_ids where key = 'booking')),
  425.50::numeric,
  'booking freezes the agreed quote amount'
);

-- An unrelated account cannot inspect the private booking.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000004', true);
select is(
  (select count(*)::integer from public.get_my_booking((select id from final_journey_ids where key = 'booking'))),
  0,
  'unrelated account cannot read booking or location data'
);

-- Only the assigned worker and customer can perform the exact lifecycle edges.
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000002', true);
select is(
  (select booking_status from public.start_booking((select id from final_journey_ids where key = 'booking'))),
  'in_progress',
  'assigned worker starts the booking'
);
select is(
  (select booking_status from public.request_booking_completion((select id from final_journey_ids where key = 'booking'))),
  'completion_pending',
  'assigned worker requests completion'
);

select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000004', true);
select throws_ok(
  format('select * from public.confirm_booking_completion(%L)', (select id from final_journey_ids where key = 'booking')),
  '42501', 'booking customer required',
  'unrelated account cannot confirm completion'
);

select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select is(
  (select booking_status from public.confirm_booking_completion((select id from final_journey_ids where key = 'booking'))),
  'completed',
  'booking customer confirms completion'
);
reset role;
select is(
  (select count(*)::integer from public.booking_status_history
    where booking_id = (select id from final_journey_ids where key = 'booking')),
  4,
  'booking retains the complete four-state audit trail'
);

-- The completed, real booking is the only source for the review and reputation.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select is(
  (select rating from public.create_booking_review(
    (select id from final_journey_ids where key = 'booking'),
    5::smallint,
    'Trabajo puntual y cuidadoso.',
    false
  )),
  5::smallint,
  'customer reviews the completed booking'
);
reset role;
select is(
  (select count(*)::integer from public.reviews
    where booking_id = (select id from final_journey_ids where key = 'booking')),
  1,
  'exactly one immutable review is linked to the booking'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select ok(
  (select average_rating = 5.00 and review_count = 1
    from public.get_public_worker_reputation('fa100000-0000-4000-8000-000000000001', 0, 10)),
  'public reputation derives from the completed booking review'
);
reset role;
select is(
  (select count(*)::integer from public.notifications
    where profile_id = 'fa000000-0000-4000-8000-000000000002'
      and type in ('booking_completed', 'review_received')),
  2,
  'worker receives completion and review notifications'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
select throws_ok(
  format(
    'select * from public.create_booking_review(%L, 4::smallint, %L, false)',
    (select id from final_journey_ids where key = 'booking'),
    'Segundo intento'
  ),
  '23505', 'booking already has a review',
  'duplicate review is rejected'
);

select * from finish();
rollback;
