-- Checks for notifications and the push queue. Any failed check raises an error and stops the run.
\set ON_ERROR_STOP on
set client_min_messages = warning;

create function pg_temp.expect_error(stmt text, pattern text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm !~* pattern then raise exception 'Expected error like "%", got "%" for: %', pattern, sqlerrm, stmt; end if;
    return;
  end;
  raise exception 'Expected an error for: %', stmt;
end $$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'Check failed: %', what; end if;
end $$;
create function pg_temp.as_user(id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', id, false);
end $$;
grant execute on all functions in schema pg_temp to public;

-- A = alex, B = follower, C = stranger.
alter table auth.users disable trigger bbr_single_owner;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a@test.invalid', now(), '{"age_confirmed":"true","terms_version":"t"}'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b@test.invalid', now(), '{"age_confirmed":"true","terms_version":"t"}'),
  ('cccccccc-0000-0000-0000-000000000000', 'c@test.invalid', now(), '{"age_confirmed":"true","terms_version":"t"}');

set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.profiles (username, display_name) values ('alex', 'Alex');
insert into public.posts (workout_uid, workout) values ('w-1', '{"v":1,"name":"Push A"}');
-- A's phone allowed alerts.
insert into public.push_devices (endpoint, p256dh, auth) values ('https://web.push.apple.com/abc', 'key', 'secret');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
insert into public.profiles (username, display_name) values ('bea', 'Bea');

-- B asks to follow A: A gets a notification and a push; B cannot see it.
insert into public.follows (followee) values ('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.notifications) = 0, 'actor cannot read the recipient notification');
select pg_temp.expect_error($$insert into public.notifications (recipient, actor, kind) values ('aaaaaaaa-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'like')$$, 'permission denied');
select pg_temp.check((select count(*) from public.push_queue) = 0, 'B cannot see pushes queued for A');
select pg_temp.expect_error($$insert into public.push_queue (kind, title) values ('social', 'Spam')$$, 'Only rest and morning');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.notifications where kind = 'follow_request') = 1, 'A sees the follow request');
select pg_temp.check((select title from public.push_queue where kind = 'social') = '@bea asked to follow you', 'social push wording');
-- Accepting replaces the request with nothing for A, and tells B.
update public.follows set status = 'accepted' where follower = 'bbbbbbbb-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) from public.notifications where kind = 'follow_request') = 0, 'accepted request leaves the list');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.notifications where kind = 'follow_accepted') = 1, 'B is told the request was accepted');
select pg_temp.check((select count(*) from public.push_queue) = 0, 'B has no device, so nothing is pushed');

-- B likes (twice, after unliking) and comments: A gets one like and one comment.
insert into public.likes (post_id) select id from public.posts;
delete from public.likes;
insert into public.likes (post_id) select id from public.posts;
insert into public.comments (post_id, body) select id, 'Strong session' from public.posts;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.notifications where kind = 'like') = 1, 'like notifies once');
select pg_temp.check((select count(*) from public.notifications where kind = 'comment') = 1, 'comment notifies');
select pg_temp.check((select title || ' / ' || body from public.push_queue where tag = 'social-comment') = '@bea commented on your workout / Push A', 'comment push names the workout, not the comment');
-- Liking your own post notifies nobody.
insert into public.likes (post_id) select id from public.posts;
select pg_temp.check((select count(*) from public.notifications where kind = 'like') = 1, 'own like does not notify');
-- A marks all read; cannot change anything else.
update public.notifications set read_at = now();
select pg_temp.check((select count(*) from public.notifications where read_at is null) = 0, 'mark read');
select pg_temp.expect_error($$update public.notifications set kind = 'like'$$, 'permission denied');
-- Deleting the comment removes its notification.
delete from public.comments;
select pg_temp.check((select count(*) from public.notifications where kind = 'comment') = 0, 'deleted comment removes its notification');

-- Social alerts off: notifications still arrive, pushes do not.
insert into public.push_settings (social) values (false);
delete from public.push_queue;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
insert into public.comments (post_id, body) select id, 'Again' from public.posts;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.notifications where kind = 'comment') = 1, 'notification kept when pushes are off');
select pg_temp.check((select count(*) from public.push_queue) = 0, 'no push when social alerts are off');

-- Rest alarm: schedule, move, cancel; only within 8 days; cannot claim or read others.
insert into public.push_queue (kind, tag, title, fire_at) values ('rest', 'bbr-rest', 'Rest is over', now() + interval '90 seconds');
update public.push_queue set fire_at = now() + interval '105 seconds' where kind = 'rest';
select pg_temp.expect_error($$update public.push_queue set claimed_at = now()$$, 'permission denied');
select pg_temp.expect_error($$insert into public.push_queue (kind, title, fire_at) values ('morning', 'Today', now() + interval '9 days')$$, 'within the next 8 days');
select pg_temp.expect_error($$insert into public.push_queue (kind, title, url) values ('rest', 'x', 'https://evil.example')$$, 'check constraint');
select pg_temp.expect_error($$insert into public.push_queue (user_id, kind, title) values ('bbbbbbbb-0000-0000-0000-000000000000', 'rest', 'x')$$, 'row-level security');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.push_queue) = 0, 'strangers see no alerts');
select pg_temp.check((select count(*) from public.push_devices) = 0, 'strangers see no devices');
delete from public.push_devices;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.push_devices) = 1, 'devices cannot be removed by others');
delete from public.push_queue where kind = 'rest';
select pg_temp.check((select count(*) from public.push_queue) = 0, 'rest alarm cancelled');

-- Server-only settings are hidden from members; the public key is readable.
select pg_temp.expect_error($$select * from public.bbr_push_private$$, 'permission denied');
select pg_temp.expect_error($$select public.bbr_push_tick('https://x')$$, 'permission denied');
select pg_temp.check((select public.bbr_push_public_key()) is null, 'no public key until the function makes one');

set role anon;
select pg_temp.expect_error($$select * from public.notifications$$, 'permission denied');
select pg_temp.expect_error($$select * from public.push_queue$$, 'permission denied');
select pg_temp.expect_error($$select public.bbr_push_public_key()$$, 'permission denied');

-- The scheduler only calls the function when something is due.
reset role;
select pg_temp.check((select char_length(cron_secret) = 64 from public.bbr_push_private), 'scheduler secret created');
select public.bbr_push_tick('https://x');  -- nothing due: returns without needing pg_net

-- Deleting an account removes its notifications, devices and alerts.
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) from public.notifications) = 0 and (select count(*) from public.push_devices) = 0, 'account deletion clears notifications');

\echo 'All notification checks passed'
