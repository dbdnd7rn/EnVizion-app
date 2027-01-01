-- "I'm here" on a planned shift now starts My shift, and the note left when a
-- planned shift ends can be taken over by the next caregiver.
--
-- Before this, a caregiver shift session could only begin by accepting another
-- caregiver's handoff, so a checked-in caregiver saw "You are not on shift" and
-- someone caring alone could never start one.

alter table public.caregiver_shift_sessions
  alter column source_handoff_id drop not null,
  alter column source_acknowledgement_id drop not null,
  add column if not exists source_attendance_id uuid
    references public.care_shift_attendance(id) on delete cascade;

alter table public.caregiver_shift_sessions
  drop constraint if exists caregiver_shift_session_source;
alter table public.caregiver_shift_sessions
  add constraint caregiver_shift_session_source check (
    source_attendance_id is not null
    or (source_handoff_id is not null and source_acknowledgement_id is not null)
  );

create unique index if not exists caregiver_shift_sessions_source_attendance_key
  on public.caregiver_shift_sessions (source_attendance_id)
  where source_attendance_id is not null;

-- 1. Checking in starts the session, unless the caregiver already took over.
create or replace function private.start_caregiver_shift_session_from_checkin()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.attendance_status <> 'active' then
    return new;
  end if;

  if not exists (
    select 1
    from public.caregiver_shift_sessions s
    where s.care_recipient_id = new.care_recipient_id
      and s.caregiver_id = new.caregiver_id
      and s.ended_at is null
  ) then
    insert into public.caregiver_shift_sessions (
      care_recipient_id,
      caregiver_id,
      source_attendance_id,
      started_at
    )
    values (
      new.care_recipient_id,
      new.caregiver_id,
      new.id,
      new.checked_in_at
    );
  end if;

  return new;
end;
$function$;

drop trigger if exists start_caregiver_shift_session_from_checkin
  on public.care_shift_attendance;
create trigger start_caregiver_shift_session_from_checkin
  after insert on public.care_shift_attendance
  for each row
  execute function private.start_caregiver_shift_session_from_checkin();

-- 2. A caregiver who checked in first can still accept the last caregiver's
--    note. It is attached to the running session instead of being refused.
create or replace function private.start_caregiver_shift_session_from_ack()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  current_session public.caregiver_shift_sessions;
begin
  if new.accepted_by is null then
    raise exception 'A caregiver account is required to start a shift';
  end if;

  select s.*
  into current_session
  from public.caregiver_shift_sessions s
  where s.care_recipient_id = new.care_recipient_id
    and s.caregiver_id = new.accepted_by
    and s.ended_at is null
  for update;

  if current_session.id is not null then
    if current_session.source_handoff_id is not null then
      raise exception 'End your current caregiver shift before accepting another handoff';
    end if;

    update public.caregiver_shift_sessions
    set
      source_handoff_id = new.handoff_id,
      source_acknowledgement_id = new.id,
      updated_at = now()
    where id = current_session.id;

    return new;
  end if;

  insert into public.caregiver_shift_sessions (
    care_recipient_id,
    caregiver_id,
    source_handoff_id,
    source_acknowledgement_id,
    started_at
  )
  values (
    new.care_recipient_id,
    new.accepted_by,
    new.handoff_id,
    new.id,
    new.accepted_at
  );

  return new;
end;
$function$;

create or replace function private.validate_caregiver_shift_session_closeout()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if old.ended_at is not null then
    raise exception 'Completed caregiver shifts are immutable';
  end if;

  if new.care_recipient_id is distinct from old.care_recipient_id
    or new.caregiver_id is distinct from old.caregiver_id
    or new.source_attendance_id is distinct from old.source_attendance_id
    or new.started_at is distinct from old.started_at
    or new.created_at is distinct from old.created_at then
    raise exception 'Caregiver shift identity fields are immutable';
  end if;

  if new.source_handoff_id is distinct from old.source_handoff_id
    or new.source_acknowledgement_id is distinct from old.source_acknowledgement_id then
    -- The only allowed change: a checked-in caregiver accepts a handoff once.
    if old.source_handoff_id is not null
      or old.source_acknowledgement_id is not null
      or new.ended_at is not null
      or new.outgoing_handoff_id is not null
      or not exists (
        select 1
        from public.care_shift_handoff_acknowledgements a
        where a.id = new.source_acknowledgement_id
          and a.handoff_id = new.source_handoff_id
          and a.care_recipient_id = old.care_recipient_id
          and a.accepted_by = old.caregiver_id
      ) then
      raise exception 'Caregiver shift identity fields are immutable';
    end if;

    new.updated_at := now();
    return new;
  end if;

  if new.outgoing_handoff_id is null then
    raise exception 'Ending a caregiver shift requires an outgoing handoff';
  end if;

  if not exists (
    select 1
    from public.care_shift_handoffs h
    where h.id = new.outgoing_handoff_id
      and h.care_recipient_id = old.care_recipient_id
      and h.created_by = old.caregiver_id
      and (
        h.requires_acknowledgement = true
        or exists (
          -- A planned shift with nobody else to take over still leaves a note.
          select 1
          from public.care_shift_attendance a
          where a.automatic_handoff_id = h.id
            and a.caregiver_id = old.caregiver_id
        )
      )
  ) then
    raise exception 'Outgoing handoff must belong to this caregiver and care profile';
  end if;

  new.ended_at := now();
  new.updated_at := now();
  return new;
end;
$function$;

-- 3. Ending from My shift also checks the caregiver out of the planned shift.
create or replace function private.check_out_when_shift_session_ends()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if old.ended_at is null and new.ended_at is not null then
    update public.care_shift_attendance a
    set
      attendance_status = 'completed',
      checked_out_at = new.ended_at,
      check_out_note = coalesce(a.check_out_note, left(new.end_note, 2000))
    where a.care_recipient_id = new.care_recipient_id
      and a.caregiver_id = new.caregiver_id
      and a.attendance_status = 'active'
      and a.checked_out_at is null;
  end if;

  return new;
end;
$function$;

drop trigger if exists check_out_when_shift_session_ends
  on public.caregiver_shift_sessions;
create trigger check_out_when_shift_session_ends
  after update of ended_at on public.caregiver_shift_sessions
  for each row
  execute function private.check_out_when_shift_session_ends();

-- 4. Ending from the schedule leaves a note the next caregiver can accept, and
--    ends My shift with it.
create or replace function private.complete_shift_and_create_handoff()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  scheduled record;
  next_caregiver uuid;
  handoff_id uuid;
  needs_takeover boolean;
  open_snapshot jsonb := '[]'::jsonb;
  completed_snapshot jsonb := '[]'::jsonb;
  medication_snapshot jsonb := '[]'::jsonb;
  communication_snapshot jsonb := '[]'::jsonb;
  follow_up_snapshot jsonb := '[]'::jsonb;
  appointment_snapshot jsonb;
begin
  if old.attendance_status <> 'active'
     or new.attendance_status <> 'completed'
     or new.checked_out_at is null then
    return new;
  end if;

  select s.*
  into scheduled
  from public.care_shifts s
  where s.id = new.shift_id;

  update public.care_shifts
  set
    status = 'completed',
    completed_at = new.checked_out_at,
    updated_at = now()
  where id = new.shift_id
    and status = 'scheduled';

  -- Ended from My shift in this same save: that note is already written.
  select s.outgoing_handoff_id
  into handoff_id
  from public.caregiver_shift_sessions s
  where s.care_recipient_id = new.care_recipient_id
    and s.caregiver_id = new.caregiver_id
    and s.ended_at = new.checked_out_at
    and s.outgoing_handoff_id is not null
  limit 1;

  if handoff_id is not null then
    update public.care_shift_attendance
    set automatic_handoff_id = handoff_id
    where id = new.id;
    return new;
  end if;

  select s.caregiver_id
  into next_caregiver
  from public.care_shifts s
  where s.care_recipient_id = new.care_recipient_id
    and s.id <> new.shift_id
    and s.status = 'scheduled'
    and s.ends_at >= new.checked_out_at
    and s.starts_at >= scheduled.starts_at
  order by s.starts_at
  limit 1;

  -- Nobody has to confirm when the same person is next or cares alone.
  if next_caregiver is not null then
    needs_takeover := next_caregiver is distinct from new.caregiver_id;
  else
    needs_takeover := exists (
      select 1
      from public.care_recipients r
      where r.id = new.care_recipient_id
        and r.owner_id is distinct from new.caregiver_id
        and r.owner_id is not null
      union all
      select 1
      from public.care_recipient_members m
      where m.care_recipient_id = new.care_recipient_id
        and m.status = 'active'
        and m.role in ('owner', 'caregiver')
        and m.user_id is distinct from new.caregiver_id
      union all
      select 1
      from public.care_recipients r
      join public.care_group_members g on g.care_group_id = r.care_group_id
      where r.id = new.care_recipient_id
        and g.status = 'active'
        and g.role in ('primary_advocate', 'co_caregiver')
        and g.user_id is distinct from new.caregiver_id
    );
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'dueAt', t.due_at,
        'category', t.category,
        'priority', t.priority,
        'recurrence', t.recurrence,
        'assignedTo', t.assigned_to,
        'assigneeName',
          case when t.assigned_to is null then 'Shared care team' else 'Assigned caregiver' end
      )
      order by t.due_at
    ),
    '[]'::jsonb
  )
  into open_snapshot
  from public.care_tasks t
  where t.care_recipient_id = new.care_recipient_id
    and t.status = 'open';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'taskId', c.task_id,
        'title', t.title,
        'completedAt', c.completed_at,
        'completedBy', c.completed_by,
        'completedByName', 'Caregiver',
        'note', c.note
      )
      order by c.completed_at
    ),
    '[]'::jsonb
  )
  into completed_snapshot
  from public.care_task_completions c
  join public.care_tasks t on t.id = c.task_id
  where c.care_recipient_id = new.care_recipient_id
    and c.completed_at >= least(scheduled.starts_at, new.checked_in_at)
    and c.completed_at <= new.checked_out_at;

  -- The next caregiver is asked to accept this note, so it must carry the same
  -- medicine, call and visit records as a note written from My shift.
  select coalesce(jsonb_agg(x.item order by x.recorded_at desc), '[]'::jsonb)
  into medication_snapshot
  from (
    select
      r.recorded_at,
      jsonb_build_object(
        'id', r.id,
        'medicationName', m.name,
        'instructions', coalesce(m.instructions, ''),
        'recordedAt', r.recorded_at,
        'correctedAt', r.corrected_at
      ) as item
    from public.medication_records r
    join public.medications m on m.id = r.medication_id
    where r.care_recipient_id = new.care_recipient_id
      and (r.recorded_at >= new.checked_in_at or r.corrected_at >= new.checked_in_at)
    order by r.recorded_at desc
    limit 30
  ) x;

  select coalesce(jsonb_agg(x.item order by x.occurred_at desc), '[]'::jsonb)
  into communication_snapshot
  from (
    select
      c.occurred_at,
      jsonb_build_object(
        'id', c.id,
        'summary', c.summary,
        'occurredAt', c.occurred_at,
        'personSpokenTo', coalesce(c.person_spoken_to, ''),
        'organizationName', coalesce(c.organization_name, ''),
        'outcome', coalesce(c.outcome, ''),
        'notes', coalesce(c.notes, ''),
        'followUpNeeded', c.follow_up_needed,
        'followUpAt', c.follow_up_at,
        'priority', c.priority
      ) as item
    from public.care_communications c
    where c.care_recipient_id = new.care_recipient_id
      and c.occurred_at >= new.checked_in_at
    order by c.occurred_at desc
    limit 20
  ) x;

  select coalesce(jsonb_agg(x.item order by x.follow_up_at), '[]'::jsonb)
  into follow_up_snapshot
  from (
    select
      c.follow_up_at,
      jsonb_build_object(
        'id', c.id,
        'summary', c.summary,
        'followUpAt', c.follow_up_at,
        'personSpokenTo', coalesce(c.person_spoken_to, ''),
        'organizationName', coalesce(c.organization_name, ''),
        'priority', c.priority
      ) as item
    from public.care_communications c
    where c.care_recipient_id = new.care_recipient_id
      and c.follow_up_needed
      and c.follow_up_at >= new.checked_out_at - interval '24 hours'
    order by c.follow_up_at
    limit 12
  ) x;

  select jsonb_build_object(
    'id', a.id,
    'title', a.title,
    'startsAt', a.starts_at,
    'location', coalesce(a.location, ''),
    'notes', coalesce(a.notes, '')
  )
  into appointment_snapshot
  from public.appointments a
  where a.care_recipient_id = new.care_recipient_id
    and a.starts_at >= new.checked_out_at
  order by a.starts_at
  limit 1;

  insert into public.care_shift_handoffs (
    care_recipient_id,
    created_by,
    handoff_to,
    shift_label,
    note,
    open_task_snapshot,
    completed_task_snapshot,
    requires_acknowledgement,
    briefing_window_start,
    medication_activity_snapshot,
    communication_snapshot,
    follow_up_snapshot,
    next_appointment_snapshot
  )
  values (
    new.care_recipient_id,
    new.caregiver_id,
    next_caregiver,
    left(coalesce(scheduled.label, 'Caregiver shift') || ' · automatic handoff', 120),
    coalesce(
      nullif(btrim(new.check_out_note), ''),
      'Shift ended. Review current open responsibilities before taking over care.'
    ),
    open_snapshot,
    completed_snapshot,
    needs_takeover,
    new.checked_in_at,
    medication_snapshot,
    communication_snapshot,
    follow_up_snapshot,
    appointment_snapshot
  )
  returning id into handoff_id;

  update public.care_shift_attendance
  set automatic_handoff_id = handoff_id
  where id = new.id;

  -- Back-to-back shifts: stay on shift while another planned shift is running.
  if not exists (
    select 1
    from public.care_shift_attendance a
    where a.care_recipient_id = new.care_recipient_id
      and a.caregiver_id = new.caregiver_id
      and a.id <> new.id
      and a.attendance_status = 'active'
      and a.checked_out_at is null
  ) then
    update public.caregiver_shift_sessions
    set
      ended_at = new.checked_out_at,
      end_note = nullif(btrim(new.check_out_note), ''),
      outgoing_handoff_id = handoff_id
    where care_recipient_id = new.care_recipient_id
      and caregiver_id = new.caregiver_id
      and ended_at is null;
  end if;

  return new;
end;
$function$;

revoke all on function private.start_caregiver_shift_session_from_checkin() from public, anon, authenticated;
revoke all on function private.check_out_when_shift_session_ends() from public, anon, authenticated;
