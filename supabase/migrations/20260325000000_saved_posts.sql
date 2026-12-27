begin;

create table if not exists public.campusconnect_saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_key text not null references public.kv_store_706caf0e(key) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, post_key),
  check (left(post_key, 5) = 'post:' and length(post_key) > 5)
);

create index if not exists campusconnect_saved_posts_post_key_idx
  on public.campusconnect_saved_posts (post_key);

alter table public.campusconnect_saved_posts enable row level security;
revoke all on public.campusconnect_saved_posts from public, anon, authenticated;
grant select, insert, delete on public.campusconnect_saved_posts to service_role;

commit;
