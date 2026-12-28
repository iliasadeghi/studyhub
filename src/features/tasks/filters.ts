import type { PriorityLevel, Task, TaskStatus, TaskType } from '@/types';
import { computePriority } from '@/utils/priority';

export type SortKey = 'priority' | 'due' | 'title' | 'created';

/** Stands for tasks without a class in `classIds`. */
export const PERSONAL = 'none';

/** Each list can hold several values; empty = any. Applied by the search_tasks database function. */
export interface TaskFilters {
  search: string;
  classIds: string[];
  types: TaskType[];
  statuses: TaskStatus[];
  priorities: PriorityLevel[];
  sort: SortKey;
}

export const DEFAULT_FILTERS: TaskFilters = {
  search: '',
  classIds: [],
  types: [],
  statuses: [],
  priorities: [],
  sort: 'priority',
};

export function activeFilterCount(f: TaskFilters): number {
  return [
    f.classIds.length > 0,
    f.types.length > 0,
    f.statuses.length > 0,
    f.priorities.length > 0,
    !!f.search.trim(),
  ].filter(Boolean).length;
}

export function sortByPriority(tasks: Task[], now: Date): Task[] {
  return tasks
    .map((t) => ({ t, score: computePriority(t, now).score }))
    .sort((a, b) => b.score - a.score || a.t.dueAt.localeCompare(b.t.dueAt))
    .map((s) => s.t);
}
