create table if not exists public.students (
  user_id uuid primary key references auth.users(id) on delete cascade,
  roll_number text not null unique,
  email text not null unique,
  created_at timestamptz not null default now(),
  constraint students_email_lowercase check (email = lower(email))
);

insert into public.students (user_id, roll_number, email)
select user_id, roll_number, email
from public.campusconnect_student_identities
on conflict (user_id) do nothing;

create table if not exists public.rate_limits (
  key text primary key,
  request_count integer not null check (request_count > 0),
  window_started_at timestamptz not null
);

create or replace function public.consume_rate_limit(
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
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'INVALID_RATE_LIMIT';
  end if;

  insert into public.rate_limits as limits (key, request_count, window_started_at)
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

alter table public.students enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.students, public.rate_limits from public, anon, authenticated;
revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;

grant all on public.students, public.rate_limits to service_role;
grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;

insert into storage.buckets (id, name, public)
values ('make-706caf0e-attachments', 'make-706caf0e-attachments', false)
on conflict (id) do update set public = false;

delete from public.kv_store_706caf0e
where key like 'section-request:%';
