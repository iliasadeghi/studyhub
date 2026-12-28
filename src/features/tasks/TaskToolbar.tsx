import { useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
import { useIsTeacher } from '@/stores/authStore';
import { useClassStore } from '@/stores/classStore';
import { cn } from '@/utils/cn';
import { Input, Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { MultiSelect } from '@/components/ui/MultiSelect';
import type { PriorityLevel } from '@/types';
import {
  activeFilterCount,
  DEFAULT_FILTERS,
  PERSONAL,
  type SortKey,
  type TaskFilters,
} from './filters';
import { PRIORITY_META, STATUS_ORDER, statusLabel, TASK_TYPES } from './taskMeta';

const PRIORITIES = Object.keys(PRIORITY_META) as PriorityLevel[];

interface Props {
  filters: TaskFilters;
  onChange: (f: TaskFilters) => void;
  hideStatus?: boolean;
}

export function TaskToolbar({ filters, onChange, hideStatus }: Props) {
  const classes = useClassStore((s) => s.classes);
  const isTeacher = useIsTeacher();
  const [showFilters, setShowFilters] = useState(false);
  const count = activeFilterCount(filters);
  const set = <K extends keyof TaskFilters>(k: K, v: TaskFilters[K]) =>
    onChange({ ...filters, [k]: v });

  return (
    <div className="mb-5 space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            type="search"
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
            placeholder="Search tasks…"
            aria-label="Search tasks"
            className="pl-9"
          />
        </div>
        <Button
          variant="secondary"
          className="lg:hidden"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          aria-controls="task-filters"
          leftIcon={<Filter className="h-4 w-4" />}
        >
          Filters{count > 0 && ` (${count})`}
        </Button>
      </div>

      <div
        id="task-filters"
        className={cn(
          'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center',
          !showFilters && 'hidden lg:flex',
        )}
      >
        <MultiSelect
          label="Filter by class"
          allLabel="All classes"
          className="lg:w-48"
          options={[
            ...classes.map((c) => ({ value: c.id, label: c.name })),
            { value: PERSONAL, label: isTeacher ? 'Not assigned' : 'Personal' },
          ]}
          value={filters.classIds}
          onChange={(v) => set('classIds', v)}
        />
        <MultiSelect
          label="Filter by type"
          allLabel="All types"
          className="lg:w-40"
          options={TASK_TYPES.map((t) => ({ value: t.id, label: t.label }))}
          value={filters.types}
          onChange={(v) => set('types', v)}
        />
        {!hideStatus && (
          <MultiSelect
            label="Filter by status"
            allLabel="Any status"
            className="lg:w-40"
            options={STATUS_ORDER.map((s) => ({ value: s, label: statusLabel(s, isTeacher) }))}
            value={filters.statuses}
            onChange={(v) => set('statuses', v)}
          />
        )}
        <MultiSelect
          label="Filter by priority"
          allLabel="Any priority"
          className="lg:w-40"
          options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_META[p].label }))}
          value={filters.priorities}
          onChange={(v) => set('priorities', v)}
        />
        <Select
          aria-label="Sort tasks"
          className="text-[13px]"
          value={filters.sort}
          onChange={(e) => set('sort', e.target.value as SortKey)}
        >
          <option value="priority">Sort: Priority</option>
          <option value="due">Sort: Due date</option>
          <option value="title">Sort: A–Z</option>
          <option value="created">Sort: Newest</option>
        </Select>
        {count > 0 && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<X className="h-4 w-4" />}
            onClick={() => onChange({ ...DEFAULT_FILTERS, sort: filters.sort })}
          >
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}
