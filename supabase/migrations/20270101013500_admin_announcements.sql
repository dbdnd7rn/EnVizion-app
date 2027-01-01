-- An administrator can send one message to everyone with an account. It lands in
-- each person's notifications, and the push dispatcher sends it to their phones.
create table public.announcements (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 500),
  sent_by uuid references auth.users(id) on delete set null,
  recipient_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index announcements_sent_by_idx on public.announcements(sent_by);
alter table public.announcements enable row level security;
revoke all on public.announcements from public, anon, authenticated;
grant select on public.announcements to authenticated;
-- Reading the list asks whether the reader is an administrator. The function only
-- answers for the person asking.
grant execute on function private.is_active_admin() to authenticated;
create policy announcements_admin_select on public.announcements
  for select to authenticated using ((select private.is_active_admin()));

-- The admin page already records finishing or leaving the pilot and resolved app
-- problems, but this list refused them, so those actions stopped with an error.
alter table public.pilot_admin_audit drop constraint pilot_admin_audit_action_check;
alter table public.pilot_admin_audit add constraint pilot_admin_audit_action_check check (action in (
  'bootstrap_admin', 'participant_invite', 'participant_status_change', 'participant_cohort_change',
  'participant_completed', 'participant_withdrawn', 'diagnostic_resolved',
  'document_create', 'document_update', 'document_publish', 'document_retire',
  'launch_wave_create', 'launch_wave_update', 'launch_signoff', 'announcement_sent'
));

-- p_request_id comes from the page, so pressing Send twice still sends once.
create function private.send_announcement(p_request_id uuid, p_title text, p_body text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_sender uuid := (select auth.uid());
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_count integer;
begin
  if v_sender is null or not private.is_active_admin()
     or public.service_session_is_active(v_sender, nullif((select auth.jwt()) ->> 'session_id', '')::uuid) is not true then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'Something went wrong. Open the page again.' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 80 then
    raise exception 'The title needs 1 to 80 characters.' using errcode = '22023';
  end if;
  if char_length(v_body) not between 1 and 500 then
    raise exception 'The message needs 1 to 500 characters.' using errcode = '22023';
  end if;

  insert into public.announcements (id, title, body, sent_by)
  values (p_request_id, v_title, v_body, v_sender)
  on conflict (id) do nothing;
  if not found then
    select a.recipient_count into v_count from public.announcements a where a.id = p_request_id;
    return v_count;
  end if;

  insert into public.notifications (user_id, audience, kind, title, body, entity_type, entity_id)
  select u.id,
    case when exists (select 1 from public.staff_members s where s.user_id = u.id and s.active)
      then 'staff' else 'caregiver' end,
    'announcement', v_title, v_body, 'announcement', p_request_id
  from auth.users u
  where u.deleted_at is null and (u.banned_until is null or u.banned_until <= now());
  get diagnostics v_count = row_count;

  update public.announcements set recipient_count = v_count where id = p_request_id;
  insert into public.pilot_admin_audit (actor_user_id, action, details)
  values (v_sender, 'announcement_sent', jsonb_build_object('title', v_title, 'sent_to', v_count));
  return v_count;
end;
$$;
create function public.send_announcement(p_request_id uuid, p_title text, p_body text)
returns integer language sql security invoker set search_path = '' as $$
  select private.send_announcement(p_request_id, p_title, p_body);
$$;
revoke all on function private.send_announcement(uuid, text, text) from public, anon;
revoke all on function public.send_announcement(uuid, text, text) from public, anon;
grant execute on function private.send_announcement(uuid, text, text) to authenticated;
grant execute on function public.send_announcement(uuid, text, text) to authenticated;
