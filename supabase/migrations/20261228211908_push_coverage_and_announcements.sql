-- MOD-11: Expand canonical notification & push coverage to user reports,
-- worker certifications, favorites, account status changes, and admin
-- platform announcements (news, updates, maintenance).

create table public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null default 'news',
  audience text not null default 'all',
  published_by_profile_id uuid not null references public.profiles(id),
  recipients_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint platform_announcements_title_check check (char_length(title) between 5 and 120),
  constraint platform_announcements_body_check check (char_length(body) between 10 and 1000),
  constraint platform_announcements_category_check check (category in ('news', 'update', 'maintenance')),
  constraint platform_announcements_audience_check check (audience in ('all', 'customers', 'workers')),
  constraint platform_announcements_recipients_check check (recipients_count >= 0)
);

create index platform_announcements_created_idx
  on public.platform_announcements (created_at desc, id desc);

create index platform_announcements_published_by_idx
  on public.platform_announcements (published_by_profile_id);

alter table public.platform_announcements enable row level security;
alter table public.platform_announcements force row level security;

revoke all on table public.platform_announcements from public, anon, authenticated;

create or replace function public.publish_platform_announcement(
  p_title text,
  p_body text,
  p_category text default 'news',
  p_audience text default 'all'
)
returns table (
  announcement_id uuid,
  recipients_count integer,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_id uuid := (select auth.uid());
  clean_title text := regexp_replace(btrim(coalesce(p_title, '')), '[[:space:]]+', ' ', 'g');
  clean_body text := btrim(coalesce(p_body, ''));
  new_id uuid;
  published_at timestamptz := now();
  delivered integer := 0;
begin
  if admin_id is null or not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if char_length(clean_title) not between 5 and 120 then
    raise exception using errcode = '22023', message = 'announcement title must contain between 5 and 120 characters';
  end if;
  if char_length(clean_body) not between 10 and 1000 then
    raise exception using errcode = '22023', message = 'announcement body must contain between 10 and 1000 characters';
  end if;
  if p_category is null or p_category not in ('news', 'update', 'maintenance') then
    raise exception using errcode = '22023', message = 'invalid announcement category';
  end if;
  if p_audience is null or p_audience not in ('all', 'customers', 'workers') then
    raise exception using errcode = '22023', message = 'invalid announcement audience';
  end if;

  insert into public.platform_announcements (
    title, body, category, audience, published_by_profile_id, recipients_count, created_at
  ) values (
    clean_title, clean_body, p_category, p_audience, admin_id, 0, published_at
  )
  returning id into new_id;

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id, created_at
  )
  select
    profile.id,
    'platform_announcement',
    clean_title,
    clean_body,
    'announcement',
    new_id,
    published_at
  from public.profiles as profile
  join auth.users as auth_user on auth_user.id = profile.id
  where profile.account_status = 'active'
    and auth_user.email_confirmed_at is not null
    and (
      p_audience = 'all'
      or (
        p_audience = 'workers'
        and exists (
          select 1
          from public.worker_profiles as worker
          where worker.profile_id = profile.id
            and worker.approval_status = 'approved'
        )
      )
      or (
        p_audience = 'customers'
        and not exists (
          select 1
          from public.worker_profiles as worker
          where worker.profile_id = profile.id
            and worker.approval_status = 'approved'
        )
      )
    );

  get diagnostics delivered = row_count;

  update public.platform_announcements as announcement
  set recipients_count = delivered
  where announcement.id = new_id;

  insert into public.audit_logs (
    actor_profile_id, action, entity_type, entity_id, metadata, created_at
  ) values (
    admin_id,
    'platform_announcement.published',
    'platform_announcement',
    new_id,
    jsonb_build_object(
      'category', p_category,
      'audience', p_audience,
      'recipients_count', delivered
    ),
    published_at
  );

  return query select new_id, delivered, published_at;
end;
$$;

create or replace function public.list_admin_platform_announcements(
  p_limit integer default 30
)
returns table (
  announcement_id uuid,
  title text,
  body text,
  category text,
  audience text,
  recipients_count integer,
  published_by_name text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception using errcode = '22023', message = 'announcement page size must be between 1 and 50';
  end if;

  return query
  select
    announcement.id,
    announcement.title,
    announcement.body,
    announcement.category,
    announcement.audience,
    announcement.recipients_count,
    concat_ws(' ', author.first_name, author.last_name),
    announcement.created_at
  from public.platform_announcements as announcement
  join public.profiles as author on author.id = announcement.published_by_profile_id
  order by announcement.created_at desc, announcement.id desc
  limit p_limit;
end;
$$;

revoke all on function public.publish_platform_announcement(text, text, text, text) from public, anon;
revoke all on function public.list_admin_platform_announcements(integer) from public, anon;
grant execute on function public.publish_platform_announcement(text, text, text, text) to authenticated;
grant execute on function public.list_admin_platform_announcements(integer) to authenticated;

comment on table public.platform_announcements is
  'MOD-11 admin-published platform announcements (news, updates, maintenance) fanned out into public.notifications.';
comment on function public.publish_platform_announcement(text, text, text, text) is
  'Admin-only broadcast of a platform announcement to active confirmed accounts in the selected audience.';
comment on function public.list_admin_platform_announcements(integer) is
  'Admin-only history of published platform announcements.';

-- Extend server-derived notification navigation to cover user reports and worker certification.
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
      when p_related_entity_type = 'user_report' and owned_report.id is not null
        then 'user_report'::text
      when p_related_entity_type = 'certification_membership' and owned_cert.id is not null
        then 'certification'::text
      else null::text
    end,
    case
      when p_related_entity_id is null then null::uuid
      when p_related_entity_type in ('service_request', 'booking', 'conversation', 'worker_profile', 'support_ticket')
        then p_related_entity_id
      when p_related_entity_type = 'review' then review_booking.booking_id
      when p_related_entity_type = 'user_report' then owned_report.id
      when p_related_entity_type = 'certification_membership' then owned_cert.id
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
    limit 1
  ) as review_booking on true
  left join lateral (
    select report.id
    from public.user_reports as report
    where p_related_entity_type = 'user_report'
      and report.id = p_related_entity_id
      and report.reporter_profile_id = p_profile_id
    limit 1
  ) as owned_report on true
  left join lateral (
    select membership.id
    from public.certification_memberships as membership
    join public.worker_profiles as worker on worker.id = membership.worker_id
    where p_related_entity_type = 'certification_membership'
      and membership.id = p_related_entity_id
      and worker.profile_id = p_profile_id
    limit 1
  ) as owned_cert on true;
$$;

-- Notify the reporter when an administrator updates a user report.
create or replace function public.transition_user_report(
  p_report_id uuid,
  p_status text,
  p_resolution_notes text default null
)
returns table (report_id uuid, report_status text, report_reviewed_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  administrator_id uuid := (select auth.uid());
  previous_status text;
  reporter_id uuid;
  normalized_notes text := nullif(regexp_replace(btrim(coalesce(p_resolution_notes, '')), '[[:space:]]+', ' ', 'g'), '');
  transition_time timestamptz := clock_timestamp();
begin
  if administrator_id is null or not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_status not in ('under_review', 'resolved', 'dismissed') then
    raise exception using errcode = '22023', message = 'invalid moderation status';
  end if;
  if p_status = 'under_review' and normalized_notes is not null then
    raise exception using errcode = '22023', message = 'under review does not accept resolution notes';
  end if;
  if p_status in ('resolved', 'dismissed')
    and (normalized_notes is null or char_length(normalized_notes) not between 10 and 1000) then
    raise exception using errcode = '22023', message = 'resolution notes must contain between 10 and 1000 characters';
  end if;

  select report.status, report.reporter_profile_id
  into previous_status, reporter_id
  from public.user_reports as report
  where report.id = p_report_id
  for update;

  if previous_status is null then
    raise exception using errcode = 'P0002', message = 'report not found';
  end if;
  if not (
    (previous_status = 'open' and p_status in ('under_review', 'resolved', 'dismissed'))
    or (previous_status = 'under_review' and p_status in ('resolved', 'dismissed'))
  ) then
    raise exception using errcode = '55000', message = 'report transition is stale or not allowed';
  end if;

  update public.user_reports as report
  set status = p_status,
      reviewed_by_profile_id = administrator_id,
      reviewed_at = transition_time,
      resolution_notes = case when p_status = 'under_review' then null else normalized_notes end
  where report.id = p_report_id;

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    reporter_id,
    'user_report_' || p_status,
    case p_status
      when 'under_review' then 'Reporte en revisión'
      when 'resolved' then 'Reporte resuelto'
      else 'Reporte cerrado'
    end,
    case p_status
      when 'under_review' then 'El equipo de administración comenzó a revisar tu reporte.'
      when 'resolved' then 'Administración resolvió tu reporte. Entra para ver el estado actualizado.'
      else 'Administración revisó y cerró tu reporte. Entra para ver el detalle.'
    end,
    'user_report',
    p_report_id
  );

  insert into public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata, created_at)
  values (
    administrator_id,
    'user_report.' || p_status,
    'user_report',
    p_report_id,
    jsonb_build_object(
      'previous_status', previous_status,
      'resulting_status', p_status,
      'server_timestamp', transition_time
    ),
    transition_time
  );

  return query select p_report_id, p_status, transition_time;
end;
$$;

-- Notify the worker when certification is approved or rejected.
create or replace function public.approve_certification_request(p_membership_id uuid)
returns table (
  membership_id uuid,
  membership_status text,
  starts_at timestamptz,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  administrator_id uuid := (select auth.uid());
  membership_row public.certification_memberships%rowtype;
  worker_owner_id uuid;
  worker_eligible boolean;
  transition_time timestamptz := now();
  expiration_time timestamptz;
begin
  if administrator_id is null or not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  select membership.* into membership_row
  from public.certification_memberships as membership
  where membership.id = p_membership_id
  for update;

  if membership_row.id is null then
    raise exception using errcode = 'P0002', message = 'certification request not found';
  end if;
  if membership_row.status <> 'pending_payment' then
    raise exception using errcode = '55000', message = 'certification request was already reviewed';
  end if;

  select
    worker.profile_id,
    (
      worker.approval_status = 'approved'
      and profile.account_status = 'active'
      and auth_user.email_confirmed_at is not null
    )
  into worker_owner_id, worker_eligible
  from public.worker_profiles as worker
  join public.profiles as profile on profile.id = worker.profile_id
  join auth.users as auth_user on auth_user.id = profile.id
  where worker.id = membership_row.worker_id;

  if not coalesce(worker_eligible, false) then
    raise exception using errcode = '55000', message = 'worker is no longer eligible for certification';
  end if;

  update public.certification_memberships as membership
  set status = 'expired'
  where membership.worker_id = membership_row.worker_id
    and membership.id <> membership_row.id
    and membership.status = 'active'
    and membership.expires_at <= transition_time;

  if exists (
    select 1 from public.certification_memberships as membership
    where membership.worker_id = membership_row.worker_id
      and membership.id <> membership_row.id
      and membership.status = 'active'
      and membership.starts_at <= transition_time
      and membership.expires_at > transition_time
  ) then
    raise exception using errcode = '23505', message = 'certification already active';
  end if;

  expiration_time := transition_time + interval '12 months';

  update public.certification_memberships as membership
  set status = 'active', starts_at = transition_time, expires_at = expiration_time
  where membership.id = membership_row.id and membership.status = 'pending_payment';

  if not found then
    raise exception using errcode = '55000', message = 'certification request transition is stale';
  end if;

  insert into public.notifications (
    profile_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    worker_owner_id,
    'certification_approved',
    'Certificación aprobada',
    'Tu certificación ya está activa por 12 meses en tu perfil público.',
    'certification_membership',
    membership_row.id
  );

  insert into public.audit_logs (
    actor_profile_id, action, entity_type, entity_id, metadata, created_at
  ) values (
    administrator_id,
    'certification.approved',
    'certification_membership',
    membership_row.id,
    jsonb_build_object(
      'worker_id', membership_row.worker_id,
      'previous_status', membership_row.status,
      'resulting_status', 'active',
      'starts_at', transition_time,
      'expires_at', expiration_time,
      'server_timestamp', transition_time
    ),
    transition_time
  );

  return query select membership_row.id, 'active'::text, transition_time, expiration_time;
end;
$$;

create or replace function public.reject_certification_request(p_membership_id uuid)
returns table (
  membership_id uuid,
  membership_status text,
  reviewed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  administrator_id uuid := (select auth.uid());
  membership_row public.certification_memberships%rowtype;
  worker_owner_id uuid;
  transition_time timestamptz := now();
begin
  if administrator_id is null or not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  select membership.* into membership_row
  from public.certification_memberships as membership
  where membership.id = p_membership_id
  for update;

  if membership_row.id is null then
    raise exception using errcode = 'P0002', message = 'certification request not found';
  end if;
  if membership_row.status <> 'pending_payment' then
    raise exception using errcode = '55000', message = 'certification request was already reviewed';
  end if;

  select worker.profile_id into worker_owner_id
  from public.worker_profiles as worker
  where worker.id = membership_row.worker_id;

  update public.certification_memberships as membership
  set status = 'cancelled'
  where membership.id = membership_row.id and membership.status = 'pending_payment';

  if not found then
    raise exception using errcode = '55000', message = 'certification request transition is stale';
  end if;

  if worker_owner_id is not null then
    insert into public.notifications (
      profile_id, type, title, body, related_entity_type, related_entity_id
    ) values (
      worker_owner_id,
      'certification_rejected',
      'Certificación no aprobada',
      'Tu solicitud de certificación fue rechazada. Revisa el detalle en la aplicación.',
      'certification_membership',
      membership_row.id
    );
  end if;

  insert into public.audit_logs (
    actor_profile_id, action, entity_type, entity_id, metadata, created_at
  ) values (
    administrator_id,
    'certification.rejected',
    'certification_membership',
    membership_row.id,
    jsonb_build_object(
      'worker_id', membership_row.worker_id,
      'previous_status', membership_row.status,
      'resulting_status', 'cancelled',
      'server_timestamp', transition_time
    ),
    transition_time
  );

  return query select membership_row.id, 'cancelled'::text, transition_time;
end;
$$;

-- Notify a user whenever their account status changes (suspended, blocked, reactivated).
create or replace function private.notify_account_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.account_status is distinct from new.account_status then
    insert into public.notifications (
      profile_id, type, title, body, related_entity_type, related_entity_id
    ) values (
      new.id,
      'account_status_changed',
      case new.account_status
        when 'active' then 'Cuenta reactivada'
        when 'suspended' then 'Cuenta suspendida'
        when 'blocked' then 'Cuenta bloqueada'
        else 'Estado de cuenta actualizado'
      end,
      case new.account_status
        when 'active' then 'Tu cuenta en Contrátame! vuelve a estar activa.'
        when 'suspended' then 'Tu cuenta fue suspendida temporalmente por administración.'
        when 'blocked' then 'Tu cuenta fue bloqueada por administración.'
        else 'Administración actualizó el estado de tu cuenta.'
      end,
      null,
      null
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_notify_account_status_change on public.profiles;
create trigger profiles_notify_account_status_change
  after update of account_status on public.profiles
  for each row
  when (old.account_status is distinct from new.account_status)
  execute function private.notify_account_status_change();
