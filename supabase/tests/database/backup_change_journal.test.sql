-- IMP-053 — Bitácora transaccional para respaldos incrementales.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(20);

select has_schema('backup', 'backup schema exists');
select has_table('backup', 'change_journal', 'transaction journal exists');
select has_function('backup', 'capture_row_change', array[]::text[], 'capture function exists');
select ok((select prosecdef from pg_proc where oid = 'backup.capture_row_change()'::regprocedure),
  'capture function is SECURITY DEFINER');
select ok(exists (
  select 1 from pg_proc procedure, unnest(procedure.proconfig) setting
  where procedure.oid = 'backup.capture_row_change()'::regprocedure and setting = 'search_path=""'
), 'capture function pins an empty search_path');

select ok(not has_schema_privilege('anon', 'backup', 'USAGE'),
  'anonymous clients cannot use backup schema');
select ok(not has_schema_privilege('authenticated', 'backup', 'USAGE'),
  'authenticated clients cannot use backup schema');
select ok(not has_schema_privilege('service_role', 'backup', 'USAGE'),
  'service role cannot use backup schema');
select ok(not has_table_privilege('anon', 'backup.change_journal', 'SELECT'),
  'anonymous clients cannot read transaction journal');
select ok(not has_table_privilege('authenticated', 'backup.change_journal', 'SELECT'),
  'authenticated clients cannot read transaction journal');
select ok(not has_table_privilege('service_role', 'backup.change_journal', 'SELECT'),
  'service role cannot read transaction journal');

select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

insert into public.service_categories (id, name, slug, icon_key, active, sort_order)
values ('b5300000-0000-4000-8000-000000000001', 'Respaldo temporal', 'respaldo-temporal', 'wrench', true, 999);
update public.service_categories set name = 'Respaldo actualizado'
where id = 'b5300000-0000-4000-8000-000000000001';
delete from public.service_categories
where id = 'b5300000-0000-4000-8000-000000000001';

select is((select count(*)::integer from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb),
  3, 'insert, update and delete are captured');
select is((select array_agg(operation order by id) from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb),
  array['INSERT', 'UPDATE', 'DELETE']::text[], 'operations preserve their order');
select is((select new_row ->> 'name' from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb
    and operation = 'INSERT'), 'Respaldo temporal', 'insert snapshot stores the new row');
select is((select old_row ->> 'name' from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb
    and operation = 'UPDATE'), 'Respaldo temporal', 'update stores the old row');
select is((select new_row ->> 'name' from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb
    and operation = 'UPDATE'), 'Respaldo actualizado', 'update stores the new row');
select is((select old_row ->> 'name' from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb
    and operation = 'DELETE'), 'Respaldo actualizado', 'delete stores the old row');
select ok((select bool_and(new_row is null) from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb
    and operation = 'DELETE'), 'delete does not store a new row');
select is((select actor_user_id from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb
  order by id limit 1), '11111111-1111-4111-8111-111111111111'::uuid,
  'journal records the authenticated actor when available');
select ok((select bool_and(transaction_id is not null and occurred_at is not null)
  from backup.change_journal
  where table_name = 'service_categories'
    and row_pk = '{"id":"b5300000-0000-4000-8000-000000000001"}'::jsonb),
  'every journal row has transaction and time metadata');

select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', '', true);
select * from finish();
rollback;
