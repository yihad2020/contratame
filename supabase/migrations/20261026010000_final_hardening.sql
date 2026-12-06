-- Final hardening — least-privilege approval data contracts

drop policy if exists profiles_select_admin on public.profiles;

drop policy if exists worker_approval_requests_select_owner_or_admin
  on public.worker_approval_requests;

create policy worker_approval_requests_select_admin
on public.worker_approval_requests
for select
to authenticated
using (private.is_current_user_admin());

create or replace function public.get_my_latest_worker_rejection_reason()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  result text;
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;

  select request.rejection_reason
  into result
  from public.worker_profiles as worker
  join public.worker_approval_requests as request
    on request.worker_id = worker.id
  where worker.profile_id = caller_id
    and worker.approval_status = 'rejected'
    and request.status = 'rejected'
  order by request.submitted_at desc, request.created_at desc, request.id desc
  limit 1;

  return result;
end;
$$;

create or replace function public.get_admin_worker_identities(p_profile_ids uuid[])
returns table (
  id uuid,
  first_name text,
  last_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_current_user_admin() then
    raise exception using errcode = '42501', message = 'admin access required';
  end if;
  if coalesce(array_length(p_profile_ids, 1), 0) not between 1 and 50
     or array_position(p_profile_ids, null) is not null then
    raise exception using errcode = '22023', message = 'between 1 and 50 profile ids are required';
  end if;

  return query
  select profile.id, profile.first_name, profile.last_name
  from public.profiles as profile
  where profile.id = any (p_profile_ids)
    and exists (
      select 1
      from public.worker_profiles as worker
      join public.worker_approval_requests as request
        on request.worker_id = worker.id
      where worker.profile_id = profile.id
    )
  order by profile.id;
end;
$$;

revoke all on function public.get_my_latest_worker_rejection_reason()
  from public, anon;
revoke all on function public.get_admin_worker_identities(uuid[])
  from public, anon;
grant execute on function public.get_my_latest_worker_rejection_reason()
  to authenticated;
grant execute on function public.get_admin_worker_identities(uuid[])
  to authenticated;

comment on function public.get_my_latest_worker_rejection_reason() is
  'Final hardening: exposes only the latest rejection reason to its active confirmed worker owner.';
comment on function public.get_admin_worker_identities(uuid[]) is
  'Final hardening: bounded admin-only identity allowlist for profiles linked to worker approval history.';
