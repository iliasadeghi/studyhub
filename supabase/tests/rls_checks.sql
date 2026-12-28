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
