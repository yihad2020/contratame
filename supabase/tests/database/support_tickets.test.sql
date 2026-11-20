-- IMP-030 Fase 5 — pgTAP: consultas de soporte (RF-158..RF-170, RNF-093..RNF-096, TEST-620..TEST-651).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(34);

select has_table('public', 'support_tickets', 'support_tickets exists');
select has_table('public', 'support_ticket_messages', 'support_ticket_messages exists');
select ok((select relrowsecurity from pg_class where oid = 'public.support_tickets'::regclass)
  and (select relrowsecurity from pg_class where oid = 'public.support_ticket_messages'::regclass), 'RLS is enabled on both tables');
select ok(not has_table_privilege('authenticated', 'public.support_tickets', 'SELECT')
  and not has_table_privilege('authenticated', 'public.support_tickets', 'INSERT')
  and not has_table_privilege('authenticated', 'public.support_tickets', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.support_ticket_messages', 'SELECT')
  and not has_table_privilege('authenticated', 'public.support_ticket_messages', 'INSERT'), 'no direct table access for clients');
select ok(not has_function_privilege('anon', 'public.create_support_ticket(text,text,text,text,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.admin_list_support_tickets(text,text,integer,integer)', 'EXECUTE'), 'anonymous callers cannot use support RPCs');
select ok((select bool_and(prosecdef) from pg_proc where proname in (
  'create_support_ticket', 'list_my_support_tickets', 'get_my_support_ticket', 'reply_my_support_ticket',
  'close_my_support_ticket', 'admin_list_support_tickets', 'admin_get_support_ticket', 'admin_update_support_ticket')
  and pronamespace = 'public'::regnamespace), 'all support RPCs are SECURITY DEFINER');
select ok((select bool_and(proconfig @> array['search_path=""']) from pg_proc where proname in (
  'create_support_ticket', 'admin_update_support_ticket') and pronamespace = 'public'::regnamespace), 'support RPCs pin an empty search_path');

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('ea000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sup-a@example.invalid', now(), '{"first_name":"Ana","last_name":"Soporte"}'::jsonb),
  ('ea000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sup-b@example.invalid', now(), '{"first_name":"Beto","last_name":"Ajeno"}'::jsonb),
  ('ea000000-0000-4000-8000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sup-admin@example.invalid', now(), '{"first_name":"Admin","last_name":"Soporte"}'::jsonb);
insert into public.user_roles (profile_id, role) values ('ea000000-0000-4000-8000-000000000009', 'admin');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ea000000-0000-4000-8000-000000000001', true);
select throws_ok($sql$select public.create_support_ticket('billing', 'Asunto válido', 'Descripción suficientemente larga para soporte.')$sql$,
  '22023', 'invalid support category', 'unknown categories are rejected');
select throws_ok($sql$select public.create_support_ticket('technical', 'Hey', 'Descripción suficientemente larga para soporte.')$sql$,
  '22023', 'subject must contain between 5 and 120 characters', 'short subjects are rejected');
select throws_ok($sql$select public.create_support_ticket('technical', 'Asunto válido', 'Corta')$sql$,
  '22023', 'description must contain between 20 and 2000 characters', 'short descriptions are rejected');
select throws_ok($sql$select public.create_support_ticket('request_booking', 'Problema con reserva', 'No puedo ver la reserva que alguien más tiene.', 'booking', gen_random_uuid())$sql$,
  '42501', 'related entity is not available to the caller', 'cannot link an entity the caller does not participate in');
select throws_ok($sql$select public.create_support_ticket('request_booking', 'Problema con reserva', 'Entidad incompleta enviada por el cliente.', 'booking', null)$sql$,
  '42501', 'related entity is not available to the caller', 'incomplete related entity pairs are rejected');

select is((public.create_support_ticket('security_scam', 'Me pidieron pagar fuera', 'Un trabajador me pidió un adelanto por transferencia antes de venir.')) ->> 'status',
  'open', 'owner creates an open ticket');
select throws_ok($sql$select public.create_support_ticket('security_scam', 'Otra vez lo mismo', 'Repito la consulta sobre el adelanto por transferencia.')$sql$,
  '23505', 'similar open support ticket exists', 'duplicate guard blocks a second open ticket in the same category and context');
select lives_ok($sql$select public.create_support_ticket('technical', 'La app se cierra', 'La aplicación se cierra al abrir la pestaña de solicitudes.')$sql$,
  'a different category is allowed');
select lives_ok($sql$select public.create_support_ticket('privacy', 'Mis datos', 'Quiero saber qué datos personales guarda la aplicación.')$sql$, 'third ticket');
select lives_ok($sql$select public.create_support_ticket('account_access', 'Mi acceso', 'No recibo el correo de confirmación de mi cuenta nueva.')$sql$, 'fourth ticket');
select lives_ok($sql$select public.create_support_ticket('other', 'Una sugerencia', 'Me gustaría poder filtrar trabajadores por idioma.')$sql$, 'fifth ticket');
select throws_ok($sql$select public.create_support_ticket('review', 'Reseña falsa', 'Creo que una reseña de un trabajador no es verdadera.')$sql$,
  '54000', 'support ticket daily limit reached', 'daily creation limit applies');

reset role;
create temporary table sup_ids as
  select id, category from public.support_tickets where profile_id = 'ea000000-0000-4000-8000-000000000001';
grant select on sup_ids to authenticated;
set local role authenticated;

select is((select count(*)::integer from public.list_my_support_tickets(0, 20)), 5, 'owner lists the own tickets');
select set_config('request.jwt.claim.sub', 'ea000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.list_my_support_tickets(0, 20)), 0, 'another user sees no foreign tickets');
select is(public.get_my_support_ticket((select id from sup_ids where category = 'security_scam')), null, 'another user cannot read a foreign ticket');
select throws_ok($sql$select public.reply_my_support_ticket((select id from sup_ids where category = 'security_scam'), 'Hola')$sql$,
  '42501', 'support ticket not available', 'another user cannot reply to a foreign ticket');
select throws_ok($sql$select * from public.admin_list_support_tickets(null, null, 0, 30)$sql$,
  '42501', 'active administrator required', 'non-admins cannot read the queue');

select set_config('request.jwt.claim.sub', 'ea000000-0000-4000-8000-000000000009', true);
select is((select count(*)::integer from public.admin_list_support_tickets(null, null, 0, 30)), 5, 'admin reads the queue');
select is((select value ->> 'category' from public.admin_list_support_tickets(null, null, 0, 1) as value), 'security_scam', 'security tickets are prioritized in the queue');
select throws_ok($sql$select public.admin_update_support_ticket((select id from sup_ids where category = 'security_scam'), 'waiting_user', null)$sql$,
  '22023', 'a message to the user is required for this status', 'asking the user for information requires a message');
select is((public.admin_update_support_ticket((select id from sup_ids where category = 'security_scam'), 'resolved',
  'No pagues adelantos fuera de la app. Bloqueamos el perfil mientras revisamos.')) ->> 'status', 'resolved', 'admin resolves with a message');

select set_config('request.jwt.claim.sub', 'ea000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.list_my_notifications(null, null, 50) as item where item.notification_type = 'support_ticket_updated'
  and item.navigation_target_type = 'support_ticket'), 1, 'owner is notified with a safe support_ticket target');
select is((public.reply_my_support_ticket((select id from sup_ids where category = 'security_scam'), 'Gracias, ya no tengo el problema pero tengo una duda.')) ->> 'status',
  'in_review', 'owner reply reopens a resolved ticket into review');
select is((public.close_my_support_ticket((select id from sup_ids where category = 'security_scam'))) ->> 'status', 'closed', 'owner closes the ticket');

select set_config('request.jwt.claim.sub', 'ea000000-0000-4000-8000-000000000009', true);
select throws_ok($sql$select public.admin_update_support_ticket((select id from sup_ids where category = 'security_scam'), 'in_review', 'Reabrimos')$sql$,
  '22023', 'support ticket transition not allowed', 'closed tickets are terminal');

reset role;
update public.profiles set account_status = 'suspended' where id = 'ea000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'ea000000-0000-4000-8000-000000000002', true);
select throws_ok($sql$select public.create_support_ticket('account_access', 'Cuenta suspendida', 'Quiero saber por qué mi cuenta fue suspendida.')$sql$,
  '42501', 'active confirmed account required', 'suspended accounts cannot create tickets');
select throws_ok($sql$select * from public.list_my_support_tickets(0, 20)$sql$,
  '42501', 'active confirmed account required', 'suspended accounts cannot list tickets');

select * from finish();
rollback;
