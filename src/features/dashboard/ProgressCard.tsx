import type { Task } from '@/types';
import { completionStreak, weeklyProgress } from '@/utils/dates';
import { CardHeader } from '@/components/ui/Card';

export function ProgressCard({
  tasks,
  now,
  weekStartsOn,
}: {
  tasks: Task[];
  now: Date;
  weekStartsOn: 0 | 1;
}) {
  const { done, total } = weeklyProgress(tasks, now, weekStartsOn);
  const streak = completionStreak(tasks, now);

  return (
    <section>
      <CardHeader title="This week" />
      {total === 0 ? (
        <p className="text-muted">No tasks are due this week.</p>
      ) : (
        <>
          <p>
            <span className="text-2xl font-bold">
              {done} of {total}
            </span>{' '}
            tasks done
          </p>
          <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-700 ease-smooth"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
        </>
      )}
      {streak > 1 && (
        <p className="mt-3 text-sm text-muted">You finished something {streak} days in a row.</p>
      )}
    </section>
  );
}
