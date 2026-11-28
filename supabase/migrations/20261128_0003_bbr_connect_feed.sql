-- BBR Connect, step 2 (v0.7b): follow requests, shared workouts, likes and comments.
-- A shared workout is a copy made when you tap Share. Private data in bbr_records is never read here.

-- Follow requests. Following is one-way and must be accepted by the person being followed.
create table if not exists public.follows (
  follower uuid not null default auth.uid() references auth.users (id) on delete cascade,
  followee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (follower, followee),
  check (follower <> followee)
);

create index if not exists follows_followee on public.follows (followee, status);

-- New requests always start as pending; only the person being followed can accept.
create or replace function public.follows_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.accepted_at := null;
    new.created_at := now();
  else
    new.follower := old.follower;
    new.followee := old.followee;
    new.created_at := old.created_at;
    if new.status = 'accepted' and old.status <> 'accepted' then
      new.accepted_at := now();
    elsif new.status = 'pending' and old.status = 'accepted' then
      raise exception 'An accepted follow cannot go back to pending';
    end if;
  end if;
  return new;
end;
$$;

create trigger follows_guard
  before insert or update on public.follows
  for each row execute function public.follows_guard();

alter table public.follows enable row level security;
revoke all on public.follows from anon;
revoke all on public.follows from authenticated;
grant select, insert, delete on public.follows to authenticated;
grant update (status) on public.follows to authenticated;

create policy "Follows: either person can read" on public.follows
  for select to authenticated using (follower = (select auth.uid()) or followee = (select auth.uid()));
create policy "Follows: request as yourself" on public.follows
  for insert to authenticated with check (follower = (select auth.uid()));
create policy "Follows: accept requests to you" on public.follows
  for update to authenticated using (followee = (select auth.uid())) with check (followee = (select auth.uid()));
create policy "Follows: either person can end it" on public.follows
  for delete to authenticated using (follower = (select auth.uid()) or followee = (select auth.uid()));

-- Shared workouts.
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The workout's sync id on the author's devices, so the post can be updated or deleted with it.
  workout_uid text not null check (char_length(workout_uid) between 1 and 200),
  workout jsonb not null check (jsonb_typeof(workout) = 'object' and pg_column_size(workout) < 100000),
  caption text not null default '' check (char_length(caption) <= 500),
  comments_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (author, workout_uid)
);

create index if not exists posts_author_created on public.posts (author, created_at desc);

create or replace function public.posts_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.author := old.author;
    new.workout_uid := old.workout_uid;
    new.created_at := old.created_at;
  else
    new.created_at := now();
  end if;
  return new;
end;
$$;

create trigger posts_touch
  before insert or update on public.posts
  for each row execute function public.posts_touch();

-- Can the signed-in person see this author's posts? Yes for the author and accepted followers.
-- These helpers run with the caller's rights, so row-level security still applies inside them.
create or replace function public.bbr_can_see_author(author uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select author = (select auth.uid())
    or exists (
      select 1 from public.follows f
      where f.follower = (select auth.uid()) and f.followee = author and f.status = 'accepted'
    );
$$;

create or replace function public.bbr_can_see_post(post uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  -- posts' own read policy already limits this to posts the caller can see.
  select exists (select 1 from public.posts p where p.id = post);
$$;

revoke execute on function public.bbr_can_see_author(uuid) from public, anon;
revoke execute on function public.bbr_can_see_post(uuid) from public, anon;
grant execute on function public.bbr_can_see_author(uuid) to authenticated;
grant execute on function public.bbr_can_see_post(uuid) to authenticated;

alter table public.posts enable row level security;
revoke all on public.posts from anon;
revoke all on public.posts from authenticated;
grant select, insert, delete on public.posts to authenticated;
grant update (workout, caption, comments_enabled) on public.posts to authenticated;

create policy "Posts: author and accepted followers can read" on public.posts
  for select to authenticated using (public.bbr_can_see_author(author));
create policy "Posts: share as yourself" on public.posts
  for insert to authenticated with check (author = (select auth.uid()));
create policy "Posts: change own" on public.posts
  for update to authenticated using (author = (select auth.uid())) with check (author = (select auth.uid()));
create policy "Posts: delete own" on public.posts
  for delete to authenticated using (author = (select auth.uid()));

-- Likes: one per person per post, only on posts you can see.
create table if not exists public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.likes enable row level security;
revoke all on public.likes from anon;
revoke all on public.likes from authenticated;
grant select, insert, delete on public.likes to authenticated;

create policy "Likes: readable with the post" on public.likes
  for select to authenticated using (public.bbr_can_see_post(post_id));
create policy "Likes: like what you can see" on public.likes
  for insert to authenticated with check (user_id = (select auth.uid()) and public.bbr_can_see_post(post_id));
create policy "Likes: remove own" on public.likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- Comments: up to 500 characters, only on posts you can see and that allow comments.
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists comments_post_created on public.comments (post_id, created_at);

create or replace function public.bbr_post_open_for_comments(post uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = post and p.comments_enabled
  );
$$;

create or replace function public.bbr_is_post_author(post uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (select 1 from public.posts p where p.id = post and p.author = (select auth.uid()));
$$;

revoke execute on function public.bbr_post_open_for_comments(uuid) from public, anon;
revoke execute on function public.bbr_is_post_author(uuid) from public, anon;
grant execute on function public.bbr_post_open_for_comments(uuid) to authenticated;
grant execute on function public.bbr_is_post_author(uuid) to authenticated;

alter table public.comments enable row level security;
revoke all on public.comments from anon;
revoke all on public.comments from authenticated;
grant select, insert, delete on public.comments to authenticated;

create policy "Comments: readable with the post" on public.comments
  for select to authenticated using (public.bbr_can_see_post(post_id));
create policy "Comments: comment where allowed" on public.comments
  for insert to authenticated with check (author = (select auth.uid()) and public.bbr_post_open_for_comments(post_id));
create policy "Comments: own or on your post can be deleted" on public.comments
  for delete to authenticated using (author = (select auth.uid()) or public.bbr_is_post_author(post_id));

-- Follower and following counts for a profile card (counts only, never the lists).
create or replace function public.follow_counts(person uuid)
returns table (followers bigint, following bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.follows where followee = person and status = 'accepted'),
    (select count(*) from public.follows where follower = person and status = 'accepted');
$$;

revoke execute on function public.follow_counts(uuid) from public, anon;
grant execute on function public.follow_counts(uuid) to authenticated;

-- Profile showcase: training focus tags (up to 3), featured lifts (up to 3, picked by the member)
-- and training stats (shown only when the member turns them on). Training facts only.
alter table public.profiles
  add column if not exists focus text[] not null default '{}'
    check (cardinality(focus) <= 3 and focus <@ array['Strength', 'Hypertrophy', 'Powerlifting', 'Olympic lifting', 'Running', 'Cycling', 'Conditioning', 'Mobility', 'Calisthenics', 'Sport']),
  add column if not exists featured jsonb not null default '[]'
    check (jsonb_typeof(featured) = 'array' and jsonb_array_length(featured) <= 3 and pg_column_size(featured) < 2000),
  add column if not exists stats jsonb
    check (stats is null or (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 500));

grant update (focus, featured, stats) on public.profiles to authenticated;
