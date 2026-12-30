-- Editorial drafts only. No publisher, acceptance, enrollment or sign-off is inferred.
-- An unfinished template must stay unpublishable, including via older clients.
alter table public.program_documents add constraint program_documents_review_complete
check (status <> 'published' or (
  btrim(title) <> '' and btrim(body_markdown) <> ''
  and position('[[' in title || body_markdown) = 0
  and position(']]' in title || body_markdown) = 0
));

-- A save from an out-of-date editor must not rewrite an accepted version.
create function private.protect_program_document_version()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if old.status <> 'draft' and
    (new.title, new.body_markdown, new.document_type, new.version)
    is distinct from (old.title, old.body_markdown, old.document_type, old.version) then
    raise exception 'This version is already published or retired. Create a new draft.';
  end if;
  return new;
end;
$$;
revoke all on function private.protect_program_document_version() from public, anon, authenticated;
create trigger protect_program_document_version before update on public.program_documents
for each row execute function private.protect_program_document_version();

with proposals(document_type, title, body) as (values
('privacy_notice','EnVizion Life privacy notice',$privacy$Who runs this service
[[Operator’s legal name, location and privacy contact]] runs EnVizion Life. This notice applies from [[effective date]].

What the toolkit uses
Your account includes your email, name and sign-in details. Depending on the features you use, you may enter care profiles, contacts, appointments, medications, readings, notes, messages and files. The service also uses access history, device and notification details, and diagnostic reports to operate and troubleshoot the app. Pilot participation adds consent records, testing results and feedback.

Who can see what
Authorized care team members have different permissions. Check the care profile and recipient before sharing a report, appointment, emergency summary or invitation. People can keep copies of information they receive. Removing access does not recall those copies. Staff may handle support requests and pilot administration. Do not include unnecessary health information in feedback.

Optional features
You choose whether to include care profile information in the assistant. Your typed messages may themselves contain personal information. A visit recording may contain other people’s voices. Get their permission first. When you use billing, Stripe processes checkout and receives account and payment information. [[Confirm enabled providers, data sent for AI, transcription, email, hosting and notifications, processing locations, purposes and retention.]]

On your device
Sign-in information and settings may stay on your device. Learn remembers your last reading positions for this account. If you save an offline emergency copy, protect the device and check how recent the copy is. Downloads and calendar entries may remain outside the app.

Your choices
Review your profile and sharing settings, manage notifications and use the privacy and data tools to request a copy or deletion. [[Explain the actual retention, backup and deletion periods, exceptions, contact process and applicable privacy rights.]] Contact the operator if you think information was shared by mistake.$privacy$),
('pilot_consent','Consent to participate in the EnVizion Life pilot',$pilot$Your choice
[[Pilot organizer and contact]] invites you to try the toolkit from [[start date]] to [[end date]]. Participation is voluntary. Ask questions before accepting. Declining means you will not enter the pilot.

What you will do
Use your assigned role to try common tasks, check that you can see only what was shared with you, and report problems. Use the fictional care information supplied for testing. Do not enter real patient details or send screenshots of private records. [[Confirm eligibility, time commitment, testing activities, device costs and any compensation.]]

What we collect
We record your account, assigned role, consent version, device platform, completed checks, feedback and technical reports. The team uses this information to decide what to fix before releasing the app. [[Identify reviewers, retention period and whether any results will be shared outside the team.]]

Risks and limits
Test features can fail, send delayed alerts or show incomplete information. There is a risk of accidental disclosure. Keep your usual care arrangements in place. Do not depend on the app for urgent help. You may help improve the toolkit, but a personal benefit is not guaranteed.

Leaving the pilot
You can stop testing at any time. [[Give the withdrawal contact and explain what happens to existing information, participation and account access.]]

By choosing to participate, I confirm I have read this information, had the opportunity to ask questions and voluntarily agree to take part.$pilot$),
('terms_of_use','EnVizion Life terms of use',$terms$Using the toolkit
These terms apply from [[effective date]] between you and [[operator’s legal name and support contact]]. [[Confirm eligible users, age, location and any caregiver authorization requirements.]] Use your own account and only enter or share information you have permission to use. Keep your password private and report lost devices or unexpected access.

Care and emergencies
The toolkit helps organize care and provides educational information. It cannot diagnose, prescribe, monitor emergencies or guarantee a response. Check important details with the person’s care team. In an emergency, contact local emergency services directly. Reminders, messages and alerts may be delayed or missed.

Using shared features
Check names and permissions before inviting people or sharing files. Do not post abusive content, misuse another person’s data or interfere with the service. Ask everyone for permission before recording a visit. Review generated summaries and suggested actions before saving or sharing them.

Plans and account changes
Review any price and renewal information before checkout. [[Confirm whether the pilot is free, applicable plans, cancellation, refunds and the effect of account deletion on subscriptions.]] Read the privacy notice for information about your data.

Getting help or leaving
Use the support and account tools to request help or close your account. [[Specify service availability, suspension and termination conditions, changes to these terms, applicable jurisdiction and dispute contact.]]$terms$)
)
insert into public.program_documents(document_type, title, version, body_markdown, status)
select document_type, title, 1, body, 'draft' from proposals p
where not exists (select 1 from public.program_documents d where d.document_type = p.document_type)
on conflict (document_type, version) do nothing;
