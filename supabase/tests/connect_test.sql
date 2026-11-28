-- Checks for the BBR Connect accounts migration. Any failed check raises an error and stops the run.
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
grant execute on all functions in schema pg_temp to public;

-- Sign-up needs 18+ and terms. The owner signs up first (lock not yet active), then the lock is lifted for the test.
select pg_temp.expect_error($$insert into auth.users (email) values ('kid@test.invalid')$$, '18 or older');
select pg_temp.expect_error($$insert into auth.users (email, raw_user_meta_data) values ('x@test.invalid', '{"age_confirmed":"true"}')$$, '18 or older');
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.invalid', now(), '{"age_confirmed":"true","terms_version":"2026-11-28"}');
-- Single-owner lock still refuses a second account.
select pg_temp.expect_error($$insert into auth.users (email, raw_user_meta_data) values ('b@test.invalid', '{"age_confirmed":"true","terms_version":"2026-11-28"}')$$, 'closed');
alter table auth.users disable trigger bbr_single_owner;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('22222222-2222-2222-2222-222222222222', 'b@test.invalid', now(), '{"age_confirmed":"true","terms_version":"2026-11-28"}'),
  ('33333333-3333-3333-3333-333333333333', 'c@test.invalid', now(), '{"age_confirmed":"true","terms_version":"2026-11-28"}');
alter table auth.users enable trigger bbr_single_owner;

-- User A
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.bbr_records (tbl, rid, data) values ('weight', 'w1', '{"kg":80}');
insert into public.profiles (username, display_name, bio) values ('alex_lifts', 'Alex', 'Lifting');
select pg_temp.expect_error($$insert into public.profiles (user_id, username, display_name) values ('22222222-2222-2222-2222-222222222222', 'fake_b', 'Fake')$$, 'row-level security');
select pg_temp.expect_error($$update public.profiles set username = 'Bad Name!' where user_id = auth.uid()$$, 'check constraint');
-- How the app saves: update without user_id works; an upsert that rewrites user_id is refused.
update public.profiles set bio = 'Lifting daily' where user_id = auth.uid();
select pg_temp.check((select bio from public.profiles where user_id = auth.uid()) = 'Lifting daily', 'owner can update their card');
select pg_temp.expect_error($$insert into public.profiles (user_id, username, display_name) values (auth.uid(), 'alex_lifts', 'A') on conflict (user_id) do update set user_id = excluded.user_id, display_name = excluded.display_name$$, 'permission denied');

-- User B
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.profiles (username, display_name) values ('bea_runs', 'Bea Strong');
insert into public.bbr_records (tbl, rid, data) values ('weight', 'w1', '{"kg":60}');
select pg_temp.expect_error($$insert into public.profiles (username, display_name) values ('second', 'Second')$$, 'duplicate key');
select pg_temp.check((select count(*) from public.bbr_records) = 1, 'B sees only its own private records');
select pg_temp.check((select (data->>'kg')::int from public.bbr_records) = 60, 'B record is its own');
select pg_temp.check((select count(*) from public.profiles) = 2, 'members can read profile cards');
update public.profiles set display_name = 'Hacked' where username = 'alex_lifts';
update public.bbr_records set data = '{"kg":1}' where user_id = '11111111-1111-1111-1111-111111111111';
delete from public.bbr_records where user_id = '11111111-1111-1111-1111-111111111111';
select pg_temp.expect_error($$update public.profiles set user_id = '11111111-1111-1111-1111-111111111111'$$, 'permission denied');
select pg_temp.check((select count(*) from public.search_profiles('alex')) = 1, 'search by username');
select pg_temp.check((select count(*) from public.search_profiles('bea')) = 0, 'search never returns yourself');
select pg_temp.check((select count(*) from public.search_profiles('a')) = 0, 'search needs 2 characters');
select pg_temp.check((select count(*) from public.search_profiles('%')) = 0, 'wildcards are literal');
select pg_temp.check((select count(*) from public.search_profiles('_l')) = 0, 'underscore is literal');

-- User A hides from search; B can no longer find A but can still open A's card.
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select pg_temp.check((select display_name from public.profiles where username = 'alex_lifts') = 'Alex', 'B could not rename A');
select pg_temp.check((select (data->>'kg')::int from public.bbr_records where rid = 'w1') = 80, 'B could not change or delete A records');
update public.profiles set discoverable = false where user_id = auth.uid();
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select pg_temp.check((select count(*) from public.search_profiles('alex')) = 0, 'hidden profile not in search');
select pg_temp.check((select count(*) from public.profiles where username = 'alex_lifts') = 1, 'hidden profile still opens by link');
select pg_temp.check((select count(*) from public.search_profiles('strong')) = 0, 'search does not include yourself by display name');

-- Anonymous visitors see nothing.
set role anon;
set request.jwt.claim.sub = '';
select pg_temp.expect_error($$select * from public.profiles$$, 'permission denied');
select pg_temp.expect_error($$select * from public.search_profiles('alex')$$, 'permission denied');
select pg_temp.expect_error($$select public.delete_my_account()$$, 'permission denied');

-- B deletes their account: sign-in, private records and profile are gone; A is untouched.
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.delete_my_account();
reset role;
select pg_temp.check(not exists (select 1 from auth.users where id = '22222222-2222-2222-2222-222222222222'), 'account deleted');
select pg_temp.check(not exists (select 1 from public.bbr_records where user_id = '22222222-2222-2222-2222-222222222222'), 'cloud copy deleted');
select pg_temp.check(not exists (select 1 from public.profiles where user_id = '22222222-2222-2222-2222-222222222222'), 'profile deleted');
select pg_temp.check((select count(*) from auth.users) = 2 and (select count(*) from public.bbr_records) = 1, 'other accounts untouched');

\echo 'All database checks passed'
