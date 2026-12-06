-- IMP-025 — Verificación gratuita del trabajador (ADR-001).
--
-- Regla vigente: un trabajador está verificado cuando su cuenta está activa y
-- worker_profiles.approval_status = 'approved'. La verificación es gratuita,
-- no vence y la otorga la aprobación administrativa existente (MOD-03).
--
-- Esta migración es NO destructiva:
--   * no elimina tablas, funciones, índices ni filas;
--   * no modifica migraciones anteriores;
--   * conserva temporalmente el historial de public.certification_memberships;
--   * retira el acceso de clientes a las RPC heredadas de MOD-13;
--   * bloquea nuevas filas heredadas mediante un trigger de guarda;
--   * no cambia get_public_worker_profile ni search_marketplace_workers.

-- 1. Contrato público de verificación derivado de la aprobación.
create or replace function public.get_public_worker_verifications(p_worker_ids uuid[])
returns table (
  worker_id uuid,
  is_verified boolean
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
  if coalesce(array_length(p_worker_ids, 1), 0) not between 1 and 50
    or array_position(p_worker_ids, null) is not null then
    raise exception using errcode = '22023', message = 'between 1 and 50 worker ids are required';
  end if;

  return query
  select
    worker.id,
    (worker.approval_status = 'approved' and profile.account_status = 'active')
  from (select distinct unnest(p_worker_ids) as id) as requested
  join public.worker_profiles as worker on worker.id = requested.id
  join public.profiles as profile on profile.id = worker.profile_id
  where private.is_publicly_eligible_worker(worker.id)
  order by worker.id;
end;
$$;

revoke all on function public.get_public_worker_verifications(uuid[]) from public, anon;
grant execute on function public.get_public_worker_verifications(uuid[]) to authenticated;

comment on function public.get_public_worker_verifications(uuid[]) is
  'IMP-025 / ADR-001 free worker verification. Bounded (1-50) public-safe batch contract for authenticated active callers. Returns rows only for currently public workers; is_verified is derived from approval_status = approved and an active account. No price, expiration, approval history, admin identity, notes or location. Does not read certification_memberships.';

-- 2. Retiro del acceso de clientes a las RPC heredadas de certificación pagada.
--    Las funciones se conservan (sin DROP) para trazabilidad histórica.
revoke all on function public.get_my_worker_certification_state() from public, anon, authenticated;
revoke all on function public.request_worker_certification() from public, anon, authenticated;
revoke all on function public.get_public_worker_certifications(uuid[]) from public, anon, authenticated;
revoke all on function public.list_admin_certification_requests(text, timestamptz, uuid, integer) from public, anon, authenticated;
revoke all on function public.get_admin_certification_request(uuid) from public, anon, authenticated;
revoke all on function public.approve_certification_request(uuid) from public, anon, authenticated;
revoke all on function public.reject_certification_request(uuid) from public, anon, authenticated;

-- 3. Guarda: no se crean nuevas filas heredadas por ninguna vía.
--    Las filas existentes permanecen intactas y legibles por el propietario.
create or replace function private.block_legacy_certification_membership_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = '55000',
    message = 'legacy certification memberships are closed; worker verification is granted by free admin approval (ADR-001)';
end;
$$;

revoke all on function private.block_legacy_certification_membership_insert() from public, anon, authenticated;

create trigger certification_memberships_block_new_rows
  before insert on public.certification_memberships
  for each row execute function private.block_legacy_certification_membership_insert();

-- 4. Marcado explícito como legado.
comment on table public.certification_memberships is
  'LEGACY (superseded by ADR-001 / IMP-025). Historical MOD-13 paid-certification records preserved temporarily; no new rows (guard trigger) and no client RPC access. Not used for verification, which derives from free admin approval. Retirement or archival requires its own reviewed migration.';
comment on function public.get_my_worker_certification_state() is
  'LEGACY (superseded by ADR-001 / IMP-025). Client execution revoked; kept only for historical traceability.';
comment on function public.request_worker_certification() is
  'LEGACY (superseded by ADR-001 / IMP-025). Client execution revoked and new memberships blocked by trigger; certification requests can no longer be created.';
comment on function public.get_public_worker_certifications(uuid[]) is
  'LEGACY (superseded by ADR-001 / IMP-025). Replaced by public.get_public_worker_verifications(uuid[]); client execution revoked.';
comment on function public.list_admin_certification_requests(text, timestamptz, uuid, integer) is
  'LEGACY (superseded by ADR-001 / IMP-025). Admin certification queue retired; client execution revoked.';
comment on function public.get_admin_certification_request(uuid) is
  'LEGACY (superseded by ADR-001 / IMP-025). Admin certification detail retired; client execution revoked.';
comment on function public.approve_certification_request(uuid) is
  'LEGACY (superseded by ADR-001 / IMP-025). Worker approval (approve_worker_submission) is the authoritative free verification action; client execution revoked.';
comment on function public.reject_certification_request(uuid) is
  'LEGACY (superseded by ADR-001 / IMP-025). Client execution revoked.';
comment on function private.block_legacy_certification_membership_insert() is
  'IMP-025 guard that keeps public.certification_memberships closed to new rows while preserving historical data.';
