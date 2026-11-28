-- Checks for follows, shared workouts, likes and comments. Any failed check raises an error and stops the run.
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

-- A shares a workout.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.posts (workout_uid, workout, caption) values ('w-1', '{"v":1,"name":"Push"}', 'Good day');
select pg_temp.expect_error($$insert into public.posts (author, workout_uid, workout) values ('bbbbbbbb-0000-0000-0000-000000000000', 'x', '{}')$$, 'row-level security');
select pg_temp.expect_error($$insert into public.posts (workout_uid, workout) values ('w-1', '{"v":1}')$$, 'duplicate key');

-- B asks to follow A, cannot accept their own request, cannot see posts yet.
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
insert into public.follows (followee, status) values ('aaaaaaaa-0000-0000-0000-000000000000', 'accepted');
select pg_temp.check((select status from public.follows) = 'pending', 'a new request is always pending');
update public.follows set status = 'accepted';
select pg_temp.check((select status from public.follows) = 'pending', 'B cannot accept their own request');
select pg_temp.check((select count(*) from public.posts) = 0, 'pending follower sees no posts');
select pg_temp.expect_error($$insert into public.follows (followee) values ('bbbbbbbb-0000-0000-0000-000000000000')$$, 'check constraint');
select pg_temp.expect_error($$insert into public.follows (follower, followee) values ('cccccccc-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000')$$, 'row-level security');

-- C cannot see B's request to A.
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.follows) = 0, 'strangers cannot see follow requests');

-- A accepts.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.follows where status = 'pending') = 1, 'A sees the request');
update public.follows set status = 'accepted' where follower = 'bbbbbbbb-0000-0000-0000-000000000000';
select pg_temp.check((select accepted_at is not null from public.follows), 'accepted time recorded');
select pg_temp.check((select followers from public.follow_counts('aaaaaaaa-0000-0000-0000-000000000000')) = 1, 'follower count');

-- B now sees the post, likes it once, comments.
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.posts) = 1, 'accepted follower sees the post');
insert into public.likes (post_id) select id from public.posts;
select pg_temp.expect_error($$insert into public.likes (post_id) select id from public.posts$$, 'duplicate key');
insert into public.comments (post_id, body) select id, 'Nice work' from public.posts;
select pg_temp.expect_error($$insert into public.comments (post_id, body) select id, '   ' from public.posts$$, 'check constraint');
select pg_temp.expect_error($$insert into public.comments (post_id, body) select id, repeat('x', 501) from public.posts$$, 'check constraint');
update public.posts set caption = 'hacked';
delete from public.posts;
update public.follows set status = 'pending';
select pg_temp.check((select status from public.follows) = 'accepted', 'follower cannot change the follow status');

-- C (not following) sees nothing and cannot like or comment.
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.posts) = 0, 'stranger sees no posts');
select pg_temp.check((select count(*) from public.likes) = 0, 'stranger sees no likes');
select pg_temp.check((select count(*) from public.comments) = 0, 'stranger sees no comments');
reset role;
create temp table the_post as select id from public.posts;
grant select on the_post to authenticated;
set role authenticated;
select pg_temp.expect_error($$insert into public.likes (post_id) select id from the_post$$, 'row-level security');
select pg_temp.expect_error($$insert into public.comments (post_id, body) select id, 'hi' from the_post$$, 'row-level security');

-- A: post unchanged by B; A turns comments off and removes B's comment.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
select pg_temp.check((select caption from public.posts) = 'Good day', 'B could not edit or delete A post');
select pg_temp.check((select count(*) from public.likes) = 1 and (select count(*) from public.comments) = 1, 'A sees the like and comment');
select pg_temp.expect_error($$update public.follows set status = 'pending'$$, 'cannot go back');
update public.posts set comments_enabled = false;
delete from public.comments;
select pg_temp.check((select count(*) from public.comments) = 0, 'post author can delete comments on their post');

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.expect_error($$insert into public.comments (post_id, body) select id, 'again' from public.posts$$, 'row-level security');

-- A removes B as a follower: B loses access.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
delete from public.follows where follower = 'bbbbbbbb-0000-0000-0000-000000000000';
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.posts) = 0, 'removed follower loses access');

-- Profile showcase: limits and ownership.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.profiles (username, display_name, focus, featured, stats) values ('alex', 'Alex', '{Strength,Running}', '[{"exercise":"Bench","kind":"weight","value":100}]', '{"total":5,"thisMonth":2,"weekStreak":3}');
select pg_temp.expect_error($$update public.profiles set focus = '{Strength,Running,Mobility,Sport}' where user_id = auth.uid()$$, 'check constraint');
select pg_temp.expect_error($$update public.profiles set focus = '{Bodybuilding cut}' where user_id = auth.uid()$$, 'check constraint');
select pg_temp.expect_error($$update public.profiles set featured = '[1,2,3,4]' where user_id = auth.uid()$$, 'check constraint');
update public.profiles set stats = null where user_id = auth.uid();
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000000');
update public.profiles set focus = '{}' where username = 'alex';
select pg_temp.check((select focus from public.profiles where username = 'alex') = '{Strength,Running}', 'others cannot change your showcase');
select pg_temp.check((select stats is null from public.profiles where username = 'alex'), 'stats can be hidden');

-- Anonymous visitors see nothing.
set role anon;
select pg_temp.expect_error($$select * from public.posts$$, 'permission denied');
select pg_temp.expect_error($$select * from public.follows$$, 'permission denied');
select pg_temp.expect_error($$select * from public.comments$$, 'permission denied');
select pg_temp.expect_error($$select * from public.follow_counts('aaaaaaaa-0000-0000-0000-000000000000')$$, 'permission denied');

-- Deleting A's account removes A's posts and their likes and comments.
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) from public.posts) = 0 and (select count(*) from public.likes) = 0, 'account deletion removes posts');

\echo 'All feed checks passed'
