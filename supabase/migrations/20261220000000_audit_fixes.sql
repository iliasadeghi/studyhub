-- Audit fixes (December 2026):
--   1. Bookings: students and teachers could rewrite any column (move a booking
--      to another teacher or time, past every insert check). Now they can only
--      cancel.
--   2. Deleting a class (or a teacher's account) erased every student's private
--      notes for it. Now private notes stay, without a class; class notes go.
--   3. Join codes (6 hex characters) could be guessed by calling join_class in a
--      loop. Wrong codes are now limited to 10 an hour per account.

-- ---------------------------------------------------------------------------
-- 1. Bookings can only be cancelled
-- ---------------------------------------------------------------------------
revoke update on public.bookings from authenticated;
grant update (status) on public.bookings to authenticated;

drop policy if exists "bookings: cancel only" on public.bookings;
create policy "bookings: cancel only" on public.bookings as restrictive
  for update to authenticated with check (status = 'cancelled');

-- ---------------------------------------------------------------------------
-- 2. Private notes outlive their class
-- ---------------------------------------------------------------------------
alter table public.notes alter column class_id drop not null;
alter table public.notes drop constraint notes_class_id_fkey;
alter table public.notes add constraint notes_class_id_fkey
  foreign key (class_id) references public.classes (id) on delete set null;

-- Class notes belong to the class and go with it.
create or replace function public.drop_class_notes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from notes where class_id = old.id and visibility = 'class';
  return old;
end $$;

drop trigger if exists classes_drop_class_notes on public.classes;
create trigger classes_drop_class_notes before delete on public.classes
  for each row execute function public.drop_class_notes();

-- ---------------------------------------------------------------------------
-- 3. Limit wrong join codes
-- ---------------------------------------------------------------------------
create table if not exists public.join_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_attempts_user_idx on public.join_attempts (user_id, at);
-- No policies and no grants: only join_class() reads or writes it.
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated;

-- Returns null for a wrong code (instead of raising) so the failed try is kept:
-- an exception would roll it back.
create or replace function public.join_class(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
begin
  if not exists (
    select 1 from profiles
    where id = auth.uid() and role = 'student' and status = 'active' and archived_at is null
  ) then
    raise exception 'Only active student accounts can join classes';
  end if;
  if (select count(*) from join_attempts
      where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many wrong codes. Try again in an hour.';
  end if;
  select id into cid from classes where join_code = upper(btrim(code)) and archived_at is null;
  if cid is null then
    delete from join_attempts where user_id = auth.uid() and at < now() - interval '1 day';
    insert into join_attempts (user_id) values (auth.uid());
    return null;
  end if;
  insert into class_members (class_id, student_id) values (cid, auth.uid())
    on conflict do nothing;
  return cid;
end $$;

revoke all on function public.drop_class_notes() from public, anon, authenticated;
revoke all on function public.join_class(text) from public, anon;
grant execute on function public.join_class(text) to authenticated;
