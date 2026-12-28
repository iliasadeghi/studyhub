import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Clock, Link2, Pencil } from 'lucide-react';
import type { ClassItem, Task } from '@/types';
import { useIsTeacher } from '@/stores/authStore';
import { useClassStore } from '@/stores/classStore';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { formatDue, isLate, isOverdue, timeToDue } from '@/utils/dates';
import { isWebUrl } from '@/utils/url';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Misc';
import { HandedInWork } from './HandedInWork';
import { HandInForm } from './HandInForm';
import { TYPE_META } from './taskMeta';

/** What the teacher asked for: text, links and steps (students can tick the steps). */
function Instructions({ task, isTeacher }: { task: Task; isTeacher: boolean }) {
  const toggleSubtask = useTaskStore((s) => s.toggleSubtask);
  const links = task.links.filter((l) => isWebUrl(l.url));
  if (!task.description && links.length + task.subtasks.length === 0) return null;
  return (
    <section aria-labelledby="instructions" className="space-y-4">
      <h2 id="instructions" className="text-lg font-bold">
        What to do
      </h2>
      {task.description && (
        <p className="max-w-[70ch] leading-relaxed break-words whitespace-pre-wrap">
          {task.description}
        </p>
      )}
      {links.length > 0 && (
        <ul className="space-y-1.5" aria-label={isTeacher ? 'Links' : 'Links from your teacher'}>
          {links.map((l) => (
            <li key={l.id}>
              <a
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 font-medium text-accent-text hover:underline"
              >
                <Link2 className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">{l.label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {task.subtasks.length > 0 &&
        (isTeacher ? (
          <ol className="list-decimal space-y-1 pl-5">
            {task.subtasks.map((s) => (
              <li key={s.id}>{s.title}</li>
            ))}
          </ol>
        ) : (
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Steps</legend>
            {task.subtasks.map((s) => (
              <label key={s.id} className="flex items-center gap-3 py-1.5">
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() => toggleSubtask(task.id, s.id)}
                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                />
                <span className={cn(s.done && 'text-muted line-through')}>{s.title}</span>
              </label>
            ))}
          </fieldset>
        ))}
    </section>
  );
}

function Mark({ task }: { task: Task }) {
  return (
    <section
      aria-label="Your mark"
      className="flex items-start gap-4 rounded-md bg-success-soft p-5"
    >
      <Award className="mt-1 h-6 w-6 shrink-0 text-success" aria-hidden />
      <div className="min-w-0">
        <p className="text-2xl font-extrabold tabular-nums">
          {task.grade}{' '}
          <span className="text-base font-medium text-muted">out of {task.gradeMax}</span>
        </p>
        {task.feedback && (
          <p className="mt-1 leading-relaxed break-words whitespace-pre-wrap">{task.feedback}</p>
        )}
      </div>
    </section>
  );
}

/** The student's side: hand in, look back at it, change it until it's marked. */
function YourWork({ task, inClass }: { task: Task; inClass: boolean }) {
  const [editing, setEditing] = useState(!task.submittedAt);
  const heading = useRef<HTMLHeadingElement>(null);
  const open = inClass && task.grade === null;
  const showForm = open && (editing || !task.submittedAt);
  const finish = () => {
    setEditing(false);
    // The form is gone: take the reader to the result.
    window.setTimeout(() => heading.current?.focus(), 0);
  };
  return (
    <section aria-labelledby="your-work" className="space-y-5 border-t border-border pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="your-work"
          ref={heading}
          tabIndex={-1}
          className="scroll-mt-36 text-lg font-bold focus:outline-none"
        >
          Your work
        </h2>
        {open && !showForm && (
          <Button
            variant="secondary"
            leftIcon={<Pencil className="h-4 w-4" aria-hidden />}
            onClick={() => setEditing(true)}
          >
            Change my work
          </Button>
        )}
      </div>
      {showForm ? (
        <HandInForm task={task} onDone={finish} onCancel={finish} />
      ) : task.submittedAt ? (
        <HandedInWork
          text={task.submissionText}
          link={task.submissionLink}
          files={task.submissionFiles}
        />
      ) : (
        <p className="text-muted">
          {task.grade !== null
            ? 'Your teacher marked this without online work.'
            : 'You’re not in this class any more, so you can’t hand this in.'}
        </p>
      )}
    </section>
  );
}

function Facts({ facts }: { facts: [label: string, value: ReactNode][] }) {
  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-4">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function studentFacts(task: Task, now: Date): [string, ReactNode][] {
  const late = isLate(task.submittedAt, task.dueAt);
  const hasDraft = task.submissionText || task.submissionLink || task.submissionFiles.length > 0;
  const status =
    task.grade !== null
      ? 'Marked'
      : task.submittedAt
        ? 'Handed in'
        : hasDraft
          ? 'Draft, not handed in'
          : 'Not handed in';
  return [
    ['Status', status],
    ['Due', formatDue(task.dueAt, now)],
    task.submittedAt
      ? [
          'Handed in',
          <>
            {formatDue(task.submittedAt, now)}
            {late && <span className="text-danger-text"> (late)</span>}
          </>,
        ]
      : task.grade === null
        ? [
            'Time left',
            <span key="t" className={cn(isOverdue(task, now) && 'text-danger-text')}>
              {timeToDue(task.dueAt, now)}
            </span>,
          ]
        : ['Handed in', 'Not online'],
    ...(task.grade === null
      ? [['Marks', `${task.gradeMin} to ${task.gradeMax}`] as [string, ReactNode]]
      : []),
  ];
}

/** One assignment: students read it and hand in their work, teachers see how far everyone is. */
export function AssignmentView({ task, cls }: { task?: Task; cls?: ClassItem }) {
  const isTeacher = useIsTeacher();
  const now = useNow();
  const { openMarks, openTaskForm } = useUIStore.getState();
  const found = task && (isTeacher || task.assignmentId) ? task : undefined;

  const title = found?.title;
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = `${title} · StudyHub`;
    return () => void (document.title = before);
  }, [title]);

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <Link
          to={cls ? `/classes/${cls.id}?tab=tasks` : '/tasks'}
          className="mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-muted hover:text-fg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />{' '}
          {cls ? `All ${cls.name} tasks` : 'All tasks'}
        </Link>
        {found && (
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight break-words sm:text-3xl">
                {found.title}
              </h1>
              <p className="mt-1 text-muted">
                {[TYPE_META[found.type].label, cls?.name].filter(Boolean).join(' for ')}
              </p>
            </div>
            {isTeacher && (
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => openTaskForm(found)}>
                  Edit task
                </Button>
                {found.classId && <Button onClick={() => openMarks(found.id)}>Give marks</Button>}
              </div>
            )}
          </div>
        )}
      </div>
      {!found ? (
        <EmptyState
          icon={<Clock className="h-8 w-8" />}
          title="This task is gone"
          description="Your teacher may have removed it."
        />
      ) : isTeacher ? (
        <>
          <Facts
            facts={[
              ['Due', formatDue(found.dueAt, now)],
              ['Marks', `${found.gradeMin} to ${found.gradeMax}`],
              ['Handed in', `${found.submittedCount} of ${found.assignedCount}`],
              ['Marked', `${found.gradedCount} of ${found.assignedCount}`],
            ]}
          />
          <Instructions task={found} isTeacher />
        </>
      ) : (
        <>
          <Facts facts={studentFacts(found, now)} />
          {found.grade !== null && <Mark task={found} />}
          <Instructions task={found} isTeacher={false} />
          <YourWork key={found.id} task={found} inClass={!!cls} />
        </>
      )}
    </div>
  );
}

/** /tasks/:taskId: goes on to the page inside the class, when there still is one. */
export default function AssignmentPage() {
  const { taskId } = useParams();
  const task = useTaskStore((s) => s.tasks.find((t) => t.id === taskId));
  const cls = useClassStore((s) => s.classes.find((c) => c.id === task?.classId));
  if (task && cls) return <Navigate to={`/classes/${cls.id}/tasks/${task.id}`} replace />;
  return <AssignmentView task={task} />;
}
