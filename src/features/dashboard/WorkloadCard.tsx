import { Link } from 'react-router-dom';
import type { ClassItem, Task } from '@/types';
import { subjectVars } from '@/utils/colors';
import { formatMinutes, pluralize } from '@/utils/format';
import { CardHeader } from '@/components/ui/Card';

/** Estimated remaining minutes of open work per class. */
export function WorkloadCard({ tasks, classes }: { tasks: Task[]; classes: ClassItem[] }) {
  const rows = classes
    .map((c) => {
      const open = tasks.filter((t) => t.classId === c.id && t.status !== 'done');
      return {
        cls: c,
        minutes: open.reduce((sum, t) => sum + t.estimatedMinutes, 0),
        count: open.length,
      };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.minutes - a.minutes);
  if (rows.length === 0) return null;
  const max = Math.max(1, ...rows.map((r) => r.minutes));
  const total = rows.reduce((s, r) => s + r.minutes, 0);

  return (
    <section>
      <CardHeader title="Work left by class" subtitle={`About ${formatMinutes(total)} in all`} />
      <ul className="space-y-3.5">
        {rows.map(({ cls, minutes, count }) => (
          <li key={cls.id}>
            <Link to={`/classes/${cls.id}`} className="group block rounded-sm">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium group-hover:underline">{cls.name}</span>
                <span className="shrink-0 text-sm text-muted tabular-nums">
                  {formatMinutes(minutes)}, {pluralize(count, 'task')}
                </span>
              </span>
              <span
                aria-hidden
                className="mt-1.5 block h-2 rounded-full transition-[width] duration-700 ease-smooth"
                style={{
                  width: `${Math.max(2, (minutes / max) * 100)}%`,
                  background: subjectVars(cls.color).solid,
                }}
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
