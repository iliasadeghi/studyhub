import { Link } from 'react-router-dom';
import type { ClassItem, Task, Teacher } from '@/types';
import { useIsTeacher } from '@/stores/authStore';
import { formatDue, isOverdue } from '@/utils/dates';
import { rankTasks } from '@/utils/priority';
import { scheduleLabel } from '@/utils/classes';
import { SubjectArt } from './art/SubjectArt';
import { artBackground } from './art/pickArt';

export function ClassCard({
  cls,
  teacher,
  personLine,
  tasks,
  now,
}: {
  cls: ClassItem;
  teacher?: Teacher;
  /** Overrides the teacher line (e.g. "12 students · code 7F3A9C" for teachers) */
  personLine?: string;
  tasks: Task[];
  now: Date;
}) {
  const open = tasks.filter((t) => t.status !== 'done');
  const isTeacher = useIsTeacher();
  const urgent = open.filter((t) =>
    isTeacher ? t.status === 'in_progress' : isOverdue(t, now),
  ).length;
  const next = rankTasks(open, now)[0];

  return (
    <Link
      to={`/classes/${cls.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-150 hover:border-border-strong"
    >
      <div className="relative h-28 overflow-hidden" style={artBackground(cls.color)}>
        <SubjectArt cls={cls} className="absolute inset-y-0 right-0 h-full w-full py-2 pr-3" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h2 className="text-lg font-bold group-hover:underline">{cls.name}</h2>
        <p className="mt-1 text-sm text-muted">
          {personLine ?? teacher?.name ?? 'Teacher'}
          {cls.room && `, ${cls.room}`}
        </p>
        <p className="text-sm text-muted">{scheduleLabel(cls)}</p>
        <div className="mt-auto flex items-baseline justify-between gap-2 pt-4 text-sm">
          <span className="font-semibold">
            {open.length} open task{open.length === 1 ? '' : 's'}
            {urgent > 0 && (
              <span className="text-danger-text">
                , {urgent} {isTeacher ? 'to mark' : 'overdue'}
              </span>
            )}
          </span>
          {next && <span className="truncate text-muted">Next: {formatDue(next.dueAt, now)}</span>}
        </div>
      </div>
    </Link>
  );
}
