-- A vault alert names a private document. Show it only while the reader may open
-- that document, so alerts already sent stop showing when someone's access ends
-- or they become a Family Member. Every other rule is unchanged.
alter policy notifications_care_event_current_access on public.notifications
using (
  case entity_type
    when 'care_family_update' then exists (
      select 1 from public.care_family_updates u where u.id=entity_id
        and (private.can_view_raw_care_recipient(u.care_recipient_id)
             or private.is_active_family_viewer(u.care_recipient_id))
    )
    when 'family_care_report' then exists (
      select 1 from public.family_care_reports r
      where r.id=entity_id and r.published
        and (private.can_edit_care_recipient(r.care_recipient_id)
          or private.is_active_family_viewer(r.care_recipient_id))
    )
    when 'family_shared_appointment' then
      private.notification_can_view_shared_appointment(entity_id)
    when 'family_help_offer' then exists (
      select 1 from public.family_help_offers h
      where h.id=entity_id and (
        private.can_edit_care_recipient(h.care_recipient_id)
        or (h.created_by=(select auth.uid())
             and private.is_active_family_viewer(h.care_recipient_id))
      )
    )
    when 'care_chat' then exists (
      select 1 from public.chat_conversations c where c.id=entity_id
    )
    when 'care_document' then exists (
      select 1 from public.care_documents d where d.id=entity_id
        and private.can_view_raw_care_recipient(d.care_recipient_id)
    )
    else true
  end
);
