-- Assignments: a teacher's task in one of their classes goes to every student in it.
--   * The teacher's row in `tasks` is the assignment. Each student gets their own
--     copy (assignment_id points at the teacher's row), so their list, calendar,
--     filters and Row Level Security work the same as for their own tasks.
--   * A copy is finished by handing in work, or when the teacher gives a mark.
--   * The teacher picks the range of marks for each assignment. Its status follows
--     the class: todo = nothing to mark, in_progress = work waiting for a mark,
--     done = every student has a mark.

alter table public.tasks
  add column assignment_id uuid references public.tasks (id) on delete cascade,
  add column grade_min numeric(7, 2) not null default 0,
  add column grade_max numeric(7, 2) not null default 100,
  -- On a student's copy
  add column submission_text text not null default '' check (char_length(submission_text) <= 20000),
  add column submission_link text not null default ''
    check (char_length(submission_link) <= 2000 and (submission_link = '' or submission_link ~* '^https?://')),
  add column submitted_at timestamptz,
  add column grade numeric(7, 2),
  add column feedback text not null default '' check (char_length(feedback) <= 5000),
  add column graded_at timestamptz,
  -- On the teacher's row
  add column assigned_count integer not null default 0,
  add column submitted_count integer not null default 0,
  add column graded_count integer not null default 0,
  add constraint tasks_grade_range check (grade_min >= 0 and grade_min < grade_max),
  add constraint tasks_one_copy_each unique (assignment_id, owner_id);
create index tasks_class_idx on public.tasks (class_id);

-- ---------------------------------------------------------------------------
-- What people may change directly (everything else goes through the functions below)
-- ---------------------------------------------------------------------------
-- Runs as the caller: the functions and triggers below run as the owner and pass through.
create or replace function public.guard_task()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.assignment_id := null;
    new.submission_text := '';
    new.submission_link := '';
    new.submitted_at := null;
    new.grade := null;
    new.feedback := '';
    new.graded_at := null;
    new.assigned_count := 0;
    new.submitted_count := 0;
    new.graded_count := 0;
    if public.is_class_teacher(new.class_id) then
      new.status := 'todo';
      new.completed_at := null;
    end if;
    return new;
  end if;

  new.assignment_id := old.assignment_id;
  new.submission_text := old.submission_text;
  new.submission_link := old.submission_link;
  new.submitted_at := old.submitted_at;
  new.grade := old.grade;
  new.feedback := old.feedback;
  new.graded_at := old.graded_at;
  new.assigned_count := old.assigned_count;
  new.submitted_count := old.submitted_count;
  new.graded_count := old.graded_count;

  if old.assignment_id is not null then
    -- The assignment itself is the teacher's. Kept rather than refused, so a page
    -- that still shows the old version can save the student's own progress.
    new.title := old.title;
    new.description := old.description;
    new.class_id := old.class_id;
    new.type := old.type;
    new.due_at := old.due_at;
    new.estimated_minutes := old.estimated_minutes;
    new.importance := old.importance;
    new.links := old.links;
    new.grade_min := old.grade_min;
    new.grade_max := old.grade_max;
    if old.submitted_at is not null or old.grade is not null then
      new.status := old.status;
      new.completed_at := old.completed_at;
    elsif new.status = 'done' then
      raise exception 'Hand in your work to finish this task.';
    end if;
  elsif public.is_class_teacher(new.class_id) then
    new.status := old.status;
    new.completed_at := old.completed_at;
  end if;
  return new;
end $$;

create trigger tasks_guard before insert or update on public.tasks
  for each row execute function public.guard_task();

create policy "tasks: students keep assignments" on public.tasks as restrictive
  for delete to authenticated using (assignment_id is null);

-- ---------------------------------------------------------------------------
-- Handing assignments out
-- ---------------------------------------------------------------------------
-- Count the copies and work out the assignment's status.
create or replace function public.refresh_assignment(aid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Lock first: two students handing in at once must not count from an old snapshot.
  perform 1 from tasks where id = aid for update;
  update tasks a set
    assigned_count = c.assigned,
    submitted_count = c.submitted,
    graded_count = c.graded,
    status = case
      when c.assigned > 0 and c.graded = c.assigned then 'done'
      when c.waiting > 0 then 'in_progress'
      else 'todo'
    end,
    completed_at = case
      when c.assigned > 0 and c.graded = c.assigned then coalesce(a.completed_at, now())
    end
  from (
    select count(*) as assigned, count(submitted_at) as submitted, count(grade) as graded,
      count(*) filter (where submitted_at is not null and grade is null) as waiting
    from tasks where assignment_id = aid and class_id is not null
  ) c
  where a.id = aid;
end $$;

-- Create or update the students' copies. Someone who joins later doesn't get
-- work that was already due (`everyone` = false), unless they had it before.
create or replace function public.hand_out(aid uuid, student uuid default null, everyone boolean default false)
returns void language sql security definer set search_path = public as $$
  insert into tasks as t (owner_id, assignment_id, class_id, title, description, type, due_at,
    estimated_minutes, importance, links, grade_min, grade_max, subtasks)
  select m.student_id, a.id, a.class_id, a.title, a.description, a.type, a.due_at,
    a.estimated_minutes, a.importance, a.links, a.grade_min, a.grade_max,
    (select coalesce(jsonb_agg(s || '{"done": false}' order by n), '[]')
     from jsonb_array_elements(a.subtasks) with ordinality x (s, n))
  from tasks a
  join classes c on c.id = a.class_id and c.teacher_id = a.owner_id
  join class_members m on m.class_id = a.class_id
  where a.id = aid
    and (student is null or m.student_id = student)
    and (everyone or a.due_at > now()
         or exists (select 1 from tasks o where o.assignment_id = a.id and o.owner_id = m.student_id))
  on conflict (assignment_id, owner_id) do update set
    class_id = excluded.class_id, title = excluded.title, description = excluded.description,
    type = excluded.type, due_at = excluded.due_at, estimated_minutes = excluded.estimated_minutes,
    importance = excluded.importance, links = excluded.links,
    grade_min = excluded.grade_min, grade_max = excluded.grade_max,
    -- Steps the student already ticked stay ticked.
    subtasks = (
      select coalesce(jsonb_agg(
        case when exists (select 1 from jsonb_array_elements(t.subtasks) o
                          where o ->> 'id' = s ->> 'id' and o -> 'done' = 'true')
          then s || '{"done": true}' else s end order by n), '[]')
      from jsonb_array_elements(excluded.subtasks) with ordinality x (s, n));
$$;

-- A teacher added or edited an assignment.
create or replace function public.assignment_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  moved boolean := tg_op = 'INSERT';
begin
  if new.assignment_id is not null then
    return null; -- a student's copy
  end if;
  if tg_op = 'UPDATE' and old.class_id is distinct from new.class_id then
    moved := true;
    if new.class_id is not null and exists (
      select 1 from tasks where assignment_id = new.id and class_id is not null
        and (submitted_at is not null or grade is not null)
    ) then
      raise exception 'Students already handed in work or have marks, so this task can''t move to another class.';
    end if;
    -- Work and marks stay with the student; untouched copies go.
    delete from tasks where assignment_id = new.id and submitted_at is null and grade is null;
    update tasks set class_id = null where assignment_id = new.id;
  end if;

  if exists (select 1 from classes where id = new.class_id and teacher_id = new.owner_id) then
    if exists (
      select 1 from tasks where assignment_id = new.id and class_id is not null
        and grade not between new.grade_min and new.grade_max
    ) then
      raise exception 'Some students already have marks outside that range. Change those marks first.';
    end if;
    perform hand_out(new.id, null, moved);
    perform refresh_assignment(new.id);
  end if;
  return null;
end $$;

create trigger tasks_assignment_changed
  after insert or update of class_id, title, description, type, due_at, estimated_minutes,
    importance, links, subtasks, grade_min, grade_max on public.tasks
  for each row execute function public.assignment_changed();

-- A student's copy came, went, was handed in or was marked.
create or replace function public.assignment_copy_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  aid uuid := case when tg_op = 'DELETE' then old.assignment_id else new.assignment_id end;
begin
  if aid is not null then
    perform refresh_assignment(aid);
  end if;
  return null;
end $$;

create trigger tasks_copy_changed
  after insert or delete or update of class_id, submitted_at, grade on public.tasks
  for each row execute function public.assignment_copy_changed();

-- Joining a class brings its assignments (and any work done there before).
create or replace function public.student_joined()
returns trigger language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  for aid in
    select t.id from tasks t join classes c on c.id = t.class_id and c.teacher_id = t.owner_id
    where t.class_id = new.class_id and t.assignment_id is null order by t.id
  loop
    perform hand_out(aid, new.student_id);
  end loop;
  return null;
end $$;

create trigger class_members_hand_out after insert on public.class_members
  for each row execute function public.student_joined();

-- Leaving a class: your own tasks and the work you handed in stay; other assignments go.
create or replace function public.detach_left_class()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from tasks where owner_id = old.student_id and class_id = old.class_id
    and assignment_id is not null and submitted_at is null and grade is null;
  update tasks set class_id = null where owner_id = old.student_id and class_id = old.class_id;
  update events set class_id = null where owner_id = old.student_id and class_id = old.class_id;
  return old;
end $$;

-- A class given to another teacher takes its assignments along.
create or replace function public.class_reassigned()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update tasks set owner_id = new.teacher_id
  where class_id = new.id and owner_id = old.teacher_id and assignment_id is null;
  return null;
end $$;

create trigger classes_reassigned after update of teacher_id on public.classes
  for each row when (old.teacher_id is distinct from new.teacher_id)
  execute function public.class_reassigned();

-- ---------------------------------------------------------------------------
-- Handing in and marking
-- ---------------------------------------------------------------------------
-- Student: hand in work, or change it until it has been marked.
create or replace function public.submit_task(target uuid, answer text default '', url text default '')
returns public.tasks language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  if not public.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  select * into t from tasks where id = target and owner_id = auth.uid() and assignment_id is not null;
  if not found then
    raise exception 'Your teacher removed this task.';
  end if;
  if not exists (
    select 1 from class_members m join classes c on c.id = m.class_id
    where m.class_id = t.class_id and m.student_id = auth.uid() and c.archived_at is null
  ) then
    raise exception 'You''re not in this class any more.';
  end if;
  if btrim(coalesce(answer, '')) = '' and btrim(coalesce(url, '')) = '' then
    raise exception 'Write an answer or add a link first.';
  end if;

  -- Assignment first, then the copy: the same order as everywhere else, so no deadlocks.
  perform 1 from tasks where id = t.assignment_id for update;
  update tasks set
    submission_text = btrim(coalesce(answer, '')),
    submission_link = btrim(coalesce(url, '')),
    submitted_at = now(), status = 'done', completed_at = now()
  where id = target and grade is null
  returning * into t;
  if not found then
    raise exception 'Your teacher already marked this work.';
  end if;
  return t;
end $$;

-- The assignment, locked, if the caller teaches its class.
create or replace function public.own_assignment(target uuid)
returns public.tasks language plpgsql security definer set search_path = public as $$
declare a tasks;
begin
  select t.* into a from tasks t join classes c on c.id = t.class_id
  where t.id = target and t.assignment_id is null and t.owner_id = auth.uid()
    and c.teacher_id = auth.uid() and c.archived_at is null and public.is_active()
  for update of t;
  if not found then
    raise exception 'Only the teacher of this class can mark this task.' using errcode = '42501';
  end if;
  return a;
end $$;

-- Teacher: everyone who has the assignment, with their work and mark.
create or replace function public.assignment_work(target uuid)
returns table (
  student_id uuid, name text, avatar_color text, submission_text text, submission_link text,
  submitted_at timestamptz, grade numeric, feedback text
) language plpgsql security definer set search_path = public as $$
begin
  perform public.own_assignment(target);
  return query
    select p.id, coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)), p.avatar_color,
      t.submission_text, t.submission_link, t.submitted_at, t.grade, t.feedback
    from tasks t join profiles p on p.id = t.owner_id
    where t.assignment_id = target and t.class_id is not null
    order by 2, 1;
end $$;

-- Teacher: save marks for several students at once, all or nothing.
--   marks = [{ "student_id": uuid, "grade": number or null, "feedback": text }]
create or replace function public.save_marks(target uuid, marks jsonb)
returns public.tasks language plpgsql security definer set search_path = public as $$
declare
  a tasks := public.own_assignment(target);
  m record;
begin
  for m in select * from jsonb_to_recordset(marks) as x (student_id uuid, grade numeric, feedback text) loop
    if m.grade not between a.grade_min and a.grade_max then
      raise exception 'Marks for this task go from % to %.', trim_scale(a.grade_min), trim_scale(a.grade_max);
    end if;
    update tasks t set
      grade = m.grade,
      feedback = btrim(coalesce(m.feedback, '')),
      graded_at = case when m.grade is not null then now() end,
      status = case
        when m.grade is not null or t.submitted_at is not null then 'done'
        when t.status = 'done' then 'todo'
        else t.status
      end,
      completed_at = case
        when m.grade is not null or t.submitted_at is not null then coalesce(t.completed_at, now())
      end
    where t.assignment_id = target and t.owner_id = m.student_id and t.class_id is not null;
    if not found then
      raise exception 'A student left the class. Reopen the marks and try again.';
    end if;
  end loop;
  select * into a from tasks where id = target;
  return a;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array['guard_task()', 'refresh_assignment(uuid)', 'hand_out(uuid, uuid, boolean)',
                           'assignment_changed()', 'assignment_copy_changed()', 'student_joined()',
                           'detach_left_class()', 'class_reassigned()', 'own_assignment(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['submit_task(uuid, text, text)', 'assignment_work(uuid)',
                           'save_marks(uuid, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Tasks teachers already made for a class: hand out the ones that aren't due yet
-- ---------------------------------------------------------------------------
do $$
declare aid uuid;
begin
  for aid in
    select t.id from public.tasks t join public.classes c on c.id = t.class_id and c.teacher_id = t.owner_id
  loop
    perform public.hand_out(aid);
    perform public.refresh_assignment(aid);
  end loop;
end $$;
