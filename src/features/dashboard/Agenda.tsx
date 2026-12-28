import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import type { ClassItem, Task } from '@/types';
import { DUE_GROUP_LABELS, DUE_GROUP_ORDER, formatDue, groupTasksByDue } from '@/utils/dates';
import { cn } from '@/utils/cn';
import { pluralize } from '@/utils/format';
import { CardHeader } from '@/components/ui/Card';
import { MiniTaskRow } from './MiniTaskRow';

const LIMIT = 8;

/** Everything after the next step, by due date. */
export function Agenda({
  tasks,
  openCount,
  classMap,
  now,
  weekStartsOn,
}: {
  tasks: Task[];
  /** All open tasks, for the link to the full list */
  openCount: number;
  classMap: Record<string, ClassItem>;
  now: Date;
  weekStartsOn: 0 | 1;
}) {
  const shown = [...tasks].sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, LIMIT);
  const groups = groupTasksByDue(shown, now, weekStartsOn);

  return (
    <section>
      <CardHeader
        title="After that"
        action={
          <Link to="/tasks" className="text-sm font-semibold text-accent-text hover:underline">
            See {pluralize(openCount, 'open task')}
          </Link>
        }
      />
      {shown.length === 0 ? (
        <p className="text-muted">Nothing else is waiting.</p>
      ) : (
        <div className="space-y-6">
          {DUE_GROUP_ORDER.filter((g) => groups[g].length > 0).map((g) => (
            <div key={g}>
              <h3
                className={cn(
                  'text-sm font-semibold text-muted',
                  g === 'overdue' && 'text-danger-text',
                )}
              >
                {DUE_GROUP_LABELS[g]}
              </h3>
              <ul className="mt-1">
                {groups[g].map((t) => (
                  <MiniTaskRow
                    key={t.id}
                    task={t}
                    cls={t.classId ? classMap[t.classId] : undefined}
                    now={now}
                    showClass
                    when={
                      g === 'today' || g === 'tomorrow'
                        ? format(new Date(t.dueAt), 'h:mm a')
                        : formatDue(t.dueAt, now)
                    }
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
