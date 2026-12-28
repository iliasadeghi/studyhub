import { Link } from 'react-router-dom';
import type { ClassItem, Note, Task } from '@/types';
import { useIsTeacher } from '@/stores/authStore';
import { formatDue, isOverdue } from '@/utils/dates';
import { rankTasks } from '@/utils/priority';
import { CardHeader } from '@/components/ui/Card';
import { MiniTaskRow } from '@/features/dashboard/MiniTaskRow';

interface Props {
  cls: ClassItem;
  tasks: Task[];
  notes: Note[];
  now: Date;
  onTab: (t: 'tasks' | 'notes') => void;
}

const more = 'text-sm font-semibold text-accent-text hover:underline';

export function ClassOverview({ cls, tasks, notes, now, onTab }: Props) {
  const open = tasks.filter((t) => t.status !== 'done');
  const done = tasks.length - open.length;
  const isTeacher = useIsTeacher();
  const urgent = open.filter((t) =>
    isTeacher ? t.status === 'in_progress' : isOverdue(t, now),
  ).length;
  const next = rankTasks(open, now).slice(0, 4);
  const recentNotes = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const figures: [string, string | number][] = [
    ['Open tasks', open.length],
    [isTeacher ? 'To mark' : 'Overdue', urgent],
    [isTeacher ? 'All marked' : 'Done', `${done} of ${tasks.length}`],
    ['Notes', notes.length],
  ];

  return (
    <div className="space-y-10">
      <dl className="flex flex-wrap gap-x-12 gap-y-4">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <section>
          <CardHeader
            title="Up next"
            action={
              <button type="button" onClick={() => onTab('tasks')} className={more}>
                All tasks
              </button>
            }
          />
          {next.length === 0 ? (
            <p className="text-muted">Nothing left for {cls.name}.</p>
          ) : (
            <ul>
              {next.map((t) => (
                <MiniTaskRow
                  key={t.id}
                  task={t}
                  cls={cls}
                  now={now}
                  when={formatDue(t.dueAt, now)}
                />
              ))}
            </ul>
          )}
        </section>
        <section>
          <CardHeader
            title="Latest notes"
            action={
              <button type="button" onClick={() => onTab('notes')} className={more}>
                All notes
              </button>
            }
          />
          {recentNotes.length === 0 ? (
            <p className="text-muted">No notes yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentNotes.map((n) => (
                <li key={n.id}>
                  <Link to={`/notes/${n.id}`} className="group block rounded-sm">
                    <span className="block font-medium group-hover:underline">{n.title}</span>
                    <span className="block text-sm text-muted">{n.unit}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
