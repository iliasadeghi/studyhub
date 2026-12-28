import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, isAfter } from 'date-fns';
import { Copy, Plus } from 'lucide-react';
import type { Task } from '@/types';
import { useProfile } from '@/stores/authStore';
import { useClassMap, useClassStore } from '@/stores/classStore';
import { useEventStore } from '@/stores/eventStore';
import { useTaskStore } from '@/stores/taskStore';
import { useTeacherStore } from '@/stores/teacherStore';
import { useUIStore } from '@/stores/uiStore';
import { useNow } from '@/hooks/useNow';
import { formatDue, greeting } from '@/utils/dates';
import { pluralize } from '@/utils/format';
import { subjectVars } from '@/utils/colors';
import { scheduleLabel } from '@/utils/classes';
import { CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SubjectTag } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/Misc';
import { ClassFormModal } from '@/features/classes/ClassFormModal';
import { SubjectArt } from '@/features/classes/art/SubjectArt';
import { NextStep } from './NextStep';
import { RecentMessagesCard } from './RecentCards';

const byDue = (a: Task, b: Task) => a.dueAt.localeCompare(b.dueAt);

export function TeacherDashboard() {
  const me = useProfile();
  const tasks = useTaskStore((s) => s.tasks);
  const classes = useClassStore((s) => s.classes);
  const classMap = useClassMap();
  const rosters = useClassStore((s) => s.rosters);
  const bookings = useEventStore((s) => s.bookings);
  const people = useTeacherStore((s) => s.teachers);
  const pushToast = useUIStore((s) => s.pushToast);
  const openTaskForm = useUIStore((s) => s.openTaskForm);
  const openMarks = useUIStore((s) => s.openMarks);
  const now = useNow();
  const [createOpen, setCreateOpen] = useState(false);

  // In progress = handed-in work that still needs a mark.
  const toMark = tasks.filter((t) => t.status === 'in_progress').sort(byDue);
  const first = toMark[0];
  const unassigned = tasks.filter((t) => !t.classId && t.status !== 'done').sort(byDue);
  const waiting = [...toMark.slice(1), ...unassigned];
  const nextDue = tasks.filter((t) => t.classId && isAfter(new Date(t.dueAt), now)).sort(byDue)[0];
  const upcoming = bookings
    .filter((b) => b.status === 'booked' && isAfter(new Date(b.end), now))
    .sort((a, b) => a.start.localeCompare(b.start));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Student';

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      pushToast({ variant: 'success', title: 'Join code copied', description: code });
    } catch {
      pushToast({ title: 'Join code', description: code });
    }
  };

  return (
    <>
      <PageHeader
        title={me.fullName ? `${greeting(now)}, ${me.fullName}` : greeting(now)}
        description={
          <>
            {format(now, 'EEEE, MMMM d')}.{' '}
            {first && `${pluralize(toMark.length, 'task')} to mark. Start with this one.`}
          </>
        }
      />
      {first ? (
        <NextStep
          cls={first.classId ? classMap[first.classId] : undefined}
          title={first.title}
          facts={[
            { label: 'Handed in', value: `${first.submittedCount} of ${first.assignedCount}` },
            { label: 'Marked', value: `${first.gradedCount} of ${first.assignedCount}` },
            { label: 'Due', value: formatDue(first.dueAt, now) },
            ...(first.classId && classMap[first.classId]
              ? [{ label: 'Class', value: classMap[first.classId].name }]
              : []),
          ]}
          actions={
            <Button size="lg" onClick={() => openMarks(first.id)}>
              Give marks
            </Button>
          }
        />
      ) : classes.length === 0 ? (
        <NextStep
          title="Create your first class"
          text="You get a join code to share. Students who join see your notes and tasks."
          actions={
            <Button size="lg" onClick={() => setCreateOpen(true)}>
              Create a class
            </Button>
          }
        />
      ) : (
        <NextStep
          title="Nothing to mark right now"
          text={
            nextDue
              ? `Due next: ${nextDue.title}, ${formatDue(nextDue.dueAt, now)}.`
              : 'Work shows up here when students hand it in.'
          }
          actions={
            <Button
              size="lg"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => openTaskForm()}
            >
              Assign a task
            </Button>
          }
        />
      )}

      <div className="mt-10 grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className="space-y-10">
          {waiting.length > 0 && (
            <section>
              <CardHeader title="Also waiting for you" />
              <ul className="space-y-1">
                {waiting.map((t) => {
                  const cls = t.classId ? classMap[t.classId] : undefined;
                  return (
                    <li key={t.id} className="flex items-center gap-4 py-2">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => openTaskForm(t)}
                          className="block max-w-full truncate text-left font-medium hover:text-accent-text hover:underline"
                        >
                          {t.title}
                        </button>
                        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                          {cls && (
                            <SubjectTag color={cls.color} className="font-normal text-muted">
                              {cls.name}
                            </SubjectTag>
                          )}
                          {t.classId
                            ? `${t.submittedCount} of ${t.assignedCount} handed in, ${t.gradedCount} marked`
                            : 'Not assigned to a class yet'}
                        </p>
                      </div>
                      {t.classId ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openMarks(t.id)}
                          aria-label={`Give marks for "${t.title}"`}
                        >
                          Give marks
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openTaskForm(t)}
                          aria-label={`Assign "${t.title}" to a class`}
                        >
                          Assign
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {classes.length > 0 && (
            <section>
              <CardHeader
                title="Your classes"
                subtitle="Share the join code so students can join."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => setCreateOpen(true)}
                  >
                    New class
                  </Button>
                }
              />
              <ul className="space-y-4">
                {classes.map((c) => (
                  <li key={c.id} className="flex items-center gap-4">
                    <Link
                      to={`/classes/${c.id}`}
                      className="group flex min-w-0 flex-1 items-center gap-4 rounded-md"
                    >
                      <span
                        className="block h-14 w-24 shrink-0 overflow-hidden rounded-md"
                        style={{ background: subjectVars(c.color).soft }}
                      >
                        <SubjectArt cls={c} className="h-full w-full" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium group-hover:underline">
                          {c.name}
                        </span>
                        <span className="block text-sm text-muted">
                          {pluralize(rosters[c.id]?.length ?? 0, 'student')}
                          <span className="max-sm:hidden">, {scheduleLabel(c)}</span>
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void copy(c.joinCode)}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-border px-2.5 font-mono text-sm font-medium hover:border-border-strong hover:bg-surface-2"
                      aria-label={`Copy join code ${c.joinCode} for ${c.name}`}
                    >
                      {c.joinCode}
                      <Copy className="h-3.5 w-3.5 text-muted" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-10">
          <section>
            <CardHeader
              title="Office hours"
              action={
                <Link
                  to="/settings#office-hours"
                  className="text-sm font-semibold text-accent-text hover:underline"
                >
                  Edit hours
                </Link>
              }
            />
            {upcoming.length === 0 ? (
              <p className="text-muted">No student has booked a time.</p>
            ) : (
              <ul className="space-y-3">
                {upcoming.slice(0, 6).map((b) => (
                  <li key={b.id}>
                    <p className="font-medium">
                      {nameOf(b.studentId)}
                      {b.topic && <span className="font-normal text-muted">: {b.topic}</span>}
                    </p>
                    <p className="text-sm text-muted">{formatDue(b.start, now)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <RecentMessagesCard />
        </div>
      </div>

      <ClassFormModal open={createOpen} onClose={() => setCreateOpen(false)} classItem={null} />
    </>
  );
}
