-- Cancelación de una solicitud antes de la contratación.
-- El cliente propietario es el único actor y la transición conserva historial.

create or replace function public.cancel_my_service_request(p_request_id uuid)
returns table (
  request_id uuid,
  request_status text,
  cancelled_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  request_customer_id uuid;
  request_worker_owner_id uuid;
  current_status text;
  cancellation_time timestamptz;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_request_id is null then
    raise exception using errcode = '22023', message = 'service request is required';
  end if;

  select request.customer_profile_id, worker.profile_id, request.status
  into request_customer_id, request_worker_owner_id, current_status
  from public.service_requests as request
  join public.worker_profiles as worker on worker.id = request.worker_id
  where request.id = p_request_id
  for update of request;

  if request_customer_id is null then
    raise exception using errcode = '22023', message = 'service request is not available';
  end if;
  if request_customer_id <> caller_id then
    raise exception using errcode = '42501', message = 'request customer ownership required';
  end if;
  if current_status not in ('pending', 'quoted')
     or exists (
       select 1 from public.bookings as booking
       where booking.service_request_id = p_request_id
     ) then
    raise exception using errcode = '55000', message = 'service request is not cancellable';
  end if;

  -- Preserve every quote revision while preventing acceptance of the current one.
  update public.quotes
  set status = 'rejected'
  where service_request_id = p_request_id
    and status = 'pending';

  update public.service_requests
  set status = 'cancelled'
  where id = p_request_id
  returning updated_at into cancellation_time;

  -- Keep the conversation as participant history but prevent new messages.
  update public.conversations
  set status = 'closed', closed_at = coalesce(closed_at, now())
  where service_request_id = p_request_id
    and status = 'active';

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    request_worker_owner_id,
    'service_request_cancelled',
    'Solicitud cancelada',
    'El cliente canceló una solicitud antes de la contratación.',
    'service_request',
    p_request_id
  );

  return query select p_request_id, 'cancelled'::text, cancellation_time;
end;
$$;

revoke all on function public.cancel_my_service_request(uuid) from public, anon;
grant execute on function public.cancel_my_service_request(uuid) to authenticated;

comment on function public.cancel_my_service_request(uuid) is
  'Cancels an owned pending or quoted request before booking, terminalizes its current quote, closes chat and notifies the worker atomically.';
