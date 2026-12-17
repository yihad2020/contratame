-- IMP-057 / RF-192: recipient-only bulk read transition for the in-app inbox.

create or replace function public.mark_all_my_notifications_read()
returns table (
  notifications_marked bigint,
  marked_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  affected bigint;
  operation_time timestamptz := now();
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;

  update public.notifications as notification
  set read_at = operation_time
  where notification.profile_id = caller_id
    and notification.read_at is null;

  get diagnostics affected = row_count;
  return query select affected, operation_time;
end;
$$;

revoke all on function public.mark_all_my_notifications_read() from public, anon;
grant execute on function public.mark_all_my_notifications_read() to authenticated;

comment on function public.mark_all_my_notifications_read() is
  'MOD-11 idempotently marks every unread notification of the active confirmed caller using one server timestamp; returns only the affected count and timestamp.';
