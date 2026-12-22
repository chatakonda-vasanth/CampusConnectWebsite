begin;

-- Revoked rows are retained so the Edge Function can retry provider deletion,
-- including when the team no longer exists.
create table public.campusconnect_team_calls (
  room_name uuid primary key,
  team_id uuid not null,
  mode text not null check (mode in ('voice', 'video')),
  capacity integer not null check (capacity between 2 and 20),
  expires_at timestamptz not null,
  ready boolean not null default false,
  closed_at timestamptz,
  deleted_at timestamptz
);

create unique index campusconnect_team_one_open_call
  on public.campusconnect_team_calls (team_id) where closed_at is null;

alter table public.campusconnect_team_calls enable row level security;
revoke all on public.campusconnect_team_calls from public, anon, authenticated;
grant select, insert, update, delete on public.campusconnect_team_calls to service_role;
grant delete on public.campusconnect_team_messages to service_role;

delete from public.campusconnect_team_messages
where id in (
  select id from (
    select id, row_number() over (partition by team_id order by created_at desc, id desc) as position
    from public.campusconnect_team_messages
  ) history where position > 500
);

create or replace function public.campusconnect_can_chat(p_team_id uuid, p_user_id uuid)
returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.campusconnect_group_teams t
    where t.id = p_team_id and (
      t.team_leader_id = p_user_id or (
        exists (
          select 1 from public.campusconnect_group_members m
          where m.team_id = t.id and m.user_id = p_user_id
        ) and exists (
          select 1 from public.campusconnect_group_join_requests r
          where r.team_id = t.id and r.requester_id = p_user_id and r.status = 'accepted'
        )
      )
    )
  );
$$;

create or replace function public.campusconnect_send_team_message(
  p_team_id uuid, p_user_id uuid, p_body text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare sent public.campusconnect_team_messages;
begin
  perform 1 from public.campusconnect_group_teams where id = p_team_id for update;
  if not public.campusconnect_can_chat(p_team_id, p_user_id) then
    raise insufficient_privilege;
  end if;
  insert into public.campusconnect_team_messages (team_id, sender_id, body)
    values (p_team_id, p_user_id, p_body) returning * into sent;
  delete from public.campusconnect_team_messages
  where id in (
    select id from public.campusconnect_team_messages
    where team_id = p_team_id order by created_at desc, id desc offset 500
  );
  return to_jsonb(sent);
end;
$$;

create function public.campusconnect_get_or_start_call(
  p_team_id uuid, p_user_id uuid, p_room_name uuid, p_mode text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  team public.campusconnect_group_teams;
  room public.campusconnect_team_calls;
begin
  select * into team from public.campusconnect_group_teams
    where id = p_team_id for update;
  if not found or not public.campusconnect_can_chat(p_team_id, p_user_id) then
    raise insufficient_privilege;
  end if;
  select * into room from public.campusconnect_team_calls
    where team_id = p_team_id and closed_at is null;
  if room.expires_at <= now() then
    update public.campusconnect_team_calls set closed_at = now()
      where room_name = room.room_name;
    room := null;
  end if;
  if room.room_name is null and p_room_name is not null then
    insert into public.campusconnect_team_calls (team_id, room_name, mode, capacity, expires_at)
      values (p_team_id, p_room_name, p_mode, team.capacity, now() + interval '2 hours')
      returning * into room;
  end if;
  return jsonb_build_object('room', case when room.room_name is not null
    then to_jsonb(room) else null end, 'is_owner', team.team_leader_id = p_user_id);
end;
$$;

create function public.campusconnect_remove_team_member(
  p_team_id uuid, p_leader_id uuid, p_member_id uuid
) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  perform 1 from public.campusconnect_group_teams
    where id = p_team_id and team_leader_id = p_leader_id for update;
  if not found or p_leader_id = p_member_id then raise insufficient_privilege; end if;
  delete from public.campusconnect_group_members
    where team_id = p_team_id and user_id = p_member_id;
  if not found then raise insufficient_privilege; end if;
  update public.campusconnect_group_join_requests set status = 'cancelled', updated_at = now()
    where team_id = p_team_id and requester_id = p_member_id;
end;
$$;

create function public.campusconnect_revoke_team_call()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare changed_team uuid;
begin
  changed_team := case when tg_table_name = 'campusconnect_group_teams'
    then (to_jsonb(old)->>'id')::uuid else (to_jsonb(old)->>'team_id')::uuid end;
  update public.campusconnect_team_calls set closed_at = now()
    where team_id = changed_team and closed_at is null;
  return old;
end;
$$;

create trigger campusconnect_team_deleted_call after delete on public.campusconnect_group_teams
  for each row execute function public.campusconnect_revoke_team_call();
create trigger campusconnect_member_deleted_call after delete on public.campusconnect_group_members
  for each row execute function public.campusconnect_revoke_team_call();
create trigger campusconnect_membership_declined_call after update of status on public.campusconnect_group_join_requests
  for each row when (new.status = 'declined' and old.status is distinct from new.status
    or old.status = 'accepted' and new.status <> 'accepted')
  execute function public.campusconnect_revoke_team_call();
create trigger campusconnect_capacity_changed_call after update of capacity on public.campusconnect_group_teams
  for each row when (new.capacity is distinct from old.capacity)
  execute function public.campusconnect_revoke_team_call();

create function public.campusconnect_team_topic_allowed(topic text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case when topic ~ '^team-chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.campusconnect_can_chat(substring(topic from 11)::uuid, auth.uid())
      and exists (
        select 1 from public.kv_store_706caf0e p
        where p.key = 'profile:' || auth.uid()::text and p.value->>'role' = 'student'
      )
    else false end;
$$;

create policy campusconnect_receive_team_signals on realtime.messages
  for select to authenticated using (
    extension = 'broadcast' and public.campusconnect_team_topic_allowed(realtime.topic())
  );
create policy campusconnect_restrict_team_signal_reads on realtime.messages
  as restrictive for select to authenticated using (
    coalesce(realtime.topic(), '') not like 'team-chat:%'
    or (extension = 'broadcast' and public.campusconnect_team_topic_allowed(realtime.topic()))
  );
create policy campusconnect_prevent_client_team_signals on realtime.messages
  as restrictive for insert to anon, authenticated with check (
    coalesce(realtime.topic(), '') not like 'team-chat:%'
  );
create policy campusconnect_prevent_anon_team_signal_reads on realtime.messages
  as restrictive for select to anon using (
    coalesce(realtime.topic(), '') not like 'team-chat:%'
  );

create function public.campusconnect_emit_team_signal()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(jsonb_build_object('teamId', new.team_id), 'data-changed',
    'team-chat:' || new.team_id::text, true);
  return new;
end;
$$;

create trigger campusconnect_team_message_signal after insert on public.campusconnect_team_messages
  for each row execute function public.campusconnect_emit_team_signal();
create trigger campusconnect_team_call_signal after update of ready, closed_at on public.campusconnect_team_calls
  for each row when (new.ready is distinct from old.ready or new.closed_at is distinct from old.closed_at)
  execute function public.campusconnect_emit_team_signal();

revoke all on function public.campusconnect_get_or_start_call(uuid, uuid, uuid, text),
  public.campusconnect_remove_team_member(uuid, uuid, uuid), public.campusconnect_revoke_team_call(),
  public.campusconnect_emit_team_signal(), public.campusconnect_team_topic_allowed(text)
  from public, anon, authenticated;
grant execute on function public.campusconnect_get_or_start_call(uuid, uuid, uuid, text),
  public.campusconnect_remove_team_member(uuid, uuid, uuid) to service_role;
grant execute on function public.campusconnect_team_topic_allowed(text) to authenticated;

commit;
