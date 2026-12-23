-- Post-APK review (2026-12-23): WhatsApp contact button on the public worker profile.
-- Additive: the MOD-05 profile allowlist (get_public_worker_profile) is unchanged and still
-- omits contact data. This separate, authenticated-only RPC returns only the worker's
-- normalized phone (profiles.phone) and only for publicly eligible workers.

create or replace function public.get_public_worker_whatsapp_contact(p_worker_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  contact_phone text;
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_worker_id is null then
    return null;
  end if;

  select nullif(btrim(profile.phone), '')
    into contact_phone
  from public.worker_profiles as worker
  join public.profiles as profile on profile.id = worker.profile_id
  join public.worker_locations as location on location.worker_id = worker.id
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

  return contact_phone;
end;
$$;

revoke all on function public.get_public_worker_whatsapp_contact(uuid)
  from public, anon;
grant execute on function public.get_public_worker_whatsapp_contact(uuid)
  to authenticated;

comment on function public.get_public_worker_whatsapp_contact(uuid) is
  'Returns only profiles.phone of a publicly eligible worker (active account, approved, located, active service) for the WhatsApp contact button. Authenticated active callers only; null when unavailable. Exposes no profile_id, email, coordinates or private location.';

