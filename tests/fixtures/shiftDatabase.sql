-- Isolated PostgreSQL test schema: synthetic identities only, no network or live data.
-- Copied from the live structure as it was before check-in started My shift.
create schema auth;
create schema private;
create role anon;
create role authenticated;
create role service_role;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth,private,public to authenticated;
set check_function_bodies=off;
create table public.appointments (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, user_id uuid, title text not null, starts_at timestamp with time zone, location text, notes text, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, appointment_date date, appointment_time time without time zone, shared_with_family boolean default false not null);
create table public.care_audit_events (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, actor_user_id uuid, action text not null, entity_type text not null, entity_id uuid, summary text, created_at timestamp with time zone default now() not null);
create table public.care_communications (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, created_by uuid, contact_id uuid, communication_type text not null, occurred_at timestamp with time zone default now() not null, person_spoken_to text, organization_name text, summary text not null, outcome text, follow_up_needed boolean default false not null, follow_up_at timestamp with time zone, notes text, priority text default 'routine'::text not null, tag text, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_group_members (membership_id uuid default gen_random_uuid() not null, care_group_id uuid not null, user_id uuid not null, role text default 'co_caregiver'::text not null, relationship_to_patient text, status text default 'active'::text not null, invited_by uuid, joined_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_plan_items (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, created_by uuid, title text not null, category text default 'other'::text not null, details text, local_time time without time zone, timezone text default 'UTC'::text not null, days_of_week smallint[] default ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint, (7)::smallint] not null, priority text default 'routine'::text not null, assigned_to uuid, active boolean default true not null, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_recipient_members (care_recipient_id uuid not null, user_id uuid not null, role text not null, status text default 'invited'::text not null, invited_by uuid, invited_email text, invited_name text, invited_at timestamp with time zone, accepted_at timestamp with time zone, revoked_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, invite_expires_at timestamp with time zone, last_reminded_at timestamp with time zone, invite_email_requested_at timestamp with time zone, auto_reminded_at timestamp with time zone, owner_attention_notified_at timestamp with time zone, expired_notified_at timestamp with time zone);
create table public.care_recipients (id uuid default gen_random_uuid() not null, owner_id uuid not null, display_name text not null, relationship text, emergency_contact_name text, emergency_contact_phone text, notes text, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, care_group_id uuid not null);
create table public.care_shift_attendance (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, shift_id uuid not null, caregiver_id uuid not null, checked_in_at timestamp with time zone default now() not null, checked_out_at timestamp with time zone, check_in_note text, check_out_note text, attendance_status text default 'active'::text not null, late_minutes integer default 0 not null, automatic_handoff_id uuid, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_shift_handoff_acknowledgements (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, handoff_id uuid not null, accepted_by uuid, note text, accepted_at timestamp with time zone default now() not null, created_at timestamp with time zone default now() not null, concern_flagged boolean default false not null, concern_text text, reviewed_urgent_items boolean default true not null);
create table public.care_shift_handoffs (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, created_by uuid, handoff_to uuid, shift_label text default 'Caregiver handoff'::text not null, note text, open_task_snapshot jsonb default '[]'::jsonb not null, completed_task_snapshot jsonb default '[]'::jsonb not null, created_at timestamp with time zone default now() not null, briefing_version integer default 1 not null, briefing_window_start timestamp with time zone, medication_activity_snapshot jsonb default '[]'::jsonb not null, communication_snapshot jsonb default '[]'::jsonb not null, coordination_snapshot jsonb default '[]'::jsonb not null, next_appointment_snapshot jsonb, follow_up_snapshot jsonb default '[]'::jsonb not null, requires_acknowledgement boolean default false not null, care_plan_snapshot jsonb default '[]'::jsonb not null, transition_snapshot jsonb, medication_reconciliation_snapshot jsonb);
create table public.care_shifts (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, caregiver_id uuid not null, created_by uuid, label text default 'Caregiver shift'::text not null, starts_at timestamp with time zone not null, ends_at timestamp with time zone not null, status text default 'scheduled'::text not null, note text, completed_at timestamp with time zone, cancelled_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_task_completions (id uuid default gen_random_uuid() not null, task_id uuid not null, care_recipient_id uuid not null, completed_by uuid, completed_at timestamp with time zone default now() not null, note text, created_at timestamp with time zone default now() not null);
create table public.care_tasks (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, created_by uuid, assigned_to uuid, category text default 'general'::text not null, title text not null, details text, due_at timestamp with time zone not null, timezone text default 'UTC'::text not null, recurrence text default 'none'::text not null, priority text default 'routine'::text not null, status text default 'open'::text not null, medication_id uuid, appointment_id uuid, contact_id uuid, communication_id uuid, last_completed_at timestamp with time zone, completed_at timestamp with time zone, cancelled_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_transition_followups (id uuid default gen_random_uuid() not null, plan_id uuid not null, care_recipient_id uuid not null, created_by uuid, title text not null, due_at timestamp with time zone, provider text, details text, status text default 'open'::text not null, completed_by uuid, completed_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.care_transition_plans (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, created_by uuid, hospital_name text, discharge_date date, discharge_summary text, primary_diagnosis text, medication_changes text, follow_up_plan text, equipment_plan text, transport_plan text, warning_signs text, after_hours_contact text, status text default 'active'::text not null, completed_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.caregiver_shift_session_notes (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, session_id uuid not null, created_by uuid, body text not null, created_at timestamp with time zone default now() not null);
create table public.caregiver_shift_sessions (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, caregiver_id uuid, source_handoff_id uuid not null, source_acknowledgement_id uuid not null, started_at timestamp with time zone not null, ended_at timestamp with time zone, end_note text, outgoing_handoff_id uuid, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.medication_reconciliations (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, created_by uuid, medication_count integer default 0 not null, note text, snapshot jsonb default '[]'::jsonb not null, created_at timestamp with time zone default now() not null);
create table public.medication_records (id uuid default gen_random_uuid() not null, medication_id uuid not null, care_recipient_id uuid not null, user_id uuid, status text not null, recorded_at timestamp with time zone default now() not null, corrected_at timestamp with time zone, note text);
create table public.medications (id uuid default gen_random_uuid() not null, care_recipient_id uuid not null, user_id uuid, name text not null, instructions text, time_label text, active boolean default true not null, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, dose text, route text, purpose text, prescriber text, pharmacy text, is_prn boolean default false not null, refill_due_on date, last_reconciled_at timestamp with time zone, reconciliation_note text, discontinued_at timestamp with time zone);
create table public.notifications (id uuid default gen_random_uuid() not null, user_id uuid not null, audience text not null, kind text not null, title text not null, body text not null, entity_type text, entity_id uuid, read_at timestamp with time zone, created_at timestamp with time zone default now() not null);
alter table public.appointments add constraint appointments_pkey PRIMARY KEY (id);
alter table public.care_audit_events add constraint care_audit_events_pkey PRIMARY KEY (id);
alter table public.care_communications add constraint care_communications_pkey PRIMARY KEY (id);
alter table public.care_group_members add constraint care_group_members_care_group_id_user_id_key UNIQUE (care_group_id, user_id);
alter table public.care_group_members add constraint care_group_members_pkey PRIMARY KEY (membership_id);
alter table public.care_plan_items add constraint care_plan_items_pkey PRIMARY KEY (id);
alter table public.care_recipient_members add constraint care_recipient_members_pkey PRIMARY KEY (care_recipient_id, user_id);
alter table public.care_recipients add constraint care_recipients_pkey PRIMARY KEY (id);
alter table public.care_shift_attendance add constraint care_shift_attendance_pkey PRIMARY KEY (id);
alter table public.care_shift_attendance add constraint care_shift_attendance_shift_id_key UNIQUE (shift_id);
alter table public.care_shift_handoff_acknowledgements add constraint care_shift_handoff_acknowledgements_handoff_id_key UNIQUE (handoff_id);
alter table public.care_shift_handoff_acknowledgements add constraint care_shift_handoff_acknowledgements_pkey PRIMARY KEY (id);
alter table public.care_shift_handoffs add constraint care_shift_handoffs_pkey PRIMARY KEY (id);
alter table public.care_shifts add constraint care_shifts_pkey PRIMARY KEY (id);
alter table public.care_task_completions add constraint care_task_completions_pkey PRIMARY KEY (id);
alter table public.care_tasks add constraint care_tasks_pkey PRIMARY KEY (id);
alter table public.care_transition_followups add constraint care_transition_followups_pkey PRIMARY KEY (id);
alter table public.care_transition_plans add constraint care_transition_plans_id_care_recipient_id_key UNIQUE (id, care_recipient_id);
alter table public.care_transition_plans add constraint care_transition_plans_pkey PRIMARY KEY (id);
alter table public.caregiver_shift_session_notes add constraint caregiver_shift_session_notes_pkey PRIMARY KEY (id);
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_pkey PRIMARY KEY (id);
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_source_acknowledgement_id_key UNIQUE (source_acknowledgement_id);
alter table public.medication_reconciliations add constraint medication_reconciliations_pkey PRIMARY KEY (id);
alter table public.medication_records add constraint medication_records_pkey PRIMARY KEY (id);
alter table public.medications add constraint medications_pkey PRIMARY KEY (id);
alter table public.notifications add constraint notifications_pkey PRIMARY KEY (id);
alter table public.care_communications add constraint care_communications_communication_type_check CHECK ((communication_type = ANY (ARRAY['phone_call'::text, 'email'::text, 'message_portal'::text, 'in_person'::text, 'insurance'::text, 'pharmacy'::text, 'hospital'::text, 'home_health'::text, 'other'::text])));
alter table public.care_communications add constraint care_communications_priority_check CHECK ((priority = ANY (ARRAY['routine'::text, 'important'::text, 'follow_up'::text])));
alter table public.care_communications add constraint care_communications_summary_check CHECK (((char_length(btrim(summary)) >= 1) AND (char_length(btrim(summary)) <= 3000)));
alter table public.care_group_members add constraint care_group_members_role_check CHECK ((role = ANY (ARRAY['primary_advocate'::text, 'co_caregiver'::text, 'read_only'::text])));
alter table public.care_group_members add constraint care_group_members_status_check CHECK ((status = ANY (ARRAY['invited'::text, 'active'::text, 'revoked'::text])));
alter table public.care_plan_items add constraint care_plan_items_category_check CHECK ((category = ANY (ARRAY['medication'::text, 'meal'::text, 'mobility'::text, 'hygiene'::text, 'monitoring'::text, 'appointment'::text, 'comfort'::text, 'other'::text])));
alter table public.care_plan_items add constraint care_plan_items_days_of_week_check CHECK (((cardinality(days_of_week) > 0) AND (days_of_week <@ ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint, (7)::smallint])));
alter table public.care_plan_items add constraint care_plan_items_priority_check CHECK ((priority = ANY (ARRAY['routine'::text, 'important'::text])));
alter table public.care_recipient_members add constraint care_recipient_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'caregiver'::text, 'patient'::text, 'viewer'::text])));
alter table public.care_recipient_members add constraint care_recipient_members_status_check CHECK ((status = ANY (ARRAY['invited'::text, 'active'::text, 'declined'::text, 'revoked'::text])));
alter table public.care_shift_attendance add constraint care_shift_attendance_attendance_status_check CHECK ((attendance_status = ANY (ARRAY['active'::text, 'completed'::text])));
alter table public.care_shift_attendance add constraint care_shift_attendance_check CHECK (((checked_out_at IS NULL) OR (checked_out_at >= checked_in_at)));
alter table public.care_shift_attendance add constraint care_shift_attendance_check_in_note_check CHECK (((check_in_note IS NULL) OR (char_length(check_in_note) <= 1000)));
alter table public.care_shift_attendance add constraint care_shift_attendance_check_out_note_check CHECK (((check_out_note IS NULL) OR (char_length(check_out_note) <= 2000)));
alter table public.care_shift_attendance add constraint care_shift_attendance_late_minutes_check CHECK ((late_minutes >= 0));
alter table public.care_shift_handoff_acknowledgements add constraint care_shift_handoff_ack_note_length CHECK (((note IS NULL) OR (char_length(note) <= 2000)));
alter table public.care_shift_handoffs add constraint care_shift_handoffs_briefing_version_check CHECK (((briefing_version >= 1) AND (briefing_version <= 20)));
alter table public.care_shift_handoffs add constraint care_shift_handoffs_completed_task_snapshot_check CHECK ((jsonb_typeof(completed_task_snapshot) = 'array'::text));
alter table public.care_shift_handoffs add constraint care_shift_handoffs_note_check CHECK (((note IS NULL) OR (char_length(note) <= 4000)));
alter table public.care_shift_handoffs add constraint care_shift_handoffs_open_task_snapshot_check CHECK ((jsonb_typeof(open_task_snapshot) = 'array'::text));
alter table public.care_shift_handoffs add constraint care_shift_handoffs_shift_label_check CHECK (((char_length(btrim(shift_label)) >= 1) AND (char_length(btrim(shift_label)) <= 120)));
alter table public.care_shifts add constraint care_shifts_check CHECK ((ends_at > starts_at));
alter table public.care_shifts add constraint care_shifts_check1 CHECK ((ends_at <= (starts_at + '36:00:00'::interval)));
alter table public.care_shifts add constraint care_shifts_label_check CHECK (((char_length(btrim(label)) >= 1) AND (char_length(btrim(label)) <= 120)));
alter table public.care_shifts add constraint care_shifts_note_check CHECK (((note IS NULL) OR (char_length(note) <= 2000)));
alter table public.care_shifts add constraint care_shifts_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'completed'::text, 'cancelled'::text])));
alter table public.care_tasks add constraint care_tasks_category_check CHECK ((category = ANY (ARRAY['general'::text, 'daily_care'::text, 'medication'::text, 'appointment'::text, 'provider'::text, 'communication_follow_up'::text, 'transition'::text, 'insurance'::text])));
alter table public.care_tasks add constraint care_tasks_priority_check CHECK ((priority = ANY (ARRAY['routine'::text, 'important'::text, 'high'::text])));
alter table public.care_tasks add constraint care_tasks_recurrence_check CHECK ((recurrence = ANY (ARRAY['none'::text, 'daily'::text, 'weekly'::text, 'monthly'::text])));
alter table public.care_tasks add constraint care_tasks_status_check CHECK ((status = ANY (ARRAY['open'::text, 'completed'::text, 'cancelled'::text])));
alter table public.care_tasks add constraint care_tasks_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 180)));
alter table public.care_transition_followups add constraint care_transition_followups_status_check CHECK ((status = ANY (ARRAY['open'::text, 'completed'::text, 'cancelled'::text])));
alter table public.care_transition_plans add constraint care_transition_plans_status_check CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'archived'::text])));
alter table public.caregiver_shift_session_notes add constraint caregiver_shift_session_note_length CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 2000)));
alter table public.caregiver_shift_sessions add constraint caregiver_shift_session_end_note_length CHECK (((end_note IS NULL) OR (char_length(end_note) <= 4000)));
alter table public.caregiver_shift_sessions add constraint caregiver_shift_session_time_order CHECK (((ended_at IS NULL) OR (ended_at >= started_at)));
alter table public.medication_reconciliations add constraint medication_reconciliations_medication_count_check CHECK ((medication_count >= 0));
alter table public.medication_records add constraint medication_records_status_check CHECK ((status = ANY (ARRAY['taken'::text, 'skipped'::text, 'corrected'::text])));
alter table public.notifications add constraint notifications_audience_check CHECK ((audience = ANY (ARRAY['caregiver'::text, 'staff'::text])));
alter table public.appointments add constraint appointments_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.appointments add constraint appointments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_audit_events add constraint care_audit_events_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_audit_events add constraint care_audit_events_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_communications add constraint care_communications_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_communications add constraint care_communications_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_group_members add constraint care_group_members_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_group_members add constraint care_group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.care_plan_items add constraint care_plan_items_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_plan_items add constraint care_plan_items_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_plan_items add constraint care_plan_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_recipient_members add constraint care_recipient_members_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_recipient_members add constraint care_recipient_members_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_recipient_members add constraint care_recipient_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.care_recipients add constraint care_recipients_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.care_shift_attendance add constraint care_shift_attendance_automatic_handoff_id_fkey FOREIGN KEY (automatic_handoff_id) REFERENCES care_shift_handoffs(id) ON DELETE SET NULL;
alter table public.care_shift_attendance add constraint care_shift_attendance_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_shift_attendance add constraint care_shift_attendance_caregiver_id_fkey FOREIGN KEY (caregiver_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.care_shift_attendance add constraint care_shift_attendance_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES care_shifts(id) ON DELETE CASCADE;
alter table public.care_shift_handoff_acknowledgements add constraint care_shift_handoff_acknowledgements_accepted_by_fkey FOREIGN KEY (accepted_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_shift_handoff_acknowledgements add constraint care_shift_handoff_acknowledgements_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_shift_handoff_acknowledgements add constraint care_shift_handoff_acknowledgements_handoff_id_fkey FOREIGN KEY (handoff_id) REFERENCES care_shift_handoffs(id) ON DELETE CASCADE;
alter table public.care_shift_handoffs add constraint care_shift_handoffs_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_shift_handoffs add constraint care_shift_handoffs_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_shift_handoffs add constraint care_shift_handoffs_handoff_to_fkey FOREIGN KEY (handoff_to) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_shifts add constraint care_shifts_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_shifts add constraint care_shifts_caregiver_id_fkey FOREIGN KEY (caregiver_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.care_shifts add constraint care_shifts_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_task_completions add constraint care_task_completions_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_task_completions add constraint care_task_completions_completed_by_fkey FOREIGN KEY (completed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_task_completions add constraint care_task_completions_task_id_fkey FOREIGN KEY (task_id) REFERENCES care_tasks(id) ON DELETE CASCADE;
alter table public.care_tasks add constraint care_tasks_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL;
alter table public.care_tasks add constraint care_tasks_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_tasks add constraint care_tasks_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_tasks add constraint care_tasks_communication_id_fkey FOREIGN KEY (communication_id) REFERENCES care_communications(id) ON DELETE SET NULL;
alter table public.care_tasks add constraint care_tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_tasks add constraint care_tasks_medication_id_fkey FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE SET NULL;
alter table public.care_transition_followups add constraint care_transition_followups_completed_by_fkey FOREIGN KEY (completed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_transition_followups add constraint care_transition_followups_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.care_transition_followups add constraint care_transition_followups_plan_recipient_fk FOREIGN KEY (plan_id, care_recipient_id) REFERENCES care_transition_plans(id, care_recipient_id) ON DELETE CASCADE;
alter table public.care_transition_plans add constraint care_transition_plans_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.care_transition_plans add constraint care_transition_plans_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.caregiver_shift_session_notes add constraint caregiver_shift_session_notes_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.caregiver_shift_session_notes add constraint caregiver_shift_session_notes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.caregiver_shift_session_notes add constraint caregiver_shift_session_notes_session_id_fkey FOREIGN KEY (session_id) REFERENCES caregiver_shift_sessions(id) ON DELETE CASCADE;
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_caregiver_id_fkey FOREIGN KEY (caregiver_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_outgoing_handoff_id_fkey FOREIGN KEY (outgoing_handoff_id) REFERENCES care_shift_handoffs(id) ON DELETE SET NULL;
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_source_acknowledgement_id_fkey FOREIGN KEY (source_acknowledgement_id) REFERENCES care_shift_handoff_acknowledgements(id) ON DELETE CASCADE;
alter table public.caregiver_shift_sessions add constraint caregiver_shift_sessions_source_handoff_id_fkey FOREIGN KEY (source_handoff_id) REFERENCES care_shift_handoffs(id) ON DELETE CASCADE;
alter table public.medication_reconciliations add constraint medication_reconciliations_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.medication_reconciliations add constraint medication_reconciliations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.medication_records add constraint medication_records_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.medication_records add constraint medication_records_medication_id_fkey FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE;
alter table public.medication_records add constraint medication_records_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.medications add constraint medications_care_recipient_id_fkey FOREIGN KEY (care_recipient_id) REFERENCES care_recipients(id) ON DELETE CASCADE;
alter table public.medications add constraint medications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX care_transition_one_active_per_recipient_idx ON public.care_transition_plans USING btree (care_recipient_id) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX caregiver_shift_sessions_one_active_per_caregiver ON public.caregiver_shift_sessions USING btree (care_recipient_id, caregiver_id) WHERE ((ended_at IS NULL) AND (caregiver_id IS NOT NULL));
CREATE OR REPLACE FUNCTION private.can_edit_care_recipient(target_recipient_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.care_recipients r
    where r.id = target_recipient_id
      and r.owner_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.care_recipient_members m
    where m.care_recipient_id = target_recipient_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role in ('owner','caregiver')
  )
  or exists (
    select 1
    from public.care_recipients r
    join public.care_group_members gm
      on gm.care_group_id = r.care_group_id
    where r.id = target_recipient_id
      and gm.user_id = (select auth.uid())
      and gm.status = 'active'
      and gm.role in ('primary_advocate','co_caregiver')
  );
$function$;
CREATE OR REPLACE FUNCTION private.can_view_care_recipient(target_recipient_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (select auth.uid()) is not null and (
    exists (
      select 1 from public.care_recipients r
      where r.id=target_recipient_id and r.owner_id=(select auth.uid())
    )
    or exists (
      select 1 from public.care_recipient_members m
      where m.care_recipient_id=target_recipient_id
        and m.user_id=(select auth.uid()) and m.status='active'
    )
    or exists (
      select 1 from public.care_recipients r
      join public.care_group_members gm on gm.care_group_id=r.care_group_id
      where r.id=target_recipient_id and gm.user_id=(select auth.uid())
        and gm.status='active' and gm.role in ('primary_advocate','co_caregiver')
    )
  );
$function$;
CREATE OR REPLACE FUNCTION private.can_view_raw_care_recipient(p_recipient uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (select auth.uid()) is not null and (
    private.can_edit_care_recipient(p_recipient)
    or exists (
      select 1 from public.care_recipient_members m
      where m.care_recipient_id=p_recipient
        and m.user_id=(select auth.uid())
        and m.status='active' and m.role='patient'
    )
  );
$function$;
CREATE OR REPLACE FUNCTION private.can_assign_care_task(target_recipient_id uuid, target_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.care_recipients r
    where r.id = target_recipient_id
      and r.owner_id = target_user_id
  )
  or exists (
    select 1
    from public.care_recipient_members m
    where m.care_recipient_id = target_recipient_id
      and m.user_id = target_user_id
      and m.status = 'active'
      and m.role in ('owner','caregiver')
  )
  or exists (
    select 1
    from public.care_recipients r
    join public.care_group_members gm
      on gm.care_group_id = r.care_group_id
    where r.id = target_recipient_id
      and gm.user_id = target_user_id
      and gm.status = 'active'
      and gm.role in ('primary_advocate','co_caregiver')
  );
$function$;
CREATE OR REPLACE FUNCTION private.is_care_recipient_owner(target_recipient_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.care_recipients r
    where r.id = target_recipient_id
      and r.owner_id = (select auth.uid())
  );
$function$;
CREATE OR REPLACE FUNCTION private.can_manage_caregiver_schedule(target_recipient_id uuid, target_caregiver_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    private.is_care_recipient_owner(target_recipient_id)
    or (
      target_caregiver_id = (select auth.uid())
      and private.can_assign_care_task(target_recipient_id, target_caregiver_id)
    );
$function$;
CREATE OR REPLACE FUNCTION private.prepare_shift_checkin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := (select auth.uid());
  scheduled record;
  stamped timestamptz := now();
begin
  if actor is null then
    raise exception 'Authentication required.';
  end if;

  select
    s.id,
    s.care_recipient_id,
    s.caregiver_id,
    s.starts_at,
    s.ends_at,
    s.status
  into scheduled
  from public.care_shifts s
  where s.id = new.shift_id;

  if scheduled.id is null
     or scheduled.care_recipient_id is distinct from new.care_recipient_id then
    raise exception 'Scheduled shift does not match this care profile.';
  end if;

  if scheduled.caregiver_id is distinct from actor
     or new.caregiver_id is distinct from actor then
    raise exception 'Only the caregiver assigned to this shift can check in.';
  end if;

  if scheduled.status <> 'scheduled' then
    raise exception 'This shift is not open for check-in.';
  end if;

  if stamped < scheduled.starts_at - interval '60 minutes' then
    raise exception 'Check-in opens 60 minutes before the scheduled shift.';
  end if;

  if stamped > scheduled.ends_at then
    raise exception 'This scheduled shift has already ended.';
  end if;

  new.checked_in_at := stamped;
  new.checked_out_at := null;
  new.attendance_status := 'active';
  new.late_minutes := greatest(
    0,
    floor(extract(epoch from (stamped - scheduled.starts_at)) / 60.0)::integer
  );
  new.automatic_handoff_id := null;
  new.updated_at := stamped;
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.prepare_shift_checkout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := (select auth.uid());
  stamped timestamptz := now();
begin
  if actor is null or actor is distinct from old.caregiver_id then
    raise exception 'Only the checked-in caregiver can end this shift.';
  end if;

  if old.attendance_status <> 'active' or old.checked_out_at is not null then
    raise exception 'This shift attendance is already closed.';
  end if;

  if new.id is distinct from old.id
     or new.shift_id is distinct from old.shift_id
     or new.care_recipient_id is distinct from old.care_recipient_id
     or new.caregiver_id is distinct from old.caregiver_id
     or new.checked_in_at is distinct from old.checked_in_at
     or new.late_minutes is distinct from old.late_minutes
     or new.created_at is distinct from old.created_at then
    raise exception 'Attendance identity and check-in details cannot be changed.';
  end if;

  new.checked_out_at := stamped;
  new.attendance_status := 'completed';
  new.updated_at := stamped;
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.complete_shift_and_create_handoff()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  scheduled record;
  next_caregiver uuid;
  handoff_id uuid;
  open_snapshot jsonb := '[]'::jsonb;
  completed_snapshot jsonb := '[]'::jsonb;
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
    and c.completed_at >= scheduled.starts_at
    and c.completed_at <= new.checked_out_at;

  insert into public.care_shift_handoffs (
    care_recipient_id,
    created_by,
    handoff_to,
    shift_label,
    note,
    open_task_snapshot,
    completed_task_snapshot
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
    completed_snapshot
  )
  returning id into handoff_id;

  update public.care_shift_attendance
  set automatic_handoff_id = handoff_id
  where id = new.id;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.start_caregiver_shift_session_from_ack()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.accepted_by is null then
    raise exception 'A caregiver account is required to start a shift';
  end if;

  if exists (
    select 1
    from public.caregiver_shift_sessions s
    where s.care_recipient_id = new.care_recipient_id
      and s.caregiver_id = new.accepted_by
      and s.ended_at is null
  ) then
    raise exception 'End your current caregiver shift before accepting another handoff';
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
CREATE OR REPLACE FUNCTION private.validate_caregiver_shift_session_closeout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if old.ended_at is not null then
    raise exception 'Completed caregiver shifts are immutable';
  end if;

  if new.care_recipient_id is distinct from old.care_recipient_id
    or new.caregiver_id is distinct from old.caregiver_id
    or new.source_handoff_id is distinct from old.source_handoff_id
    or new.source_acknowledgement_id is distinct from old.source_acknowledgement_id
    or new.started_at is distinct from old.started_at
    or new.created_at is distinct from old.created_at then
    raise exception 'Caregiver shift identity fields are immutable';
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
      and h.requires_acknowledgement = true
  ) then
    raise exception 'Outgoing handoff must belong to this caregiver and care profile';
  end if;

  new.ended_at := now();
  new.updated_at := now();
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.validate_shift_handoff_acknowledgement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h record;
begin
  select id, care_recipient_id, created_by, handoff_to, requires_acknowledgement
  into h
  from public.care_shift_handoffs
  where id = new.handoff_id;

  if h.id is null then
    raise exception 'Handoff not found';
  end if;

  if h.care_recipient_id is distinct from new.care_recipient_id then
    raise exception 'Handoff does not belong to this care profile';
  end if;

  if h.requires_acknowledgement is not true then
    raise exception 'This historical handoff does not require acknowledgement';
  end if;

  if h.created_by = new.accepted_by then
    raise exception 'The outgoing caregiver cannot accept their own handoff';
  end if;

  if h.handoff_to is not null and h.handoff_to is distinct from new.accepted_by then
    raise exception 'This handoff is assigned to another caregiver';
  end if;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.enrich_care_shift_handoff_context()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  plan_snapshot jsonb;
  transition_snapshot jsonb;
  medication_snapshot jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'title', i.title,
        'category', i.category,
        'details', i.details,
        'local_time', i.local_time,
        'timezone', i.timezone,
        'days_of_week', i.days_of_week,
        'priority', i.priority,
        'assigned_to', i.assigned_to
      )
      order by i.local_time nulls last, i.title
    ),
    '[]'::jsonb
  )
  into plan_snapshot
  from public.care_plan_items i
  where i.care_recipient_id=new.care_recipient_id
    and i.active=true;

  select jsonb_build_object(
    'id', p.id,
    'hospital_name', p.hospital_name,
    'discharge_date', p.discharge_date,
    'status', p.status,
    'follow_up_plan', p.follow_up_plan,
    'equipment_plan', p.equipment_plan,
    'transport_plan', p.transport_plan,
    'warning_signs', p.warning_signs,
    'after_hours_contact', p.after_hours_contact,
    'open_followups', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', f.id,
          'title', f.title,
          'due_at', f.due_at,
          'provider', f.provider,
          'details', f.details
        )
        order by f.due_at nulls last
      ), '[]'::jsonb)
      from public.care_transition_followups f
      where f.plan_id=p.id and f.status='open'
    )
  )
  into transition_snapshot
  from public.care_transition_plans p
  where p.care_recipient_id=new.care_recipient_id
    and p.status='active'
  order by p.updated_at desc
  limit 1;

  select jsonb_build_object(
    'id', r.id,
    'medication_count', r.medication_count,
    'note', r.note,
    'created_at', r.created_at
  )
  into medication_snapshot
  from public.medication_reconciliations r
  where r.care_recipient_id=new.care_recipient_id
  order by r.created_at desc
  limit 1;

  new.briefing_version := greatest(coalesce(new.briefing_version,1),3);
  new.care_plan_snapshot := coalesce(plan_snapshot,'[]'::jsonb);
  new.transition_snapshot := transition_snapshot;
  new.medication_reconciliation_snapshot := medication_snapshot;
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.notify_care_shift_handoff()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  recipient record;
begin
  for recipient in
    with eligible as (
      select new.handoff_to as user_id
      where new.handoff_to is not null

      union

      select r.owner_id
      from public.care_recipients r
      where r.id = new.care_recipient_id
        and new.handoff_to is null

      union

      select m.user_id
      from public.care_recipient_members m
      where m.care_recipient_id = new.care_recipient_id
        and m.status = 'active'
        and m.role in ('owner','caregiver')
        and new.handoff_to is null
    )
    select distinct user_id
    from eligible
    where user_id is not null
      and user_id is distinct from new.created_by
  loop
    insert into public.notifications (
      user_id,
      audience,
      kind,
      title,
      body,
      entity_type,
      entity_id
    )
    values (
      recipient.user_id,
      'caregiver',
      'care_shift_handoff_ready',
      case
        when new.briefing_version >= 2 then 'Caregiver shift briefing ready'
        else 'Caregiver handoff ready'
      end,
      new.shift_label ||
        case
          when new.requires_acknowledgement
            then ' · Review the frozen briefing and confirm caregiver takeover in the shift board.'
          when new.briefing_version >= 2
            then ' · Open the shift board for unfinished work, recent activity, coordination, follow-ups, and the next visit.'
          else ' · Open the shift board for the handoff summary.'
        end,
      'care_shift_handoff',
      new.id
    );
  end loop;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.notify_shift_handoff_accepted()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h record;
begin
  select created_by, shift_label
  into h
  from public.care_shift_handoffs
  where id = new.handoff_id
    and care_recipient_id = new.care_recipient_id;

  if h.created_by is not null and h.created_by is distinct from new.accepted_by then
    insert into public.notifications (
      user_id,
      audience,
      kind,
      title,
      body,
      entity_type,
      entity_id
    )
    values (
      h.created_by,
      'caregiver',
      'care_shift_handoff_accepted',
      'Caregiver takeover confirmed',
      h.shift_label || ' · The incoming caregiver reviewed the briefing and accepted the takeover.',
      'care_shift_handoff',
      new.handoff_id
    );
  end if;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION public.finish_on_shift_with_handoff(p_session_id uuid, p_handoff_to uuid, p_shift_label text, p_note text, p_open_task_snapshot jsonb, p_completed_task_snapshot jsonb, p_briefing_window_start timestamp with time zone, p_medication_activity_snapshot jsonb, p_communication_snapshot jsonb, p_coordination_snapshot jsonb, p_next_appointment_snapshot jsonb, p_follow_up_snapshot jsonb)
 RETURNS TABLE(handoff_id uuid, ended_at timestamp with time zone)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  current_session public.caregiver_shift_sessions;
  created_handoff public.care_shift_handoffs;
  closed_at timestamptz;
begin
  select *
  into current_session
  from public.caregiver_shift_sessions s
  where s.id = p_session_id
    and s.caregiver_id = (select auth.uid())
    and s.ended_at is null
  for update;

  if current_session.id is null then
    raise exception 'Active caregiver shift not found';
  end if;

  if char_length(coalesce(p_shift_label, '')) > 160 then
    raise exception 'Handoff label is too long';
  end if;

  if char_length(coalesce(p_note, '')) > 4000 then
    raise exception 'Handoff note must be 4000 characters or fewer';
  end if;

  insert into public.care_shift_handoffs (
    care_recipient_id,
    created_by,
    handoff_to,
    shift_label,
    note,
    open_task_snapshot,
    completed_task_snapshot,
    briefing_version,
    requires_acknowledgement,
    briefing_window_start,
    medication_activity_snapshot,
    communication_snapshot,
    coordination_snapshot,
    next_appointment_snapshot,
    follow_up_snapshot
  )
  values (
    current_session.care_recipient_id,
    (select auth.uid()),
    p_handoff_to,
    coalesce(nullif(btrim(p_shift_label), ''), 'Caregiver handoff'),
    nullif(btrim(p_note), ''),
    coalesce(p_open_task_snapshot, '[]'::jsonb),
    coalesce(p_completed_task_snapshot, '[]'::jsonb),
    2,
    true,
    p_briefing_window_start,
    coalesce(p_medication_activity_snapshot, '[]'::jsonb),
    coalesce(p_communication_snapshot, '[]'::jsonb),
    coalesce(p_coordination_snapshot, '[]'::jsonb),
    p_next_appointment_snapshot,
    coalesce(p_follow_up_snapshot, '[]'::jsonb)
  )
  returning * into created_handoff;

  update public.caregiver_shift_sessions
  set
    ended_at = now(),
    end_note = nullif(btrim(p_note), ''),
    outgoing_handoff_id = created_handoff.id,
    updated_at = now()
  where id = current_session.id
  returning caregiver_shift_sessions.ended_at into closed_at;

  return query
  select created_handoff.id, closed_at;
end;
$function$;
CREATE TRIGGER enrich_care_shift_handoff_context BEFORE INSERT ON public.care_shift_handoffs FOR EACH ROW EXECUTE FUNCTION private.enrich_care_shift_handoff_context();
CREATE TRIGGER notify_shift_handoff_accepted AFTER INSERT ON public.care_shift_handoff_acknowledgements FOR EACH ROW EXECUTE FUNCTION private.notify_shift_handoff_accepted();
CREATE TRIGGER start_caregiver_shift_session_from_ack AFTER INSERT ON public.care_shift_handoff_acknowledgements FOR EACH ROW EXECUTE FUNCTION private.start_caregiver_shift_session_from_ack();
CREATE TRIGGER trg_complete_shift_and_create_handoff AFTER UPDATE OF attendance_status ON public.care_shift_attendance FOR EACH ROW EXECUTE FUNCTION private.complete_shift_and_create_handoff();
CREATE TRIGGER trg_notify_care_shift_handoff AFTER INSERT ON public.care_shift_handoffs FOR EACH ROW EXECUTE FUNCTION private.notify_care_shift_handoff();
CREATE TRIGGER trg_prepare_shift_checkin BEFORE INSERT ON public.care_shift_attendance FOR EACH ROW EXECUTE FUNCTION private.prepare_shift_checkin();
CREATE TRIGGER trg_prepare_shift_checkout BEFORE UPDATE OF checked_out_at, check_out_note, attendance_status ON public.care_shift_attendance FOR EACH ROW EXECUTE FUNCTION private.prepare_shift_checkout();
CREATE TRIGGER validate_caregiver_shift_session_closeout BEFORE UPDATE ON public.caregiver_shift_sessions FOR EACH ROW EXECUTE FUNCTION private.validate_caregiver_shift_session_closeout();
CREATE TRIGGER validate_shift_handoff_acknowledgement BEFORE INSERT ON public.care_shift_handoff_acknowledgements FOR EACH ROW EXECUTE FUNCTION private.validate_shift_handoff_acknowledgement();
create policy care_shift_handoff_ack_insert_eligible on public.care_shift_handoff_acknowledgements as PERMISSIVE for INSERT to authenticated with check ((private.can_edit_care_recipient(care_recipient_id) AND (accepted_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM care_shift_handoffs h
  WHERE ((h.id = care_shift_handoff_acknowledgements.handoff_id) AND (h.care_recipient_id = h.care_recipient_id) AND (h.requires_acknowledgement = true) AND (h.created_by IS DISTINCT FROM ( SELECT auth.uid() AS uid)) AND ((h.handoff_to IS NULL) OR (h.handoff_to = ( SELECT auth.uid() AS uid))))))));
create policy care_shift_handoff_ack_select_shared on public.care_shift_handoff_acknowledgements as PERMISSIVE for SELECT to authenticated using (private.can_view_raw_care_recipient(care_recipient_id));
create policy care_shift_handoffs_insert_editors on public.care_shift_handoffs as PERMISSIVE for INSERT to authenticated with check ((private.can_edit_care_recipient(care_recipient_id) AND (created_by = ( SELECT auth.uid() AS uid)) AND ((handoff_to IS NULL) OR private.can_assign_care_task(care_recipient_id, handoff_to))));
create policy care_shift_handoffs_select_shared on public.care_shift_handoffs as PERMISSIVE for SELECT to authenticated using (private.can_view_raw_care_recipient(care_recipient_id));
create policy care_shifts_delete_manage on public.care_shifts as PERMISSIVE for DELETE to authenticated using (private.can_manage_caregiver_schedule(care_recipient_id, caregiver_id));
create policy care_shifts_insert_manage on public.care_shifts as PERMISSIVE for INSERT to authenticated with check (((created_by = ( SELECT auth.uid() AS uid)) AND private.can_manage_caregiver_schedule(care_recipient_id, caregiver_id) AND private.can_assign_care_task(care_recipient_id, caregiver_id)));
create policy care_shifts_select_shared on public.care_shifts as PERMISSIVE for SELECT to authenticated using (private.can_view_raw_care_recipient(care_recipient_id));
create policy care_shifts_update_manage on public.care_shifts as PERMISSIVE for UPDATE to authenticated using (private.can_manage_caregiver_schedule(care_recipient_id, caregiver_id)) with check ((private.can_manage_caregiver_schedule(care_recipient_id, caregiver_id) AND private.can_assign_care_task(care_recipient_id, caregiver_id)));
create policy caregiver_shift_session_notes_insert_own_active on public.caregiver_shift_session_notes as PERMISSIVE for INSERT to authenticated with check ((private.can_edit_care_recipient(care_recipient_id) AND (created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM caregiver_shift_sessions s
  WHERE ((s.id = caregiver_shift_session_notes.session_id) AND (s.care_recipient_id = caregiver_shift_session_notes.care_recipient_id) AND (s.caregiver_id = ( SELECT auth.uid() AS uid)) AND (s.ended_at IS NULL))))));
create policy caregiver_shift_session_notes_select_shared on public.caregiver_shift_session_notes as PERMISSIVE for SELECT to authenticated using (private.can_view_raw_care_recipient(care_recipient_id));
create policy caregiver_shift_sessions_select_shared on public.caregiver_shift_sessions as PERMISSIVE for SELECT to authenticated using (private.can_view_raw_care_recipient(care_recipient_id));
create policy caregiver_shift_sessions_update_own_active on public.caregiver_shift_sessions as PERMISSIVE for UPDATE to authenticated using ((private.can_edit_care_recipient(care_recipient_id) AND (caregiver_id = ( SELECT auth.uid() AS uid)) AND (ended_at IS NULL))) with check ((private.can_edit_care_recipient(care_recipient_id) AND (caregiver_id = ( SELECT auth.uid() AS uid))));
create policy shift_attendance_insert_assigned on public.care_shift_attendance as PERMISSIVE for INSERT to authenticated with check (((caregiver_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM care_shifts s
  WHERE ((s.id = care_shift_attendance.shift_id) AND (s.care_recipient_id = s.care_recipient_id) AND (s.caregiver_id = ( SELECT auth.uid() AS uid)) AND (s.status = 'scheduled'::text))))));
create policy shift_attendance_select_shared on public.care_shift_attendance as PERMISSIVE for SELECT to authenticated using (private.can_view_raw_care_recipient(care_recipient_id));
create policy shift_attendance_update_self on public.care_shift_attendance as PERMISSIVE for UPDATE to authenticated using (((caregiver_id = ( SELECT auth.uid() AS uid)) AND private.can_view_care_recipient(care_recipient_id))) with check (((caregiver_id = ( SELECT auth.uid() AS uid)) AND private.can_view_care_recipient(care_recipient_id)));
alter table public.care_shift_attendance enable row level security;
alter table public.care_shift_handoff_acknowledgements enable row level security;
alter table public.care_shift_handoffs enable row level security;
alter table public.care_shifts enable row level security;
alter table public.caregiver_shift_session_notes enable row level security;
alter table public.caregiver_shift_sessions enable row level security;
grant insert (attendance_status,automatic_handoff_id,care_recipient_id,caregiver_id,check_in_note,check_out_note,checked_in_at,checked_out_at,created_at,id,late_minutes,shift_id,updated_at) on public.care_shift_attendance to authenticated;
grant select on public.care_shift_attendance to authenticated;
grant update (attendance_status,automatic_handoff_id,care_recipient_id,caregiver_id,check_in_note,check_out_note,checked_in_at,checked_out_at,created_at,id,late_minutes,shift_id,updated_at) on public.care_shift_attendance to authenticated;
grant insert (accepted_at,accepted_by,care_recipient_id,concern_flagged,concern_text,created_at,handoff_id,id,note,reviewed_urgent_items) on public.care_shift_handoff_acknowledgements to authenticated;
grant select on public.care_shift_handoff_acknowledgements to authenticated;
grant update (accepted_at,accepted_by,care_recipient_id,concern_flagged,concern_text,created_at,handoff_id,id,note,reviewed_urgent_items) on public.care_shift_handoff_acknowledgements to authenticated;
grant insert (briefing_version,briefing_window_start,care_plan_snapshot,care_recipient_id,communication_snapshot,completed_task_snapshot,coordination_snapshot,created_at,created_by,follow_up_snapshot,handoff_to,id,medication_activity_snapshot,medication_reconciliation_snapshot,next_appointment_snapshot,note,open_task_snapshot,requires_acknowledgement,shift_label,transition_snapshot) on public.care_shift_handoffs to authenticated;
grant select on public.care_shift_handoffs to authenticated;
grant update (briefing_version,briefing_window_start,care_plan_snapshot,care_recipient_id,communication_snapshot,completed_task_snapshot,coordination_snapshot,created_at,created_by,follow_up_snapshot,handoff_to,id,medication_activity_snapshot,medication_reconciliation_snapshot,next_appointment_snapshot,note,open_task_snapshot,requires_acknowledgement,shift_label,transition_snapshot) on public.care_shift_handoffs to authenticated;
grant insert (cancelled_at,care_recipient_id,caregiver_id,completed_at,created_at,created_by,ends_at,id,label,note,starts_at,status,updated_at) on public.care_shifts to authenticated;
grant select on public.care_shifts to authenticated;
grant update (cancelled_at,care_recipient_id,caregiver_id,completed_at,created_at,created_by,ends_at,id,label,note,starts_at,status,updated_at) on public.care_shifts to authenticated;
grant insert (body,care_recipient_id,created_at,created_by,id,session_id) on public.caregiver_shift_session_notes to authenticated;
grant select on public.caregiver_shift_session_notes to authenticated;
grant update (body,care_recipient_id,created_at,created_by,id,session_id) on public.caregiver_shift_session_notes to authenticated;
grant insert (care_recipient_id,caregiver_id,created_at,end_note,ended_at,id,outgoing_handoff_id,source_acknowledgement_id,source_handoff_id,started_at,updated_at) on public.caregiver_shift_sessions to authenticated;
grant select on public.caregiver_shift_sessions to authenticated;
grant update (end_note,ended_at,outgoing_handoff_id,updated_at) on public.caregiver_shift_sessions to authenticated;
grant execute on all functions in schema public,private to authenticated;
