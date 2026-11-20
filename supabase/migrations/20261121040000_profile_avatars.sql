-- IMP-029 — Fase 4: foto de perfil (MOD-01, RF-151..RF-157, RNF-091..RNF-092).
--
-- * Bucket privado `avatars`. Ruta obligatoria `<auth.uid()>/<uuid>.<jpg|png|webp>`.
--   Los objetos son inmutables (sin política UPDATE); cada cambio sube un
--   objeto nuevo y luego se borra el anterior.
-- * profiles.avatar_path guarda solo la ruta, nunca una URL. Solo se modifica
--   con set_my_avatar / clear_my_avatar (UPDATE directo sobre profiles sigue
--   revocado; update_my_profile no toca el avatar).
-- * Lectura (URLs firmadas): el dueño, un administrador, o cualquier cuenta
--   activa cuando el objeto es el avatar vigente de un trabajador públicamente
--   elegible o de un cliente con al menos una reseña con nombre visible en un
--   perfil público. Nunca para reseñas anónimas.
-- * Proyecciones públicas: get_worker_avatar_paths(uuid[]) para tarjetas y
--   perfil público; get_public_worker_reputation agrega reviewer_avatar_path
--   (null en reseñas anónimas o de cuentas inactivas).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.avatar_path_pattern(p_profile_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select '^' || p_profile_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$';
$$;

revoke all on function private.avatar_path_pattern(uuid) from public, anon;
grant execute on function private.avatar_path_pattern(uuid) to authenticated;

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
  );
$$;

revoke all on function private.can_read_avatar_object(text) from public, anon;
grant execute on function private.can_read_avatar_object(text) to authenticated;

create policy avatars_objects_select_allowed
on storage.objects for select to authenticated
using (bucket_id = 'avatars' and private.can_read_avatar_object(name));

create policy avatars_objects_insert_owner
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and private.is_current_user_active()
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and name ~ private.avatar_path_pattern((select auth.uid()))
);

-- El avatar vigente no se puede borrar directamente: primero clear_my_avatar.
create policy avatars_objects_delete_owner_unused
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatars'
  and private.is_current_user_active()
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (
    select 1 from public.profiles as owner
    where owner.id = (select auth.uid()) and owner.avatar_path = name
  )
);

create or replace function public.set_my_avatar(p_avatar_path text)
returns table (avatar_path text, previous_avatar_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  old_path text;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_avatar_path is null or p_avatar_path !~ private.avatar_path_pattern(caller_id) then
    raise exception using errcode = '22023', message = 'avatar path must belong to the caller';
  end if;
  if not exists (
    select 1 from storage.objects as object
    where object.bucket_id = 'avatars' and object.name = p_avatar_path
  ) then
    raise exception using errcode = '22023', message = 'avatar object not found';
  end if;

  select profile.avatar_path into old_path
  from public.profiles as profile
  where profile.id = caller_id
  for update;

  update public.profiles as profile
  set avatar_path = p_avatar_path, updated_at = now()
  where profile.id = caller_id;

  return query select p_avatar_path, nullif(old_path, p_avatar_path);
end;
$$;

create or replace function public.clear_my_avatar()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  old_path text;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  select profile.avatar_path into old_path from public.profiles as profile where profile.id = caller_id for update;
  update public.profiles as profile set avatar_path = null, updated_at = now() where profile.id = caller_id;
  return old_path;
end;
$$;

create or replace function public.get_worker_avatar_paths(p_worker_ids uuid[])
returns table (worker_id uuid, avatar_path text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_worker_ids is null or cardinality(p_worker_ids) > 50 then
    raise exception using errcode = '22023', message = 'between 0 and 50 worker ids are allowed';
  end if;

  return query
  select worker.id, owner.avatar_path
  from public.worker_profiles as worker
  join public.profiles as owner on owner.id = worker.profile_id
  where worker.id = any (p_worker_ids)
    and owner.avatar_path is not null
    and private.is_publicly_eligible_worker(worker.id);
end;
$$;

create or replace function private.review_public_avatar_path(p_booking_id uuid, p_is_anonymous boolean)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_is_anonymous then null else customer.avatar_path end
  from public.bookings as booking
  join public.profiles as customer on customer.id = booking.customer_profile_id
  where booking.id = p_booking_id
    and customer.account_status = 'active';
$$;

revoke all on function private.review_public_avatar_path(uuid, boolean) from public, anon, authenticated;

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
        'reviewer_avatar_path', private.review_public_avatar_path(page.booking_id, page.is_anonymous),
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


revoke all on function public.set_my_avatar(text) from public, anon;
revoke all on function public.clear_my_avatar() from public, anon;
revoke all on function public.get_worker_avatar_paths(uuid[]) from public, anon;
grant execute on function public.set_my_avatar(text) to authenticated;
grant execute on function public.clear_my_avatar() to authenticated;
grant execute on function public.get_worker_avatar_paths(uuid[]) to authenticated;

comment on column public.profiles.avatar_path is
  'IMP-029. Ruta del objeto en el bucket privado avatars (<profile_id>/<uuid>.<ext>). Nunca una URL. Solo set_my_avatar / clear_my_avatar.';
comment on function public.set_my_avatar(text) is
  'IMP-029 / RF-152. Asigna un objeto ya subido en avatars/<auth.uid()>/ y devuelve la ruta anterior para que el cliente la borre.';
comment on function public.clear_my_avatar() is
  'IMP-029 / RF-153. Quita el avatar y devuelve la ruta anterior para borrarla.';
comment on function public.get_worker_avatar_paths(uuid[]) is
  'IMP-029 / RF-155. Rutas de avatar de trabajadores públicamente elegibles (máx. 50).';
comment on function private.can_read_avatar_object(text) is
  'IMP-029 / RNF-091. Guardia de Storage: dueño, admin, trabajador público o cliente con reseña con nombre visible.';
