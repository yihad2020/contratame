-- IMP-027 — Fase 2: reseñas con nombre o anónimas (MOD-09, RF-141..RF-145, ADR-002).
--
-- Migración aditiva:
--   * public.reviews.is_anonymous boolean not null default false.
--     REGLA DE MIGRACIÓN: las reseñas existentes quedan con nombre
--     (is_anonymous = false) por decisión del propietario del producto.
--     Esos clientes NO eligieron esta opción al publicar; antes de IMP-027 la
--     salida pública no mostraba ninguna identidad (RNF-051 original). La
--     enmienda de RNF-051 y ADR-002 documentan este cambio.
--   * create_booking_review y get_my_booking_review se recrean (cambia su
--     firma/retorno); get_public_worker_reputation conserva su firma y agrega
--     reviewer_display_name e is_anonymous en cada reseña.
--   * El nombre público se calcula en PostgreSQL: nombre + inicial del
--     apellido ("Miguel R."). Anónima → "Usuario anónimo". Nunca se devuelve
--     profile_id, apellido completo, correo, teléfono ni avatar_path.
--   * Para una reseña anónima, el trabajador no recibe la reseña desde el
--     booking (get_my_booking_review) ni un destino de notificación al booking,
--     porque ese vínculo revelaría al cliente. La ve en su reputación pública
--     como "Usuario anónimo", con fecha truncada al día.
--   * Moderación: get_admin_review_identity(uuid) solo para administradores
--     activos (user_roles), única vía para conocer la identidad interna.
-- No se crean reseñas de trabajador a cliente. La regla una-reseña-por-booking
-- (reviews_booking_id_key) y la inmutabilidad no cambian.

alter table public.reviews
  add column is_anonymous boolean not null default false;

comment on column public.reviews.is_anonymous is
  'IMP-027 / ADR-002. true: la salida pública muestra "Usuario anónimo". Las filas anteriores a IMP-027 quedaron en false por decisión documentada; sus autores no eligieron la opción.';

create or replace function private.review_public_display_name(p_booking_id uuid, p_is_anonymous boolean)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_is_anonymous then 'Usuario anónimo'
    when customer.id is null or customer.account_status <> 'active' then 'Cliente de Contrátame!'
    else concat(
      btrim(customer.first_name),
      ' ',
      upper(left(btrim(customer.last_name), 1)),
      '.'
    )
  end
  from (select 1) as anchor
  left join public.bookings as booking on booking.id = p_booking_id
  left join public.profiles as customer on customer.id = booking.customer_profile_id;
$$;

revoke all on function private.review_public_display_name(uuid, boolean) from public, anon, authenticated;

drop function public.create_booking_review(uuid, smallint, text);

create function public.create_booking_review(
  p_booking_id uuid,
  p_rating smallint,
  p_comment text default null,
  p_is_anonymous boolean default false
)
returns table (
  review_id uuid,
  booking_id uuid,
  worker_id uuid,
  rating smallint,
  comment text,
  is_anonymous boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  booking_row public.bookings%rowtype;
  worker_owner_id uuid;
  clean_comment text := nullif(
    regexp_replace(btrim(coalesce(p_comment, '')), '[[:space:]]+', ' ', 'g'),
    ''
  );
  created_review public.reviews%rowtype;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_booking_id is null then
    raise exception using errcode = '22023', message = 'booking is required';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception using errcode = '22023', message = 'rating must be between 1 and 5';
  end if;
  if p_is_anonymous is null then
    raise exception using errcode = '22023', message = 'review identity choice is required';
  end if;

  select booking.* into booking_row
  from public.bookings as booking
  where booking.id = p_booking_id
  for update;

  if booking_row.id is null or booking_row.customer_profile_id <> caller_id then
    raise exception using errcode = '42501', message = 'booking customer required';
  end if;
  if booking_row.status <> 'completed' then
    raise exception using errcode = '55000', message = 'booking is not completed';
  end if;
  if exists (
    select 1 from public.reviews as review
    where review.booking_id = booking_row.id
  ) then
    raise exception using errcode = '23505', message = 'booking already has a review';
  end if;

  select worker.profile_id into worker_owner_id
  from public.worker_profiles as worker
  where worker.id = booking_row.worker_id;

  insert into public.reviews (booking_id, rating, comment, is_anonymous)
  values (booking_row.id, p_rating, clean_comment, p_is_anonymous)
  returning * into created_review;

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    worker_owner_id,
    'review_received',
    'Nueva reseña recibida',
    case when p_is_anonymous
      then 'Un cliente publicó una reseña anónima de un servicio completado.'
      else 'Un cliente calificó un servicio completado.'
    end,
    'review',
    created_review.id
  );

  return query select
    created_review.id,
    created_review.booking_id,
    booking_row.worker_id,
    created_review.rating,
    created_review.comment,
    created_review.is_anonymous,
    created_review.created_at;
end;
$$;

drop function public.get_my_booking_review(uuid);

create function public.get_my_booking_review(p_booking_id uuid)
returns table (
  review_id uuid,
  booking_id uuid,
  rating smallint,
  comment text,
  is_anonymous boolean,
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

  return query
  select review.id, review.booking_id, review.rating, review.comment, review.is_anonymous, review.created_at
  from public.reviews as review
  join public.bookings as booking on booking.id = review.booking_id
  join public.worker_profiles as worker on worker.id = booking.worker_id
  where booking.id = p_booking_id
    and (
      booking.customer_profile_id = caller_id
      or (worker.profile_id = caller_id and not review.is_anonymous)
    );
end;
$$;

create or replace function public.get_public_worker_reputation(
  p_worker_id uuid,
  p_offset integer default 0,
  p_limit integer default 10
)
returns table (
  worker_id uuid,
  average_rating numeric,
  review_count bigint,
  reviews jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 20 then
    raise exception using errcode = '22023', message = 'invalid review pagination';
  end if;

  return query
  select
    worker.id,
    reputation.average_rating,
    reputation.review_count,
    coalesce(review_page.items, '[]'::jsonb)
  from public.worker_profiles as worker
  join public.profiles as profile on profile.id = worker.profile_id
  join public.worker_locations as location on location.worker_id = worker.id
  left join lateral (
    select
      round(avg(review.rating)::numeric, 2) as average_rating,
      count(*)::bigint as review_count
    from public.reviews as review
    join public.bookings as booking on booking.id = review.booking_id
    where booking.worker_id = worker.id
      and booking.status = 'completed'
  ) as reputation on true
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'review_id', page.id,
        'rating', page.rating,
        'comment', page.comment,
        'is_anonymous', page.is_anonymous,
        'reviewer_display_name', private.review_public_display_name(page.booking_id, page.is_anonymous),
        'created_at', case when page.is_anonymous
          then date_trunc('day', page.created_at)
          else page.created_at end
      ) order by page.created_at desc, page.id desc
    ) as items
    from (
      select review.id, review.booking_id, review.rating, review.comment, review.is_anonymous, review.created_at
      from public.reviews as review
      join public.bookings as booking on booking.id = review.booking_id
      where booking.worker_id = worker.id
        and booking.status = 'completed'
      order by review.created_at desc, review.id desc
      offset p_offset limit p_limit
    ) as page
  ) as review_page on true
  where worker.id = p_worker_id
    and profile.account_status = 'active'
    and worker.approval_status = 'approved'
    and exists (
      select 1
      from public.worker_services as service
      join public.service_categories as category on category.id = service.category_id
      where service.worker_id = worker.id
        and service.active
        and category.active
    );
end;
$$;

-- Moderación: identidad interna solo para administradores activos.
create or replace function public.get_admin_review_identity(p_review_id uuid)
returns table (
  review_id uuid,
  booking_id uuid,
  is_anonymous boolean,
  customer_profile_id uuid,
  customer_first_name text,
  customer_last_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'active administrator required';
  end if;
  if p_review_id is null then
    raise exception using errcode = '22023', message = 'review is required';
  end if;

  return query
  select review.id, review.booking_id, review.is_anonymous, customer.id, customer.first_name, customer.last_name
  from public.reviews as review
  join public.bookings as booking on booking.id = review.booking_id
  join public.profiles as customer on customer.id = booking.customer_profile_id
  where review.id = p_review_id;
end;
$$;

-- Una reseña anónima no ofrece al trabajador un destino al booking.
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
      and not review.is_anonymous
  ) as review_booking on true;
$$;

revoke all on function private.notification_navigation_target(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.create_booking_review(uuid, smallint, text, boolean) from public, anon;
revoke all on function public.get_my_booking_review(uuid) from public, anon;
revoke all on function public.get_public_worker_reputation(uuid, integer, integer) from public, anon;
revoke all on function public.get_admin_review_identity(uuid) from public, anon;
grant execute on function public.create_booking_review(uuid, smallint, text, boolean) to authenticated;
grant execute on function public.get_my_booking_review(uuid) to authenticated;
grant execute on function public.get_public_worker_reputation(uuid, integer, integer) to authenticated;
grant execute on function public.get_admin_review_identity(uuid) to authenticated;

comment on function public.create_booking_review(uuid, smallint, text, boolean) is
  'MOD-09 / IMP-027. Reseña atómica del cliente de un booking completado con elección explícita de identidad pública (p_is_anonymous).';
comment on function public.get_my_booking_review(uuid) is
  'MOD-09 / IMP-027. El cliente ve su reseña; el trabajador la ve desde el booking solo si no es anónima.';
comment on function public.get_public_worker_reputation(uuid, integer, integer) is
  'MOD-09 / IMP-027. Reputación pública con reviewer_display_name calculado en PostgreSQL ("Nombre I." o "Usuario anónimo") sin identificadores del cliente.';
comment on function public.get_admin_review_identity(uuid) is
  'IMP-027 / RF-145. Identidad interna de una reseña solo para administradores activos (user_roles). Uso de moderación y prevención de fraude.';
comment on function private.review_public_display_name(uuid, boolean) is
  'IMP-027. Nombre público permitido del autor de una reseña.';
