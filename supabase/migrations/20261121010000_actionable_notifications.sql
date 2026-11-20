-- IMP-026 — Fase 1: aviso accionable en Inicio (MOD-11, RF-136..RF-140).
--
-- Migración aditiva. No edita migraciones anteriores ni elimina datos.
--   1. Corrige el texto almacenado "El profesional…" de MOD-08 reemplazando
--      start_booking y request_booking_completion (mismo cuerpo, sólo cambia
--      el texto visible) y normaliza las filas históricas con ese texto exacto.
--   2. Agrega la notificación quote_sent al cliente cuando un trabajador envía
--      o revisa una cotización (trigger AFTER INSERT en public.quotes).
--   3. Agrega notificaciones de decisión de aprobación del perfil laboral
--      (worker_profile_approved / worker_profile_rejected) sin modificar las
--      RPC administrativas de MOD-03 (trigger AFTER UPDATE OF approval_status).
--   4. Reemplaza list_my_notifications y list_my_notifications_after con el
--      mismo contrato, ampliando los destinos de navegación seguros:
--        service_request | booking | conversation | worker_profile | support_ticket
--      y resolviendo review_received → booking de la reseña (sólo si el
--      destinatario es el trabajador dueño del booking).
--   Los destinos siguen siendo identificadores que la RPC de detalle vuelve a
--   autorizar en PostgreSQL; el cliente nunca construye rutas desde el cuerpo.

-- 1. Texto de MOD-08 sin "profesional".
create or replace function public.start_booking(p_booking_id uuid)
returns table (
  booking_id uuid,
  booking_status text,
  scheduled_at timestamptz,
  started_at timestamptz,
  completion_requested_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  booking_row public.bookings%rowtype;
  worker_owner_id uuid;
  transition_at timestamptz := statement_timestamp();
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_booking_id is null then
    raise exception using errcode = '22023', message = 'booking is required';
  end if;

  select booking.* into booking_row
  from public.bookings as booking
  where booking.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception using errcode = '42501', message = 'booking participation required';
  end if;

  select worker.profile_id into worker_owner_id
  from public.worker_profiles as worker
  where worker.id = booking_row.worker_id;

  if worker_owner_id <> caller_id then
    raise exception using errcode = '42501', message = 'assigned worker required';
  end if;
  if booking_row.status <> 'scheduled' then
    raise exception using errcode = '55000', message = 'booking is not scheduled';
  end if;

  update public.bookings as booking
  set status = 'in_progress', started_at = transition_at
  where booking.id = p_booking_id and booking.status = 'scheduled'
  returning booking.* into booking_row;

  if not found then
    raise exception using errcode = '55000', message = 'booking transition is stale';
  end if;

  insert into public.booking_status_history (
    booking_id, previous_status, new_status, changed_by_profile_id
  ) values (
    p_booking_id, 'scheduled', 'in_progress', caller_id
  );

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    booking_row.customer_profile_id,
    'booking_started',
    'Trabajo iniciado',
    'El trabajador inició el trabajo contratado.',
    'booking',
    p_booking_id
  );

  return query select
    booking_row.id,
    booking_row.status,
    booking_row.scheduled_at,
    booking_row.started_at,
    booking_row.completion_requested_at,
    booking_row.completed_at,
    booking_row.updated_at;
end;
$$;

create or replace function public.request_booking_completion(p_booking_id uuid)
returns table (
  booking_id uuid,
  booking_status text,
  scheduled_at timestamptz,
  started_at timestamptz,
  completion_requested_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  booking_row public.bookings%rowtype;
  worker_owner_id uuid;
  transition_at timestamptz := statement_timestamp();
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_booking_id is null then
    raise exception using errcode = '22023', message = 'booking is required';
  end if;

  select booking.* into booking_row
  from public.bookings as booking
  where booking.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception using errcode = '42501', message = 'booking participation required';
  end if;

  select worker.profile_id into worker_owner_id
  from public.worker_profiles as worker
  where worker.id = booking_row.worker_id;

  if worker_owner_id <> caller_id then
    raise exception using errcode = '42501', message = 'assigned worker required';
  end if;
  if booking_row.status <> 'in_progress' then
    raise exception using errcode = '55000', message = 'booking is not in progress';
  end if;

  update public.bookings as booking
  set status = 'completion_pending', completion_requested_at = transition_at
  where booking.id = p_booking_id and booking.status = 'in_progress'
  returning booking.* into booking_row;

  if not found then
    raise exception using errcode = '55000', message = 'booking transition is stale';
  end if;

  insert into public.booking_status_history (
    booking_id, previous_status, new_status, changed_by_profile_id
  ) values (
    p_booking_id, 'in_progress', 'completion_pending', caller_id
  );

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    booking_row.customer_profile_id,
    'booking_completion_requested',
    'Finalización pendiente',
    'El trabajador marcó el trabajo como finalizado. Confirma el resultado.',
    'booking',
    p_booking_id
  );

  return query select
    booking_row.id,
    booking_row.status,
    booking_row.scheduled_at,
    booking_row.started_at,
    booking_row.completion_requested_at,
    booking_row.completed_at,
    booking_row.updated_at;
end;
$$;

update public.notifications
set body = 'El trabajador inició el trabajo contratado.'
where type = 'booking_started'
  and body = 'El profesional inició el trabajo contratado.';

update public.notifications
set body = 'El trabajador marcó el trabajo como finalizado. Confirma el resultado.'
where type = 'booking_completion_requested'
  and body = 'El profesional marcó el trabajo como finalizado. Confirma el resultado.';

-- 2. quote_sent: el cliente recibe aviso de una cotización nueva o revisada.
create or replace function private.notify_quote_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_customer_id uuid;
begin
  select request.customer_profile_id
  into request_customer_id
  from public.service_requests as request
  where request.id = new.service_request_id;

  if request_customer_id is null or new.status <> 'pending' then
    return new;
  end if;

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    request_customer_id,
    'quote_sent',
    case when new.revision_number > 1 then 'Cotización actualizada' else 'Nueva cotización' end,
    case when new.revision_number > 1
      then 'El trabajador actualizó la cotización de tu solicitud. Revísala antes de aceptarla.'
      else 'Un trabajador respondió tu solicitud con una cotización. Revísala antes de aceptarla.'
    end,
    'service_request',
    new.service_request_id
  );
  return new;
end;
$$;

revoke all on function private.notify_quote_sent() from public, anon, authenticated;

create trigger quotes_notify_quote_sent
  after insert on public.quotes
  for each row execute function private.notify_quote_sent();

-- 3. Decisión de aprobación del perfil laboral.
create or replace function private.notify_worker_approval_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.approval_status is not distinct from old.approval_status then
    return new;
  end if;

  if new.approval_status = 'approved' then
    insert into public.notifications (
      profile_id, type, title, body, related_entity_type, related_entity_id
    ) values (
      new.profile_id,
      'worker_profile_approved',
      'Perfil laboral aprobado',
      'Tu perfil laboral fue aprobado y ya aparece como trabajador verificado.',
      'worker_profile',
      new.id
    );
  elsif new.approval_status = 'rejected' then
    insert into public.notifications (
      profile_id, type, title, body, related_entity_type, related_entity_id
    ) values (
      new.profile_id,
      'worker_profile_rejected',
      'Perfil laboral observado',
      'Revisa el motivo indicado, corrige tu perfil laboral y vuelve a enviarlo.',
      'worker_profile',
      new.id
    );
  end if;
  return new;
end;
$$;

revoke all on function private.notify_worker_approval_decision() from public, anon, authenticated;

create trigger worker_profiles_notify_approval_decision
  after update of approval_status on public.worker_profiles
  for each row execute function private.notify_worker_approval_decision();

-- 4. Destinos de navegación seguros ampliados (mismo contrato de retorno).
create or replace function private.notification_navigation_target(
  p_profile_id uuid,
  p_related_entity_type text,
  p_related_entity_id uuid
)
returns table (target_type text, target_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when p_related_entity_id is null then null::text
      when p_related_entity_type in ('service_request', 'booking', 'conversation', 'worker_profile', 'support_ticket')
        then p_related_entity_type
      when p_related_entity_type = 'review' and review_booking.booking_id is not null
        then 'booking'::text
      else null::text
    end,
    case
      when p_related_entity_id is null then null::uuid
      when p_related_entity_type in ('service_request', 'booking', 'conversation', 'worker_profile', 'support_ticket')
        then p_related_entity_id
      when p_related_entity_type = 'review' then review_booking.booking_id
      else null::uuid
    end
  from (select 1) as anchor
  left join lateral (
    select review.booking_id
    from public.reviews as review
    join public.bookings as booking on booking.id = review.booking_id
    join public.worker_profiles as worker on worker.id = booking.worker_id
    where p_related_entity_type = 'review'
      and review.id = p_related_entity_id
      and worker.profile_id = p_profile_id
  ) as review_booking on true;
$$;

revoke all on function private.notification_navigation_target(uuid, text, uuid) from public, anon, authenticated;

create or replace function public.list_my_notifications(
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20
)
returns table (
  notification_id uuid,
  notification_type text,
  title text,
  body text,
  related_entity_type text,
  related_entity_id uuid,
  navigation_target_type text,
  navigation_target_id uuid,
  read_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception using errcode = '22023', message = 'complete notification cursor required';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception using errcode = '22023', message = 'notification page size must be between 1 and 50';
  end if;

  return query
  select
    notification.id,
    notification.type,
    notification.title,
    notification.body,
    notification.related_entity_type,
    notification.related_entity_id,
    target.target_type,
    target.target_id,
    notification.read_at,
    notification.created_at
  from public.notifications as notification
  cross join lateral private.notification_navigation_target(
    caller_id, notification.related_entity_type, notification.related_entity_id
  ) as target
  where notification.profile_id = caller_id
    and (
      p_before_created_at is null
      or (notification.created_at, notification.id) < (p_before_created_at, p_before_id)
    )
  order by notification.created_at desc, notification.id desc
  limit p_limit;
end;
$$;

create or replace function public.list_my_notifications_after(
  p_after_created_at timestamptz,
  p_after_id uuid,
  p_limit integer default 50
)
returns table (
  notification_id uuid,
  notification_type text,
  title text,
  body text,
  related_entity_type text,
  related_entity_id uuid,
  navigation_target_type text,
  navigation_target_id uuid,
  read_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_after_created_at is null or p_after_id is null then
    raise exception using errcode = '22023', message = 'complete notification cursor required';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception using errcode = '22023', message = 'notification sync size must be between 1 and 100';
  end if;

  return query
  select
    notification.id,
    notification.type,
    notification.title,
    notification.body,
    notification.related_entity_type,
    notification.related_entity_id,
    target.target_type,
    target.target_id,
    notification.read_at,
    notification.created_at
  from public.notifications as notification
  cross join lateral private.notification_navigation_target(
    caller_id, notification.related_entity_type, notification.related_entity_id
  ) as target
  where notification.profile_id = caller_id
    and (notification.created_at, notification.id) > (p_after_created_at, p_after_id)
  order by notification.created_at, notification.id
  limit p_limit;
end;
$$;

revoke all on function public.list_my_notifications(timestamptz, uuid, integer) from public, anon;
revoke all on function public.list_my_notifications_after(timestamptz, uuid, integer) from public, anon;
grant execute on function public.list_my_notifications(timestamptz, uuid, integer) to authenticated;
grant execute on function public.list_my_notifications_after(timestamptz, uuid, integer) to authenticated;

comment on function private.notify_quote_sent() is
  'IMP-026 / RF-138. Notifica al cliente dueño de la solicitud cuando se inserta una cotización pendiente (nueva o revisión).';
comment on function private.notify_worker_approval_decision() is
  'IMP-026 / RF-138. Notifica al dueño del perfil laboral cuando approval_status cambia a approved o rejected. No expone revisor, notas ni motivo.';
comment on function private.notification_navigation_target(uuid, text, uuid) is
  'IMP-026 / RF-139. Allowlist de destinos de navegación; review se resuelve al booking sólo para el trabajador dueño.';
comment on function public.list_my_notifications(timestamptz, uuid, integer) is
  'MOD-11 owner-only newest-first keyset inbox. IMP-026 amplía los destinos seguros (worker_profile, support_ticket, review→booking).';
comment on function public.list_my_notifications_after(timestamptz, uuid, integer) is
  'MOD-11 owner-only forward keyset reconciliation. IMP-026 amplía los destinos seguros.';
