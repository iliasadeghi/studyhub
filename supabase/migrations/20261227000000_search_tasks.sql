-- Task list filtering, sorting and paging on the server.
--   * Every filter takes several values (null = any).
--   * Row Level Security still applies: the function runs as the caller, so it
--     only ever sees that user's own tasks.

-- Priority score 0-100. Must match computePriority() in src/utils/priority.ts;
-- the same cases are checked in supabase/tests/rls_checks.sql and priority.test.ts.
create or replace function public.task_score(t public.tasks, at_time timestamptz)
returns integer language sql immutable set search_path = public as $$
  select case when t.status = 'done' then 0 else
    -- how close the due date is (0-45)
    case
      when h.left_ < 0 then 45
      when h.left_ <= 24 then 40
      when h.left_ >= 336 then 0
      else floor(36 * (1 - (h.left_ - 24) / 312) + 0.5)::int
    end
    + case t.importance when 'high' then 25 when 'medium' then 15 else 5 end
    + case t.type when 'test' then 20 when 'project' then 16 when 'quiz' then 14
                  when 'homework' then 10 when 'reading' then 6 else 4 end
    -- effort (0-10); an hour or more counts extra when due within 3 days
    + case
        when t.estimated_minutes >= 120 then 10
        when t.estimated_minutes >= 60 then case when h.left_ between 0 and 72 then 7 else 6 end
        when t.estimated_minutes >= 30 then 3
        else 0
      end
  end
  from (select extract(epoch from t.due_at - at_time)::float8 / 3600 as left_) h;
$$;

-- One page of the caller's tasks.
--   view_mode  'list'   sections = due groups, page_size tasks per page
--              'board'  sections = status, page_size tasks per column per page
--              'matrix' sections = quadrant (open tasks only), same paging
--   due_ends   last moment of today, tomorrow and this week in the caller's time zone
-- Returns { page, pages, total, sections: {name: count}, overrides: [ids], tasks: [rows] }.
-- A page past the end returns the last page.
create or replace function public.search_tasks(
  view_mode text default 'list',
  search text default '',
  class_ids uuid[] default null,
  include_personal boolean default false,
  types text[] default null,
  statuses text[] default null,
  priorities text[] default null,
  sort_by text default 'priority',
  page_number integer default 1,
  page_size integer default 20,
  at_time timestamptz default now(),
  due_ends timestamptz[] default null
)
returns jsonb language sql stable security invoker set search_path = public as $$
  with matched as (
    select t.id, t.title, t.status, t.due_at, t.created_at, t.quadrant_override, s.score,
      case view_mode
        when 'board' then t.status
        when 'matrix' then coalesce(t.quadrant_override, case
          when t.importance = 'high' or t.type in ('test', 'project')
            then case when t.due_at <= at_time + interval '48 hours' then 'do' else 'schedule' end
          else case when t.due_at <= at_time + interval '48 hours' then 'delegate' else 'eliminate' end
        end)
        else case
          when t.status = 'done' then 'done'
          when t.due_at < at_time then 'overdue'
          when t.due_at <= due_ends[1] then 'today'
          when t.due_at <= due_ends[2] then 'tomorrow'
          when t.due_at <= due_ends[3] then 'thisWeek'
          else 'later'
        end
      end as section
    from tasks t
    cross join lateral (select task_score(t, at_time) as score) s
    where (class_ids is null or t.class_id = any (class_ids)
           or (include_personal and t.class_id is null))
      and (types is null or t.type = any (types))
      and (statuses is null or t.status = any (statuses))
      and (priorities is null or (t.status <> 'done' and case
             when s.score >= 70 then 'critical' when s.score >= 50 then 'high'
             when s.score >= 30 then 'medium' else 'low' end = any (priorities)))
      and (view_mode <> 'matrix' or t.status <> 'done')
      and strpos(lower(t.title || ' ' || t.description), lower(btrim(search))) > 0
  ),
  numbered as (
    select m.*, row_number() over (
      partition by case when view_mode in ('board', 'matrix') then section end
      order by
        array_position(array['overdue', 'today', 'tomorrow', 'thisWeek', 'later', 'done'], section),
        case when sort_by = 'priority' then score end desc nulls last,
        case when sort_by = 'title' then lower(title) end,
        case when sort_by = 'created' then created_at end desc nulls last,
        due_at, id
    ) as rn
    from matched m
  ),
  size as (select least(greatest(page_size, 1), 100) as n),
  paging as (
    select n, pages, least(greatest(page_number, 1), pages) as page
    from (select n, greatest(1, ceil(coalesce((select max(rn) from numbered), 0)::numeric / n)::int) as pages
          from size) p
  )
  select jsonb_build_object(
    'page', p.page,
    'pages', p.pages,
    'total', (select count(*) from numbered),
    'sections', (select coalesce(jsonb_object_agg(section, n), '{}'::jsonb)
                 from (select section, count(*) as n from numbered group by section) c),
    'overrides', (select coalesce(jsonb_agg(id), '[]'::jsonb) from numbered
                  where view_mode = 'matrix' and quadrant_override is not null),
    'tasks', (select coalesce(jsonb_agg(to_jsonb(t) order by x.rn, x.section), '[]'::jsonb)
              from numbered x join tasks t on t.id = x.id
              where x.rn > (p.page - 1) * p.n and x.rn <= p.page * p.n)
  )
  from paging p;
$$;

revoke all on function public.task_score(public.tasks, timestamptz) from public, anon;
revoke all on function public.search_tasks(text, text, uuid[], boolean, text[], text[], text[], text,
  integer, integer, timestamptz, timestamptz[]) from public, anon;
grant execute on function public.task_score(public.tasks, timestamptz) to authenticated;
grant execute on function public.search_tasks(text, text, uuid[], boolean, text[], text[], text[], text,
  integer, integer, timestamptz, timestamptz[]) to authenticated;
