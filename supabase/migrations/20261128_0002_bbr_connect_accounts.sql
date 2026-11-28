-- BBR Connect, step 1 (v0.7a): public profiles, user search, 18+ at sign-up, delete my account.
-- Private data in bbr_records is untouched and stays readable only by its owner.
-- The single-owner sign-up lock from 0001 stays on until the social release is ready.

-- Every new account must say it is 18 or older and accept the terms (decision D4).
-- The app sends these in the sign-up metadata; the server refuses sign-ups without them.
create or replace function public.bbr_require_adult()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'age_confirmed', '') <> 'true'
     or coalesce(new.raw_user_meta_data ->> 'terms_version', '') = '' then
    raise exception 'You must be 18 or older and accept the terms to create an account';
  end if;
  return new;
end;
$$;

revoke execute on function public.bbr_require_adult() from public, anon, authenticated;

create trigger bbr_require_adult
  before insert on auth.users
  for each row execute function public.bbr_require_adult();

-- Public profile card. Visible to every signed-in member; never to anonymous visitors.
-- Holds no health data: only a username, display name and short bio.
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 160),
  -- "Show me in search". Off still lets people open your profile from a link.
  discoverable boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_key on public.profiles (username);

create or replace function public.profiles_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create trigger profiles_touch
  before insert or update on public.profiles
  for each row execute function public.profiles_touch();

alter table public.profiles enable row level security;

revoke all on public.profiles from anon;
revoke all on public.profiles from authenticated;
grant select, insert, delete on public.profiles to authenticated;
grant update (username, display_name, bio, discoverable) on public.profiles to authenticated;

create policy "Profiles: members can read" on public.profiles
  for select to authenticated using (true);
create policy "Profiles: add own" on public.profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Profiles: change own" on public.profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Profiles: delete own" on public.profiles
  for delete to authenticated using (user_id = (select auth.uid()));

-- Search by username or display name. Only members who allow search, never yourself, at most 20 results.
create or replace function public.search_profiles(q text)
returns table (user_id uuid, username text, display_name text, bio text)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.user_id, p.username, p.display_name, p.bio
  from public.profiles p
  where char_length(btrim(q)) >= 2
    and p.discoverable
    and p.user_id <> (select auth.uid())
    and (
      p.username like replace(replace(replace(lower(btrim(q)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or lower(p.display_name) like '%' || replace(replace(replace(lower(btrim(q)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  order by (p.username = lower(btrim(q))) desc, p.username
  limit 20;
$$;

revoke execute on function public.search_profiles(text) from public, anon;
grant execute on function public.search_profiles(text) to authenticated;

-- Delete my account: removes the sign-in and, through the foreign keys, the cloud copy and profile.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
