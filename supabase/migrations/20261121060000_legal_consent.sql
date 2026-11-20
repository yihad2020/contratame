-- IMP-032 Fase 7 — Aceptación versionada de Términos y Política de privacidad.
-- RF-177..RF-184, RNF-099..RNF-100.
--
-- La aceptación del registro se registra en el servidor con su propia marca de
-- tiempo a partir de los metadatos del alta (no hay sesión hasta confirmar el
-- correo). Solo se registran versiones conocidas; nunca se bloquea el alta
-- (los clientes antiguos sin aceptación quedan sin registro y deberán aceptar
-- desde la app con accept_current_legal_documents).

create table public.legal_document_versions (
  document text not null check (document in ('terms', 'privacy')),
  version text not null check (char_length(version) between 3 and 40 and version ~ '^[0-9A-Za-z._-]+$'),
  effective_date date,
  is_draft boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (document, version)
);

comment on table public.legal_document_versions is
  'IMP-032: versiones publicadas de Términos (terms) y Política de privacidad (privacy). La versión vigente es la más reciente por documento.';

insert into public.legal_document_versions (document, version, effective_date, is_draft)
values
  ('terms', '2026-11-21-borrador', null, true),
  ('privacy', '2026-11-21-borrador', null, true);

create table public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users (id) on delete cascade,
  document text not null,
  version text not null,
  source text not null check (source in ('sign_up', 'in_app')),
  accepted_at timestamptz not null default now(),
  foreign key (document, version) references public.legal_document_versions (document, version),
  unique (profile_id, document, version)
);

create index legal_acceptances_profile_idx on public.legal_acceptances (profile_id, document, accepted_at desc);

alter table public.legal_document_versions enable row level security;
alter table public.legal_acceptances enable row level security;
revoke all on table public.legal_document_versions from public, anon, authenticated;
revoke all on table public.legal_acceptances from public, anon, authenticated;

comment on table public.legal_acceptances is
  'IMP-032: aceptación inmutable por usuario, documento y versión. Sin acceso directo; solo RPC.';

-- Inmutabilidad: las aceptaciones no se editan.
create or replace function private.prevent_legal_acceptance_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'legal acceptances are immutable';
end;
$$;

create trigger legal_acceptances_immutable
  before update on public.legal_acceptances
  for each row execute function private.prevent_legal_acceptance_update();

create or replace function private.current_legal_version(p_document text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select version.version
  from public.legal_document_versions as version
  where version.document = p_document
  order by version.created_at desc, version.version desc
  limit 1;
$$;

revoke all on function private.current_legal_version(text) from public, anon, authenticated;

-- Registro desde los metadatos del alta: {"legal_acceptance": {"terms_version": "...", "privacy_version": "..."}}
create or replace function private.record_sign_up_legal_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  acceptance jsonb := coalesce(new.raw_user_meta_data -> 'legal_acceptance', '{}'::jsonb);
begin
  if jsonb_typeof(acceptance) <> 'object' then
    return new;
  end if;
  insert into public.legal_acceptances (profile_id, document, version, source)
  select new.id, candidate.document, candidate.version, 'sign_up'
  from (values ('terms', acceptance ->> 'terms_version'), ('privacy', acceptance ->> 'privacy_version')) as candidate (document, version)
  where candidate.version is not null
    and exists (
      select 1 from public.legal_document_versions as known
      where known.document = candidate.document and known.version = candidate.version
    )
  on conflict (profile_id, document, version) do nothing;
  return new;
end;
$$;

revoke all on function private.record_sign_up_legal_acceptance() from public, anon, authenticated;

create trigger on_auth_user_created_legal_acceptance
  after insert on auth.users
  for each row execute function private.record_sign_up_legal_acceptance();

create or replace function private.legal_status_json(p_profile_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_object_agg(document.name, jsonb_build_object(
    'current_version', private.current_legal_version(document.name),
    'accepted_version', (
      select acceptance.version from public.legal_acceptances as acceptance
      where acceptance.profile_id = p_profile_id and acceptance.document = document.name
      order by acceptance.accepted_at desc limit 1
    ),
    'accepted', exists (
      select 1 from public.legal_acceptances as acceptance
      where acceptance.profile_id = p_profile_id
        and acceptance.document = document.name
        and acceptance.version = private.current_legal_version(document.name)
    )
  ))
  from (values ('terms'), ('privacy')) as document (name);
$$;

revoke all on function private.legal_status_json(uuid) from public, anon, authenticated;

create or replace function public.get_my_legal_acceptance_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  return private.legal_status_json((select auth.uid()));
end;
$$;

create or replace function public.accept_current_legal_documents(p_terms_version text, p_privacy_version text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null or not private.is_current_user_active() then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;
  if p_terms_version is distinct from private.current_legal_version('terms')
    or p_privacy_version is distinct from private.current_legal_version('privacy') then
    raise exception using errcode = '22023', message = 'legal document version is not current';
  end if;
  insert into public.legal_acceptances (profile_id, document, version, source)
  values (caller_id, 'terms', p_terms_version, 'in_app'), (caller_id, 'privacy', p_privacy_version, 'in_app')
  on conflict (profile_id, document, version) do nothing;
  return private.legal_status_json(caller_id);
end;
$$;

revoke all on function public.get_my_legal_acceptance_status() from public, anon;
revoke all on function public.accept_current_legal_documents(text, text) from public, anon;
grant execute on function public.get_my_legal_acceptance_status() to authenticated;
grant execute on function public.accept_current_legal_documents(text, text) to authenticated;

comment on function public.accept_current_legal_documents(text, text) is
  'IMP-032: registra la aceptación de las versiones vigentes; idempotente; rechaza versiones no vigentes (22023).';
