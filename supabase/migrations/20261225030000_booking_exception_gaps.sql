-- IMP-073 / MOD-17 — correcciones de excepciones de contratación.
--
-- Migración aditiva: reemplaza dos funciones con la misma firma. No edita
-- migraciones anteriores ni modifica filas.
--   1. get_my_booking_operations agrega reported_by_me a cada caso, para que la
--      app distinga el caso propio del que abrió la contraparte. No expone
--      identificadores de perfil.
--   2. transition_booking_case permite confirmar una inasistencia aunque el
--      trabajo se haya cancelado después del reporte. En ese caso conserva
--      quién canceló, cuándo y por qué, y registra solo la decisión del caso.

create or replace function public.get_my_booking_operations(p_booking_id uuid)
returns table (can_cancel boolean, can_reschedule boolean, can_report_no_show boolean, can_dispute boolean, cancelled_at timestamptz, cancellation_reason text, pending_proposal jsonb, my_cases jsonb, schedule_history jsonb)
language plpgsql stable security definer set search_path = ''
as $$
declare caller_id uuid := (select auth.uid()); b public.bookings%rowtype; worker_owner uuid;
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  select * into b from public.bookings where id=p_booking_id;
  select profile_id into worker_owner from public.worker_profiles where id=b.worker_id;
  if b.id is null or caller_id not in (b.customer_profile_id,worker_owner) then return; end if;
  return query select b.status='scheduled',b.status='scheduled',b.status='scheduled' and statement_timestamp()>=b.scheduled_at+interval '30 minutes',b.status in ('in_progress','completion_pending','completed','cancelled'),b.cancelled_at,b.cancellation_reason,
    (select jsonb_build_object('id',p.id,'proposed_by_me',p.proposed_by_profile_id=caller_id,'proposed_scheduled_at',p.proposed_scheduled_at,'created_at',p.created_at) from public.booking_reschedule_proposals p where p.booking_id=b.id and p.status='pending'),
    coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'type',c.case_type,'category',c.dispute_category,'status',c.status,'created_at',c.created_at,'reported_by_me',c.reporter_profile_id=caller_id) order by c.created_at desc) from public.booking_cases c where c.booking_id=b.id and (c.reporter_profile_id=caller_id or c.reported_profile_id=caller_id)),'[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('previous_scheduled_at',h.previous_scheduled_at,'new_scheduled_at',h.new_scheduled_at,'created_at',h.created_at) order by h.created_at desc) from public.booking_schedule_history h where h.booking_id=b.id),'[]'::jsonb);
end; $$;

create or replace function public.transition_booking_case(p_case_id uuid,p_status text,p_resolution_notes text default null)
returns table(case_id uuid,case_status text,reviewed_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare admin_id uuid:=(select auth.uid()); c public.booking_cases%rowtype; b public.bookings%rowtype; notes text:=nullif(regexp_replace(btrim(coalesce(p_resolution_notes,'')),'[[:space:]]+',' ','g'),''); at_time timestamptz:=clock_timestamp();
begin
  if admin_id is null or not private.is_current_user_admin() then raise exception using errcode='42501',message='administrator access required'; end if;
  if p_status not in ('under_review','resolved','dismissed') or (p_status in ('resolved','dismissed') and (notes is null or char_length(notes) not between 10 and 1000)) or (p_status='under_review' and notes is not null) then raise exception using errcode='22023',message='invalid case decision'; end if;
  select * into c from public.booking_cases where id=p_case_id for update;
  if c.id is null or not ((c.status='open' and p_status in ('under_review','resolved','dismissed')) or (c.status='under_review' and p_status in ('resolved','dismissed'))) then raise exception using errcode='55000',message='case transition is stale or not allowed'; end if;
  if c.case_type='no_show' and p_status='resolved' then
    select * into b from public.bookings where id=c.booking_id for update;
    -- Un trabajo iniciado o terminado contradice la inasistencia. Uno cancelado no:
    -- cancelar después del reporte no puede bloquear la decisión administrativa.
    if b.id is null or b.status not in ('scheduled','cancelled') then raise exception using errcode='55000',message='booking changed before no-show decision'; end if;
    if b.status='scheduled' then
      update public.bookings set status='cancelled',cancelled_at=at_time,cancelled_by_profile_id=admin_id,cancellation_reason='Inasistencia confirmada por administración' where id=b.id and status='scheduled';
      update public.booking_reschedule_proposals set status='withdrawn',responded_at=at_time where booking_id=b.id and status='pending';
      insert into public.booking_status_history(booking_id,previous_status,new_status,changed_by_profile_id,note) values(b.id,'scheduled','cancelled',admin_id,'Inasistencia confirmada por administración');
    end if;
  end if;
  update public.booking_cases set status=p_status,reviewed_by_profile_id=admin_id,reviewed_at=at_time,resolution_notes=case when p_status='under_review' then null else notes end where id=p_case_id;
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(c.reporter_profile_id,'booking_case_'||p_status,'Caso actualizado','Administración actualizó el caso asociado al trabajo.','booking',c.booking_id),(c.reported_profile_id,'booking_case_'||p_status,'Caso actualizado','Administración actualizó el caso asociado al trabajo.','booking',c.booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata,created_at) values(admin_id,'booking_case.'||p_status,'booking_case',p_case_id,jsonb_build_object('previous_status',c.status,'case_type',c.case_type,'booking_id',c.booking_id),at_time);
  return query select p_case_id,p_status,at_time;
end; $$;


revoke all on function public.get_my_booking_operations(uuid), public.transition_booking_case(uuid,text,text) from public,anon;
grant execute on function public.get_my_booking_operations(uuid), public.transition_booking_case(uuid,text,text) to authenticated;
