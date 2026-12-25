-- IMP-071 — Trabajos realizados, disponibilidad de hoy, favoritos con recontratación,
-- indicadores de confianza y reseñas pendientes.
--
-- Additive. Reuses the existing private portfolio (worker_portfolio_items and the
-- worker-portfolio bucket), the weekly schedule (worker_availability) and favorites.
-- Approved workers may now maintain ONLY their portfolio photos and availability; bio,
-- services, prices and work area remain locked after approval (MOD-02 / MOD-03).

-- 1. Which workers may maintain their photos and availability -----------------------------

create or replace function private.assert_owned_showcase_worker(p_worker_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  worker_status text;
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;

  -- The row lock serializes concurrent uploads and schedule changes of the same worker.
  select profile_id, approval_status
  into owner_id, worker_status
  from public.worker_profiles
  where id = p_worker_id
  for update;

  if owner_id is null or owner_id <> (select auth.uid()) then
    raise exception using errcode = '42501', message = 'worker ownership required';
  end if;
  if worker_status not in ('draft', 'rejected', 'approved') then
    raise exception using errcode = '55000', message = 'worker onboarding is read-only in the current state';
  end if;
end;
$$;

create or replace function private.owns_approved_worker(p_worker_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_current_user_active() and exists (
    select 1
    from public.worker_profiles
    where id = p_worker_id
      and profile_id = (select auth.uid())
      and approval_status = 'approved'
  );
$$;

create or replace function private.guard_worker_showcase_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_owned_showcase_worker(old.worker_id);
  return old;
end;
$$;

revoke all on function private.assert_owned_showcase_worker(uuid) from public, anon, authenticated;
revoke all on function private.guard_worker_showcase_delete() from public, anon, authenticated;
revoke all on function private.owns_approved_worker(uuid) from public, anon;
grant execute on function private.owns_approved_worker(uuid) to authenticated;

-- 2. Portfolio: at most 4 photos ----------------------------------------------------------

-- Existing rows are never removed; the lower limit applies to new photos.
create or replace function private.validate_worker_portfolio_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item_count integer;
begin
  if tg_op = 'UPDATE' and new.worker_id <> old.worker_id then
    raise exception using errcode = '42501', message = 'worker_id is immutable';
  end if;
  if tg_op = 'UPDATE' and (new.id <> old.id or new.created_at <> old.created_at) then
    raise exception using errcode = '42501', message = 'portfolio identity is immutable';
  end if;
  perform private.assert_owned_showcase_worker(new.worker_id);
  new.title := nullif(btrim(coalesce(new.title, '')), '');
  new.description := nullif(btrim(coalesce(new.description, '')), '');

  if new.title is null or char_length(new.title) not between 3 and 80 then
    raise exception using errcode = '22023', message = 'portfolio title must contain between 3 and 80 characters';
  end if;
  if new.description is not null and char_length(new.description) > 300 then
    raise exception using errcode = '22023', message = 'portfolio description must not exceed 300 characters';
  end if;
  if new.storage_path !~ ('^' || new.worker_id::text || '/' || new.id::text || '/image\.(jpe?g|png|webp)$') then
    raise exception using errcode = '22023', message = 'invalid portfolio storage path';
  end if;
  if tg_op = 'INSERT' then
    select count(*) into item_count
    from public.worker_portfolio_items where worker_id = new.worker_id;
    if item_count >= 4 then
      raise exception using errcode = '22023', message = 'portfolio supports at most 4 items';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger guard_worker_portfolio_delete
  before delete on public.worker_portfolio_items
  for each row execute function private.guard_worker_showcase_delete();

drop policy if exists worker_portfolio_insert_owner_approved on public.worker_portfolio_items;
create policy worker_portfolio_insert_owner_approved
on public.worker_portfolio_items for insert to authenticated
with check (private.owns_approved_worker(worker_id));

drop policy if exists worker_portfolio_delete_owner_approved on public.worker_portfolio_items;
create policy worker_portfolio_delete_owner_approved
on public.worker_portfolio_items for delete to authenticated
using (private.owns_approved_worker(worker_id));

drop policy if exists worker_portfolio_objects_insert_owner_approved on storage.objects;
create policy worker_portfolio_objects_insert_owner_approved
on storage.objects for insert to authenticated
with check (
  bucket_id = 'worker-portfolio'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/image\.(jpe?g|png|webp)$'
  and exists (
    select 1 from public.worker_profiles worker
    where worker.id::text = (storage.foldername(name))[1]
      and private.owns_approved_worker(worker.id)
      and (
        select count(*) from public.worker_portfolio_items item
        where item.worker_id = worker.id
      ) < 4
  )
);

-- The photo row is deleted first, so a published photo never points to a missing file.
drop policy if exists worker_portfolio_objects_delete_owner_approved on storage.objects;
create policy worker_portfolio_objects_delete_owner_approved
on storage.objects for delete to authenticated
using (
  bucket_id = 'worker-portfolio'
  and exists (
    select 1 from public.worker_profiles worker
    where worker.id::text = (storage.foldername(name))[1]
      and private.owns_approved_worker(worker.id)
  )
  and not exists (
    select 1 from public.worker_portfolio_items item
    where item.storage_path = name
  )
);

-- 3. Availability -------------------------------------------------------------------------

create or replace function private.validate_worker_availability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.worker_id <> old.worker_id then
    raise exception using errcode = '42501', message = 'worker_id is immutable';
  end if;
  if tg_op = 'UPDATE' and (new.id <> old.id or new.created_at <> old.created_at) then
    raise exception using errcode = '42501', message = 'availability identity is immutable';
  end if;
  perform private.assert_owned_showcase_worker(new.worker_id);

  if new.start_time >= new.end_time then
    raise exception using errcode = '22023', message = 'availability must start before it ends';
  end if;
  if extract(minute from new.start_time)::integer % 30 <> 0
     or extract(second from new.start_time) <> 0
     or extract(minute from new.end_time)::integer % 30 <> 0
     or extract(second from new.end_time) <> 0 then
    raise exception using errcode = '22023', message = 'availability must use 30-minute increments';
  end if;

  if new.active and exists (
    select 1
    from public.worker_availability existing
    where existing.worker_id = new.worker_id
      and existing.day_of_week = new.day_of_week
      and existing.active
      and (tg_op = 'INSERT' or existing.id <> new.id)
      and new.start_time < existing.end_time
      and new.end_time > existing.start_time
  ) then
    raise exception using errcode = '23P01', message = 'availability ranges must not overlap';
  end if;
  return new;
end;
$$;

create or replace trigger guard_worker_availability_delete
  before delete on public.worker_availability
  for each row execute function private.guard_worker_showcase_delete();

-- The worker's explicit answer for one Bolivian calendar day. It expires by itself the
-- next day, so an old answer is never shown as "available today".
create table if not exists public.worker_daily_availability (
  worker_id uuid primary key references public.worker_profiles (id),
  available boolean not null,
  effective_on date not null,
  updated_at timestamptz not null default now()
);

alter table public.worker_daily_availability enable row level security;
revoke all on table public.worker_daily_availability from public, anon, authenticated;
grant select on table public.worker_daily_availability to authenticated;

drop policy if exists worker_daily_availability_select_owner_or_admin on public.worker_daily_availability;
create policy worker_daily_availability_select_owner_or_admin
on public.worker_daily_availability for select to authenticated
using (private.owns_worker(worker_id) or private.is_current_user_admin());

create or replace trigger worker_daily_availability_set_updated_at
  before update on public.worker_daily_availability
  for each row execute function private.set_updated_at();
-- IMP-053 transactional backup coverage for the new business table.
create or replace trigger backup_journal_worker_daily_availability
  after insert or update or delete on public.worker_daily_availability
  for each row execute function backup.capture_row_change('worker_id');

-- Null means unknown: no answer for today and no weekly schedule, so nothing is claimed.
create or replace function private.worker_available_on(p_worker_id uuid, p_local_now timestamp)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select daily.available
      from public.worker_daily_availability as daily
      where daily.worker_id = p_worker_id
        and daily.effective_on = p_local_now::date
    ),
    (
      select bool_or(
        weekly.day_of_week = extract(dow from p_local_now)::integer
        and weekly.end_time > p_local_now::time
      )
      from public.worker_availability as weekly
      where weekly.worker_id = p_worker_id
        and weekly.active
    )
  );
$$;

revoke all on function private.worker_available_on(uuid, timestamp) from public, anon, authenticated;

create or replace function public.get_my_worker_availability_today()
returns table (is_available_today boolean, is_manual boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_now timestamp := now() at time zone 'America/La_Paz';
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;

  return query
  select
    private.worker_available_on(worker.id, local_now),
    exists (
      select 1 from public.worker_daily_availability as daily
      where daily.worker_id = worker.id and daily.effective_on = local_now::date
    )
  from public.worker_profiles as worker
  where worker.profile_id = (select auth.uid());
end;
$$;

-- p_available null removes the answer for today and returns to the weekly schedule.
create or replace function public.set_my_worker_availability_today(p_available boolean)
returns table (is_available_today boolean, is_manual boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  owned_worker_id uuid;
  local_today date := (now() at time zone 'America/La_Paz')::date;
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  select worker.id into owned_worker_id
  from public.worker_profiles as worker
  where worker.profile_id = (select auth.uid());
  if owned_worker_id is null then
    raise exception using errcode = 'P0002', message = 'worker profile not found';
  end if;
  perform private.assert_owned_showcase_worker(owned_worker_id);

  if p_available is null then
    delete from public.worker_daily_availability as daily
    where daily.worker_id = owned_worker_id;
  else
    insert into public.worker_daily_availability (worker_id, available, effective_on)
    values (owned_worker_id, p_available, local_today)
    on conflict on constraint worker_daily_availability_pkey do update
      set available = excluded.available, effective_on = excluded.effective_on;
  end if;

  return query select * from public.get_my_worker_availability_today();
end;
$$;

-- Replaces the hours of the chosen days only. Without hours, those days are cleared.
create or replace function public.set_my_worker_schedule(
  p_days smallint[],
  p_start_time time default null,
  p_end_time time default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owned_worker_id uuid;
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if coalesce(cardinality(p_days), 0) not between 1 and 7
     or exists (select 1 from unnest(p_days) as requested(day) where day is null or day not between 0 and 6) then
    raise exception using errcode = '22023', message = 'between 1 and 7 valid days are required';
  end if;
  if (p_start_time is null) <> (p_end_time is null) then
    raise exception using errcode = '22023', message = 'start and end time must be supplied together';
  end if;
  select worker.id into owned_worker_id
  from public.worker_profiles as worker
  where worker.profile_id = (select auth.uid());
  if owned_worker_id is null then
    raise exception using errcode = 'P0002', message = 'worker profile not found';
  end if;
  perform private.assert_owned_showcase_worker(owned_worker_id);

  delete from public.worker_availability
  where worker_id = owned_worker_id and day_of_week = any(p_days);

  if p_start_time is not null then
    insert into public.worker_availability (worker_id, day_of_week, start_time, end_time, active)
    select owned_worker_id, requested.day, p_start_time, p_end_time, true
    from (select distinct unnest(p_days) as day) as requested;
  end if;
end;
$$;

-- 4. Real public figures for cards and trust badges ---------------------------------------

create index if not exists bookings_worker_completed_idx
  on public.bookings (worker_id) where status = 'completed';
create index if not exists bookings_customer_completed_idx
  on public.bookings (customer_profile_id, completed_at desc) where status = 'completed';

create or replace function public.get_public_worker_summaries(p_worker_ids uuid[])
returns table (
  worker_id uuid,
  is_available_today boolean,
  availability jsonb,
  average_rating numeric,
  review_count bigint,
  completed_booking_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_now timestamp := now() at time zone 'America/La_Paz';
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if coalesce(cardinality(p_worker_ids), 0) not between 1 and 50
    or array_position(p_worker_ids, null) is not null then
    raise exception using errcode = '22023', message = 'between 1 and 50 worker ids are required';
  end if;

  return query
  select
    requested.id,
    private.worker_available_on(requested.id, local_now),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'day_of_week', weekly.day_of_week,
          'start_time', to_char(weekly.start_time, 'HH24:MI'),
          'end_time', to_char(weekly.end_time, 'HH24:MI')
        ) order by weekly.day_of_week, weekly.start_time, weekly.end_time
      )
      from public.worker_availability as weekly
      where weekly.worker_id = requested.id and weekly.active
    ), '[]'::jsonb),
    reputation.average_rating,
    reputation.review_count,
    reputation.completed_booking_count
  from (select distinct unnest(p_worker_ids) as id) as requested
  cross join lateral (
    select
      round(avg(review.rating)::numeric, 2) as average_rating,
      count(review.id)::bigint as review_count,
      count(*)::bigint as completed_booking_count
    from public.bookings as booking
    left join public.reviews as review on review.booking_id = booking.id
    where booking.worker_id = requested.id
      and booking.status = 'completed'
  ) as reputation
  where private.is_publicly_eligible_worker(requested.id)
  order by requested.id;
end;
$$;

-- 5. Favorites on cards and re-booking ----------------------------------------------------

create or replace function public.list_my_favorite_worker_ids(p_worker_ids uuid[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if coalesce(cardinality(p_worker_ids), 0) not between 1 and 50
    or array_position(p_worker_ids, null) is not null then
    raise exception using errcode = '22023', message = 'between 1 and 50 worker ids are required';
  end if;

  return coalesce((
    select array_agg(favorite.worker_id order by favorite.worker_id)
    from public.favorites as favorite
    where favorite.profile_id = (select auth.uid())
      and favorite.worker_id = any(p_worker_ids)
  ), '{}'::uuid[]);
end;
$$;

-- Completed bookings the caller contracted whose worker can still be hired. Asked by
-- booking, or by worker (only the latest completed booking with each one).
create or replace function public.list_my_rebook_options(
  p_booking_ids uuid[] default null,
  p_worker_ids uuid[] default null
)
returns table (
  booking_id uuid,
  worker_id uuid,
  service_id uuid,
  completed_at timestamptz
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
  if coalesce(cardinality(p_booking_ids), 0) + coalesce(cardinality(p_worker_ids), 0) not between 1 and 50 then
    raise exception using errcode = '22023', message = 'between 1 and 50 ids are required';
  end if;

  return query
  with completed as (
    select
      booking.id as completed_booking_id,
      booking.worker_id as completed_worker_id,
      booking.service_request_id,
      booking.completed_at as finished_at,
      row_number() over (
        partition by booking.worker_id
        order by booking.completed_at desc nulls last, booking.id desc
      ) as recency
    from public.bookings as booking
    where booking.customer_profile_id = caller_id
      and booking.status = 'completed'
  )
  select
    completed.completed_booking_id,
    completed.completed_worker_id,
    offered.id,
    completed.finished_at
  from completed
  join public.service_requests as request on request.id = completed.service_request_id
  join public.worker_services as original on original.id = request.worker_service_id
  left join lateral (
    -- The same service, or another active one of the same category.
    select service.id
    from public.worker_services as service
    join public.service_categories as category on category.id = service.category_id
    where service.worker_id = completed.completed_worker_id
      and service.active
      and category.active
      and (service.id = original.id or service.category_id = original.category_id)
    order by (service.id = original.id) desc, lower(service.title), service.id
    limit 1
  ) as offered on true
  where (
      completed.completed_booking_id = any(p_booking_ids)
      or (completed.recency = 1 and completed.completed_worker_id = any(p_worker_ids))
    )
    and private.is_publicly_eligible_worker(completed.completed_worker_id)
  order by completed.finished_at desc nulls last, completed.completed_booking_id;
end;
$$;

-- 6. Reviews the customer still owes ------------------------------------------------------

create or replace function public.list_my_pending_reviews(p_limit integer default 5)
returns table (
  booking_id uuid,
  service_title text,
  worker_display_name text,
  completed_at timestamptz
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
  if p_limit is null or p_limit not between 1 and 20 then
    raise exception using errcode = '22023', message = 'limit must be between 1 and 20';
  end if;

  return query
  select
    booking.id,
    booking.service_title_snapshot,
    concat_ws(
      ' ', btrim(profile.first_name),
      case when btrim(profile.last_name) = '' then null
        else left(btrim(profile.last_name), 1) || '.' end
    ),
    booking.completed_at
  from public.bookings as booking
  join public.worker_profiles as worker on worker.id = booking.worker_id
  join public.profiles as profile on profile.id = worker.profile_id
  where booking.customer_profile_id = caller_id
    and booking.status = 'completed'
    and not exists (
      select 1 from public.reviews as review where review.booking_id = booking.id
    )
  order by booking.completed_at desc nulls last, booking.id
  limit p_limit;
end;
$$;

-- 7. Execution privileges -----------------------------------------------------------------

revoke all on function public.get_my_worker_availability_today() from public, anon;
revoke all on function public.set_my_worker_availability_today(boolean) from public, anon;
revoke all on function public.set_my_worker_schedule(smallint[], time, time) from public, anon;
revoke all on function public.get_public_worker_summaries(uuid[]) from public, anon;
revoke all on function public.list_my_favorite_worker_ids(uuid[]) from public, anon;
revoke all on function public.list_my_rebook_options(uuid[], uuid[]) from public, anon;
revoke all on function public.list_my_pending_reviews(integer) from public, anon;

grant execute on function public.get_my_worker_availability_today() to authenticated;
grant execute on function public.set_my_worker_availability_today(boolean) to authenticated;
grant execute on function public.set_my_worker_schedule(smallint[], time, time) to authenticated;
grant execute on function public.get_public_worker_summaries(uuid[]) to authenticated;
grant execute on function public.list_my_favorite_worker_ids(uuid[]) to authenticated;
grant execute on function public.list_my_rebook_options(uuid[], uuid[]) to authenticated;
grant execute on function public.list_my_pending_reviews(integer) to authenticated;

comment on table public.worker_daily_availability is
  'IMP-071 explicit worker answer for one Bolivian calendar day; overrides the weekly schedule only on effective_on.';
comment on function public.get_public_worker_summaries(uuid[]) is
  'IMP-071 batch of real public figures for eligible workers: availability today, weekly schedule, review average and count, completed booking count. No coordinates, contact or customer data.';
comment on function public.list_my_rebook_options(uuid[], uuid[]) is
  'IMP-071 caller-only completed bookings whose worker is still publicly eligible, with the matching active service.';
comment on function public.list_my_pending_reviews(integer) is
  'IMP-071 caller-only completed bookings without a review.';
