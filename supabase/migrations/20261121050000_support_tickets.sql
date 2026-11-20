-- IMP-030 — Fase 5: centro de ayuda y consultas de soporte (MOD-14, RF-158..RF-170, RNF-093..RNF-096).
--
-- Reemplaza la propuesta documental `support_cases` (docs/03-database), que
-- queda marcada como superada. Modelo mínimo:
--   * public.support_tickets: una consulta por persona, categoría cerrada,
--     estado con ciclo de vida validado por trigger, entidad relacionada
--     opcional que el autor debe poder ver.
--   * public.support_ticket_messages: hilo privado usuario ↔ soporte.
--   * Sin acceso directo a tablas (RLS activado y DML/SELECT revocados).
--     Todo pasa por RPC SECURITY DEFINER con search_path = '' y auth.uid().
--   * Dueño: create/list/get/reply/close. Administradores (user_roles):
--     list/get/update. Ninguna clave de servicio.
--   * Guardia de duplicados: no más de una consulta abierta por categoría y
--     entidad relacionada, ni más de 5 consultas nuevas en 24 horas.
--   * Cada respuesta o cambio de estado del equipo notifica al dueño con
--     support_ticket_updated → destino support_ticket (allowlist IMP-026).

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id),
  category text not null check (category in (
    'account_access', 'security_scam', 'worker_service', 'request_booking',
    'review', 'technical', 'privacy', 'other'
  )),
  subject text not null check (char_length(subject) between 5 and 120),
  description text not null check (char_length(description) between 20 and 2000),
  related_entity_type text check (related_entity_type in ('service_request', 'booking', 'conversation', 'worker_profile', 'review')),
  related_entity_id uuid,
  status text not null default 'open' check (status in ('open', 'in_review', 'waiting_user', 'resolved', 'closed')),
  last_staff_reply_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint support_tickets_related_pair check ((related_entity_type is null) = (related_entity_id is null))
);

create index support_tickets_owner_idx on public.support_tickets (profile_id, created_at desc, id desc);
create index support_tickets_queue_idx on public.support_tickets (status, created_at, id);

create table public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_profile_id uuid not null references public.profiles (id),
  is_staff boolean not null,
  body text not null check (char_length(body) between 2 and 2000),
  created_at timestamptz not null default now()
);

create index support_ticket_messages_ticket_idx on public.support_ticket_messages (ticket_id, created_at, id);

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;
revoke all on table public.support_tickets from anon, authenticated;
revoke all on table public.support_ticket_messages from anon, authenticated;

create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function private.set_updated_at();

-- Ciclo de vida explícito.
create or replace function private.support_ticket_transition_allowed(p_from text, p_to text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_from = p_to and p_from <> 'closed'
    or (p_from = 'open' and p_to in ('in_review', 'waiting_user', 'resolved', 'closed'))
    or (p_from = 'in_review' and p_to in ('waiting_user', 'resolved', 'closed'))
    or (p_from = 'waiting_user' and p_to in ('in_review', 'resolved', 'closed'))
    or (p_from = 'resolved' and p_to in ('in_review', 'closed'));
$$;

create or replace function private.enforce_support_ticket_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.id <> old.id or new.profile_id <> old.profile_id or new.category <> old.category
     or new.subject <> old.subject or new.description <> old.description
     or new.related_entity_type is distinct from old.related_entity_type
     or new.related_entity_id is distinct from old.related_entity_id
     or new.created_at <> old.created_at then
    raise exception using errcode = '42501', message = 'support ticket content is immutable';
  end if;
  if not private.support_ticket_transition_allowed(old.status, new.status) then
    raise exception using errcode = '22023', message = 'support ticket transition not allowed';
  end if;
  if new.status = 'resolved' and old.status <> 'resolved' then new.resolved_at := now(); end if;
  if new.status = 'in_review' and old.status = 'resolved' then new.resolved_at := null; end if;
  if new.status = 'closed' and old.status <> 'closed' then new.closed_at := now(); end if;
  return new;
end;
$$;

revoke all on function private.enforce_support_ticket_lifecycle() from public, anon, authenticated;
revoke all on function private.support_ticket_transition_allowed(text, text) from public, anon, authenticated;

create trigger support_tickets_enforce_lifecycle
  before update on public.support_tickets
  for each row execute function private.enforce_support_ticket_lifecycle();

-- El autor solo puede vincular entidades en las que participa.
create or replace function private.can_reference_support_entity(p_type text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_type is null and p_id is null then true
    when p_type is null or p_id is null then false
    when p_type = 'service_request' then exists (
      select 1 from public.service_requests as request
      join public.worker_profiles as worker on worker.id = request.worker_id
      where request.id = p_id
        and (request.customer_profile_id = (select auth.uid()) or worker.profile_id = (select auth.uid())))
    when p_type = 'booking' then exists (
      select 1 from public.bookings as booking
      join public.worker_profiles as worker on worker.id = booking.worker_id
      where booking.id = p_id
        and (booking.customer_profile_id = (select auth.uid()) or worker.profile_id = (select auth.uid())))
    when p_type = 'conversation' then exists (
      select 1 from public.conversations as conversation
      join public.service_requests as request on request.id = conversation.service_request_id
      join public.worker_profiles as worker on worker.id = request.worker_id
      where conversation.id = p_id
        and (request.customer_profile_id = (select auth.uid()) or worker.profile_id = (select auth.uid())))
    when p_type = 'review' then exists (
      select 1 from public.reviews as review
      join public.bookings as booking on booking.id = review.booking_id
      join public.worker_profiles as worker on worker.id = booking.worker_id
      where review.id = p_id
        and (booking.customer_profile_id = (select auth.uid()) or worker.profile_id = (select auth.uid())))
    when p_type = 'worker_profile' then exists (
      select 1 from public.worker_profiles as worker
      where worker.id = p_id
        and (worker.profile_id = (select auth.uid()) or private.is_publicly_eligible_worker(worker.id)))
    else false
  end;
$$;

revoke all on function private.can_reference_support_entity(text, uuid) from public, anon, authenticated;

create or replace function private.support_ticket_json(p_ticket public.support_tickets, p_include_messages boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ticket_id', p_ticket.id,
    'category', p_ticket.category,
    'subject', p_ticket.subject,
    'description', p_ticket.description,
    'related_entity_type', p_ticket.related_entity_type,
    'related_entity_id', p_ticket.related_entity_id,
    'status', p_ticket.status,
    'last_staff_reply_at', p_ticket.last_staff_reply_at,
    'resolved_at', p_ticket.resolved_at,
    'closed_at', p_ticket.closed_at,
    'created_at', p_ticket.created_at,
    'updated_at', p_ticket.updated_at
  ) || case when p_include_messages then jsonb_build_object('messages', coalesce((
    select jsonb_agg(jsonb_build_object(
      'message_id', message.id,
      'is_staff', message.is_staff,
      'body', message.body,
      'created_at', message.created_at
    ) order by message.created_at, message.id)
    from public.support_ticket_messages as message
    where message.ticket_id = p_ticket.id
  ), '[]'::jsonb)) else '{}'::jsonb end;
$$;

revoke all on function private.support_ticket_json(public.support_tickets, boolean) from public, anon, authenticated;

create or replace function private.notify_support_ticket_owner(p_ticket public.support_tickets, p_title text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (profile_id, type, title, body, related_entity_type, related_entity_id)
  values (p_ticket.profile_id, 'support_ticket_updated', p_title,
    'Revisa tu consulta de soporte en Ayuda.', 'support_ticket', p_ticket.id);
$$;

revoke all on function private.notify_support_ticket_owner(public.support_tickets, text) from public, anon, authenticated;

-- ── RPC del dueño ──────────────────────────────────────────────────────────

create or replace function public.create_support_ticket(
  p_category text,
  p_subject text,
  p_description text,
  p_related_entity_type text default null,
  p_related_entity_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  clean_subject text := regexp_replace(btrim(coalesce(p_subject, '')), '\s+', ' ', 'g');
  clean_description text := btrim(coalesce(p_description, ''));
  created public.support_tickets;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_category is null or p_category not in ('account_access', 'security_scam', 'worker_service', 'request_booking', 'review', 'technical', 'privacy', 'other') then
    raise exception using errcode = '22023', message = 'invalid support category';
  end if;
  if char_length(clean_subject) not between 5 and 120 then
    raise exception using errcode = '22023', message = 'subject must contain between 5 and 120 characters';
  end if;
  if char_length(clean_description) not between 20 and 2000 then
    raise exception using errcode = '22023', message = 'description must contain between 20 and 2000 characters';
  end if;
  if not private.can_reference_support_entity(p_related_entity_type, p_related_entity_id) then
    raise exception using errcode = '42501', message = 'related entity is not available to the caller';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('support_ticket:' || caller_id::text, 0));

  if exists (
    select 1 from public.support_tickets as ticket
    where ticket.profile_id = caller_id
      and ticket.category = p_category
      and ticket.related_entity_type is not distinct from p_related_entity_type
      and ticket.related_entity_id is not distinct from p_related_entity_id
      and ticket.status in ('open', 'in_review', 'waiting_user')
  ) then
    raise exception using errcode = '23505', message = 'similar open support ticket exists';
  end if;
  if (select count(*) from public.support_tickets as ticket
      where ticket.profile_id = caller_id and ticket.created_at > now() - interval '24 hours') >= 5 then
    raise exception using errcode = '54000', message = 'support ticket daily limit reached';
  end if;

  insert into public.support_tickets (profile_id, category, subject, description, related_entity_type, related_entity_id)
  values (caller_id, p_category, clean_subject, clean_description, p_related_entity_type, p_related_entity_id)
  returning * into created;

  return private.support_ticket_json(created, true);
end;
$$;

create or replace function public.list_my_support_tickets(p_offset integer default 0, p_limit integer default 20)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 50 then
    raise exception using errcode = '22023', message = 'invalid support pagination';
  end if;
  return query
  select private.support_ticket_json(ticket, false)
  from public.support_tickets as ticket
  where ticket.profile_id = (select auth.uid())
  order by ticket.created_at desc, ticket.id desc
  offset p_offset limit p_limit;
end;
$$;

create or replace function public.get_my_support_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found public.support_tickets;
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  select * into found from public.support_tickets as ticket
  where ticket.id = p_ticket_id and ticket.profile_id = (select auth.uid());
  if found.id is null then return null; end if;
  return private.support_ticket_json(found, true);
end;
$$;

create or replace function public.reply_my_support_ticket(p_ticket_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  clean_body text := btrim(coalesce(p_body, ''));
  current_ticket public.support_tickets;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if char_length(clean_body) not between 2 and 2000 then
    raise exception using errcode = '22023', message = 'message must contain between 2 and 2000 characters';
  end if;
  select * into current_ticket from public.support_tickets as ticket
  where ticket.id = p_ticket_id and ticket.profile_id = caller_id
  for update;
  if current_ticket.id is null then
    raise exception using errcode = '42501', message = 'support ticket not available';
  end if;
  if current_ticket.status = 'closed' then
    raise exception using errcode = '22023', message = 'support ticket is closed';
  end if;

  insert into public.support_ticket_messages (ticket_id, author_profile_id, is_staff, body)
  values (current_ticket.id, caller_id, false, clean_body);

  update public.support_tickets as ticket
  set status = case when ticket.status in ('waiting_user', 'resolved') then 'in_review' else ticket.status end
  where ticket.id = current_ticket.id
  returning * into current_ticket;

  return private.support_ticket_json(current_ticket, true);
end;
$$;

create or replace function public.close_my_support_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_ticket public.support_tickets;
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  select * into current_ticket from public.support_tickets as ticket
  where ticket.id = p_ticket_id and ticket.profile_id = (select auth.uid())
  for update;
  if current_ticket.id is null then
    raise exception using errcode = '42501', message = 'support ticket not available';
  end if;
  if current_ticket.status <> 'closed' then
    update public.support_tickets as ticket set status = 'closed'
    where ticket.id = current_ticket.id
    returning * into current_ticket;
  end if;
  return private.support_ticket_json(current_ticket, true);
end;
$$;

-- ── RPC de administración (user_roles.role = 'admin') ─────────────────────

create or replace function public.admin_list_support_tickets(
  p_status text default null,
  p_category text default null,
  p_offset integer default 0,
  p_limit integer default 30
)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'active administrator required';
  end if;
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 100 then
    raise exception using errcode = '22023', message = 'invalid support pagination';
  end if;
  return query
  select private.support_ticket_json(ticket, false) || jsonb_build_object(
    'requester_display_name', btrim(owner.first_name || ' ' || owner.last_name),
    'requester_account_status', owner.account_status
  )
  from public.support_tickets as ticket
  join public.profiles as owner on owner.id = ticket.profile_id
  where (p_status is null or ticket.status = p_status)
    and (p_category is null or ticket.category = p_category)
  order by case ticket.category when 'security_scam' then 0 else 1 end,
    case ticket.status when 'open' then 0 when 'in_review' then 1 when 'waiting_user' then 2 when 'resolved' then 3 else 4 end,
    ticket.created_at, ticket.id
  offset p_offset limit p_limit;
end;
$$;

create or replace function public.admin_get_support_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found public.support_tickets;
  extra jsonb;
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'active administrator required';
  end if;
  select * into found from public.support_tickets as ticket where ticket.id = p_ticket_id;
  if found.id is null then return null; end if;
  select jsonb_build_object(
    'requester_profile_id', owner.id,
    'requester_display_name', btrim(owner.first_name || ' ' || owner.last_name),
    'requester_email', account.email,
    'requester_account_status', owner.account_status
  ) into extra
  from public.profiles as owner
  join auth.users as account on account.id = owner.id
  where owner.id = found.profile_id;
  return private.support_ticket_json(found, true) || coalesce(extra, '{}'::jsonb);
end;
$$;

create or replace function public.admin_update_support_ticket(
  p_ticket_id uuid,
  p_status text,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  clean_message text := nullif(btrim(coalesce(p_message, '')), '');
  current_ticket public.support_tickets;
  previous_status text;
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'active administrator required';
  end if;
  if p_status is null or p_status not in ('open', 'in_review', 'waiting_user', 'resolved', 'closed') then
    raise exception using errcode = '22023', message = 'invalid support status';
  end if;
  if clean_message is not null and char_length(clean_message) not between 2 and 2000 then
    raise exception using errcode = '22023', message = 'message must contain between 2 and 2000 characters';
  end if;
  if p_status in ('waiting_user', 'resolved') and clean_message is null then
    raise exception using errcode = '22023', message = 'a message to the user is required for this status';
  end if;

  select * into current_ticket from public.support_tickets as ticket where ticket.id = p_ticket_id for update;
  if current_ticket.id is null then
    raise exception using errcode = '42501', message = 'support ticket not available';
  end if;
  previous_status := current_ticket.status;
  if previous_status = p_status and clean_message is null then
    raise exception using errcode = '22023', message = 'nothing to update';
  end if;

  if clean_message is not null then
    insert into public.support_ticket_messages (ticket_id, author_profile_id, is_staff, body)
    values (current_ticket.id, caller_id, true, clean_message);
  end if;

  update public.support_tickets as ticket
  set status = p_status,
      last_staff_reply_at = case when clean_message is not null then now() else ticket.last_staff_reply_at end
  where ticket.id = current_ticket.id
  returning * into current_ticket;

  perform private.notify_support_ticket_owner(current_ticket, case
    when p_status = 'resolved' and previous_status <> 'resolved' then 'Consulta resuelta'
    when p_status = 'waiting_user' and previous_status <> 'waiting_user' then 'Soporte necesita más información'
    when p_status = 'closed' and previous_status <> 'closed' then 'Consulta cerrada'
    else 'Nueva respuesta de soporte' end);

  return private.support_ticket_json(current_ticket, true);
end;
$$;

revoke all on function public.create_support_ticket(text, text, text, text, uuid) from public, anon;
revoke all on function public.list_my_support_tickets(integer, integer) from public, anon;
revoke all on function public.get_my_support_ticket(uuid) from public, anon;
revoke all on function public.reply_my_support_ticket(uuid, text) from public, anon;
revoke all on function public.close_my_support_ticket(uuid) from public, anon;
revoke all on function public.admin_list_support_tickets(text, text, integer, integer) from public, anon;
revoke all on function public.admin_get_support_ticket(uuid) from public, anon;
revoke all on function public.admin_update_support_ticket(uuid, text, text) from public, anon;
grant execute on function public.create_support_ticket(text, text, text, text, uuid) to authenticated;
grant execute on function public.list_my_support_tickets(integer, integer) to authenticated;
grant execute on function public.get_my_support_ticket(uuid) to authenticated;
grant execute on function public.reply_my_support_ticket(uuid, text) to authenticated;
grant execute on function public.close_my_support_ticket(uuid) to authenticated;
grant execute on function public.admin_list_support_tickets(text, text, integer, integer) to authenticated;
grant execute on function public.admin_get_support_ticket(uuid) to authenticated;
grant execute on function public.admin_update_support_ticket(uuid, text, text) to authenticated;

comment on table public.support_tickets is
  'IMP-030 / MOD-14. Consultas de soporte. Sin acceso directo; solo RPC. Supera la propuesta documental support_cases.';
comment on table public.support_ticket_messages is
  'IMP-030 / MOD-14. Hilo privado usuario ↔ soporte. is_staff identifica respuestas del equipo.';
comment on function public.create_support_ticket(text, text, text, text, uuid) is
  'IMP-030 / RF-161. Crea una consulta del usuario activo; valida categoría, longitudes, entidad propia, duplicados y límite diario.';
comment on function public.admin_update_support_ticket(uuid, text, text) is
  'IMP-030 / RF-167. Cambia estado según el ciclo de vida, agrega respuesta del equipo y notifica al dueño.';
