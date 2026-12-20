create table if not exists public.campusconnect_student_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  roll_number text not null unique,
  email text not null unique,
  created_at timestamptz not null default now(),
  constraint campusconnect_student_email_lowercase check (email = lower(email))
);

insert into public.campusconnect_student_identities (user_id, roll_number, email)
select
  (value->>'id')::uuid,
  upper(value->>'rollNumber'),
  lower(value->>'email')
from public.kv_store_706caf0e
where key like 'profile:%'
  and value->>'role' = 'student'
  and coalesce(value->>'rollNumber', '') <> ''
  and coalesce(value->>'email', '') <> ''
  and not exists (
    select 1 from public.campusconnect_student_identities identities
    where identities.user_id = (value->>'id')::uuid
  );

create table if not exists public.campusconnect_rate_limits (
  key text primary key,
  request_count integer not null,
  window_started_at timestamptz not null
);

create or replace function public.campusconnect_consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  next_count integer;
begin
  insert into public.campusconnect_rate_limits as limits (key, request_count, window_started_at)
  values (p_key, 1, now())
  on conflict (key) do update
  set request_count = case
      when limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
      else limits.window_started_at
    end
  returning request_count into next_count;
  return next_count <= p_limit;
end;
$$;

create table if not exists public.campusconnect_group_teams (
  id uuid primary key default gen_random_uuid(),
  parent_group text not null check (parent_group in ('Ideate Group', 'Hackathon Group', 'Project Group', 'Study Group')),
  team_name text not null check (char_length(team_name) between 1 and 100),
  team_leader_id uuid not null references auth.users(id) on delete cascade,
  team_lead_name text not null check (char_length(team_lead_name) between 1 and 100),
  requirements text not null check (char_length(requirements) between 1 and 1000),
  capacity integer not null check (capacity between 2 and 20),
  remarks text not null default '' check (char_length(remarks) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campusconnect_group_members (
  team_id uuid not null references public.campusconnect_group_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table if not exists public.campusconnect_group_join_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campusconnect_group_teams(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_id, requester_id)
);

create table if not exists public.campusconnect_saved_teams (
  user_id uuid not null references auth.users(id) on delete cascade,
  team_id uuid not null references public.campusconnect_group_teams(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, team_id)
);

create table if not exists public.campusconnect_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('group_join_requested', 'group_join_accepted', 'group_join_declined', 'group_join_cancelled')),
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists campusconnect_notifications_user_created_idx
  on public.campusconnect_notifications(user_id, created_at desc);
create index if not exists campusconnect_join_requests_requester_idx
  on public.campusconnect_group_join_requests(requester_id, updated_at desc);

create or replace function public.campusconnect_request_to_join(p_team_id uuid, p_requester_id uuid)
returns public.campusconnect_group_join_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  team public.campusconnect_group_teams;
  existing public.campusconnect_group_join_requests;
  member_count integer;
  result public.campusconnect_group_join_requests;
begin
  select * into team from public.campusconnect_group_teams where id = p_team_id for update;
  if not found then raise exception 'TEAM_NOT_FOUND'; end if;
  if team.team_leader_id = p_requester_id then raise exception 'OWN_TEAM'; end if;
  if exists (select 1 from public.campusconnect_group_members where team_id = p_team_id and user_id = p_requester_id) then
    raise exception 'ALREADY_MEMBER';
  end if;
  select count(*) into member_count from public.campusconnect_group_members where team_id = p_team_id;
  if member_count >= team.capacity then raise exception 'TEAM_FULL'; end if;
  select * into existing from public.campusconnect_group_join_requests
    where team_id = p_team_id and requester_id = p_requester_id for update;
  if found and existing.status in ('pending', 'accepted') then raise exception 'DUPLICATE_REQUEST'; end if;
  insert into public.campusconnect_group_join_requests (team_id, requester_id, status)
  values (p_team_id, p_requester_id, 'pending')
  on conflict (team_id, requester_id) do update
    set status = 'pending', updated_at = now()
  returning * into result;
  return result;
end;
$$;

create or replace function public.campusconnect_respond_join_request(
  p_request_id uuid,
  p_leader_id uuid,
  p_decision text
) returns public.campusconnect_group_join_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  request_row public.campusconnect_group_join_requests;
  team public.campusconnect_group_teams;
  member_count integer;
begin
  if p_decision not in ('accepted', 'declined') then raise exception 'INVALID_DECISION'; end if;
  select * into request_row from public.campusconnect_group_join_requests where id = p_request_id for update;
  if not found or request_row.status <> 'pending' then raise exception 'REQUEST_NOT_PENDING'; end if;
  select * into team from public.campusconnect_group_teams where id = request_row.team_id for update;
  if not found or team.team_leader_id <> p_leader_id then raise exception 'NOT_TEAM_LEADER'; end if;
  if p_decision = 'accepted' then
    select count(*) into member_count from public.campusconnect_group_members where team_id = team.id;
    if member_count >= team.capacity then raise exception 'TEAM_FULL'; end if;
    insert into public.campusconnect_group_members (team_id, user_id)
    values (team.id, request_row.requester_id)
    on conflict do nothing;
  end if;
  update public.campusconnect_group_join_requests
    set status = p_decision, updated_at = now()
    where id = request_row.id returning * into request_row;
  return request_row;
end;
$$;

create or replace function public.campusconnect_cancel_join_request(p_request_id uuid, p_requester_id uuid)
returns public.campusconnect_group_join_requests
language plpgsql
security definer
set search_path = public
as $$
declare result public.campusconnect_group_join_requests;
begin
  update public.campusconnect_group_join_requests
    set status = 'cancelled', updated_at = now()
    where id = p_request_id and requester_id = p_requester_id and status = 'pending'
    returning * into result;
  if result.id is null then raise exception 'REQUEST_NOT_PENDING'; end if;
  return result;
end;
$$;

create or replace function public.campusconnect_update_team(
  p_team_id uuid,
  p_leader_id uuid,
  p_team_name text,
  p_requirements text,
  p_capacity integer,
  p_remarks text
) returns public.campusconnect_group_teams
language plpgsql
security definer
set search_path = public
as $$
declare
  team public.campusconnect_group_teams;
  member_count integer;
begin
  select * into team from public.campusconnect_group_teams where id = p_team_id for update;
  if not found or team.team_leader_id <> p_leader_id then raise exception 'NOT_TEAM_LEADER'; end if;
  select count(*) into member_count from public.campusconnect_group_members where team_id = p_team_id;
  if member_count > p_capacity then raise exception 'CAPACITY_BELOW_MEMBERS'; end if;
  update public.campusconnect_group_teams
    set team_name = p_team_name, requirements = p_requirements, capacity = p_capacity,
      remarks = p_remarks, updated_at = now()
    where id = p_team_id returning * into team;
  return team;
end;
$$;

alter table public.campusconnect_student_identities enable row level security;
alter table public.campusconnect_rate_limits enable row level security;
alter table public.campusconnect_group_teams enable row level security;
alter table public.campusconnect_group_members enable row level security;
alter table public.campusconnect_group_join_requests enable row level security;
alter table public.campusconnect_saved_teams enable row level security;
alter table public.campusconnect_notifications enable row level security;

revoke all on public.campusconnect_student_identities, public.campusconnect_rate_limits,
  public.campusconnect_group_teams, public.campusconnect_group_members,
  public.campusconnect_group_join_requests, public.campusconnect_saved_teams,
  public.campusconnect_notifications from public, anon, authenticated;
revoke all on function public.campusconnect_consume_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.campusconnect_request_to_join(uuid, uuid) from public, anon, authenticated;
revoke all on function public.campusconnect_respond_join_request(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.campusconnect_cancel_join_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.campusconnect_update_team(uuid, uuid, text, text, integer, text) from public, anon, authenticated;
grant all on public.campusconnect_student_identities, public.campusconnect_rate_limits,
  public.campusconnect_group_teams, public.campusconnect_group_members,
  public.campusconnect_group_join_requests, public.campusconnect_saved_teams,
  public.campusconnect_notifications to service_role;
grant execute on function public.campusconnect_consume_rate_limit(text, integer, integer) to service_role;
grant execute on function public.campusconnect_request_to_join(uuid, uuid) to service_role;
grant execute on function public.campusconnect_respond_join_request(uuid, uuid, text) to service_role;
grant execute on function public.campusconnect_cancel_join_request(uuid, uuid) to service_role;
grant execute on function public.campusconnect_update_team(uuid, uuid, text, text, integer, text) to service_role;
