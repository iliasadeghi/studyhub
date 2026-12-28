import { format } from 'date-fns';
import type { ClassItem, Task } from '@/types';
import { cn } from '@/utils/cn';
import { subjectVars } from '@/utils/colors';
import { isOverdue } from '@/utils/dates';
import { SubjectTag } from '@/components/ui/Badge';
import { TaskCheckbox } from '@/components/ui/TaskCheckbox';
import { checkboxLabel } from '@/features/tasks/taskMeta';
import { useTaskActions } from '@/features/tasks/useTaskActions';
import { useIsTeacher } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';

export function MiniTaskRow({
  task,
  cls,
  now,
  when,
  showClass,
}: {
  task: Task;
  cls?: ClassItem;
  now: Date;
  /** Due text; the time of day when left out */
  when?: string;
  showClass?: boolean;
}) {
  const { toggleComplete } = useTaskActions();
  const openTaskForm = useUIStore((s) => s.openTaskForm);
  const done = task.status === 'done';
  const isTeacher = useIsTeacher();
  const overdue = !isTeacher && isOverdue(task, now);
  return (
    <li className="flex items-center gap-3 py-2">
      {!isTeacher && (
        <TaskCheckbox
          checked={done}
          onChange={(o) => toggleComplete(task, o)}
          label={checkboxLabel(task)}
          color={cls ? subjectVars(cls.color).solid : undefined}
        />
      )}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => openTaskForm(task)}
          className={cn(
            'block max-w-full truncate text-left font-medium hover:text-accent-text hover:underline',
            done && !isTeacher && 'text-muted line-through',
          )}
        >
          {task.title}
        </button>
        {showClass && cls && (
          <SubjectTag color={cls.color} className="text-sm font-normal text-muted">
            {cls.name}
          </SubjectTag>
        )}
      </div>
      <span
        className={cn(
          'shrink-0 text-sm text-muted tabular-nums',
          overdue && 'font-semibold text-danger-text',
        )}
      >
        {when ?? format(new Date(task.dueAt), 'h:mm a')}
      </span>
    </li>
  );
}
