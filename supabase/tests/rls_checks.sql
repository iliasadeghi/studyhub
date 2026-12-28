-- Row Level Security checks. Paste into Supabase Studio → SQL Editor and Run.
-- Everything happens inside one transaction that is ROLLED BACK at the end,
-- so the fake users and rows below are never saved.
-- Success: the last result shows "ALL RLS CHECKS PASSED".
-- Failure: the run stops with an error message starting with "FAIL:".

begin;

-- ---------- Setup (as the database owner) ----------
-- Start from default school settings, and step any real admin aside, so the
-- checks below don't depend on this project's data (all rolled back).
update public.school_settings set signup_policy = 'open', allowed_domain = '', teacher_approval = true,
  features = '{"messaging": true, "student_start": true, "office_hours": true, "class_notes": true, "private_notes": true}';
select set_config('app.admin_change', 'on', true);
update public.profiles set role = 'teacher' where role = 'admin';
select set_config('app.admin_change', 'off', true);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-4000-8000-0000000000a1', 'rls-teacher@example.test', '{"full_name":"RLS Teacher","role":"teacher"}', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000a2', 'rls-student1@example.test', '{"full_name":"RLS Student One","role":"student","grade":"10"}', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000a3', 'rls-student2@example.test', '{"full_name":"RLS Student Two","role":"student","grade":"11"}', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000a4', 'rls-admin@example.test', '{"full_name":"RLS Admin","role":"admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000a5', 'rls-newteacher@example.test', '{"full_name":"RLS New Teacher","role":"teacher"}', 'authenticated', 'authenticated');

do $$ begin
  if (select role from public.profiles where id = '00000000-0000-4000-8000-0000000000a4') <> 'student' then
    raise exception 'FAIL: someone signed up as admin';
  end if;
  if (select status from public.profiles where id = '00000000-0000-4000-8000-0000000000a5') <> 'pending' then
    raise exception 'FAIL: a new teacher was not left pending approval';
  end if;
end $$;

-- Approve the first teacher and promote one admin (the same path used to set up the real admin).
select set_config('app.admin_change', 'on', true);
update public.profiles set status = 'active' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set role = 'admin', onboarded = true where id = '00000000-0000-4000-8000-0000000000a4';
do $$ begin
  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000a3';
    raise exception 'FAIL: a second admin was allowed';
  exception when unique_violation then null;
  end;
end $$;
select set_config('app.admin_change', 'off', true);

insert into public.classes (id, teacher_id, name, join_code)
  values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'RLS Biology', 'RLS001');
insert into public.class_members (class_id, student_id)
  values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a2');
insert into public.tasks (owner_id, title, due_at) values
  ('00000000-0000-4000-8000-0000000000a2', 'Student one task', now()),
  ('00000000-0000-4000-8000-0000000000a3', 'Student two task', now());
insert into public.conversations (id, student_id, teacher_id)
  values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1');
insert into public.messages (conversation_id, sender_id, body)
  values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2', 'Hi, a private question');
insert into public.notes (class_id, author_id, title, visibility) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'Class note', 'class'),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a2', 'Student one private note', 'private');

do $$ begin
  if (select role from public.profiles where id = '00000000-0000-4000-8000-0000000000a1') <> 'teacher' then
    raise exception 'FAIL: sign-up trigger did not create a teacher profile';
  end if;
end $$;

-- ---------- Student two: not in the class ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);

do $$ begin
  if (select count(*) from public.tasks) <> 1 then raise exception 'FAIL: student can see another student''s tasks'; end if;
  if exists (select 1 from public.messages) then raise exception 'FAIL: non-participant can read messages'; end if;
  if exists (select 1 from public.conversations) then raise exception 'FAIL: non-participant can see a conversation'; end if;
  if exists (select 1 from public.classes) then raise exception 'FAIL: non-member can see a class'; end if;
  if exists (select 1 from public.notes) then raise exception 'FAIL: non-member can read class or private notes'; end if;
  if exists (select 1 from public.profiles where id <> auth.uid()) then raise exception 'FAIL: can see unrelated profiles'; end if;

  begin
    insert into public.class_members (class_id, student_id) values ('00000000-0000-4000-8000-0000000000c1', auth.uid());
    raise exception 'FAIL: joined a class without the code';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.messages (conversation_id, sender_id, body)
      values ('00000000-0000-4000-8000-0000000000f1', auth.uid(), 'injected');
    raise exception 'FAIL: posted into someone else''s conversation';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.classes (teacher_id, name) values (auth.uid(), 'Fake class');
    raise exception 'FAIL: a student created a class';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.get_or_create_conversation('00000000-0000-4000-8000-0000000000a1');
    raise exception 'FAIL: messaged a teacher without sharing a class';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;

  if public.join_class('WRONG1') is not null then raise exception 'FAIL: joined with a wrong code'; end if;

  -- Role cannot be escalated after sign-up.
  update public.profiles set role = 'teacher' where id = auth.uid();
  if (select role from public.profiles where id = auth.uid()) <> 'student' then
    raise exception 'FAIL: a student changed their own role';
  end if;

  -- Joining with the right code works and reveals only class content.
  perform public.join_class('rls001');
  if (select count(*) from public.classes) <> 1 then raise exception 'FAIL: join_class did not add the student'; end if;
  if (select count(*) from public.notes) <> 1 then raise exception 'FAIL: member should see exactly the class note (not private notes)'; end if;
  if exists (select 1 from public.messages) then raise exception 'FAIL: joining a class exposed another student''s messages'; end if;
end $$;

-- search_tasks: only your own tasks, several values per filter, paging, and the
-- same priority scores as src/utils/priority.test.ts (all as student two).
do $$
declare
  noon timestamptz := '2026-03-10 12:00+00';
  ends timestamptz[] := array['2026-03-10 23:59:59+00', '2026-03-11 23:59:59+00', '2026-03-17 00:00+00'];
  scores int[];
  r jsonb;
begin
  if (public.search_tasks()->>'total')::int <> 1 then raise exception 'FAIL: search_tasks shows someone else''s tasks'; end if;
  delete from public.tasks;
  insert into public.tasks (title, type, importance, estimated_minutes, due_at, status) values
    ('Overdue test', 'test', 'high', 120, noon - interval '1 hour', 'todo'),
    ('Quiz tomorrow', 'quiz', 'medium', 60, noon + interval '30 hours', 'in_progress'),
    ('Homework 100%', 'homework', 'medium', 30, noon + interval '72 hours', 'todo'),
    ('Reading later', 'reading', 'low', 10, noon + interval '30 days', 'todo'),
    ('Finished project', 'project', 'high', 60, noon - interval '2 days', 'done');

  select array_agg(public.task_score(t, noon) order by t.due_at) into scores from public.tasks t;
  if scores is distinct from array[0, 100, 71, 58, 11] then
    raise exception 'FAIL: task_score no longer matches computePriority: %', scores;
  end if;

  r := public.search_tasks(types => array['quiz', 'reading'], at_time => noon, due_ends => ends);
  if (r->>'total')::int <> 2 then raise exception 'FAIL: two types should match two tasks: %', r; end if;
  r := public.search_tasks(statuses => array['todo', 'done'], types => array['test', 'project', 'quiz'], at_time => noon);
  if (r->>'total')::int <> 2 then raise exception 'FAIL: filters should combine: %', r; end if;
  r := public.search_tasks(priorities => array['critical', 'low'], at_time => noon);
  if (r->>'total')::int <> 3 then raise exception 'FAIL: two priorities should match three open tasks: %', r; end if;
  r := public.search_tasks(class_ids => '{}', include_personal => true);
  if (r->>'total')::int <> 5 then raise exception 'FAIL: personal filter: %', r; end if;
  r := public.search_tasks(class_ids => array['00000000-0000-4000-8000-0000000000c1']::uuid[]);
  if (r->>'total')::int <> 0 or (r->>'pages')::int <> 1 then raise exception 'FAIL: class filter: %', r; end if;
  if (public.search_tasks(search => '0%')->>'total')::int <> 1 then raise exception 'FAIL: search should match %% literally'; end if;

  r := public.search_tasks(page_size => 2, page_number => 2, at_time => noon, due_ends => ends);
  if (r->>'pages')::int <> 3 or r->'tasks'->0->>'title' <> 'Homework 100%' or r->'tasks'->1->>'title' <> 'Reading later' then
    raise exception 'FAIL: list page 2: %', r;
  end if;
  if r->'sections' <> '{"overdue": 1, "tomorrow": 1, "thisWeek": 1, "later": 1, "done": 1}' then
    raise exception 'FAIL: due groups: %', r->'sections';
  end if;
  r := public.search_tasks(page_size => 2, page_number => 99);
  if (r->>'page')::int <> 3 or jsonb_array_length(r->'tasks') <> 1 then raise exception 'FAIL: past the last page: %', r; end if;
  r := public.search_tasks(view_mode => 'board', page_size => 2, page_number => 2, sort_by => 'title');
  if (r->>'pages')::int <> 2 or r->'tasks'->0->>'title' <> 'Reading later' or jsonb_array_length(r->'tasks') <> 1 then
    raise exception 'FAIL: board should page each column: %', r;
  end if;
  r := public.search_tasks(view_mode => 'matrix', at_time => noon);
  if r->'sections' <> '{"do": 1, "delegate": 1, "eliminate": 2}' then raise exception 'FAIL: quadrants: %', r->'sections'; end if;
end $$;

-- ---------- Teacher ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);

do $$ begin
  if exists (select 1 from public.tasks) then raise exception 'FAIL: teacher can see student tasks'; end if;
  if (select count(*) from public.class_members) <> 2 then raise exception 'FAIL: teacher should see both students in the roster'; end if;
  if (select count(*) from public.messages) <> 1 then raise exception 'FAIL: teacher should see the conversation with their student'; end if;
  if exists (select 1 from public.notes where visibility = 'private') then raise exception 'FAIL: teacher can read a student''s private note'; end if;

  perform public.mark_conversation_read('00000000-0000-4000-8000-0000000000f1');
  if exists (select 1 from public.messages where read_at is null) then raise exception 'FAIL: mark_conversation_read did not mark the message read'; end if;

  begin
    insert into public.messages (conversation_id, sender_id, body)
      values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2', 'spoofed');
    raise exception 'FAIL: sent a message as someone else';
  exception when insufficient_privilege then null;
  end;

  -- Office hours are saved in one transaction: a bad row keeps the old hours.
  perform public.save_office_hours('[{"day": 1, "start_time": "09:00", "end_time": "10:00", "location": "Room 1"}]');
  if (select count(*) from public.office_hours where teacher_id = auth.uid()) <> 1 then
    raise exception 'FAIL: save_office_hours did not save';
  end if;
  begin
    perform public.save_office_hours('[{"day": 2, "start_time": "09:00", "end_time": "10:00"}, {"day": 3, "start_time": "11:00", "end_time": "10:00"}]');
    raise exception 'FAIL: office hours ending before they start were saved';
  exception when check_violation then null;
  end;
  if (select count(*) from public.office_hours where teacher_id = auth.uid() and day = 1) <> 1 then
    raise exception 'FAIL: a failed office-hours save wiped the old hours';
  end if;

  insert into public.classes (id, teacher_id, name, join_code)
    values ('00000000-0000-4000-8000-0000000000c2', auth.uid(), 'RLS Chemistry', 'RLS002');
end $$;

-- ---------- Bookings and leaving a class (student two, now in RLS Biology) ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);

do $$ begin
  insert into public.bookings (teacher_id, starts_at, ends_at)
    values ('00000000-0000-4000-8000-0000000000a1', date_trunc('hour', now()) + interval '2 days',
            date_trunc('hour', now()) + interval '2 days 15 minutes');
  if (select count(*) from public.booked_slots('00000000-0000-4000-8000-0000000000a1')) <> 1 then
    raise exception 'FAIL: booked_slots should list the booked slot';
  end if;
  begin
    insert into public.bookings (teacher_id, starts_at, ends_at)
      values ('00000000-0000-4000-8000-0000000000a1', now() - interval '1 day', now() - interval '1 day' + interval '15 minutes');
    raise exception 'FAIL: booked a slot in the past';
  exception when insufficient_privilege then null;
  end;

  -- Join a second class, link a task, an event and a private note to it, then leave.
  perform public.join_class('RLS002');
  insert into public.notes (id, class_id, title)
    values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000c2', 'My chemistry notes');
  insert into public.tasks (id, title, due_at, class_id)
    values ('00000000-0000-4000-8000-0000000000d1', 'Chemistry lab', now() + interval '3 days', '00000000-0000-4000-8000-0000000000c2');
  insert into public.events (id, title, starts_at, ends_at, class_id)
    values ('00000000-0000-4000-8000-0000000000e1', 'Chem study', now() + interval '1 day', now() + interval '1 day 1 hour', '00000000-0000-4000-8000-0000000000c2');
  delete from public.class_members where class_id = '00000000-0000-4000-8000-0000000000c2' and student_id = auth.uid();
  if (select class_id from public.tasks where id = '00000000-0000-4000-8000-0000000000d1') is not null then
    raise exception 'FAIL: leaving a class left the task linked to it';
  end if;
  if (select class_id from public.events where id = '00000000-0000-4000-8000-0000000000e1') is not null then
    raise exception 'FAIL: leaving a class left the event linked to it';
  end if;
end $$;

-- Student one tries the same slot: rejected. Times are visible, the booker is not.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);

do $$ begin
  if exists (select 1 from public.bookings) then raise exception 'FAIL: a student can see another student''s booking'; end if;
  if (select count(*) from public.booked_slots('00000000-0000-4000-8000-0000000000a1')) <> 1 then
    raise exception 'FAIL: booked_slots should show taken times to classmates';
  end if;
  begin
    insert into public.bookings (teacher_id, starts_at, ends_at)
      values ('00000000-0000-4000-8000-0000000000a1', date_trunc('hour', now()) + interval '2 days',
              date_trunc('hour', now()) + interval '2 days 15 minutes');
    raise exception 'FAIL: the same office-hour slot was booked twice';
  exception when unique_violation then null;
  end;
end $$;

-- Someone who doesn't share a class can't list a teacher's bookings.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.booked_slots('00000000-0000-4000-8000-0000000000a1');
    raise exception 'FAIL: a stranger listed a teacher''s booked slots';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Teacher deletes RLS Chemistry: its class notes go, students' private notes stay.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$ begin
  insert into public.notes (id, class_id, title, visibility)
    values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000c2', 'Chemistry class note', 'class');
  delete from public.classes where id = '00000000-0000-4000-8000-0000000000c2';
  if exists (select 1 from public.notes where id = '00000000-0000-4000-8000-0000000000b1') then
    raise exception 'FAIL: a deleted class kept its class notes';
  end if;
end $$;

-- Student two: private note kept; a booking can only be cancelled.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
do $$ begin
  if not exists (select 1 from public.notes where id = '00000000-0000-4000-8000-0000000000b2' and class_id is null) then
    raise exception 'FAIL: deleting a class destroyed a student''s private note';
  end if;
  begin
    update public.bookings set teacher_id = '00000000-0000-4000-8000-0000000000a5';
    raise exception 'FAIL: a student moved a booking to another teacher';
  exception when insufficient_privilege then null;
  end;
  update public.bookings set status = 'cancelled';
  if exists (select 1 from public.bookings where status <> 'cancelled') then
    raise exception 'FAIL: a student could not cancel their booking';
  end if;
  begin
    update public.bookings set status = 'booked';
    raise exception 'FAIL: a cancelled booking was booked again';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- Assignments: hand out, hand in, mark (RLS Biology has students one and two) ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$
declare t public.tasks;
begin
  -- Marks go from 1 to 6 here; a teacher can't create it already finished or marked.
  insert into public.tasks (id, title, due_at, class_id, grade_min, grade_max, status, grade, subtasks)
    values ('00000000-0000-4000-8000-0000000000d2', 'Cell essay', now() + interval '2 days',
            '00000000-0000-4000-8000-0000000000c1', 1, 6, 'done', 6, '[{"id": "s1", "title": "Read", "done": true}]');
  insert into public.tasks (id, title, due_at, class_id)
    values ('00000000-0000-4000-8000-0000000000d3', 'Old quiz', now() - interval '2 days', '00000000-0000-4000-8000-0000000000c1');
  select * into t from public.tasks where id = '00000000-0000-4000-8000-0000000000d2';
  if t.status <> 'todo' or t.grade is not null or t.assigned_count <> 2 then
    raise exception 'FAIL: a new assignment should go to both students, unfinished: %', t;
  end if;
  if (select count(*) from public.tasks) <> 2 then raise exception 'FAIL: the teacher sees students'' copies as tasks'; end if;
  update public.tasks set status = 'done' where id = t.id;
  if (select status from public.tasks where id = t.id) <> 'todo' then raise exception 'FAIL: a teacher marked an assignment as done'; end if;
  begin
    insert into public.tasks (title, due_at, grade_min, grade_max) values ('Bad range', now(), 10, 5);
    raise exception 'FAIL: saved a range that ends before it starts';
  exception when check_violation then null;
  end;
end $$;

-- Student two: a copy to work on, but not to change, finish without work, delete or mark.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
do $$
declare t public.tasks;
begin
  select * into t from public.tasks where assignment_id = '00000000-0000-4000-8000-0000000000d2';
  if t.title is distinct from 'Cell essay' or t.subtasks -> 0 -> 'done' <> 'false' then
    raise exception 'FAIL: the student did not get a fresh copy: %', t;
  end if;
  update public.tasks set title = 'Easier essay', due_at = now() + interval '1 year', grade = 6, submitted_at = now(),
    grade_max = 1000, assignment_id = null, status = 'in_progress', subtasks = '[{"id": "s1", "title": "Read", "done": true}]'
  where id = t.id;
  if (select (title, due_at, grade_max, assignment_id) is distinct from (t.title, t.due_at, t.grade_max, t.assignment_id)
        or grade is not null or submitted_at is not null or status <> 'in_progress'
      from public.tasks where id = t.id) then
    raise exception 'FAIL: a student changed the assignment or marked themselves';
  end if;
  begin
    update public.tasks set status = 'done' where id = t.id;
    raise exception 'FAIL: a student finished an assignment without handing anything in';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  delete from public.tasks where id = t.id;
  if not exists (select 1 from public.tasks where id = t.id) then raise exception 'FAIL: a student deleted an assignment'; end if;
  begin
    perform public.submit_task(t.id, '  ', '');
    raise exception 'FAIL: handed in nothing';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  begin
    perform public.submit_task(t.id, '', 'javascript:alert(1)');
    raise exception 'FAIL: handed in a script link';
  exception when check_violation then null;
  end;
  begin
    perform public.save_marks('00000000-0000-4000-8000-0000000000d2', jsonb_build_array(jsonb_build_object('student_id', auth.uid(), 'grade', 6)));
    raise exception 'FAIL: a student gave themselves a mark';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.assignment_work('00000000-0000-4000-8000-0000000000d2');
    raise exception 'FAIL: a student read the whole class''s work';
  exception when insufficient_privilege then null;
  end;
  -- A made-up copy of the assignment is just an ordinary task.
  begin
    insert into public.tasks (title, due_at, assignment_id, grade, submitted_at)
      values ('Forged', now(), '00000000-0000-4000-8000-0000000000d2', 6, now());
  exception when unique_violation then null;
  end;
  if exists (select 1 from public.tasks where title = 'Forged' and (assignment_id is not null or grade is not null)) then
    raise exception 'FAIL: a student forged a marked copy';
  end if;
  delete from public.tasks where title = 'Forged';
end $$;

-- ---------- Files and drafts (student two's copy of the essay) ----------
do $$
declare
  t public.tasks;
  teacher text := '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
  classmate text := '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}';
  student text := '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}';
  other_teacher text := '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}';
  folder text := '00000000-0000-4000-8000-0000000000d2/00000000-0000-4000-8000-0000000000a3/';
  mine text := folder || '00000000-0000-4000-8000-0000000000f1.pdf';
  spare text := folder || '00000000-0000-4000-8000-0000000000f2.txt';
  bad text;
  n integer;
begin
  perform set_config('storage.allow_delete_query', 'true', true); -- what the Storage API does
  select * into t from public.tasks where assignment_id = '00000000-0000-4000-8000-0000000000d2';
  insert into storage.objects (bucket_id, name, metadata) values
    ('submissions', mine, '{"size": 4, "mimetype": "application/pdf"}'),
    ('submissions', spare, '{"size": 9, "mimetype": "text/plain"}');

  foreach bad in array array[
    '00000000-0000-4000-8000-0000000000d2/00000000-0000-4000-8000-0000000000a2/00000000-0000-4000-8000-0000000000f3.pdf',
    '00000000-0000-4000-8000-0000000000d9/00000000-0000-4000-8000-0000000000a3/00000000-0000-4000-8000-0000000000f3.pdf',
    folder || '../essay.pdf', folder || 'essay.pdf', 'essay.pdf'
  ] loop
    begin
      insert into storage.objects (bucket_id, name) values ('submissions', bad);
      raise exception 'FAIL: a student added a file at %', bad;
    exception when insufficient_privilege then null;
    end;
  end loop;

  -- Someone else's file, a file that isn't there, and a program can't be part of the work.
  foreach bad in array array[
    '[{"path": "00000000-0000-4000-8000-0000000000d2/00000000-0000-4000-8000-0000000000a2/x.pdf", "name": "x.pdf"}]',
    jsonb_build_array(jsonb_build_object('path', folder || 'missing.pdf', 'name', 'x.pdf'))::text,
    jsonb_build_array(jsonb_build_object('path', mine, 'name', 'game.EXE'))::text
  ] loop
    begin
      perform public.submit_task(t.id, '', '', bad::jsonb, false);
      raise exception 'FAIL: the work accepted %', bad;
    exception when raise_exception then
      if sqlerrm like 'FAIL:%' then raise; end if;
    end;
  end loop;

  -- A draft is saved but not handed in, and the size comes from storage.
  t := public.submit_task(t.id, 'Half an essay', '',
    jsonb_build_array(jsonb_build_object('path', mine, 'name', 'My essay.pdf', 'size', 1)), false);
  if t.submitted_at is not null or t.status <> 'in_progress' or t.submission_text <> 'Half an essay'
     or t.submission_files -> 0 ->> 'name' <> 'My essay.pdf' or t.submission_files -> 0 ->> 'size' <> '4' then
    raise exception 'FAIL: saving a draft: %', t;
  end if;
  update public.tasks set submission_files = '[{"path": "forged"}]' where id = t.id;
  if (select submission_files from public.tasks where id = t.id) <> t.submission_files then
    raise exception 'FAIL: a student edited the file list directly';
  end if;

  -- Files in the saved work stay; others can go.
  delete from storage.objects where bucket_id = 'submissions' and name in (mine, spare);
  get diagnostics n = row_count;
  if n <> 1 or not exists (select 1 from storage.objects where name = mine) then
    raise exception 'FAIL: removing files took % of them', n;
  end if;

  -- Nobody else sees a draft.
  perform set_config('request.jwt.claims', teacher, true);
  if exists (select 1 from storage.objects where bucket_id = 'submissions')
     or exists (select 1 from public.assignment_work('00000000-0000-4000-8000-0000000000d2')
                where submission_text <> '' or submission_files <> '[]') then
    raise exception 'FAIL: a teacher saw a draft';
  end if;
  begin
    insert into storage.objects (bucket_id, name) values ('submissions', folder || '00000000-0000-4000-8000-0000000000f4.pdf');
    raise exception 'FAIL: a teacher added a file to a student''s work';
  exception when insufficient_privilege then null;
  end;

  -- Handing in (as a page without files does) keeps the file, and a late draft can't undo it.
  perform set_config('request.jwt.claims', student, true);
  t := public.submit_task(t.id, 'Essay', '');
  if t.submitted_at is null or t.status <> 'done' or jsonb_array_length(t.submission_files) <> 1 then
    raise exception 'FAIL: handing in with a file: %', t;
  end if;
  begin
    perform public.submit_task(t.id, '', '', '[]', false);
    raise exception 'FAIL: a draft replaced handed-in work';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  update storage.objects set metadata = '{"size": 5}' where name = mine;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: a student swapped a handed-in file'; end if;

  -- Now the class's teacher can open it. Classmates and other teachers still can't.
  perform set_config('request.jwt.claims', teacher, true);
  if (select count(*) from storage.objects where bucket_id = 'submissions') <> 1 then
    raise exception 'FAIL: the teacher can''t open a handed-in file';
  end if;
  delete from storage.objects where bucket_id = 'submissions';
  foreach bad in array array[classmate, other_teacher] loop
    perform set_config('request.jwt.claims', bad, true);
    if exists (select 1 from storage.objects where bucket_id = 'submissions') then
      raise exception 'FAIL: % can open a student''s file', bad;
    end if;
    delete from storage.objects where bucket_id = 'submissions';
  end loop;
  perform set_config('request.jwt.claims', student, true);
  if not exists (select 1 from storage.objects where name = mine) then raise exception 'FAIL: someone else removed a file'; end if;
end $$;

do $$
declare t public.tasks;
begin
  select * into t from public.tasks where assignment_id = '00000000-0000-4000-8000-0000000000d2';
  perform public.submit_task(t.id, 'First try', '');
  t := public.submit_task(t.id, 'My essay', 'https://example.test/essay');
  if t.status <> 'done' or t.submitted_at is null or t.submission_text <> 'My essay' then raise exception 'FAIL: handing in: %', t; end if;
  update public.tasks set status = 'todo' where id = t.id;
  if (select status from public.tasks where id = t.id) <> 'done' then raise exception 'FAIL: handed-in work went back to to-do'; end if;
end $$;

-- Student one can't see or hand in student two's copy.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.tasks where submission_text <> '') then raise exception 'FAIL: a student can read a classmate''s work'; end if;
end $$;

-- Teacher: sees the work, marks inside the range only, and the assignment finishes when all have marks.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$
declare
  aid uuid := '00000000-0000-4000-8000-0000000000d2';
  one uuid := '00000000-0000-4000-8000-0000000000a2';
  two uuid := '00000000-0000-4000-8000-0000000000a3';
  t public.tasks;
begin
  select * into t from public.tasks where id = aid;
  if t.status <> 'in_progress' or t.submitted_count <> 1 then raise exception 'FAIL: work waiting for a mark: %', t; end if;
  if (select count(*) from public.assignment_work(aid)) <> 2
     or (select submission_text from public.assignment_work(aid) where student_id = two) <> 'My essay' then
    raise exception 'FAIL: the teacher should see both students and the work';
  end if;
  begin
    perform public.save_marks(aid, jsonb_build_array(jsonb_build_object('student_id', two, 'grade', 5),
                                                     jsonb_build_object('student_id', one, 'grade', 7)));
    raise exception 'FAIL: a mark outside the range was saved';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  if exists (select 1 from public.assignment_work(aid) where grade is not null) then
    raise exception 'FAIL: a refused save kept some marks';
  end if;
  t := public.save_marks(aid, jsonb_build_array(jsonb_build_object('student_id', two, 'grade', 5.5, 'feedback', 'Good')));
  if t.status <> 'todo' or t.graded_count <> 1 then raise exception 'FAIL: one of two marked: %', t; end if;
  -- Student one did it on paper: a mark without handed-in work also finishes it.
  t := public.save_marks(aid, jsonb_build_array(jsonb_build_object('student_id', one, 'grade', 1)));
  if t.status <> 'done' or t.completed_at is null then raise exception 'FAIL: everyone marked: %', t; end if;
  begin
    update public.tasks set grade_max = 5 where id = aid;
    raise exception 'FAIL: the range shrank below an existing mark';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  update public.tasks set title = 'Cell essay 2', grade_max = 10,
    subtasks = '[{"id": "s1", "title": "Read all"}, {"id": "s2", "title": "Write"}]' where id = aid;
  insert into public.classes (id, teacher_id, name, join_code)
    values ('00000000-0000-4000-8000-0000000000c3', auth.uid(), 'RLS Physics', 'RLS003');
  begin
    update public.tasks set class_id = '00000000-0000-4000-8000-0000000000c3' where id = aid;
    raise exception 'FAIL: a marked assignment moved to another class';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
end $$;

-- Student two: sees the mark and the edit, keeps ticked steps, can't change marked work.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
do $$
declare t public.tasks;
begin
  select * into t from public.tasks where assignment_id = '00000000-0000-4000-8000-0000000000d2';
  if t.grade <> 5.5 or t.feedback <> 'Good' or t.title <> 'Cell essay 2' or t.grade_max <> 10
     or t.subtasks #>> '{0,done}' <> 'true' or t.subtasks #>> '{1,title}' <> 'Write' then
    raise exception 'FAIL: the student''s copy is out of date: %', t;
  end if;
  begin
    perform public.submit_task(t.id, 'Better essay', '');
    raise exception 'FAIL: marked work was changed';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('submissions',
      '00000000-0000-4000-8000-0000000000d2/00000000-0000-4000-8000-0000000000a3/00000000-0000-4000-8000-0000000000f5.pdf');
    raise exception 'FAIL: a file was added to marked work';
  exception when insufficient_privilege then null;
  end;
  -- Leaving keeps marked work and drops the rest; coming back restores the link.
  delete from public.class_members where class_id = '00000000-0000-4000-8000-0000000000c1' and student_id = auth.uid();
  if (select count(*) from public.tasks where assignment_id is not null) <> 1
     or (select class_id from public.tasks where id = t.id) is not null then
    raise exception 'FAIL: leaving a class should keep only marked work';
  end if;
  perform public.join_class('RLS001');
  if (select class_id from public.tasks where id = t.id) is null
     or exists (select 1 from public.tasks where assignment_id = '00000000-0000-4000-8000-0000000000d3') then
    raise exception 'FAIL: joining should bring back your work, but not tasks that were already due';
  end if;
end $$;

-- Teacher deletes the assignment: the copies go with it.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$ begin
  if (select assigned_count from public.tasks where id = '00000000-0000-4000-8000-0000000000d3') <> 1 then
    raise exception 'FAIL: the count did not follow the student who left';
  end if;
  delete from public.tasks where id = '00000000-0000-4000-8000-0000000000d2';
  delete from public.classes where id = '00000000-0000-4000-8000-0000000000c3';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.tasks where assignment_id is not null) then raise exception 'FAIL: a deleted assignment left copies behind'; end if;
end $$;

-- Another teacher can't mark; a reassigned class takes its assignments along (as the admin).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}', true);
do $$ begin
  perform public.assignment_work('00000000-0000-4000-8000-0000000000d3');
  raise exception 'FAIL: another teacher opened the class''s work';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a4","role":"authenticated"}', true);
select public.admin_reassign_class('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a5');
reset role;
do $$ begin
  if (select owner_id from public.tasks where id = '00000000-0000-4000-8000-0000000000d3') <> '00000000-0000-4000-8000-0000000000a5' then
    raise exception 'FAIL: a reassigned class left its assignments with the old teacher';
  end if;
end $$;
set local role authenticated;
select public.admin_reassign_class('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1');

-- ---------- Admin ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a4","role":"authenticated"}', true);

do $$ begin
  if (select count(*) from public.profiles where email like 'rls-%') <> 5 then raise exception 'FAIL: admin should see every account'; end if;
  if not exists (select 1 from public.classes where id = '00000000-0000-4000-8000-0000000000c1') then raise exception 'FAIL: admin should see every class'; end if;
  if (select count(*) from public.class_members where class_id = '00000000-0000-4000-8000-0000000000c1') <> 2 then raise exception 'FAIL: admin should see rosters'; end if;
  if exists (select 1 from public.messages) then raise exception 'FAIL: admin read messages without the logged view'; end if;
  if exists (select 1 from public.tasks) then raise exception 'FAIL: admin can read students'' private tasks'; end if;
  if exists (select 1 from public.notes where visibility = 'private') then raise exception 'FAIL: admin can read private notes'; end if;

  if (select count(*) from public.admin_view_conversation('00000000-0000-4000-8000-0000000000f1')) <> 1 then
    raise exception 'FAIL: admin_view_conversation did not return the conversation';
  end if;
  if not exists (select 1 from public.audit_log where action = 'conversation.viewed' and target_id = '00000000-0000-4000-8000-0000000000f1') then
    raise exception 'FAIL: viewing a conversation was not logged';
  end if;

  if (public.admin_stats() ->> 'pending')::int < 1 then raise exception 'FAIL: admin_stats missed the pending teacher'; end if;
  if (select count(*) from public.admin_list_users() u where u.email like 'rls-%') <> 5 then raise exception 'FAIL: admin_list_users incomplete'; end if;

  -- Role/status can't be changed by a plain update, even by the admin.
  update public.profiles set status = 'suspended' where id = '00000000-0000-4000-8000-0000000000a3';
  if (select status from public.profiles where id = '00000000-0000-4000-8000-0000000000a3') <> 'active' then
    raise exception 'FAIL: status changed without the admin RPC';
  end if;

  begin
    perform public.admin_set_status(auth.uid(), 'suspended');
    raise exception 'FAIL: admin suspended their own account';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;

  perform public.admin_set_status('00000000-0000-4000-8000-0000000000a2', 'suspended');
  perform public.admin_update_settings('{"features": {"messaging": false, "office_hours": false}}');
  if (select count(*) from public.audit_log where action in ('user.suspended', 'settings.updated')) < 2 then
    raise exception 'FAIL: admin actions were not logged';
  end if;
end $$;

-- ---------- Suspended student ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);

do $$ begin
  if exists (select 1 from public.tasks) then raise exception 'FAIL: suspended user can read their data'; end if;
  if exists (select 1 from public.classes) then raise exception 'FAIL: suspended user can see classes'; end if;
  if (select count(*) from public.profiles) <> 1 then raise exception 'FAIL: suspended user should see only their own profile'; end if;
  begin
    insert into public.tasks (title, due_at) values ('sneaky', now());
    raise exception 'FAIL: suspended user created a task';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- Pending teacher ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}', true);

do $$ begin
  if (select count(*) from public.profiles) <> 1 then raise exception 'FAIL: pending teacher can see other accounts'; end if;
  begin
    insert into public.classes (teacher_id, name) values (auth.uid(), 'Unapproved class');
    raise exception 'FAIL: a pending teacher created a class';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- Active student: admin-only features and switches ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);

do $$ begin
  if exists (select 1 from public.audit_log) then raise exception 'FAIL: a student can read the audit log'; end if;
  begin
    perform public.admin_set_status('00000000-0000-4000-8000-0000000000a5', 'active');
    raise exception 'FAIL: a student approved a teacher';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_view_conversation('00000000-0000-4000-8000-0000000000f1');
    raise exception 'FAIL: a student used the admin conversation view';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.get_or_create_conversation('00000000-0000-4000-8000-0000000000a1');
    raise exception 'FAIL: messaging switch did not block a new conversation';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  begin
    insert into public.bookings (teacher_id, starts_at, ends_at)
      values ('00000000-0000-4000-8000-0000000000a1', now() + interval '1 day', now() + interval '1 day 15 minutes');
    raise exception 'FAIL: office-hours switch did not block a booking';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- Admin archives the class; it disappears for its members ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a4","role":"authenticated"}', true);
select public.admin_archive_class('00000000-0000-4000-8000-0000000000c1', true);
select public.admin_update_settings('{"signup_policy": "domain", "allowed_domain": "@School.test"}');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.classes) then raise exception 'FAIL: archived class is still visible to members'; end if;
  if public.join_class('RLS001') is not null then raise exception 'FAIL: joined an archived class'; end if;
end $$;

-- Guessing join codes is limited to 10 wrong tries an hour.
do $$
declare blocked boolean := false;
begin
  for i in 1..12 loop
    begin
      perform public.join_class('NOPE' || i);
    exception when raise_exception then
      blocked := true;
      exit;
    end;
  end loop;
  if not blocked then raise exception 'FAIL: wrong join codes are not rate limited'; end if;
end $$;

-- ---------- Sign-up policy is enforced by the database ----------
reset role;
do $$ begin
  begin
    insert into auth.users (id, email, raw_user_meta_data, aud, role) values
      ('00000000-0000-4000-8000-0000000000a6', 'outsider@example.test', '{}', 'authenticated', 'authenticated');
    raise exception 'FAIL: sign-up from outside the school domain was allowed';
  exception when raise_exception then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    ('00000000-0000-4000-8000-0000000000a7', 'insider@school.test', '{}', 'authenticated', 'authenticated');
  if not exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-0000000000a7') then
    raise exception 'FAIL: school-domain sign-up did not create a profile';
  end if;
end $$;

rollback;

-- Only reached if every check above passed.
select 'ALL RLS CHECKS PASSED' as result;
