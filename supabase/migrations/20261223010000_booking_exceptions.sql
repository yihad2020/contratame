-- MOD-17 / RF-207..RF-218 — booking exceptions and moderation.

create table public.booking_reschedule_proposals (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  proposed_by_profile_id uuid not null references public.profiles (id),
  proposed_scheduled_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  responded_by_profile_id uuid references public.profiles (id),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'pending' and responded_by_profile_id is null and responded_at is null)
    or (status = 'withdrawn' and responded_by_profile_id is null and responded_at is not null)
    or (status in ('accepted', 'rejected') and responded_by_profile_id is not null and responded_at is not null))
);

create unique index booking_reschedule_one_pending_uidx
  on public.booking_reschedule_proposals (booking_id) where status = 'pending';
create index booking_reschedule_booking_created_idx
  on public.booking_reschedule_proposals (booking_id, created_at desc);

create table public.booking_schedule_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  proposal_id uuid not null unique references public.booking_reschedule_proposals (id),
  previous_scheduled_at timestamptz not null,
  new_scheduled_at timestamptz not null,
  changed_by_profile_id uuid not null references public.profiles (id),
  accepted_by_profile_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index booking_schedule_history_booking_idx
  on public.booking_schedule_history (booking_id, created_at desc);

create table public.booking_cases (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  case_type text not null check (case_type in ('no_show', 'dispute')),
  reporter_profile_id uuid not null references public.profiles (id),
  reported_profile_id uuid not null references public.profiles (id),
  dispute_category text check (dispute_category is null or dispute_category in ('service_quality', 'agreement', 'communication', 'safety', 'other')),
  description text,
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved', 'dismissed')),
  reviewed_by_profile_id uuid references public.profiles (id),
  reviewed_at timestamptz,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reporter_profile_id <> reported_profile_id),
  check ((case_type = 'no_show' and dispute_category is null and description is null)
    or (case_type = 'dispute' and dispute_category is not null and char_length(description) between 20 and 2000)),
  check ((status = 'open' and reviewed_by_profile_id is null and reviewed_at is null and resolution_notes is null)
    or (status = 'under_review' and reviewed_by_profile_id is not null and reviewed_at is not null and resolution_notes is null)
    or (status in ('resolved', 'dismissed') and reviewed_by_profile_id is not null and reviewed_at is not null
      and char_length(resolution_notes) between 10 and 1000))
);

create unique index booking_cases_no_show_reporter_uidx
  on public.booking_cases (booking_id, reporter_profile_id) where case_type = 'no_show';
create unique index booking_cases_open_dispute_reporter_uidx
  on public.booking_cases (booking_id, reporter_profile_id)
  where case_type = 'dispute' and status in ('open', 'under_review');
create index booking_cases_admin_queue_idx on public.booking_cases (status, case_type, created_at desc);

create trigger booking_reschedule_set_updated_at before update on public.booking_reschedule_proposals
  for each row execute function private.set_updated_at();
create trigger booking_cases_set_updated_at before update on public.booking_cases
  for each row execute function private.set_updated_at();

-- IMP-053 transactional backup coverage for every new business table.
create trigger backup_journal_booking_reschedule_proposals after insert or update or delete on public.booking_reschedule_proposals
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_booking_schedule_history after insert or update or delete on public.booking_schedule_history
  for each row execute function backup.capture_row_change('id');
create trigger backup_journal_booking_cases after insert or update or delete on public.booking_cases
  for each row execute function backup.capture_row_change('id');

alter table public.booking_reschedule_proposals enable row level security;
alter table public.booking_reschedule_proposals force row level security;
alter table public.booking_schedule_history enable row level security;
alter table public.booking_schedule_history force row level security;
alter table public.booking_cases enable row level security;
alter table public.booking_cases force row level security;
revoke all on public.booking_reschedule_proposals, public.booking_schedule_history, public.booking_cases from anon, authenticated;

create or replace function public.cancel_booking(p_booking_id uuid, p_reason text)
returns table (booking_id uuid, booking_status text, cancelled_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid()); b public.bookings%rowtype; worker_owner uuid;
  reason_text text := nullif(regexp_replace(btrim(coalesce(p_reason, '')), '[[:space:]]+', ' ', 'g'), '');
  at_time timestamptz := clock_timestamp(); recipient uuid;
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  if reason_text is null or char_length(reason_text) not between 10 and 500 then raise exception using errcode='22023', message='cancellation reason must contain between 10 and 500 characters'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  select profile_id into worker_owner from public.worker_profiles where id=b.worker_id;
  if b.id is null or caller_id not in (b.customer_profile_id, worker_owner) then raise exception using errcode='42501', message='booking participation required'; end if;
  if b.status <> 'scheduled' then raise exception using errcode='55000', message='booking is not cancellable'; end if;
  recipient := case when caller_id=b.customer_profile_id then worker_owner else b.customer_profile_id end;
  update public.bookings set status='cancelled', cancelled_at=at_time, cancelled_by_profile_id=caller_id, cancellation_reason=reason_text where id=p_booking_id and status='scheduled';
  if not found then raise exception using errcode='55000', message='booking transition is stale'; end if;
  update public.booking_reschedule_proposals as proposal set status='withdrawn', responded_at=at_time where proposal.booking_id=p_booking_id and proposal.status='pending';
  insert into public.booking_status_history(booking_id,previous_status,new_status,changed_by_profile_id,note) values(p_booking_id,'scheduled','cancelled',caller_id,reason_text);
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(recipient,'booking_cancelled','Contratación cancelada','La contraparte canceló el trabajo programado.','booking',p_booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata,created_at) values(caller_id,'booking.cancelled','booking',p_booking_id,jsonb_build_object('reason',reason_text),at_time);
  return query select p_booking_id,'cancelled'::text,at_time;
end; $$;

create or replace function public.propose_booking_reschedule(p_booking_id uuid, p_scheduled_at timestamptz)
returns table (proposal_id uuid, proposal_status text)
language plpgsql security definer set search_path = ''
as $$
declare caller_id uuid := (select auth.uid()); b public.bookings%rowtype; worker_owner uuid; recipient uuid; new_id uuid;
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  if p_scheduled_at is null or p_scheduled_at <= clock_timestamp() then raise exception using errcode='22023', message='reschedule date must be in the future'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  select profile_id into worker_owner from public.worker_profiles where id=b.worker_id;
  if b.id is null or caller_id not in (b.customer_profile_id,worker_owner) then raise exception using errcode='42501', message='booking participation required'; end if;
  if b.status <> 'scheduled' then raise exception using errcode='55000', message='booking is not reschedulable'; end if;
  recipient := case when caller_id=b.customer_profile_id then worker_owner else b.customer_profile_id end;
  insert into public.booking_reschedule_proposals(booking_id,proposed_by_profile_id,proposed_scheduled_at) values(p_booking_id,caller_id,p_scheduled_at) returning id into new_id;
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(recipient,'booking_reschedule_proposed','Nueva fecha propuesta','La contraparte propuso una nueva fecha para el trabajo.','booking',p_booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata) values(caller_id,'booking.reschedule_proposed','booking',p_booking_id,jsonb_build_object('proposal_id',new_id,'scheduled_at',p_scheduled_at));
  return query select new_id,'pending'::text;
end; $$;

create or replace function public.respond_booking_reschedule(p_booking_id uuid, p_decision text)
returns table (proposal_id uuid, proposal_status text, scheduled_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare caller_id uuid := (select auth.uid()); b public.bookings%rowtype; worker_owner uuid; p public.booking_reschedule_proposals%rowtype; at_time timestamptz:=clock_timestamp(); previous_time timestamptz;
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  if p_decision not in ('accepted','rejected') then raise exception using errcode='22023', message='invalid reschedule decision'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  select profile_id into worker_owner from public.worker_profiles where id=b.worker_id;
  if b.id is null or caller_id not in (b.customer_profile_id,worker_owner) then raise exception using errcode='42501', message='booking participation required'; end if;
  if b.status <> 'scheduled' then raise exception using errcode='55000', message='booking is not reschedulable'; end if;
  select * into p from public.booking_reschedule_proposals where booking_id=p_booking_id and status='pending' for update;
  if p.id is null then raise exception using errcode='P0002', message='pending reschedule proposal not found'; end if;
  if p.proposed_by_profile_id=caller_id then raise exception using errcode='42501', message='counterpart response required'; end if;
  if p_decision='accepted' and p.proposed_scheduled_at<=at_time then raise exception using errcode='55000', message='reschedule proposal is no longer in the future'; end if;
  update public.booking_reschedule_proposals set status=p_decision,responded_by_profile_id=caller_id,responded_at=at_time where id=p.id and status='pending';
  previous_time:=b.scheduled_at;
  if p_decision='accepted' then
    update public.bookings set scheduled_at=p.proposed_scheduled_at where id=p_booking_id and status='scheduled';
    insert into public.booking_schedule_history(booking_id,proposal_id,previous_scheduled_at,new_scheduled_at,changed_by_profile_id,accepted_by_profile_id) values(p_booking_id,p.id,previous_time,p.proposed_scheduled_at,p.proposed_by_profile_id,caller_id);
  end if;
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(p.proposed_by_profile_id,'booking_reschedule_'||p_decision,case when p_decision='accepted' then 'Nueva fecha aceptada' else 'Nueva fecha rechazada' end,case when p_decision='accepted' then 'La contraparte aceptó la reprogramación.' else 'La contraparte rechazó la reprogramación.' end,'booking',p_booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata) values(caller_id,'booking.reschedule_'||p_decision,'booking',p_booking_id,jsonb_build_object('proposal_id',p.id));
  return query select p.id,p_decision,case when p_decision='accepted' then p.proposed_scheduled_at else previous_time end;
end; $$;

create or replace function public.withdraw_booking_reschedule(p_booking_id uuid)
returns table (proposal_id uuid, proposal_status text)
language plpgsql security definer set search_path = ''
as $$
declare caller_id uuid := (select auth.uid()); p public.booking_reschedule_proposals%rowtype; worker_owner uuid; customer_id uuid; recipient uuid; at_time timestamptz:=clock_timestamp();
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  select * into p from public.booking_reschedule_proposals where booking_id=p_booking_id and status='pending' for update;
  if p.id is null or p.proposed_by_profile_id<>caller_id then raise exception using errcode='42501', message='pending proposal ownership required'; end if;
  select b.customer_profile_id,w.profile_id into customer_id,worker_owner from public.bookings b join public.worker_profiles w on w.id=b.worker_id where b.id=p_booking_id;
  recipient:=case when caller_id=customer_id then worker_owner else customer_id end;
  update public.booking_reschedule_proposals set status='withdrawn',responded_at=at_time where id=p.id and status='pending';
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(recipient,'booking_reschedule_withdrawn','Propuesta retirada','La contraparte retiró la propuesta de nueva fecha.','booking',p_booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata) values(caller_id,'booking.reschedule_withdrawn','booking',p_booking_id,jsonb_build_object('proposal_id',p.id));
  return query select p.id,'withdrawn'::text;
end; $$;

create or replace function public.report_booking_no_show(p_booking_id uuid)
returns table (case_id uuid, case_status text)
language plpgsql security definer set search_path = ''
as $$
declare caller_id uuid := (select auth.uid()); b public.bookings%rowtype; worker_owner uuid; target uuid; new_id uuid;
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  select profile_id into worker_owner from public.worker_profiles where id=b.worker_id;
  if b.id is null or caller_id not in (b.customer_profile_id,worker_owner) then raise exception using errcode='42501', message='booking participation required'; end if;
  if b.status<>'scheduled' or clock_timestamp()<b.scheduled_at+interval '30 minutes' then raise exception using errcode='55000', message='no-show cannot be reported yet'; end if;
  target:=case when caller_id=b.customer_profile_id then worker_owner else b.customer_profile_id end;
  insert into public.booking_cases(booking_id,case_type,reporter_profile_id,reported_profile_id) values(p_booking_id,'no_show',caller_id,target) returning id into new_id;
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(target,'booking_no_show_reported','Inasistencia reportada','La contraparte reportó una posible inasistencia. El caso será revisado.','booking',p_booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata) values(caller_id,'booking.no_show_reported','booking_case',new_id,jsonb_build_object('booking_id',p_booking_id));
  return query select new_id,'open'::text;
end; $$;

create or replace function public.create_booking_dispute(p_booking_id uuid,p_category text,p_description text)
returns table (case_id uuid, case_status text)
language plpgsql security definer set search_path = ''
as $$
declare caller_id uuid := (select auth.uid()); b public.bookings%rowtype; worker_owner uuid; target uuid; new_id uuid; description_text text:=nullif(regexp_replace(btrim(coalesce(p_description,'')),'[[:space:]]+',' ','g'),'');
begin
  if caller_id is null or not private.is_current_user_active() then raise exception using errcode='42501', message='active confirmed account required'; end if;
  if p_category not in ('service_quality','agreement','communication','safety','other') or description_text is null or char_length(description_text) not between 20 and 2000 then raise exception using errcode='22023', message='invalid dispute content'; end if;
  select * into b from public.bookings where id=p_booking_id;
  select profile_id into worker_owner from public.worker_profiles where id=b.worker_id;
  if b.id is null or caller_id not in (b.customer_profile_id,worker_owner) then raise exception using errcode='42501', message='booking participation required'; end if;
  if b.status not in ('in_progress','completion_pending','completed','cancelled') then raise exception using errcode='55000', message='booking does not accept disputes'; end if;
  target:=case when caller_id=b.customer_profile_id then worker_owner else b.customer_profile_id end;
  insert into public.booking_cases(booking_id,case_type,reporter_profile_id,reported_profile_id,dispute_category,description) values(p_booking_id,'dispute',caller_id,target,p_category,description_text) returning id into new_id;
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(target,'booking_dispute_opened','Disputa registrada','La contraparte abrió una disputa vinculada al trabajo.','booking',p_booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata) values(caller_id,'booking.dispute_opened','booking_case',new_id,jsonb_build_object('booking_id',p_booking_id,'category',p_category));
  return query select new_id,'open'::text;
end; $$;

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
    coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'type',c.case_type,'category',c.dispute_category,'status',c.status,'created_at',c.created_at) order by c.created_at desc) from public.booking_cases c where c.booking_id=b.id and (c.reporter_profile_id=caller_id or c.reported_profile_id=caller_id)),'[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('previous_scheduled_at',h.previous_scheduled_at,'new_scheduled_at',h.new_scheduled_at,'created_at',h.created_at) order by h.created_at desc) from public.booking_schedule_history h where h.booking_id=b.id),'[]'::jsonb);
end; $$;

create or replace function public.list_admin_booking_cases(p_case_type text default null,p_status text default null,p_before_created_at timestamptz default null,p_before_case_id uuid default null,p_limit integer default 30)
returns table(case_id uuid,booking_id uuid,case_type text,case_status text,dispute_category text,description text,reporter_display_name text,reported_display_name text,service_title text,booking_status text,created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$ begin
  if not private.is_current_user_admin() then raise exception using errcode='42501',message='administrator access required'; end if;
  if p_case_type is not null and p_case_type not in ('no_show','dispute') then raise exception using errcode='22023',message='invalid case type'; end if;
  if p_status is not null and p_status not in ('open','under_review','resolved','dismissed') then raise exception using errcode='22023',message='invalid case status'; end if;
  if (p_before_created_at is null)<>(p_before_case_id is null) or p_limit not between 1 and 50 then raise exception using errcode='22023',message='invalid pagination'; end if;
  return query select c.id,c.booking_id,c.case_type,c.status,c.dispute_category,c.description,concat_ws(' ',r.first_name,r.last_name),concat_ws(' ',t.first_name,t.last_name),b.service_title_snapshot,b.status,c.created_at from public.booking_cases c join public.profiles r on r.id=c.reporter_profile_id join public.profiles t on t.id=c.reported_profile_id join public.bookings b on b.id=c.booking_id where (p_case_type is null or c.case_type=p_case_type) and (p_status is null or c.status=p_status) and (p_before_created_at is null or (c.created_at,c.id)<(p_before_created_at,p_before_case_id)) order by c.created_at desc,c.id desc limit p_limit;
end; $$;

create or replace function public.get_admin_booking_case(p_case_id uuid)
returns table(case_id uuid,booking_id uuid,case_type text,case_status text,dispute_category text,description text,reporter_display_name text,reported_display_name text,service_title text,booking_status text,scheduled_at timestamptz,reviewed_at timestamptz,resolution_notes text,created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$ begin
  if not private.is_current_user_admin() then raise exception using errcode='42501',message='administrator access required'; end if;
  return query select c.id,c.booking_id,c.case_type,c.status,c.dispute_category,c.description,concat_ws(' ',r.first_name,r.last_name),concat_ws(' ',t.first_name,t.last_name),b.service_title_snapshot,b.status,b.scheduled_at,c.reviewed_at,c.resolution_notes,c.created_at from public.booking_cases c join public.profiles r on r.id=c.reporter_profile_id join public.profiles t on t.id=c.reported_profile_id join public.bookings b on b.id=c.booking_id where c.id=p_case_id;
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
    if b.status<>'scheduled' then raise exception using errcode='55000',message='booking changed before no-show decision'; end if;
    update public.bookings set status='cancelled',cancelled_at=at_time,cancelled_by_profile_id=admin_id,cancellation_reason='Inasistencia confirmada por administración' where id=b.id and status='scheduled';
    update public.booking_reschedule_proposals set status='withdrawn',responded_at=at_time where booking_id=b.id and status='pending';
    insert into public.booking_status_history(booking_id,previous_status,new_status,changed_by_profile_id,note) values(b.id,'scheduled','cancelled',admin_id,'Inasistencia confirmada por administración');
  end if;
  update public.booking_cases set status=p_status,reviewed_by_profile_id=admin_id,reviewed_at=at_time,resolution_notes=case when p_status='under_review' then null else notes end where id=p_case_id;
  insert into public.notifications(profile_id,type,title,body,related_entity_type,related_entity_id) values(c.reporter_profile_id,'booking_case_'||p_status,'Caso actualizado','Administración actualizó el caso asociado al trabajo.','booking',c.booking_id),(c.reported_profile_id,'booking_case_'||p_status,'Caso actualizado','Administración actualizó el caso asociado al trabajo.','booking',c.booking_id);
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata,created_at) values(admin_id,'booking_case.'||p_status,'booking_case',p_case_id,jsonb_build_object('previous_status',c.status,'case_type',c.case_type,'booking_id',c.booking_id),at_time);
  return query select p_case_id,p_status,at_time;
end; $$;

revoke all on function public.cancel_booking(uuid,text), public.propose_booking_reschedule(uuid,timestamptz), public.respond_booking_reschedule(uuid,text), public.withdraw_booking_reschedule(uuid), public.report_booking_no_show(uuid), public.create_booking_dispute(uuid,text,text), public.get_my_booking_operations(uuid), public.list_admin_booking_cases(text,text,timestamptz,uuid,integer), public.get_admin_booking_case(uuid), public.transition_booking_case(uuid,text,text) from public,anon;
grant execute on function public.cancel_booking(uuid,text), public.propose_booking_reschedule(uuid,timestamptz), public.respond_booking_reschedule(uuid,text), public.withdraw_booking_reschedule(uuid), public.report_booking_no_show(uuid), public.create_booking_dispute(uuid,text,text), public.get_my_booking_operations(uuid) to authenticated;
grant execute on function public.list_admin_booking_cases(text,text,timestamptz,uuid,integer), public.get_admin_booking_case(uuid), public.transition_booking_case(uuid,text,text) to authenticated;

