-- BBR cloud sync: one private table of records per signed-in user.
-- Each row is one local record (table name + record id) stored as JSON.
-- Row-level security means a user can only ever read or change their own rows.

create sequence if not exists public.bbr_records_seq;

create table if not exists public.bbr_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tbl text not null check (char_length(tbl) between 1 and 40),
  rid text not null check (char_length(rid) between 1 and 200),
  data jsonb,
  deleted boolean not null default false,
  -- Increases on every write, so a device can ask for "everything after N".
  seq bigint not null default nextval('public.bbr_records_seq'),
  updated_at timestamptz not null default now(),
  primary key (user_id, tbl, rid),
  -- A record is either deleted or has data, and stays small.
  check (deleted or data is not null),
  check (data is null or pg_column_size(data) < 1000000)
);

create index if not exists bbr_records_user_seq on public.bbr_records (user_id, seq);

create or replace function public.bbr_records_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.seq := nextval('public.bbr_records_seq');
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

create trigger bbr_records_touch
  before insert or update on public.bbr_records
  for each row execute function public.bbr_records_touch();

alter table public.bbr_records enable row level security;

revoke all on public.bbr_records from anon;
revoke all on public.bbr_records from authenticated;
grant select, insert, update, delete on public.bbr_records to authenticated;

create policy "Own records: read" on public.bbr_records
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Own records: add" on public.bbr_records
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own records: change" on public.bbr_records
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own records: delete" on public.bbr_records
  for delete to authenticated using (user_id = (select auth.uid()));

-- Personal app: once one account has confirmed its email, no other accounts can be created.
-- (An unconfirmed typo does not block the owner from signing up.)
create or replace function public.bbr_single_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from auth.users where email_confirmed_at is not null) then
    raise exception 'Sign-ups are closed for this app';
  end if;
  return new;
end;
$$;

revoke execute on function public.bbr_single_owner() from public, anon, authenticated;

create trigger bbr_single_owner
  before insert on auth.users
  for each row execute function public.bbr_single_owner();
