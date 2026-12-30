-- Preserve the existing, membership-checked implementations and their signatures.
-- Expose only invoker functions through the Data API. No direct table grants.
alter function public.chat_open_conversation(uuid,uuid) set schema private;
alter function public.chat_team_people(uuid) set schema private;
alter function public.chat_mark_read(uuid) set schema private;
alter function public.chat_signal_typing(uuid) set schema private;

create function public.chat_open_conversation(p_recipient uuid, p_peer uuid default null)
returns uuid language sql security invoker set search_path = '' as $$
  select private.chat_open_conversation(p_recipient, p_peer)
$$;
create function public.chat_team_people(p_recipient uuid)
returns table(user_id uuid, full_name text, avatar_url text)
language sql stable security invoker set search_path = '' as $$
  select * from private.chat_team_people(p_recipient)
$$;
create function public.chat_mark_read(p_conversation uuid)
returns void language sql security invoker set search_path = '' as $$
  select private.chat_mark_read(p_conversation)
$$;
create function public.chat_signal_typing(p_conversation uuid)
returns void language sql security invoker set search_path = '' as $$
  select private.chat_signal_typing(p_conversation)
$$;

revoke all on function
  public.chat_open_conversation(uuid,uuid), public.chat_team_people(uuid),
  public.chat_mark_read(uuid), public.chat_signal_typing(uuid),
  private.chat_open_conversation(uuid,uuid), private.chat_team_people(uuid),
  private.chat_mark_read(uuid), private.chat_signal_typing(uuid)
  from public, anon;
grant execute on function
  public.chat_open_conversation(uuid,uuid), public.chat_team_people(uuid),
  public.chat_mark_read(uuid), public.chat_signal_typing(uuid),
  private.chat_open_conversation(uuid,uuid), private.chat_team_people(uuid),
  private.chat_mark_read(uuid), private.chat_signal_typing(uuid)
  to authenticated, service_role;
notify pgrst, 'reload schema';
