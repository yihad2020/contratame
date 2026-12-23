-- MOD-16 — Estadísticas operativas del panel administrativo.
-- La salida contiene únicamente agregados. No expone ubicación exacta,
-- mensajes, búsquedas, correos, teléfonos ni identidades individuales.

create or replace function public.get_admin_platform_statistics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'admin access required';
  end if;

  with
  bounds as (
    select
      date_trunc('week', now() at time zone 'America/La_Paz')::date as current_week,
      (now() - interval '30 days') as last_30_days
  ),
  profile_summary as (
    select
      count(*) filter (
        where (profile.created_at at time zone 'America/La_Paz')::date >= bounds.current_week
      )::integer as new_users_current_week,
      count(*)::integer as total_users
    from public.profiles profile
    cross join bounds
    where not exists (
      select 1
      from public.user_roles role
      where role.profile_id = profile.id and role.role = 'admin'
    )
  ),
  request_summary as (
    select
      count(*)::integer as total_requests,
      count(*) filter (where request.created_at >= bounds.last_30_days)::integer as requests_last_30_days,
      count(distinct request.customer_profile_id)::integer as customers_with_requests
    from public.service_requests request
    cross join bounds
  ),
  repeat_summary as (
    select count(*)::integer as repeat_customers
    from (
      select request.customer_profile_id
      from public.service_requests request
      group by request.customer_profile_id
      having count(*) > 1
    ) repeated
  ),
  worker_summary as (
    select count(*) filter (where worker.approval_status = 'approved')::integer as approved_workers
    from public.worker_profiles worker
  ),
  booking_summary as (
    select
      count(*)::integer as total_bookings,
      count(*) filter (where booking.status = 'completed')::integer as completed_bookings
    from public.bookings booking
  ),
  review_summary as (
    select
      count(*)::integer as total_reviews,
      coalesce(round(avg(review.rating)::numeric, 2), 0)::numeric as average_rating
    from public.reviews review
  ),
  weekly_new_users as (
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'week_start', week.week_start,
        'count', coalesce(profile_count.total, 0)
      ) order by week.week_start
    ), '[]'::jsonb) as value
    from (
      select generate_series(
        (select current_week from bounds) - 7 * interval '1 week',
        (select current_week from bounds),
        interval '1 week'
      )::date as week_start
    ) week
    left join (
      select
        date_trunc('week', profile.created_at at time zone 'America/La_Paz')::date as week_start,
        count(*)::integer as total
      from public.profiles profile
      where (profile.created_at at time zone 'America/La_Paz')::date
        >= (select current_week from bounds) - 7 * interval '1 week'
        and not exists (
          select 1
          from public.user_roles role
          where role.profile_id = profile.id and role.role = 'admin'
        )
      group by 1
    ) profile_count using (week_start)
  ),
  demanded_areas as (
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'area_label', area.display_label,
        'request_count', area.request_count,
        'share_percent', case
          when (select total_requests from request_summary) = 0 then 0
          else round(area.request_count * 100.0 / (select total_requests from request_summary), 1)
        end
      ) order by area.request_count desc, area.display_label
    ), '[]'::jsonb) as value
    from (
      select
        min(btrim(request.job_area_label)) as display_label,
        count(*)::integer as request_count
      from public.service_requests request
      group by lower(regexp_replace(btrim(request.job_area_label), '[[:space:]]+', ' ', 'g'))
      order by request_count desc, display_label
      limit 6
    ) area
  ),
  demanded_categories as (
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'category_name', category.name,
        'request_count', category.request_count,
        'share_percent', case
          when (select total_requests from request_summary) = 0 then 0
          else round(category.request_count * 100.0 / (select total_requests from request_summary), 1)
        end
      ) order by category.request_count desc, category.name
    ), '[]'::jsonb) as value
    from (
      select
        service_category.name,
        count(*)::integer as request_count
      from public.service_requests request
      join public.worker_services service on service.id = request.worker_service_id
      join public.service_categories service_category on service_category.id = service.category_id
      group by service_category.id, service_category.name
      order by request_count desc, service_category.name
      limit 6
    ) category
  ),
  request_statuses as (
    select coalesce(jsonb_agg(
      jsonb_build_object('status', status_count.status, 'count', status_count.total)
      order by status_count.total desc, status_count.status
    ), '[]'::jsonb) as value
    from (
      select request.status, count(*)::integer as total
      from public.service_requests request
      group by request.status
    ) status_count
  )
  select jsonb_build_object(
    'generated_at', now(),
    'summary', jsonb_build_object(
      'new_users_current_week', profile_summary.new_users_current_week,
      'total_users', profile_summary.total_users,
      'repeat_customers', repeat_summary.repeat_customers,
      'customers_with_requests', request_summary.customers_with_requests,
      'requests_last_30_days', request_summary.requests_last_30_days,
      'total_requests', request_summary.total_requests,
      'approved_workers', worker_summary.approved_workers,
      'total_bookings', booking_summary.total_bookings,
      'completed_bookings', booking_summary.completed_bookings,
      'request_to_booking_rate', case
        when request_summary.total_requests = 0 then 0
        else round(booking_summary.total_bookings * 100.0 / request_summary.total_requests, 1)
      end,
      'booking_completion_rate', case
        when booking_summary.total_bookings = 0 then 0
        else round(booking_summary.completed_bookings * 100.0 / booking_summary.total_bookings, 1)
      end,
      'total_reviews', review_summary.total_reviews,
      'average_rating', review_summary.average_rating
    ),
    'weekly_new_users', weekly_new_users.value,
    'demanded_areas', demanded_areas.value,
    'demanded_categories', demanded_categories.value,
    'request_statuses', request_statuses.value
  )
  into result
  from profile_summary
  cross join request_summary
  cross join repeat_summary
  cross join worker_summary
  cross join booking_summary
  cross join review_summary
  cross join weekly_new_users
  cross join demanded_areas
  cross join demanded_categories
  cross join request_statuses;

  return result;
end;
$$;

revoke all on function public.get_admin_platform_statistics() from public, anon;
grant execute on function public.get_admin_platform_statistics() to authenticated;

comment on function public.get_admin_platform_statistics() is
  'MOD-16. Aggregated operational statistics for active administrators. Returns no exact location or individual identity.';
