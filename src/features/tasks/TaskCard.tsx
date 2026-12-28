import { memo } from 'react';
import { motion } from 'framer-motion';
import {
  AlarmClock,
  Award,
  Link2,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import type { ClassItem, Task } from '@/types';
import { cn } from '@/utils/cn';
import { formatDue, isOverdue } from '@/utils/dates';
import { formatMinutes } from '@/utils/format';
import { subjectVars } from '@/utils/colors';
import { Badge, SubjectTag } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TaskCheckbox } from '@/components/ui/TaskCheckbox';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { useIsTeacher } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import { PriorityBadge } from './PriorityBadge';
import { checkboxLabel, STATUS_META, STATUS_ORDER, TYPE_META } from './taskMeta';
import { useOpenTask } from './useOpenTask';
import { useTaskActions } from './useTaskActions';

interface TaskCardProps {
  task: Task;
  classItem?: ClassItem;
  /** list = a plain line, row = a box to drag, card = a narrow box to drag */
  variant?: 'list' | 'row' | 'card';
  now?: Date;
  dragging?: boolean;
}

export const TaskCard = memo(function TaskCard({
  task,
  classItem,
  variant = 'row',
  now,
  dragging,
}: TaskCardProps) {
  const openTask = useOpenTask();
  const openMarks = useUIStore((s) => s.openMarks);
  const { toggleComplete, setStatus, remove } = useTaskActions();
  const isTeacher = useIsTeacher();
  const assigned = !!task.assignmentId;
  const done = task.status === 'done';
  // A passed due date is the students' problem, not the teacher's.
  const overdue = !isTeacher && isOverdue(task, now);
  const subDone = task.subtasks.filter((s) => s.done).length;
  const color = classItem ? subjectVars(classItem.color).solid : undefined;

  const menuItems: MenuItem[] = [
    {
      label: assigned ? 'Open' : 'Edit',
      icon: <Pencil className="h-4 w-4" />,
      onSelect: () => openTask(task),
    },
    // Teachers don't do the task, and handed-in work stays done.
    ...STATUS_ORDER.filter((s) => s !== task.status && !isTeacher && !(assigned && done)).map(
      (s) => ({
        label: assigned && s === 'done' ? 'Hand in' : `Move to ${STATUS_META[s].label}`,
        icon: <ArrowRight className="h-4 w-4" />,
        onSelect: () => setStatus(task, s),
      }),
    ),
    ...(assigned
      ? []
      : [
          {
            label: 'Delete',
            icon: <Trash2 className="h-4 w-4" />,
            onSelect: () => remove(task),
            danger: true,
          },
        ]),
  ];

  return (
    <motion.article
      layout="position"
      aria-label={task.title}
      className={cn(
        'group relative flex gap-3',
        variant === 'card' ? 'flex-col p-3' : 'items-start py-3.5',
        variant === 'row' && 'px-3 sm:px-4',
        // The marks button needs its own line on a phone.
        variant !== 'card' && isTeacher && 'max-sm:flex-col max-sm:items-stretch',
        variant !== 'list' && 'rounded-md border bg-surface transition-colors duration-150',
        variant !== 'list' &&
          (overdue ? 'border-danger/40' : 'border-border hover:border-border-strong'),
        dragging && 'shadow-pop ring-2 ring-accent',
      )}
    >
      <div
        className={cn(
          'flex gap-3',
          variant === 'card' ? 'items-start' : 'min-w-0 flex-1 items-start',
        )}
      >
        {!isTeacher && (
          <div className="pt-0.5">
            <TaskCheckbox
              checked={done}
              onChange={(origin) => toggleComplete(task, origin)}
              label={checkboxLabel(task)}
              color={color}
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => openTask(task)}
            onPointerDown={(e) => variant !== 'card' && e.stopPropagation()}
            className={cn(
              'block max-w-full text-left leading-snug font-medium hover:text-accent-text hover:underline',
              done && !isTeacher && 'text-muted line-through decoration-2',
            )}
          >
            {task.title}
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span
              className={cn(
                'inline-flex items-center gap-1',
                overdue ? 'font-semibold text-danger-text' : 'text-fg',
              )}
            >
              {overdue && <AlarmClock className="h-3.5 w-3.5" aria-hidden />}
              {overdue && <span className="sr-only">Overdue:</span>}
              {formatDue(task.dueAt, now)}
            </span>
            {classItem && (
              <SubjectTag color={classItem.color} className="font-normal text-muted">
                {classItem.name}
              </SubjectTag>
            )}
            <span>{TYPE_META[task.type].label}</span>
            <span className="hidden sm:inline">about {formatMinutes(task.estimatedMinutes)}</span>
            {isTeacher && task.classId && (
              <span>
                {task.submittedCount} of {task.assignedCount} handed in, {task.gradedCount} marked
              </span>
            )}
            {isTeacher && !task.classId && <span>Not assigned to a class yet</span>}
            {task.subtasks.length > 0 && (
              <span
                className="inline-flex items-center gap-1"
                aria-label={`${subDone} of ${task.subtasks.length} subtasks done`}
              >
                <ListChecks className="h-3.5 w-3.5" aria-hidden />
                {subDone}/{task.subtasks.length}
              </span>
            )}
            {task.links.length > 0 && (
              <span
                className="inline-flex items-center gap-1"
                aria-label={`${task.links.length} links`}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden />
                {task.links.length}
              </span>
            )}
          </div>
        </div>
      </div>
      <div
        className={cn(
          'flex shrink-0 items-center gap-3',
          variant === 'card' && 'justify-between',
          variant === 'card' && !isTeacher && 'pl-[34px]',
        )}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <PriorityBadge task={task} now={now} />
        {isTeacher &&
          (task.classId ? (
            <Button
              size="sm"
              variant={task.status === 'in_progress' ? 'primary' : 'secondary'}
              leftIcon={<Award className="h-4 w-4" />}
              onClick={() => openMarks(task.id)}
              aria-label={`Give marks for "${task.title}"`}
            >
              Marks
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openTask(task)}
              aria-label={`Assign "${task.title}" to a class`}
            >
              Assign
            </Button>
          ))}
        {assigned && task.grade !== null && (
          <Badge tone="success" aria-label={`Mark: ${task.grade} out of ${task.gradeMax}`}>
            {task.grade}/{task.gradeMax}
          </Badge>
        )}
        {assigned && task.grade === null && done && <Badge tone="info">Handed in</Badge>}
        <div className="ml-auto">
          <Menu
            items={menuItems}
            trigger={(props) => (
              <button
                type="button"
                {...props}
                aria-label={`Actions for "${task.title}"`}
                className="grid h-8 w-8 place-items-center rounded-sm text-muted hover:bg-surface-2 hover:text-fg"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            )}
          />
        </div>
      </div>
    </motion.article>
  );
});
