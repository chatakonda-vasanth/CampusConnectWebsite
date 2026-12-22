begin;

create table public.campusconnect_team_messages (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campusconnect_group_teams(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index campusconnect_team_messages_history_idx
  on public.campusconnect_team_messages (team_id, created_at desc, id desc);

alter table public.campusconnect_team_messages enable row level security;
revoke all on public.campusconnect_team_messages from public, anon, authenticated;
grant select, insert on public.campusconnect_team_messages to service_role;

create function public.campusconnect_can_chat(p_team_id uuid, p_user_id uuid)
returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.campusconnect_group_teams t
    where t.id = p_team_id and (
      t.team_leader_id = p_user_id or exists (
        select 1 from public.campusconnect_group_members m
        where m.team_id = t.id and m.user_id = p_user_id
      )
    )
  );
$$;

create function public.campusconnect_list_team_messages(
  p_team_id uuid, p_user_id uuid, p_before uuid
) returns setof public.campusconnect_team_messages
language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not public.campusconnect_can_chat(p_team_id, p_user_id) then
    raise insufficient_privilege;
  end if;
  return query
    select m.* from public.campusconnect_team_messages m
    where m.team_id = p_team_id and (
      p_before is null or (m.created_at, m.id) < (
        select older_than.created_at, older_than.id
        from public.campusconnect_team_messages older_than
        where older_than.team_id = p_team_id and older_than.id = p_before
      )
    )
    order by m.created_at desc, m.id desc
    limit 41;
end;
$$;

create function public.campusconnect_send_team_message(
  p_team_id uuid, p_user_id uuid, p_body text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare sent public.campusconnect_team_messages;
begin
  insert into public.campusconnect_team_messages (team_id, sender_id, body)
    select p_team_id, p_user_id, p_body
    where public.campusconnect_can_chat(p_team_id, p_user_id)
    returning * into sent;
  if not found then
    raise insufficient_privilege;
  end if;
  return to_jsonb(sent);
end;
$$;

revoke all on function public.campusconnect_can_chat(uuid, uuid),
  public.campusconnect_list_team_messages(uuid, uuid, uuid),
  public.campusconnect_send_team_message(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.campusconnect_can_chat(uuid, uuid),
  public.campusconnect_list_team_messages(uuid, uuid, uuid),
  public.campusconnect_send_team_message(uuid, uuid, text) to service_role;

commit;
