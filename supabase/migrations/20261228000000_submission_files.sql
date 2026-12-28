-- Hand in files, and keep a draft until you do.
--   * Files live in a private bucket, at <assignment>/<student>/<random name>.
--     tasks.submission_files lists the ones that belong to the work:
--     [{ "path", "name", "size", "type" }]
--   * The same columns hold a draft while submitted_at is null. Teachers only see
--     work, and can only open files, once it is handed in.

alter table public.tasks add column submission_files jsonb not null default '[]'
  check (jsonb_typeof(submission_files) = 'array');

-- Like the rest of the handed-in work, only submit_task() may set the list.
create or replace function public.guard_task_files()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    new.submission_files := case when tg_op = 'INSERT' then '[]' else old.submission_files end;
  end if;
  return new;
end $$;

create trigger tasks_guard_files before insert or update on public.tasks
  for each row execute function public.guard_task_files();

-- ---------------------------------------------------------------------------
-- The bucket, and who may do what with a file
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('submissions', 'submissions', false, 10485760) -- 10 MB a file
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- The caller teaches the class and the file is part of work that was handed in.
create or replace function public.teaches_work(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active() and exists (
    select 1 from tasks a
    join tasks t on t.assignment_id = a.id
    join classes c on c.id = t.class_id
    where a.owner_id = auth.uid() and c.teacher_id = auth.uid() and c.archived_at is null
      and a.id::text = split_part(path, '/', 1) and t.owner_id::text = split_part(path, '/', 2)
      and t.submitted_at is not null
      and t.submission_files @> jsonb_build_array(jsonb_build_object('path', path))
  );
$$;

create or replace function public.can_read_work(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.teaches_work(path) or (
    public.is_active() and split_part(path, '/', 2) = auth.uid()::text and exists (
      select 1 from tasks where owner_id = auth.uid() and assignment_id::text = split_part(path, '/', 1)
    )
  );
$$;

-- Students add files to their own unmarked assignments, up to 20 (removed ones count until they're gone).
create or replace function public.can_add_work(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active()
    and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}(\.[a-z0-9]{1,10})?$'
    and split_part(path, '/', 2) = auth.uid()::text
    and exists (
      select 1 from tasks t
      join class_members m on m.class_id = t.class_id and m.student_id = t.owner_id
      join classes c on c.id = t.class_id and c.archived_at is null
      where t.owner_id = auth.uid() and t.assignment_id::text = split_part(path, '/', 1) and t.grade is null
    )
    and (
      select count(*) from storage.objects
      where bucket_id = 'submissions' and name like split_part(path, '/', 1) || '/' || auth.uid() || '/%'
    ) < 20;
$$;

-- Students can remove a file that isn't part of their saved work. Nobody else can remove files.
create or replace function public.can_remove_work(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active() and split_part(path, '/', 2) = auth.uid()::text and exists (
    select 1 from tasks where owner_id = auth.uid() and assignment_id::text = split_part(path, '/', 1)
      and not submission_files @> jsonb_build_array(jsonb_build_object('path', path))
  );
$$;

-- No update policy: a file that was handed in can't be swapped for another one.
create policy "submissions: read" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and public.can_read_work(name));
create policy "submissions: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and public.can_add_work(name));
create policy "submissions: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'submissions' and public.can_remove_work(name));

-- ---------------------------------------------------------------------------
-- Handing in, now with files and drafts
-- ---------------------------------------------------------------------------
drop function public.submit_task(uuid, text, text);

-- Student: hand in work, or change it until it has been marked. With hand_in = false the
-- work is saved as a draft. files = [{ "path", "name" }]; null leaves the files as they are.
create function public.submit_task(
  target uuid, answer text default '', url text default '', files jsonb default null, hand_in boolean default true
)
returns public.tasks language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  work jsonb;
  has_work boolean;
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

  if files is null then
    work := t.submission_files;
  elsif jsonb_typeof(files) <> 'array' or jsonb_array_length(files) > 10 then
    raise exception 'You can hand in up to 10 files.';
  else
    -- Size and type come from storage, not from the browser.
    select coalesce(jsonb_agg(jsonb_build_object(
        'path', o.name,
        'name', coalesce(nullif(left(btrim(regexp_replace(f ->> 'name', '[[:cntrl:]/\\]', '', 'g')), 200), ''), 'File'),
        'size', coalesce((o.metadata ->> 'size')::bigint, 0),
        'type', coalesce(o.metadata ->> 'mimetype', '')
      ) order by n), '[]') into work
    from jsonb_array_elements(files) with ordinality x (f, n)
    join storage.objects o on o.bucket_id = 'submissions' and o.name = f ->> 'path'
    where o.name like t.assignment_id || '/' || auth.uid() || '/%';
    if jsonb_array_length(work) <> jsonb_array_length(files) then
      raise exception 'A file didn''t finish uploading. Remove it and add it again.';
    end if;
    if exists (
      select 1 from jsonb_array_elements(work) f
      where f ->> 'name' ~* '\.(exe|msi|bat|cmd|com|scr|pif|vbs|hta|lnk|reg|ps1)$'
         or f ->> 'path' ~* '\.(exe|msi|bat|cmd|com|scr|pif|vbs|hta|lnk|reg|ps1)$'
    ) then
      raise exception 'Programs can''t be handed in. Add your source files or a ZIP instead.';
    end if;
  end if;

  has_work := btrim(coalesce(answer, '')) <> '' or btrim(coalesce(url, '')) <> '' or work <> '[]';
  if hand_in then
    if not has_work then
      raise exception 'Write an answer, add a file or add a link first.';
    end if;
    -- Assignment first, then the copy: the same order as everywhere else, so no deadlocks.
    perform 1 from tasks where id = t.assignment_id for update;
    update tasks set submission_text = btrim(coalesce(answer, '')), submission_link = btrim(coalesce(url, '')),
      submission_files = work, submitted_at = now(), status = 'done', completed_at = now()
    where id = target and grade is null
    returning * into t;
    if not found then
      raise exception 'Your teacher already marked this work.';
    end if;
  else
    -- A late draft must never undo a hand-in. Leaves submitted_at out, so the teacher's counts aren't touched.
    update tasks set submission_text = btrim(coalesce(answer, '')), submission_link = btrim(coalesce(url, '')),
      submission_files = work, status = case when status = 'todo' and has_work then 'in_progress' else status end
    where id = target and grade is null and submitted_at is null
    returning * into t;
    if not found then
      raise exception 'This work was already handed in.';
    end if;
  end if;
  return t;
end $$;

-- Teacher: everyone who has the assignment, with their work and mark. Drafts stay private.
drop function public.assignment_work(uuid);
create function public.assignment_work(target uuid)
returns table (
  student_id uuid, name text, avatar_color text, submission_text text, submission_link text,
  submission_files jsonb, submitted_at timestamptz, grade numeric, feedback text
) language plpgsql security definer set search_path = public as $$
begin
  perform public.own_assignment(target);
  return query
    select p.id, coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)), p.avatar_color,
      case when t.submitted_at is null then '' else t.submission_text end,
      case when t.submitted_at is null then '' else t.submission_link end,
      case when t.submitted_at is null then '[]' else t.submission_files end,
      t.submitted_at, t.grade, t.feedback
    from tasks t join profiles p on p.id = t.owner_id
    where t.assignment_id = target and t.class_id is not null
    order by 2, 1;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  execute 'revoke all on function public.guard_task_files() from public, anon, authenticated';
  foreach f in array array['teaches_work(text)', 'can_read_work(text)', 'can_add_work(text)', 'can_remove_work(text)',
                           'submit_task(uuid, text, text, jsonb, boolean)', 'assignment_work(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
