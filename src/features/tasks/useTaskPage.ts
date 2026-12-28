import { useEffect, useMemo, useState } from 'react';
import type { TaskView } from '@/types';
import { searchTasks, type TaskPage } from '@/services/taskSearch';
import { useTaskStore } from '@/stores/taskStore';
import type { TaskFilters } from './filters';

/**
 * The current page of tasks from the server. Refetches when the query changes
 * and after every saved change; edits still show at once, because the rows are
 * read from the task store by id.
 */
export function useTaskPage(
  view: TaskView,
  filters: TaskFilters,
  pageNumber: number,
  weekStartsOn: 0 | 1,
) {
  const stored = useTaskStore((s) => s.tasks);
  const saving = useTaskStore((s) => s.pendingWrites > 0);
  const version = useTaskStore((s) => s.version);
  const [fetched, setFetched] = useState<TaskPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // A page read mid-save could bring back the old version of a task.
    if (saving) return;
    const ctrl = new AbortController();
    setLoading(true);
    searchTasks(view, filters, pageNumber, weekStartsOn, ctrl.signal)
      .then((page) => {
        const store = useTaskStore.getState();
        if (ctrl.signal.aborted || store.pendingWrites > 0) return;
        store.merge(page.tasks);
        setFetched(page);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Check your connection and try again.');
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [view, filters, pageNumber, weekStartsOn, saving, version, attempt]);

  const result = useMemo(() => {
    if (fetched?.view !== view) return null;
    const byId = new Map(stored.map((t) => [t.id, t]));
    const live = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
    return {
      ...fetched,
      tasks: live(fetched.tasks.map((t) => t.id)),
      overrides: live(fetched.overrides).filter((t) => t.quadrantOverride),
    };
  }, [fetched, stored, view]);

  return {
    result,
    error,
    busy: loading || saving,
    retry: () => {
      setError(null);
      setAttempt((n) => n + 1);
    },
  };
}
