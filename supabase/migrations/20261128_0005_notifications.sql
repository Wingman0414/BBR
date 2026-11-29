-- v0.7e Notifications: in-app notifications for likes, comments and follows, and Web Push
-- (rest timer alarm, morning reminder, social alerts) to devices that allowed notifications.
-- Health data never goes into a notification: only names, workout titles and fixed wording.

-- ---------- In-app notifications ----------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null references auth.users (id) on delete cascade,
  actor uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('like', 'comment', 'follow_request', 'follow_accepted')),
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (recipient <> actor)
);

create index if not exists notifications_recipient_created on public.notifications (recipient, created_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon;
revoke all on public.notifications from authenticated;
-- Members never create notifications themselves: only the triggers below do.
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "Notifications: read your own" on public.notifications
  for select to authenticated using (recipient = (select auth.uid()));
create policy "Notifications: mark your own read" on public.notifications
  for update to authenticated using (recipient = (select auth.uid())) with check (recipient = (select auth.uid()));
create policy "Notifications: clear your own" on public.notifications
  for delete to authenticated using (recipient = (select auth.uid()));

-- ---------- Push settings, devices and the send queue ----------

-- Which alerts a member wants. Rest and morning alerts are scheduled by the member's own app;
-- social alerts are queued by the server, so their switch lives here.
create table if not exists public.push_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  rest boolean not null default true,
  social boolean not null default true,
  morning boolean not null default false,
  -- Local time of the morning reminder, HH:MM.
  morning_time text not null default '07:00' check (morning_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  updated_at timestamptz not null default now()
);

alter table public.push_settings enable row level security;
revoke all on public.push_settings from anon;
revoke all on public.push_settings from authenticated;
grant select, insert, delete on public.push_settings to authenticated;
grant update (rest, social, morning, morning_time, updated_at) on public.push_settings to authenticated;

create policy "Push settings: own only" on public.push_settings
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A browser or home-screen app that allowed notifications. The endpoint is only usable with the server's private key.
create table if not exists public.push_devices (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);

create index if not exists push_devices_user on public.push_devices (user_id);

alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon;
revoke all on public.push_devices from authenticated;
grant select, insert, delete on public.push_devices to authenticated;
grant update (p256dh, auth) on public.push_devices to authenticated;

create policy "Push devices: own only" on public.push_devices
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Messages waiting to be pushed. The app adds rest and morning alerts for its own member; social alerts come from triggers.
create table if not exists public.push_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('rest', 'morning', 'social')),
  -- Replaces an earlier notification with the same tag on the device (one rest alarm at a time).
  tag text not null default '' check (char_length(tag) <= 100),
  title text not null check (char_length(title) between 1 and 80),
  body text not null default '' check (char_length(body) <= 200),
  url text not null default '' check (char_length(url) <= 200 and url !~ '^[a-z]+:'),
  fire_at timestamptz not null default now(),
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists push_queue_due on public.push_queue (fire_at) where claimed_at is null;
create index if not exists push_queue_user on public.push_queue (user_id, kind);

create or replace function public.push_queue_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    -- From the app: only your own rest and morning alerts, within the next 8 days, never already claimed.
    if new.kind not in ('rest', 'morning') then
      raise exception 'Only rest and morning alerts can be scheduled from the app';
    end if;
    if new.fire_at < now() - interval '1 minute' or new.fire_at > now() + interval '8 days' then
      raise exception 'Alerts must be within the next 8 days';
    end if;
    new.claimed_at := null;
    new.created_at := now();
  end if;
  return new;
end;
$$;

create trigger push_queue_guard
  before insert or update on public.push_queue
  for each row execute function public.push_queue_guard();

-- Rate limit: at most 300 alerts waiting per member, so a faulty device cannot flood the queue.
create or replace function public.push_queue_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.push_queue q where q.user_id = new.user_id and q.claimed_at is null) >= 300 then
    raise exception 'Too many alerts waiting';
  end if;
  return new;
end;
$$;

revoke execute on function public.push_queue_limit() from public, anon, authenticated;

create trigger push_queue_limit
  before insert on public.push_queue
  for each row execute function public.push_queue_limit();

alter table public.push_queue enable row level security;
revoke all on public.push_queue from anon;
revoke all on public.push_queue from authenticated;
grant select, insert, delete on public.push_queue to authenticated;
grant update (title, body, url, tag, fire_at) on public.push_queue to authenticated;

create policy "Push queue: read own" on public.push_queue
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Push queue: schedule own" on public.push_queue
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Push queue: change own unsent" on public.push_queue
  for update to authenticated using (user_id = (select auth.uid()) and claimed_at is null) with check (user_id = (select auth.uid()));
create policy "Push queue: cancel own" on public.push_queue
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- Triggers that create notifications ----------

-- The display name shown in a notification, e.g. "@sam".
create or replace function public.bbr_handle(person uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select '@' || p.username from public.profiles p where p.user_id = person), 'Someone');
$$;

revoke execute on function public.bbr_handle(uuid) from public, anon, authenticated;

-- Adds an in-app notification and, if the recipient wants social alerts, a push.
create or replace function public.bbr_notify(
  p_recipient uuid, p_actor uuid, p_kind text, p_post uuid, p_comment uuid, p_title text, p_body text, p_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_recipient is null or p_actor is null or p_recipient = p_actor then
    return;
  end if;
  insert into public.notifications (recipient, actor, kind, post_id, comment_id)
  values (p_recipient, p_actor, p_kind, p_post, p_comment);
  if coalesce((select s.social from public.push_settings s where s.user_id = p_recipient), true)
     and exists (select 1 from public.push_devices d where d.user_id = p_recipient)
     and (select count(*) from public.push_queue q where q.user_id = p_recipient and q.claimed_at is null) < 300 then
    insert into public.push_queue (user_id, kind, tag, title, body, url)
    values (p_recipient, 'social', 'social-' || p_kind, left(p_title, 80), left(p_body, 200), p_url);
  end if;
end;
$$;

revoke execute on function public.bbr_notify(uuid, uuid, text, uuid, uuid, text, text, text) from public, anon, authenticated;

create or replace function public.bbr_workout_title(post uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(left(p.workout ->> 'name', 40), ''), 'workout') from public.posts p where p.id = post;
$$;

revoke execute on function public.bbr_workout_title(uuid) from public, anon, authenticated;

create or replace function public.notify_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select p.author into owner from public.posts p where p.id = new.post_id;
  -- Liking, unliking and liking again only notifies once.
  if exists (select 1 from public.notifications n where n.kind = 'like' and n.post_id = new.post_id and n.actor = new.user_id) then
    return new;
  end if;
  perform public.bbr_notify(owner, new.user_id, 'like', new.post_id, null,
    public.bbr_handle(new.user_id) || ' liked your workout', public.bbr_workout_title(new.post_id), 'feed');
  return new;
end;
$$;

create or replace function public.notify_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select p.author into owner from public.posts p where p.id = new.post_id;
  perform public.bbr_notify(owner, new.author, 'comment', new.post_id, new.id,
    public.bbr_handle(new.author) || ' commented on your workout', public.bbr_workout_title(new.post_id), 'feed');
  return new;
end;
$$;

create or replace function public.notify_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.bbr_notify(new.followee, new.follower, 'follow_request', null, null,
      public.bbr_handle(new.follower) || ' asked to follow you', 'Open People to accept or decline.', 'people');
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status <> 'accepted' then
    delete from public.notifications n
      where n.kind = 'follow_request' and n.recipient = new.followee and n.actor = new.follower;
    perform public.bbr_notify(new.follower, new.followee, 'follow_accepted', null, null,
      public.bbr_handle(new.followee) || ' accepted your follow request', '', 'feed');
  elsif tg_op = 'DELETE' then
    -- A cancelled or declined request disappears from the list.
    delete from public.notifications n
      where n.kind = 'follow_request' and n.recipient = old.followee and n.actor = old.follower;
  end if;
  return null;
end;
$$;

revoke execute on function public.notify_like() from public, anon, authenticated;
revoke execute on function public.notify_comment() from public, anon, authenticated;
revoke execute on function public.notify_follow() from public, anon, authenticated;

create trigger notify_like after insert on public.likes for each row execute function public.notify_like();
create trigger notify_comment after insert on public.comments for each row execute function public.notify_comment();
create trigger notify_follow after insert or update or delete on public.follows for each row execute function public.notify_follow();

-- ---------- Server-only settings for the push sender ----------

-- Holds the VAPID key pair (created by the bbr-push function on first use) and the secret the scheduler
-- uses to call that function. No member can read this table; only the server's own service role can.
create table if not exists public.bbr_push_private (
  id int primary key default 1 check (id = 1),
  cron_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  vapid jsonb,
  public_key text
);

alter table public.bbr_push_private enable row level security;
revoke all on public.bbr_push_private from anon;
revoke all on public.bbr_push_private from authenticated;
insert into public.bbr_push_private (id) values (1) on conflict (id) do nothing;

-- The VAPID public key is public by design: browsers need it to allow notifications.
create or replace function public.bbr_push_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public_key from public.bbr_push_private where id = 1;
$$;

revoke execute on function public.bbr_push_public_key() from public, anon;
grant execute on function public.bbr_push_public_key() to authenticated;

-- Called every few seconds by pg_cron (see supabase/setup/push-scheduler.sql). Only wakes the
-- bbr-push function when something is due, so the free plan's function allowance is not used up.
create or replace function public.bbr_push_tick(function_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
begin
  if not exists (select 1 from public.push_queue q where q.claimed_at is null and q.fire_at <= now() + interval '4 seconds') then
    -- Alerts that were claimed but never sent are tidied up after a day.
    delete from public.push_queue q where q.claimed_at < now() - interval '1 day';
    return;
  end if;
  select cron_secret into secret from public.bbr_push_private where id = 1;
  perform net.http_post(
    url := function_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-bbr-cron', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$$;

revoke execute on function public.bbr_push_tick(text) from public, anon, authenticated;
