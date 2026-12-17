-- Registro funcional de actividad, separado de la auditoria sensible y del
-- journal transaccional de respaldos.

create table public.activity_events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id),
  module text not null check (module in (
    'home', 'marketplace', 'service_requests', 'bookings', 'chat',
    'notifications', 'account', 'worker_profile', 'reports', 'help_support'
  )),
  action text not null check (action in ('module_viewed', 'detail_opened', 'form_started')),
  screen text not null check (screen in (
    'home', 'explore', 'worker_detail', 'worker_request', 'worker_report',
    'requests', 'request_detail', 'bookings', 'booking_detail', 'booking_report',
    'booking_review', 'chats', 'conversation', 'request_conversation',
    'notifications', 'profile', 'favorites', 'reports', 'report_detail',
    'help', 'help_topic', 'support', 'support_new', 'support_ticket',
    'worker_onboarding', 'worker_onboarding_step', 'worker_status',
    'certification_redirect'
  )),
  client_session_id uuid not null,
  platform text not null check (platform in ('android', 'ios', 'web', 'unknown')),
  app_version text check (
    app_version is null
    or (char_length(app_version) between 1 and 32 and app_version ~ '^[0-9A-Za-z._+-]+$')
  ),
  created_at timestamptz not null default now()
);

create index activity_events_profile_created_idx
  on public.activity_events (profile_id, created_at desc, id desc);

create index activity_events_module_action_created_idx
  on public.activity_events (module, action, created_at desc, id desc);

alter table public.activity_events enable row level security;
revoke all on table public.activity_events from public, anon, authenticated;
revoke all on sequence public.activity_events_id_seq from public, anon, authenticated;

create or replace function public.record_activity_event(
  p_module text,
  p_action text,
  p_screen text,
  p_client_session_id uuid,
  p_platform text,
  p_app_version text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  clean_module text := lower(btrim(coalesce(p_module, '')));
  clean_action text := lower(btrim(coalesce(p_action, '')));
  clean_screen text := lower(btrim(coalesce(p_screen, '')));
  clean_platform text := lower(btrim(coalesce(p_platform, '')));
  clean_version text := nullif(btrim(coalesce(p_app_version, '')), '');
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_client_session_id is null then
    raise exception using errcode = '22023', message = 'client session is required';
  end if;

  -- Serialize the small per-user stream so duplicate suppression and the
  -- hourly ceiling remain deterministic under concurrent route renders.
  perform pg_advisory_xact_lock(hashtextextended(caller_id::text, 0));

  if (select count(*) from public.activity_events event
      where event.profile_id = caller_id
        and event.created_at >= now() - interval '1 hour') >= 300 then
    raise exception using errcode = '54000', message = 'activity event rate limit exceeded';
  end if;

  if exists (
    select 1
    from public.activity_events event
    where event.profile_id = caller_id
      and event.client_session_id = p_client_session_id
      and event.module = clean_module
      and event.action = clean_action
      and event.screen = clean_screen
      and event.created_at >= now() - interval '60 seconds'
  ) then
    return false;
  end if;

  insert into public.activity_events (
    profile_id, module, action, screen, client_session_id, platform, app_version
  ) values (
    caller_id, clean_module, clean_action, clean_screen,
    p_client_session_id, clean_platform, clean_version
  );

  return true;
end;
$$;

revoke all on function public.record_activity_event(text,text,text,uuid,text,text)
  from public, anon;
grant execute on function public.record_activity_event(text,text,text,uuid,text,text)
  to authenticated;

create or replace function public.admin_list_activity_events(
  p_profile_id uuid default null,
  p_module text default null,
  p_action text default null,
  p_before_created_at timestamptz default null,
  p_before_id bigint default null,
  p_limit integer default 100
)
returns table (
  event_id bigint,
  profile_id uuid,
  display_name text,
  module text,
  action text,
  screen text,
  platform text,
  app_version text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  clean_module text := nullif(lower(btrim(coalesce(p_module, ''))), '');
  clean_action text := nullif(lower(btrim(coalesce(p_action, ''))), '');
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'admin access required';
  end if;
  if p_limit not between 1 and 200 then
    raise exception using errcode = '22023', message = 'limit must be between 1 and 200';
  end if;
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception using errcode = '22023', message = 'complete cursor required';
  end if;

  return query
  select
    event.id,
    event.profile_id,
    concat_ws(' ', profile.first_name, profile.last_name),
    event.module,
    event.action,
    event.screen,
    event.platform,
    event.app_version,
    event.created_at
  from public.activity_events event
  join public.profiles profile on profile.id = event.profile_id
  where (p_profile_id is null or event.profile_id = p_profile_id)
    and (clean_module is null or event.module = clean_module)
    and (clean_action is null or event.action = clean_action)
    and (
      p_before_created_at is null
      or (event.created_at, event.id) < (p_before_created_at, p_before_id)
    )
  order by event.created_at desc, event.id desc
  limit p_limit;
end;
$$;

revoke all on function public.admin_list_activity_events(uuid,text,text,timestamptz,bigint,integer)
  from public, anon;
grant execute on function public.admin_list_activity_events(uuid,text,text,timestamptz,bigint,integer)
  to authenticated;

comment on table public.activity_events is
  'Low-volume functional navigation events. Not an authorization source, backup journal or replacement for audit_logs.';
comment on table public.audit_logs is
  'Authoritative append-only evidence for sensitive server-side decisions. Separate from functional navigation and backup.change_journal.';
