-- BBR Connect, step 3 (v0.7c): block, mute, report, moderation (hide and suspend) and spam limits.

-- ---------- Admins ----------
-- Admins review reports. The first admin is the app owner: the one confirmed account that exists
-- while the single-owner sign-up lock is on. More admins can only be added from the Supabase dashboard.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon;
revoke all on public.admins from authenticated;
grant select on public.admins to authenticated;
create policy "Admins: see your own row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

insert into public.admins (user_id)
select id from auth.users where email_confirmed_at is not null order by created_at limit 1
on conflict do nothing;

create or replace function public.bbr_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- ---------- Blocks and mutes ----------
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon;
revoke all on public.blocks from authenticated;
grant select, insert, delete on public.blocks to authenticated;
create policy "Blocks: your own list" on public.blocks
  for select to authenticated using (blocker = (select auth.uid()));
create policy "Blocks: block as yourself" on public.blocks
  for insert to authenticated with check (blocker = (select auth.uid()));
create policy "Blocks: unblock" on public.blocks
  for delete to authenticated using (blocker = (select auth.uid()));

-- Mutes hide someone's posts from your feed. They are never told.
create table if not exists public.mutes (
  muter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  muted uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter, muted),
  check (muter <> muted)
);
alter table public.mutes enable row level security;
revoke all on public.mutes from anon;
revoke all on public.mutes from authenticated;
grant select, insert, delete on public.mutes to authenticated;
create policy "Mutes: your own list" on public.mutes
  for select to authenticated using (muter = (select auth.uid()));
create policy "Mutes: mute as yourself" on public.mutes
  for insert to authenticated with check (muter = (select auth.uid()));
create policy "Mutes: unmute" on public.mutes
  for delete to authenticated using (muter = (select auth.uid()));

-- Either person blocked the other. Checked for both directions, so a blocked person never learns of it from an error.
create or replace function public.bbr_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;

-- People you blocked, with names (their profiles are otherwise hidden from you), so you can unblock.
create or replace function public.my_blocked_people()
returns table (user_id uuid, username text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.blocked, coalesce(p.username, 'member'), coalesce(p.display_name, 'BBR member')
  from public.blocks b left join public.profiles p on p.user_id = b.blocked
  where b.blocker = (select auth.uid())
  order by b.created_at desc;
$$;

-- Blocking ends any follow between the two people, both ways.
create or replace function public.blocks_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows
  where (follower = new.blocker and followee = new.blocked)
     or (follower = new.blocked and followee = new.blocker);
  return new;
end;
$$;

create trigger blocks_after_insert
  after insert on public.blocks
  for each row execute function public.blocks_after_insert();

-- ---------- Suspensions and hidden content ----------
create table if not exists public.suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now()
);
alter table public.suspensions enable row level security;
revoke all on public.suspensions from anon;
revoke all on public.suspensions from authenticated;
grant select on public.suspensions to authenticated;
create policy "Suspensions: see your own" on public.suspensions
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.bbr_suspended(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.suspensions where user_id = u);
$$;

alter table public.posts add column if not exists hidden_at timestamptz;
alter table public.comments add column if not exists hidden_at timestamptz;

-- ---------- Read and write rules with blocks, suspensions and hidden content ----------
drop policy if exists "Profiles: members can read" on public.profiles;
create policy "Profiles: members can read" on public.profiles
  for select to authenticated using (
    user_id = (select auth.uid())
    or (not public.bbr_blocked((select auth.uid()), user_id) and not public.bbr_suspended(user_id))
  );

drop policy if exists "Follows: request as yourself" on public.follows;
create policy "Follows: request as yourself" on public.follows
  for insert to authenticated with check (
    follower = (select auth.uid())
    and not public.bbr_blocked(follower, followee)
    and not public.bbr_suspended(follower)
  );

drop policy if exists "Posts: author and accepted followers can read" on public.posts;
create policy "Posts: author and accepted followers can read" on public.posts
  for select to authenticated using (
    author = (select auth.uid())
    or (public.bbr_can_see_author(author) and hidden_at is null and not public.bbr_suspended(author))
  );

drop policy if exists "Posts: share as yourself" on public.posts;
create policy "Posts: share as yourself" on public.posts
  for insert to authenticated with check (author = (select auth.uid()) and not public.bbr_suspended(author));

drop policy if exists "Likes: readable with the post" on public.likes;
create policy "Likes: readable with the post" on public.likes
  for select to authenticated using (
    public.bbr_can_see_post(post_id) and not public.bbr_blocked((select auth.uid()), user_id)
  );

drop policy if exists "Likes: like what you can see" on public.likes;
create policy "Likes: like what you can see" on public.likes
  for insert to authenticated with check (
    user_id = (select auth.uid()) and public.bbr_can_see_post(post_id) and not public.bbr_suspended(user_id)
  );

drop policy if exists "Comments: readable with the post" on public.comments;
create policy "Comments: readable with the post" on public.comments
  for select to authenticated using (
    public.bbr_can_see_post(post_id)
    and (
      author = (select auth.uid())
      or (hidden_at is null and not public.bbr_blocked((select auth.uid()), author) and not public.bbr_suspended(author))
    )
  );

drop policy if exists "Comments: comment where allowed" on public.comments;
create policy "Comments: comment where allowed" on public.comments
  for insert to authenticated with check (
    author = (select auth.uid()) and public.bbr_post_open_for_comments(post_id) and not public.bbr_suspended(author)
  );

-- ---------- Reports ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile')),
  -- Post id, comment id, or the reported member's user id.
  target_id uuid not null,
  -- Who wrote the reported content; filled in by the server.
  target_user uuid references auth.users (id) on delete cascade,
  reason text not null check (reason in ('spam', 'harassment', 'unsafe', 'inappropriate', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter, target_type, target_id)
);

create index if not exists reports_open on public.reports (status, created_at);

create or replace function public.reports_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  new.reporter := auth.uid();
  new.status := 'open';
  new.resolved_at := null;
  new.created_at := now();
  if new.target_type = 'post' then
    select author into owner from public.posts where id = new.target_id;
  elsif new.target_type = 'comment' then
    select author into owner from public.comments where id = new.target_id;
  else
    select user_id into owner from public.profiles where user_id = new.target_id;
  end if;
  if owner is null then
    raise exception 'Nothing to report: it may have been deleted';
  end if;
  if owner = new.reporter then
    raise exception 'You cannot report yourself';
  end if;
  new.target_user := owner;
  return new;
end;
$$;

create trigger reports_before_insert
  before insert on public.reports
  for each row execute function public.reports_before_insert();

alter table public.reports enable row level security;
revoke all on public.reports from anon;
revoke all on public.reports from authenticated;
grant select, insert on public.reports to authenticated;
create policy "Reports: see your own" on public.reports
  for select to authenticated using (reporter = (select auth.uid()));
create policy "Reports: report as yourself" on public.reports
  for insert to authenticated with check (reporter = (select auth.uid()));

-- Open reports for admins, with a short preview of what was reported and who reported it.
create or replace function public.admin_open_reports()
returns table (
  id uuid, target_type text, target_id uuid, target_user uuid, target_username text, reporter_username text,
  reason text, details text, created_at timestamptz, preview text, hidden boolean, suspended boolean, reports_on_target bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.bbr_is_admin() then
    raise exception 'Admins only';
  end if;
  return query
  select r.id, r.target_type, r.target_id, r.target_user,
    tp.username, rp.username, r.reason, r.details, r.created_at,
    case r.target_type
      when 'post' then left(coalesce((select coalesce(p.workout ->> 'name', '') || ': ' || p.caption from public.posts p where p.id = r.target_id), '(deleted)'), 300)
      when 'comment' then left(coalesce((select c.body from public.comments c where c.id = r.target_id), '(deleted)'), 300)
      else left(coalesce(tp.display_name || ': ' || tp.bio, '(deleted)'), 300)
    end,
    case r.target_type
      when 'post' then exists (select 1 from public.posts p where p.id = r.target_id and p.hidden_at is not null)
      when 'comment' then exists (select 1 from public.comments c where c.id = r.target_id and c.hidden_at is not null)
      else false
    end,
    public.bbr_suspended(r.target_user),
    (select count(*) from public.reports r2 where r2.target_type = r.target_type and r2.target_id = r.target_id)
  from public.reports r
  left join public.profiles tp on tp.user_id = r.target_user
  left join public.profiles rp on rp.user_id = r.reporter
  where r.status = 'open'
  order by r.created_at
  limit 200;
end;
$$;

-- Act on a report: dismiss it, hide the post or comment, or suspend its author. Other open reports
-- on the same target are closed with it.
create or replace function public.admin_resolve_report(report uuid, action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports;
begin
  if not public.bbr_is_admin() then
    raise exception 'Admins only';
  end if;
  select * into r from public.reports where id = report;
  if r.id is null then
    raise exception 'Report not found';
  end if;
  if action = 'hide' then
    if r.target_type = 'post' then
      update public.posts set hidden_at = now() where id = r.target_id;
    elsif r.target_type = 'comment' then
      update public.comments set hidden_at = now() where id = r.target_id;
    else
      raise exception 'Profiles cannot be hidden; suspend the account instead';
    end if;
  elsif action = 'suspend' then
    if r.target_user = (select auth.uid()) then
      raise exception 'You cannot suspend yourself';
    end if;
    insert into public.suspensions (user_id, reason) values (r.target_user, r.reason) on conflict (user_id) do nothing;
  elsif action <> 'dismiss' then
    raise exception 'Unknown action';
  end if;
  update public.reports
  set status = case when action = 'dismiss' then 'dismissed' else 'actioned' end, resolved_at = now()
  where status = 'open' and target_type = r.target_type and target_id = r.target_id;
end;
$$;

-- Undo a suspension.
create or replace function public.admin_unsuspend(member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.bbr_is_admin() then
    raise exception 'Admins only';
  end if;
  delete from public.suspensions where user_id = member;
end;
$$;

-- ---------- Spam limits ----------
-- Refuses an insert when the signed-in member already made `limit` rows in the table within the window.
create or replace function public.bbr_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who_col text := tg_argv[0];
  max_rows int := tg_argv[1]::int;
  win interval := tg_argv[2]::interval;
  n int;
begin
  execute format('select count(*) from public.%I where %I = $1 and created_at > now() - $2', tg_table_name, who_col)
    into n using auth.uid(), win;
  if n >= max_rows then
    raise exception 'Slow down: too many in a short time. Try again later.';
  end if;
  return new;
end;
$$;

create trigger posts_rate_limit before insert on public.posts
  for each row execute function public.bbr_rate_limit('author', '20', '1 hour');
create trigger comments_rate_limit before insert on public.comments
  for each row execute function public.bbr_rate_limit('author', '30', '1 hour');
create trigger likes_rate_limit before insert on public.likes
  for each row execute function public.bbr_rate_limit('user_id', '300', '1 hour');
create trigger follows_rate_limit before insert on public.follows
  for each row execute function public.bbr_rate_limit('follower', '50', '1 hour');
create trigger reports_rate_limit before insert on public.reports
  for each row execute function public.bbr_rate_limit('reporter', '20', '1 day');

-- ---------- Function access ----------
revoke execute on function public.bbr_is_admin() from public, anon;
revoke execute on function public.bbr_blocked(uuid, uuid) from public, anon;
revoke execute on function public.bbr_suspended(uuid) from public, anon;
revoke execute on function public.my_blocked_people() from public, anon;
revoke execute on function public.admin_open_reports() from public, anon;
revoke execute on function public.admin_resolve_report(uuid, text) from public, anon;
revoke execute on function public.admin_unsuspend(uuid) from public, anon;
revoke execute on function public.blocks_after_insert() from public, anon, authenticated;
revoke execute on function public.reports_before_insert() from public, anon, authenticated;
revoke execute on function public.bbr_rate_limit() from public, anon, authenticated;
grant execute on function public.bbr_is_admin() to authenticated;
grant execute on function public.bbr_blocked(uuid, uuid) to authenticated;
grant execute on function public.bbr_suspended(uuid) to authenticated;
grant execute on function public.my_blocked_people() to authenticated;
grant execute on function public.admin_open_reports() to authenticated;
grant execute on function public.admin_resolve_report(uuid, text) to authenticated;
grant execute on function public.admin_unsuspend(uuid) to authenticated;
