-- IMP-053 — Plan de respaldo para Supabase Free.
--
-- Esta bitácora registra cada cambio de fila de las tablas de negocio. Es un
-- respaldo transaccional lógico para exportaciones incrementales; no reemplaza
-- WAL/PITR ni los respaldos administrados de los planes de pago de Supabase.

create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated, service_role;

create table backup.change_journal (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  transaction_id bigint not null default txid_current(),
  schema_name text not null,
  table_name text not null,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  row_pk jsonb not null,
  old_row jsonb,
  new_row jsonb,
  actor_user_id uuid,
  request_role text,
  constraint change_journal_snapshot_check check (
    (operation = 'INSERT' and old_row is null and new_row is not null)
    or (operation = 'UPDATE' and old_row is not null and new_row is not null)
    or (operation = 'DELETE' and old_row is not null and new_row is null)
  )
);

create index change_journal_occurred_idx
  on backup.change_journal (occurred_at, id);
create index change_journal_table_occurred_idx
  on backup.change_journal (schema_name, table_name, occurred_at, id);
create index change_journal_transaction_idx
  on backup.change_journal (transaction_id, id);

revoke all on table backup.change_journal from public, anon, authenticated, service_role;
revoke all on sequence backup.change_journal_id_seq from public, anon, authenticated, service_role;

comment on schema backup is
  'IMP-053: objetos internos para respaldo lógico; el esquema no se expone por Data API.';
comment on table backup.change_journal is
  'Registro append-only de cambios de negocio para incrementales. No equivale a WAL/PITR.';

create or replace function backup.capture_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  source_row jsonb;
  primary_key jsonb := '{}'::jsonb;
  key_name text;
  caller_id uuid;
begin
  if current_setting('contratame.backup_replay', true) = 'on' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  source_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;

  foreach key_name in array tg_argv loop
    primary_key := primary_key || jsonb_build_object(key_name, source_row -> key_name);
  end loop;

  if primary_key = '{}'::jsonb
     or exists (select 1 from jsonb_each(primary_key) as item where item.value = 'null'::jsonb) then
    raise exception using
      errcode = '23502',
      message = format('backup journal primary key is incomplete for %I.%I', tg_table_schema, tg_table_name);
  end if;

  begin
    caller_id := auth.uid();
  exception when others then
    caller_id := null;
  end;

  insert into backup.change_journal (
    schema_name,
    table_name,
    operation,
    row_pk,
    old_row,
    new_row,
    actor_user_id,
    request_role
  ) values (
    tg_table_schema,
    tg_table_name,
    tg_op,
    primary_key,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    caller_id,
    nullif(current_setting('request.jwt.claim.role', true), '')
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function backup.capture_row_change() from public, anon, authenticated, service_role;

-- Las claves se declaran explícitamente para que cada evento sea identificable
-- y reproducible. Se cubren todas las tablas de negocio existentes al 2026-12-05.
create trigger backup_journal_profiles after insert or update or delete on public.profiles
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_user_roles after insert or update or delete on public.user_roles
  for each row execute function backup.capture_row_change('profile_id', 'role');
create trigger backup_journal_worker_profiles after insert or update or delete on public.worker_profiles
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_worker_locations after insert or update or delete on public.worker_locations
  for each row execute function backup.capture_row_change('worker_id');
create trigger backup_journal_service_categories after insert or update or delete on public.service_categories
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_worker_services after insert or update or delete on public.worker_services
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_worker_availability after insert or update or delete on public.worker_availability
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_worker_portfolio_items after insert or update or delete on public.worker_portfolio_items
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_worker_approval_requests after insert or update or delete on public.worker_approval_requests
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_audit_logs after insert or update or delete on public.audit_logs
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_service_requests after insert or update or delete on public.service_requests
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_service_request_locations after insert or update or delete on public.service_request_locations
  for each row execute function backup.capture_row_change('service_request_id');
create trigger backup_journal_conversations after insert or update or delete on public.conversations
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_notifications after insert or update or delete on public.notifications
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_quotes after insert or update or delete on public.quotes
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_bookings after insert or update or delete on public.bookings
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_booking_status_history after insert or update or delete on public.booking_status_history
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_reviews after insert or update or delete on public.reviews
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_messages after insert or update or delete on public.messages
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_favorites after insert or update or delete on public.favorites
  for each row execute function backup.capture_row_change('profile_id', 'worker_id');
create trigger backup_journal_user_reports after insert or update or delete on public.user_reports
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_certification_memberships after insert or update or delete on public.certification_memberships
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_support_tickets after insert or update or delete on public.support_tickets
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_support_ticket_messages after insert or update or delete on public.support_ticket_messages
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_legal_document_versions after insert or update or delete on public.legal_document_versions
  for each row execute function backup.capture_row_change('document', 'version');
create trigger backup_journal_legal_acceptances after insert or update or delete on public.legal_acceptances
  for each row execute function backup.capture_row_change('id');
