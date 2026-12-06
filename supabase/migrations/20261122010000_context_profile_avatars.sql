-- IMP-037 — Avatares contextuales en solicitudes, trabajos, chat y reportes.
-- Expone únicamente la ruta del avatar de la contraparte cuando el usuario
-- autenticado ya participa en el contexto. No expone ids de perfil ni contacto.

create or replace function private.can_read_avatar_object(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_current_user_active() and (
    (storage.foldername(p_object_name))[1] = (select auth.uid())::text
    or private.is_current_user_admin()
    or exists (
      select 1
      from public.profiles as owner
      join public.worker_profiles as worker on worker.profile_id = owner.id
      where owner.avatar_path = p_object_name
        and owner.account_status = 'active'
        and private.is_publicly_eligible_worker(worker.id)
    )
    or exists (
      select 1
      from public.profiles as owner
      join public.bookings as booking on booking.customer_profile_id = owner.id
      join public.reviews as review on review.booking_id = booking.id
      where owner.avatar_path = p_object_name
        and owner.account_status = 'active'
        and review.is_anonymous = false
        and booking.status = 'completed'
        and private.is_publicly_eligible_worker(booking.worker_id)
    )
    or exists (
      select 1
      from public.profiles as owner
      join public.service_requests as request on true
      join public.worker_profiles as worker on worker.id = request.worker_id
      where owner.avatar_path = p_object_name
        and owner.account_status = 'active'
        and (
          (request.customer_profile_id = (select auth.uid()) and worker.profile_id = owner.id)
          or (worker.profile_id = (select auth.uid()) and request.customer_profile_id = owner.id)
        )
    )
  );
$$;

revoke all on function private.can_read_avatar_object(text) from public, anon;
grant execute on function private.can_read_avatar_object(text) to authenticated;

create or replace function public.get_context_avatar_paths(
  p_context_type text,
  p_context_ids uuid[]
)
returns table (context_id uuid, avatar_path text)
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
  if p_context_type not in ('request', 'booking', 'conversation', 'report') then
    raise exception using errcode = '22023', message = 'invalid avatar context type';
  end if;
  if p_context_ids is null or cardinality(p_context_ids) > 50 or array_position(p_context_ids, null) is not null then
    raise exception using errcode = '22023', message = 'between 0 and 50 non-null context ids are allowed';
  end if;

  if p_context_type = 'request' then
    return query
    select request.id,
      case when request.customer_profile_id = caller_id then worker_owner.avatar_path else customer.avatar_path end
    from public.service_requests as request
    join public.worker_profiles as worker on worker.id = request.worker_id
    join public.profiles as worker_owner on worker_owner.id = worker.profile_id
    join public.profiles as customer on customer.id = request.customer_profile_id
    where request.id = any (p_context_ids)
      and ((request.customer_profile_id = caller_id)
        or (worker.profile_id = caller_id and private.is_current_user_eligible_worker()))
      and case when request.customer_profile_id = caller_id
        then worker_owner.account_status = 'active'
        else customer.account_status = 'active' end;
  elsif p_context_type = 'booking' then
    return query
    select booking.id,
      case when booking.customer_profile_id = caller_id then worker_owner.avatar_path else customer.avatar_path end
    from public.bookings as booking
    join public.worker_profiles as worker on worker.id = booking.worker_id
    join public.profiles as worker_owner on worker_owner.id = worker.profile_id
    join public.profiles as customer on customer.id = booking.customer_profile_id
    where booking.id = any (p_context_ids)
      and ((booking.customer_profile_id = caller_id)
        or (worker.profile_id = caller_id and private.is_current_user_eligible_worker()))
      and case when booking.customer_profile_id = caller_id
        then worker_owner.account_status = 'active'
        else customer.account_status = 'active' end;
  elsif p_context_type = 'conversation' then
    return query
    select conversation.id,
      case when request.customer_profile_id = caller_id then worker_owner.avatar_path else customer.avatar_path end
    from public.conversations as conversation
    join public.service_requests as request on request.id = conversation.service_request_id
    join public.worker_profiles as worker on worker.id = request.worker_id
    join public.profiles as worker_owner on worker_owner.id = worker.profile_id
    join public.profiles as customer on customer.id = request.customer_profile_id
    where conversation.id = any (p_context_ids)
      and (request.customer_profile_id = caller_id or worker.profile_id = caller_id)
      and case when request.customer_profile_id = caller_id
        then worker_owner.account_status = 'active'
        else customer.account_status = 'active' end;
  else
    return query
    select report.id, target.avatar_path
    from public.user_reports as report
    join public.profiles as target on target.id = report.reported_profile_id
    left join public.worker_profiles as target_worker on target_worker.profile_id = target.id
    where report.id = any (p_context_ids)
      and report.reporter_profile_id = caller_id
      and target.account_status = 'active'
      and (report.booking_id is not null or private.is_publicly_eligible_worker(target_worker.id));
  end if;
end;
$$;

revoke all on function public.get_context_avatar_paths(text, uuid[]) from public, anon;
grant execute on function public.get_context_avatar_paths(text, uuid[]) to authenticated;

comment on function public.get_context_avatar_paths(text, uuid[]) is
  'IMP-037 / RF-158. Avatar de la contraparte por contexto autorizado; no expone ids de perfil ni datos de contacto.';
comment on function private.can_read_avatar_object(text) is
  'IMP-037 / RNF-093. Guardia de Storage: dueño, admin, trabajador público, reseña con nombre o contraparte de una solicitud existente.';
