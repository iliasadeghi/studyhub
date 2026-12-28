import type { Task, TaskView } from '@/types';
import { supabase } from '@/lib/supabase';
import { unwrap } from '@/stores/sync';
import { dueGroupEnds } from '@/utils/dates';
import { PERSONAL, type TaskFilters } from '@/features/tasks/filters';
import { taskFromRow, type TaskRow } from './rows';

/** Tasks per page in the list; per column in the board and matrix. */
export const PAGE_SIZE: Record<TaskView, number> = { list: 20, board: 10, matrix: 10 };

export interface TaskPage {
  view: TaskView;
  page: number;
  pages: number;
  total: number;
  /** Matching tasks per due group, status or quadrant, across all pages. */
  sections: Record<string, number>;
  /** Matrix only: ids of every matching task placed by hand. */
  overrides: string[];
  tasks: Task[];
}

const orNull = <T>(list: T[]) => (list.length > 0 ? list : null);

export function searchArgs(
  view: TaskView,
  f: TaskFilters,
  page: number,
  now: Date,
  weekStartsOn: 0 | 1,
) {
  const ends = dueGroupEnds(now, weekStartsOn);
  return {
    view_mode: view,
    search: f.search.trim(),
    class_ids: f.classIds.length > 0 ? f.classIds.filter((id) => id !== PERSONAL) : null,
    include_personal: f.classIds.includes(PERSONAL),
    types: orNull(f.types),
    statuses: orNull(f.statuses),
    priorities: orNull(f.priorities),
    sort_by: f.sort,
    page_number: page,
    page_size: PAGE_SIZE[view],
    at_time: now.toISOString(),
    due_ends: [ends.today, ends.tomorrow, ends.thisWeek].map((d) => d.toISOString()),
  };
}

/** One page of the signed-in user's tasks, filtered and sorted by the database. */
export async function searchTasks(
  view: TaskView,
  filters: TaskFilters,
  page: number,
  weekStartsOn: 0 | 1,
  signal: AbortSignal,
): Promise<TaskPage> {
  const res = await supabase
    .rpc('search_tasks', searchArgs(view, filters, page, new Date(), weekStartsOn))
    .abortSignal(signal);
  const data = unwrap(res) as Omit<TaskPage, 'view' | 'tasks'> & { tasks: TaskRow[] };
  return { ...data, view, tasks: data.tasks.map(taskFromRow) };
}
