-- IMP-064 / MOD-11: Android push delivery remains an external channel over
-- the canonical public.notifications inbox.

create table public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  token text not null,
  platform text not null,
  device_id text,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint device_push_tokens_token_key unique (token),
  constraint device_push_tokens_platform_check check (platform in ('android')),
  constraint device_push_tokens_token_check check (
    char_length(token) between 24 and 512
    and (token like 'ExpoPushToken[%]' or token like 'ExponentPushToken[%]')
    and position(chr(10) in token) = 0
    and position(chr(13) in token) = 0
  ),
  constraint device_push_tokens_device_id_check check (
    device_id is null or char_length(device_id) between 8 and 200
  ),
  constraint device_push_tokens_seen_check check (last_seen_at >= created_at)
);

create index device_push_tokens_active_profile_idx
  on public.device_push_tokens (profile_id, last_seen_at desc)
  where revoked_at is null;

alter table public.device_push_tokens enable row level security;
alter table public.device_push_tokens force row level security;

-- Tokens are deliberately opaque to PostgREST. The authenticated application
-- uses the owner-derived RPCs below; the dispatcher uses service_role only.
revoke all on table public.device_push_tokens from public, anon, authenticated;

create or replace function public.register_my_push_token(
  p_token text,
  p_platform text default 'android',
  p_device_id text default null
)
returns table (
  push_token_id uuid,
  registered_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  result_id uuid;
  operation_time timestamptz := now();
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_platform is distinct from 'android' then
    raise exception using errcode = '22023', message = 'unsupported push platform';
  end if;
  if p_token is null
      or char_length(p_token) not between 24 and 512
      or not (p_token like 'ExpoPushToken[%]' or p_token like 'ExponentPushToken[%]')
      or position(chr(10) in p_token) > 0
      or position(chr(13) in p_token) > 0 then
    raise exception using errcode = '22023', message = 'invalid Expo push token';
  end if;
  if p_device_id is not null and char_length(p_device_id) not between 8 and 200 then
    raise exception using errcode = '22023', message = 'invalid device identifier';
  end if;

  insert into public.device_push_tokens as push_token (
    profile_id, token, platform, device_id, last_seen_at, revoked_at
  ) values (
    caller_id, p_token, p_platform, nullif(btrim(p_device_id), ''), operation_time, null
  )
  on conflict (token) do update
  set profile_id = excluded.profile_id,
      platform = excluded.platform,
      device_id = excluded.device_id,
      last_seen_at = operation_time,
      revoked_at = null
  returning push_token.id into result_id;

  return query select result_id, operation_time;
end;
$$;

create or replace function public.revoke_my_push_token(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  affected integer;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_token is null or char_length(p_token) > 512 then
    raise exception using errcode = '22023', message = 'push token required';
  end if;

  update public.device_push_tokens as push_token
  set revoked_at = coalesce(push_token.revoked_at, now()),
      last_seen_at = now()
  where push_token.profile_id = caller_id
    and push_token.token = p_token
    and push_token.revoked_at is null;

  get diagnostics affected = row_count;
  return affected > 0;
end;
$$;

create or replace function public.get_my_notification(p_notification_id uuid)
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
  if p_notification_id is null then
    raise exception using errcode = '22023', message = 'notification id required';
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
  where notification.id = p_notification_id
    and notification.profile_id = caller_id;
end;
$$;

revoke all on function public.register_my_push_token(text, text, text) from public, anon;
revoke all on function public.revoke_my_push_token(text) from public, anon;
revoke all on function public.get_my_notification(uuid) from public, anon;

grant execute on function public.register_my_push_token(text, text, text) to authenticated;
grant execute on function public.revoke_my_push_token(text) to authenticated;
grant execute on function public.get_my_notification(uuid) to authenticated;

comment on table public.device_push_tokens is
  'MOD-11 revocable Android Expo push tokens. The canonical notification remains public.notifications.';
comment on function public.register_my_push_token(text, text, text) is
  'MOD-11 owner-derived idempotent registration/rotation for an Expo Android push token.';
comment on function public.revoke_my_push_token(text) is
  'MOD-11 owner-only idempotent revocation of one device push token.';
comment on function public.get_my_notification(uuid) is
  'MOD-11 owner-only canonical notification lookup used after a push interaction; navigation remains server-derived.';
