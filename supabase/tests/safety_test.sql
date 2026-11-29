-- Checks for blocks, mutes, reports, moderation and spam limits. Any failed check raises an error and stops the run.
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

-- The owner (A) exists before the safety migration in real life; here A is the first confirmed account,
-- so make A an admin the same way the migration does.
alter table auth.users disable trigger bbr_single_owner;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a@test.invalid', now(), '{"age_confirmed":"true","terms_version":"t"}', now() - interval '1 day'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b@test.invalid', now(), '{"age_confirmed":"true","terms_version":"t"}', now()),
  ('cccccccc-0000-0000-0000-000000000000', 'c@test.invalid', now(), '{"age_confirmed":"true","terms_version":"t"}', now());
insert into public.admins (user_id) values ('aaaaaaaa-0000-0000-0000-000000000000');

set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.profiles (username, display_name) values ('alex', 'Alex');
insert into public.posts (workout_uid, workout) values ('a1', '{"v":1,"name":"Push"}');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
insert into public.profiles (username, display_name) values ('bea', 'Bea');
insert into public.posts (workout_uid, workout, caption) values ('b1', '{"v":1,"name":"Legs"}', 'buy cheap pills');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
insert into public.profiles (username, display_name) values ('cal', 'Cal');

-- C and A follow B; B accepts both. B follows A; A accepts.
insert into public.follows (followee) values ('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.follows (followee) values ('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
update public.follows set status = 'accepted' where followee = auth.uid();
insert into public.follows (followee) values ('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
update public.follows set status = 'accepted' where followee = auth.uid();
select pg_temp.check((select count(*) from public.posts) = 2, 'A sees own and B post');

-- C comments on B's post, then B blocks C.
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
insert into public.comments (post_id, body) select id, 'hey' from public.posts where workout_uid = 'b1';
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
insert into public.blocks (blocked) values ('cccccccc-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.follows where follower = 'cccccccc-0000-0000-0000-000000000000') = 0, 'block ends the follow');
select pg_temp.check((select count(*) from public.comments) = 0, 'blocked person comments are hidden from the blocker');
select pg_temp.check((select count(*) from public.profiles where username = 'cal') = 0, 'blocker no longer sees the blocked profile');
select pg_temp.check((select count(*) from public.my_blocked_people()) = 1, 'blocker can list blocked people');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.posts) = 0, 'blocked person loses access to posts');
select pg_temp.check((select count(*) from public.profiles where username = 'bea') = 0, 'blocked person cannot see the blocker profile');
select pg_temp.check((select count(*) from public.search_profiles('bea')) = 0, 'blocked person cannot find the blocker');
select pg_temp.expect_error($$insert into public.follows (followee) values ('bbbbbbbb-0000-0000-0000-000000000000')$$, 'row-level security');
select pg_temp.check((select count(*) from public.blocks) = 0, 'blocked person cannot see the block list');

-- Mutes are private to the muter.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.mutes (muted) values ('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.mutes) = 0, 'muted person cannot see the mute');

-- Reports: A reports B's post. Cannot report yourself or something deleted. Only the reporter sees it.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
delete from public.mutes;
insert into public.reports (target_type, target_id, reason, details) select 'post', id, 'spam', 'pill ads' from public.posts where workout_uid = 'b1';
select pg_temp.expect_error($$insert into public.reports (target_type, target_id, reason) select 'post', id, 'spam' from public.posts where workout_uid = 'a1'$$, 'cannot report yourself');
select pg_temp.expect_error($$insert into public.reports (target_type, target_id, reason) values ('comment', gen_random_uuid(), 'spam')$$, 'Nothing to report');
select pg_temp.expect_error($$insert into public.reports (target_type, target_id, reason) select 'post', id, 'bad reason' from public.posts where workout_uid = 'b1'$$, 'check constraint|duplicate');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.reports) = 0, 'reported person cannot see reports');
select pg_temp.expect_error($$select * from public.admin_open_reports()$$, 'Admins only');
select pg_temp.expect_error($$select public.admin_resolve_report(gen_random_uuid(), 'dismiss')$$, 'Admins only');

-- C reports A's profile.
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
insert into public.reports (target_type, target_id, reason) values ('profile', 'aaaaaaaa-0000-0000-0000-000000000000', 'other');
select pg_temp.check((select count(*) from public.reports) = 1, 'reporter sees their own report');
select pg_temp.expect_error($$update public.reports set status = 'dismissed'$$, 'permission denied');

-- Admin A reviews: dismisses the report about A, hides B's post.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.admin_open_reports()) = 2, 'admin sees open reports');
select pg_temp.check((select preview from public.admin_open_reports() where target_type = 'post') = 'Legs: buy cheap pills', 'admin sees a preview');
select public.admin_resolve_report((select id from public.admin_open_reports() where target_type = 'profile'), 'dismiss');
select public.admin_resolve_report((select id from public.admin_open_reports() where target_type = 'post'), 'hide');
select pg_temp.check((select count(*) from public.admin_open_reports()) = 0, 'reports closed');
select pg_temp.check((select count(*) from public.posts where workout_uid = 'b1') = 0, 'hidden post gone from followers');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select hidden_at is not null from public.posts where workout_uid = 'b1'), 'author still sees own hidden post, marked hidden');
select pg_temp.expect_error($$update public.posts set hidden_at = null$$, 'permission denied');

-- Admin suspends B through a profile report: B disappears and cannot post, follow, like or comment.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.reports (target_type, target_id, reason) values ('profile', 'bbbbbbbb-0000-0000-0000-000000000000', 'spam');
select public.admin_resolve_report((select id from public.admin_open_reports()), 'suspend');
select pg_temp.check((select count(*) from public.profiles where username = 'bea') = 0, 'suspended profile hidden');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.suspensions) = 1, 'suspended member can see they are suspended');
select pg_temp.expect_error($$insert into public.posts (workout_uid, workout) values ('b2', '{"v":1}')$$, 'row-level security');
select pg_temp.expect_error($$insert into public.likes (post_id) select id from public.posts where workout_uid = 'a1'$$, 'row-level security');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select public.admin_unsuspend('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.profiles where username = 'bea') = 1, 'unsuspended profile is back');

-- Spam limit: 30 comments an hour.
do $$ begin for i in 1..30 loop insert into public.comments (post_id, body) select id, 'c' || i from public.posts where workout_uid = 'a1'; end loop; end $$;
select pg_temp.expect_error($$insert into public.comments (post_id, body) select id, 'one more' from public.posts where workout_uid = 'a1'$$, 'Slow down');

-- Anonymous visitors see none of it.
set role anon;
select pg_temp.expect_error($$select * from public.reports$$, 'permission denied');
select pg_temp.expect_error($$select * from public.blocks$$, 'permission denied');
select pg_temp.expect_error($$select * from public.admin_open_reports()$$, 'permission denied');

\echo 'All safety checks passed'
