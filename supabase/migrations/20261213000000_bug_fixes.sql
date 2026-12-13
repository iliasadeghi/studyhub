-- Bug fixes (December 2026):
--   1. Office-hour slots could be double-booked.
--   2. Leaving (or being removed from) a class left your tasks and events
--      pointing at a class you can no longer see.
--   3. Saving office hours deleted every row before inserting the new ones, so
--      a failed insert wiped them all. Now it's one transaction.

-- ---------------------------------------------------------------------------
-- 1. One student per office-hour slot
-- ---------------------------------------------------------------------------
-- Cancel any duplicates made before this fix (keep the earliest booking).
update public.bookings b set status = 'cancelled'
where b.status = 'booked'
  and exists (
    select 1 from public.bookings o
    where o.teacher_id = b.teacher_id and o.starts_at = b.starts_at and o.status = 'booked'
      and (o.created_at, o.id) < (b.created_at, b.id)
  );

create unique index if not exists bookings_one_per_slot
  on public.bookings (teacher_id, starts_at) where status = 'booked';

alter table public.bookings drop constraint if exists bookings_ends_after_start;
alter table public.bookings add constraint bookings_ends_after_start
  check (ends_at > starts_at) not valid;

-- New bookings must be in the future.
drop policy if exists "bookings: only future slots" on public.bookings;
create policy "bookings: only future slots" on public.bookings as restrictive
  for insert to authenticated with check (starts_at > now());

-- Which slots of a teacher are already taken (times only, never who booked).
create or replace function public.booked_slots(teacher uuid)
returns setof timestamptz language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_active() or not (teacher = auth.uid() or public.shares_class(teacher)) then
    raise exception 'You can only see office hours of your own teachers'
      using errcode = '42501';
  end if;
  return query
    select b.starts_at from bookings b
    where b.teacher_id = teacher and b.status = 'booked' and b.starts_at > now()
    order by b.starts_at;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Leaving a class keeps your tasks and events as personal ones
-- ---------------------------------------------------------------------------
create or replace function public.detach_left_class()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update tasks set class_id = null where owner_id = old.student_id and class_id = old.class_id;
  update events set class_id = null where owner_id = old.student_id and class_id = old.class_id;
  return old;
end $$;

drop trigger if exists class_members_detach on public.class_members;
create trigger class_members_detach after delete on public.class_members
  for each row execute function public.detach_left_class();

-- Clean up rows already left behind by earlier class departures.
update public.tasks t set class_id = null
where t.class_id is not null
  and not exists (select 1 from public.classes c where c.id = t.class_id and c.teacher_id = t.owner_id)
  and not exists (select 1 from public.class_members m where m.class_id = t.class_id and m.student_id = t.owner_id);
update public.events e set class_id = null
where e.class_id is not null
  and not exists (select 1 from public.classes c where c.id = e.class_id and c.teacher_id = e.owner_id)
  and not exists (select 1 from public.class_members m where m.class_id = e.class_id and m.student_id = e.owner_id);

-- ---------------------------------------------------------------------------
-- 3. Save office hours atomically (runs with the caller's permissions, so RLS applies)
-- ---------------------------------------------------------------------------
create or replace function public.save_office_hours(hours jsonb)
returns setof public.office_hours language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_teacher() then
    raise exception 'Only teachers have office hours' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(hours, '[]'::jsonb)) <> 'array' then
    raise exception 'Office hours must be a list';
  end if;
  delete from office_hours where teacher_id = auth.uid();
  return query
    insert into office_hours (teacher_id, day, start_time, end_time, location)
    select auth.uid(), x.day, x.start_time, x.end_time, coalesce(x.location, '')
    from jsonb_to_recordset(coalesce(hours, '[]'::jsonb))
      as x(day smallint, start_time time, end_time time, location text)
    returning *;
end $$;

revoke all on function public.booked_slots(uuid) from public, anon;
revoke all on function public.save_office_hours(jsonb) from public, anon;
revoke all on function public.detach_left_class() from public, anon, authenticated;
grant execute on function public.booked_slots(uuid) to authenticated;
grant execute on function public.save_office_hours(jsonb) to authenticated;
