import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckSquare, CloudOff, Columns3, Grid2x2, List, Plus, SearchX } from 'lucide-react';
import type { TaskView } from '@/types';
import { useIsTeacher } from '@/stores/authStore';
import { useTaskStore } from '@/stores/taskStore';
import { useClassMap } from '@/stores/classStore';
import { PAGE_SIZE } from '@/services/taskSearch';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';
import { useNow } from '@/hooks/useNow';
import { useDebounce } from '@/hooks/useDebounce';
import { Button } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { cn } from '@/utils/cn';
import { pluralize } from '@/utils/format';
import { isOverdue } from '@/utils/dates';
import { activeFilterCount, DEFAULT_FILTERS, type TaskFilters } from './filters';
import { TaskToolbar } from './TaskToolbar';
import { ListView } from './ListView';
import { BoardView } from './BoardView';
import { MatrixView } from './MatrixView';
import { useTaskPage } from './useTaskPage';

const VIEWS: { id: TaskView; label: string; icon: ReactNode }[] = [
  { id: 'list', label: 'List', icon: <List className="h-4 w-4" aria-hidden /> },
  { id: 'board', label: 'Board', icon: <Columns3 className="h-4 w-4" aria-hidden /> },
  { id: 'matrix', label: 'Matrix', icon: <Grid2x2 className="h-4 w-4" aria-hidden /> },
];

export default function TasksPage() {
  const tasks = useTaskStore((s) => s.tasks);
  const classMap = useClassMap();
  const defaultView = useSettingsStore((s) => s.defaultTaskView);
  const weekStartsOn = useSettingsStore((s) => s.weekStartsOn);
  const openTaskForm = useUIStore((s) => s.openTaskForm);
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const view = (
    VIEWS.some((v) => v.id === params.get('view')) ? params.get('view') : defaultView
  ) as TaskView;
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const search = useDebounce(filters.search, 300);
  const panelRef = useRef<HTMLDivElement>(null);

  // The board's columns are the statuses, so it has no status filter.
  const query = useMemo(
    () => ({ ...filters, search, statuses: view === 'board' ? [] : filters.statuses }),
    [filters, search, view],
  );
  const { result, error, busy, retry } = useTaskPage(view, query, page, weekStartsOn);
  const filtered = activeFilterCount(query) > 0;
  const openCount = tasks.filter((t) => t.status !== 'done').length;
  const isTeacher = useIsTeacher();
  const urgentCount = tasks.filter((t) =>
    isTeacher ? t.status === 'in_progress' : isOverdue(t, now),
  ).length;

  const setView = (v: TaskView) => {
    const next = new URLSearchParams(params);
    next.set('view', v);
    setParams(next, { replace: true });
    setPage(1);
  };
  const changeFilters = (f: TaskFilters) => {
    setFilters(f);
    setPage(1);
  };
  const goToPage = (p: number) => {
    setPage(p);
    panelRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <PageHeader
        title="Tasks"
        description={
          <>
            {pluralize(openCount, 'open task')}
            {urgentCount > 0 && (
              <span className="font-semibold text-danger-text">
                {' '}
                · {urgentCount} {isTeacher ? 'to mark' : 'overdue'}
              </span>
            )}
          </>
        }
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openTaskForm()}>
            New task
          </Button>
        }
      />

      <div className="mb-4">
        <Tabs
          items={VIEWS}
          value={view}
          onChange={setView}
          label="Task view"
          layoutId="task-view"
          idPrefix="tasks"
        />
      </div>

      {tasks.length > 0 && (
        <TaskToolbar filters={filters} onChange={changeFilters} hideStatus={view === 'board'} />
      )}

      <div
        ref={panelRef}
        role="tabpanel"
        id={`tasks-panel-${view}`}
        aria-labelledby={`tasks-tab-${view}`}
        aria-busy={busy}
        // The delay keeps quick refreshes from flickering.
        className={cn('scroll-mt-24 transition-opacity', busy && 'opacity-60 delay-300')}
      >
        {tasks.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-8 w-8" />}
            title="Your task list is empty"
            description={
              isTeacher
                ? 'Assign homework, a test, or a project to a class. Students hand in their work and you give the marks.'
                : 'Add your first assignment, test, or project and StudyHub will help you figure out what to do first.'
            }
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openTaskForm()}>
                Add your first task
              </Button>
            }
          />
        ) : error ? (
          <EmptyState
            icon={<CloudOff className="h-8 w-8" />}
            title="Couldn't load your tasks"
            description={error}
            action={
              <Button variant="secondary" onClick={retry}>
                Try again
              </Button>
            }
          />
        ) : !result ? (
          <div role="status" aria-label="Loading tasks" className="space-y-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : result.total === 0 && filtered ? (
          <EmptyState
            icon={<SearchX className="h-8 w-8" />}
            title="No tasks match"
            description="Try a different search or clear your filters."
            action={
              <Button
                variant="secondary"
                onClick={() => changeFilters({ ...DEFAULT_FILTERS, sort: filters.sort })}
              >
                Clear filters
              </Button>
            }
          />
        ) : view === 'list' ? (
          <ListView
            key={result.page}
            tasks={result.tasks}
            totals={result.sections}
            classMap={classMap}
            now={now}
            weekStartsOn={weekStartsOn}
          />
        ) : view === 'board' ? (
          <BoardView tasks={result.tasks} totals={result.sections} classMap={classMap} now={now} />
        ) : (
          <MatrixView
            tasks={result.tasks}
            totals={result.sections}
            overrides={result.overrides}
            classMap={classMap}
            now={now}
          />
        )}
        {result && !error && result.pages > 1 && (
          <Pagination
            page={result.page}
            pages={result.pages}
            onChange={goToPage}
            summary={
              view === 'list'
                ? `Showing ${(result.page - 1) * PAGE_SIZE.list + 1}–${Math.min(result.page * PAGE_SIZE.list, result.total)} of ${pluralize(result.total, 'task')}`
                : pluralize(result.total, 'task')
            }
          />
        )}
      </div>
    </>
  );
}
