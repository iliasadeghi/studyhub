import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { CloudOff, Users } from 'lucide-react';
import type { StudentWork, Task } from '@/types';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';
import { loadWork, saveMarks } from '@/services/assignments';
import { formatDue, isLate } from '@/utils/dates';
import { pluralize } from '@/utils/format';
import { parseMark } from '@/utils/marks';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar, EmptyState, Skeleton } from '@/components/ui/Misc';
import { Input } from '@/components/ui/Field';
import { HandedInWork } from './HandedInWork';

interface Draft {
  grade: string;
  feedback: string;
}

const draftOf = (w: StudentWork): Draft => ({
  grade: w.grade?.toString() ?? '',
  feedback: w.feedback,
});

/** Work waiting for a mark first, then nothing handed in, then already marked. */
const rank = (w: StudentWork) => (w.grade !== null ? 2 : w.submittedAt ? 0 : 1);

function MarksForm({
  task,
  dirty,
  onReady,
  onBusy,
  onDone,
}: {
  task: Task;
  dirty: MutableRefObject<boolean>;
  onReady: (ready: boolean) => void;
  onBusy: (busy: boolean) => void;
  onDone: () => void;
}) {
  const [work, setWork] = useState<StudentWork[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const { id, gradeMin: min, gradeMax: max, dueAt } = task;

  useEffect(() => {
    let current = true;
    loadWork(id)
      .then((list) => {
        if (!current) return;
        setWork(list.sort((a, b) => rank(a) - rank(b)));
        setDrafts(Object.fromEntries(list.map((w) => [w.studentId, draftOf(w)])));
        setLoadError('');
        onReady(list.length > 0);
      })
      .catch((err: unknown) => {
        if (current) setLoadError(err instanceof Error ? err.message : 'Check your connection.');
      });
    return () => {
      current = false;
      onReady(false);
    };
  }, [id, attempt, onReady]);

  const invalid = (studentId: string) =>
    parseMark(drafts[studentId]?.grade ?? '', min, max) === undefined;
  const edit = (studentId: string, patch: Partial<Draft>) => {
    setDrafts((d) => ({ ...d, [studentId]: { ...d[studentId], ...patch } }));
    setError('');
    dirty.current = true;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!work) return;
    if (work.some((w) => invalid(w.studentId)))
      return setError(`Marks for this task go from ${min} to ${max}.`);
    const changed = work.filter((w) => {
      const d = drafts[w.studentId];
      return parseMark(d.grade, min, max) !== w.grade || d.feedback.trim() !== w.feedback;
    });
    if (changed.length === 0) return onDone();
    onBusy(true);
    try {
      await saveMarks(
        id,
        changed.map((w) => ({
          studentId: w.studentId,
          grade: parseMark(drafts[w.studentId].grade, min, max) ?? null,
          feedback: drafts[w.studentId].feedback,
        })),
      );
      useUIStore.getState().pushToast({
        variant: 'success',
        title: 'Marks saved',
        description: `${pluralize(changed.length, 'student')} can see the change.`,
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check your connection and try again.');
    } finally {
      onBusy(false);
    }
  };

  if (loadError)
    return (
      <EmptyState
        compact
        icon={<CloudOff className="h-6 w-6" />}
        title="Couldn't load the work"
        description={loadError}
        action={
          <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        }
      />
    );
  if (!work)
    return (
      <div role="status" aria-label="Loading work" className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  if (work.length === 0)
    return (
      <EmptyState
        compact
        icon={<Users className="h-6 w-6" />}
        title="No students have this task yet"
        description="Students get it when they join the class. If it’s past due, move the due date to hand it out."
      />
    );

  return (
    <form id="marks-form" onSubmit={(e) => void submit(e)} noValidate>
      <ul className="space-y-3">
        {work.map((w) => {
          const bad = invalid(w.studentId);
          return (
            <li key={w.studentId} className="space-y-3 rounded-md border border-border p-4">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={w.name} color={w.avatarColor} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{w.name}</p>
                  <p className="text-xs text-muted">
                    {w.submittedAt ? `Handed in ${formatDue(w.submittedAt)}` : 'Nothing handed in'}
                  </p>
                </div>
                {isLate(w.submittedAt, dueAt) && <Badge tone="warning">Late</Badge>}
                <div className="flex items-center gap-2 text-sm text-muted">
                  <div className="w-20">
                    <Input
                      value={drafts[w.studentId].grade}
                      onChange={(e) => edit(w.studentId, { grade: e.target.value })}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Mark"
                      aria-label={`Mark for ${w.name}, from ${min} to ${max}`}
                      aria-invalid={bad}
                      className="text-center aria-invalid:border-danger"
                    />
                  </div>
                  <span aria-hidden className="whitespace-nowrap">
                    / {max}
                  </span>
                </div>
              </div>
              {w.submittedAt && <HandedInWork text={w.text} link={w.link} files={w.files} />}
              <Input
                value={drafts[w.studentId].feedback}
                onChange={(e) => edit(w.studentId, { feedback: e.target.value })}
                maxLength={5000}
                placeholder="Feedback (optional)"
                aria-label={`Feedback for ${w.name}`}
              />
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-danger-text">
          {error}
        </p>
      )}
    </form>
  );
}

/** Teachers: everyone's work on one task, with a mark and feedback for each student. */
export function MarksModal() {
  const { open, taskId } = useUIStore((s) => s.marks);
  const closeMarks = useUIStore((s) => s.closeMarks);
  const task = useTaskStore((s) => s.tasks.find((t) => t.id === taskId));
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const dirty = useRef(false);

  const close = () => {
    dirty.current = false;
    closeMarks();
  };
  const requestClose = () => {
    if (dirty.current && !window.confirm('Close without saving the marks?')) return;
    close();
  };

  return (
    <Modal
      open={open && !!task}
      onClose={requestClose}
      title={task ? `Marks: ${task.title}` : 'Marks'}
      description={
        task &&
        `From ${task.gradeMin} to ${task.gradeMax} · ${task.submittedCount} of ${task.assignedCount} handed in`
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={requestClose}>
            Cancel
          </Button>
          <Button type="submit" form="marks-form" disabled={busy || !ready}>
            {busy ? 'Saving…' : 'Save marks'}
          </Button>
        </>
      }
    >
      {task && (
        <MarksForm
          key={task.id}
          task={task}
          dirty={dirty}
          onReady={setReady}
          onBusy={setBusy}
          onDone={close}
        />
      )}
    </Modal>
  );
}
