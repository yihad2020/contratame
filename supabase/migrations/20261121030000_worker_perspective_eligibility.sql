-- IMP-028 — Fase 3: perspectiva cliente / trabajador (MOD-06, MOD-08, RF-146..RF-150, ADR-003).
--
-- Toda cuenta puede actuar como cliente. La perspectiva de trabajador es una
-- preferencia de presentación del móvil, pero la autorización sigue en
-- PostgreSQL:
--   * private.is_current_user_eligible_worker(): cuenta activa y confirmada y
--     worker_profiles.approval_status = 'approved'.
--   * public.get_my_worker_mode_eligibility(): contrato que el móvil consulta
--     al cargar la sesión y al volver a primer plano.
--   * list_my_service_requests y list_my_bookings se reemplazan con el mismo
--     cuerpo y contrato; la rama 'worker' devuelve filas solo si el llamador es
--     un trabajador elegible. La rama 'customer' no cambia.
--   * Las RPC de detalle y de acción (get_my_service_request, get_my_booking,
--     start_booking, etc.) no cambian: siguen autorizando por participación,
--     para que un trabajador suspendido pueda abrir por enlace un trabajo en
--     curso sin volver a ver su bandeja de trabajador.

create or replace function private.is_current_user_eligible_worker()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_current_user_active() and exists (
    select 1
    from public.worker_profiles as worker
    where worker.profile_id = (select auth.uid())
      and worker.approval_status = 'approved'
  );
$$;

revoke all on function private.is_current_user_eligible_worker() from public, anon;
grant execute on function private.is_current_user_eligible_worker() to authenticated;

create or replace function public.get_my_worker_mode_eligibility()
returns table (
  is_eligible boolean,
  worker_id uuid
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

  return query
  select
    coalesce(bool_or(worker.approval_status = 'approved'), false),
    (array_agg(worker.id) filter (where worker.approval_status = 'approved'))[1]
  from public.worker_profiles as worker
  where worker.profile_id = caller_id;
end;
$$;

revoke all on function public.get_my_worker_mode_eligibility() from public, anon;
grant execute on function public.get_my_worker_mode_eligibility() to authenticated;

create or replace function public.list_my_service_requests(
  p_perspective text,
  p_offset integer default 0,
  p_limit integer default 12
)
returns table (
  request_id uuid,
  perspective text,
  counterpart_display_name text,
  worker_id uuid,
  worker_service_id uuid,
  service_title text,
  description text,
  preferred_date date,
  preferred_time time,
  budget_reference_bob numeric,
  job_area_label text,
  status text,
  created_at timestamptz,
  total_count bigint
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
  if p_perspective not in ('customer', 'worker') then
    raise exception using errcode = '22023', message = 'perspective must be customer or worker';
  end if;
  if p_offset is null or p_offset < 0 then
    raise exception using errcode = '22023', message = 'offset must be zero or greater';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 20 then
    raise exception using errcode = '22023', message = 'limit must be between 1 and 20';
  end if;

  return query
  select
    request.id,
    p_perspective,
    case
      when p_perspective = 'customer' then concat_ws(
        ' ', btrim(worker_profile.first_name),
        case when btrim(worker_profile.last_name) = '' then null
          else left(btrim(worker_profile.last_name), 1) || '.' end
      )
      else concat_ws(
        ' ', btrim(customer.first_name),
        case when btrim(customer.last_name) = '' then null
          else left(btrim(customer.last_name), 1) || '.' end
      )
    end,
    request.worker_id,
    request.worker_service_id,
    service.title,
    request.description,
    request.preferred_date,
    request.preferred_time,
    request.budget_reference_bob,
    request.job_area_label,
    request.status,
    request.created_at,
    count(*) over()
  from public.service_requests as request
  join public.worker_profiles as worker on worker.id = request.worker_id
  join public.profiles as worker_profile on worker_profile.id = worker.profile_id
  join public.profiles as customer on customer.id = request.customer_profile_id
  join public.worker_services as service on service.id = request.worker_service_id
  where (p_perspective = 'customer' and request.customer_profile_id = caller_id)
     or (p_perspective = 'worker' and worker.profile_id = caller_id and private.is_current_user_eligible_worker())
  order by request.created_at desc, request.id desc
  offset p_offset
  limit p_limit;
end;
$$;

create or replace function public.list_my_bookings(
  p_perspective text,
  p_offset integer default 0,
  p_limit integer default 12
)
returns table (
  booking_id uuid,
  perspective text,
  counterpart_display_name text,
  service_request_id uuid,
  service_title text,
  agreed_price_bob numeric,
  scheduled_at timestamptz,
  booking_status text,
  created_at timestamptz,
  total_count bigint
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
  if p_perspective not in ('customer', 'worker') then
    raise exception using errcode = '22023', message = 'perspective must be customer or worker';
  end if;
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit < 1 or p_limit > 20 then
    raise exception using errcode = '22023', message = 'invalid booking pagination';
  end if;

  return query
  select
    booking.id,
    p_perspective,
    case when p_perspective = 'customer'
      then concat_ws(
        ' ', btrim(worker_profile.first_name),
        case when btrim(worker_profile.last_name) = '' then null
          else left(btrim(worker_profile.last_name), 1) || '.' end
      )
      else concat_ws(
        ' ', btrim(customer.first_name),
        case when btrim(customer.last_name) = '' then null
          else left(btrim(customer.last_name), 1) || '.' end
      )
    end,
    booking.service_request_id,
    booking.service_title_snapshot,
    booking.agreed_price_bob,
    booking.scheduled_at,
    booking.status,
    booking.created_at,
    count(*) over ()
  from public.bookings as booking
  join public.worker_profiles as worker on worker.id = booking.worker_id
  join public.profiles as worker_profile on worker_profile.id = worker.profile_id
  join public.profiles as customer on customer.id = booking.customer_profile_id
  where (p_perspective = 'customer' and booking.customer_profile_id = caller_id)
     or (p_perspective = 'worker' and worker.profile_id = caller_id and private.is_current_user_eligible_worker())
  order by booking.scheduled_at desc, booking.id desc
  offset p_offset limit p_limit;
end;
$$;

comment on function private.is_current_user_eligible_worker() is
  'IMP-028 / RF-146. Trabajador elegible: cuenta activa confirmada y perfil laboral aprobado.';
comment on function public.get_my_worker_mode_eligibility() is
  'IMP-028 / RF-146. Elegibilidad autoritativa de la perspectiva de trabajador para el móvil. No acepta roles del cliente.';
comment on function public.list_my_service_requests(text, integer, integer) is
  'MOD-06 / IMP-028. Lista por perspectiva; la rama worker exige un trabajador elegible.';
comment on function public.list_my_bookings(text, integer, integer) is
  'MOD-08 / IMP-028. Lista por perspectiva; la rama worker exige un trabajador elegible.';
