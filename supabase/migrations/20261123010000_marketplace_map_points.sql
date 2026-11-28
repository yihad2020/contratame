-- IMP-043 — Mapa interactivo del marketplace con ubicación pública aproximada.
-- La coordenada pública representa el centro de una celda aproximada de 2 km;
-- nunca se devuelve la ubicación privada registrada por el trabajador.

create or replace function private.approximate_worker_location(
  p_private_location extensions.geography
)
returns extensions.geography
language sql
immutable
strict
set search_path = ''
as $$
  select extensions.st_setsrid(
    extensions.st_makepoint(
      floor(extensions.st_x(p_private_location::extensions.geometry) / 0.02) * 0.02 + 0.01,
      floor(extensions.st_y(p_private_location::extensions.geometry) / 0.02) * 0.02 + 0.01
    ),
    4326
  )::extensions.geography;
$$;

revoke all on function private.approximate_worker_location(extensions.geography)
from public, anon, authenticated;

create or replace function private.validate_worker_location()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.worker_id <> old.worker_id then
    raise exception using errcode = '42501', message = 'worker_id is immutable';
  end if;
  perform private.assert_owned_editable_worker(new.worker_id);
  new.public_area_label := btrim(new.public_area_label);
  new.city := btrim(new.city);
  new.department := btrim(new.department);
  if char_length(new.public_area_label) = 0 or char_length(new.city) = 0 or char_length(new.department) = 0 then
    raise exception using errcode = '22023', message = 'area label, city and department are required';
  end if;
  if new.country_code <> 'BO' then
    raise exception using errcode = '22023', message = 'country_code must be BO';
  end if;
  if extensions.st_isempty(new.private_location::extensions.geometry)
     or not extensions.st_isvalid(new.private_location::extensions.geometry) then
    raise exception using errcode = '22023', message = 'a valid private point is required';
  end if;
  if new.service_radius_m not between 1000 and 50000 or new.service_radius_m % 1000 <> 0 then
    raise exception using errcode = '22023', message = 'service radius must be a whole kilometer between 1 and 50 km';
  end if;

  new.public_location := private.approximate_worker_location(new.private_location);
  return new;
end;
$$;

revoke all on function private.validate_worker_location() from public, anon, authenticated;

-- Backfill existing rows with the same protected derivation. The trigger is
-- disabled only for this privileged, deterministic migration update.
alter table public.worker_locations disable trigger validate_worker_location;
update public.worker_locations
set public_location = private.approximate_worker_location(private_location)
where public_location is distinct from private.approximate_worker_location(private_location);
alter table public.worker_locations enable trigger validate_worker_location;

create or replace function public.get_marketplace_worker_map_points(p_worker_ids uuid[])
returns table (
  worker_id uuid,
  latitude double precision,
  longitude double precision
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
  if p_worker_ids is null or cardinality(p_worker_ids) > 20 then
    raise exception using errcode = '22023', message = 'between 0 and 20 worker ids are allowed';
  end if;
  if exists (select 1 from unnest(p_worker_ids) as requested(id) where requested.id is null) then
    raise exception using errcode = '22023', message = 'worker ids must not contain null';
  end if;

  return query
  select
    worker.id,
    extensions.st_y(location.public_location::extensions.geometry),
    extensions.st_x(location.public_location::extensions.geometry)
  from public.worker_profiles as worker
  join public.worker_locations as location on location.worker_id = worker.id
  where worker.id = any (p_worker_ids)
    and location.public_location is not null
    and private.is_publicly_eligible_worker(worker.id)
  order by worker.id;
end;
$$;

revoke all on function public.get_marketplace_worker_map_points(uuid[]) from public, anon;
grant execute on function public.get_marketplace_worker_map_points(uuid[]) to authenticated;

comment on function public.get_marketplace_worker_map_points(uuid[]) is
  'Returns only privacy-preserving approximate map points for publicly eligible workers.';
