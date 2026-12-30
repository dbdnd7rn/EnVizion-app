-- Reading a pilot document asks whether the reader is staff. Signed-in people were
-- not allowed to ask, so every read failed and an enrolled tester could never get
-- past the consent step. The function only answers for the person asking.
grant execute on function private.is_active_staff() to authenticated;

-- Co-caregivers write to the EnVizion team too. A request may name a care profile
-- the sender can edit. Care recipients and Family Members still cannot name one.
alter policy support_requests_insert_own on public.support_requests
with check (
  (select auth.uid()) = user_id
  and (care_recipient_id is null or private.can_edit_care_recipient(care_recipient_id))
);
alter policy coaching_requests_insert_own on public.coaching_requests
with check (
  (select auth.uid()) = user_id
  and (care_recipient_id is null or private.can_edit_care_recipient(care_recipient_id))
);
