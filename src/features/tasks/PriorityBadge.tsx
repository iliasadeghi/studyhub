import { Flame } from 'lucide-react';
import type { Task } from '@/types';
import { computePriority } from '@/utils/priority';
import { cn } from '@/utils/cn';
import { Tooltip } from '@/components/ui/Misc';
import { PRIORITY_META } from './taskMeta';

export function PriorityBadge({ task, now }: { task: Task; now?: Date }) {
  if (task.status === 'done') return null;
  const { level, score, reasons } = computePriority(task, now);
  const meta = PRIORITY_META[level];
  return (
    <Tooltip
      content={
        <span className="block text-left">
          <span className="block font-bold">Priority score {score}/100</span>
          {reasons.map((r) => (
            <span key={r} className="block opacity-80">
              • {r}
            </span>
          ))}
        </span>
      }
    >
      <span
        // Focusable so the reasons also open from the keyboard.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        aria-label={`${meta.label} priority, score ${score}. ${reasons.join(', ')}`}
        className={cn('inline-flex items-center gap-1 text-sm whitespace-nowrap', meta.text)}
      >
        {level === 'critical' && <Flame className="h-3.5 w-3.5" aria-hidden />}
        {meta.label}
      </span>
    </Tooltip>
  );
}
