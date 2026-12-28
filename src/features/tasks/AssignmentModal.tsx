import { useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { Award, Clock, ExternalLink, Link2 } from 'lucide-react';
import type { Task } from '@/types';
import { useTaskStore } from '@/stores/taskStore';
import { useClassStore } from '@/stores/classStore';
import { useUIStore } from '@/stores/uiStore';
import { submitWork } from '@/services/assignments';
import { cn } from '@/utils/cn';
import { formatDue, isLate } from '@/utils/dates';
import { isWebUrl, normalizeUrl } from '@/utils/url';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge, SubjectTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/Misc';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { TYPE_META } from './taskMeta';

/** What was handed in, as plain text and a link. Used by students and teachers. */
export function HandedInWork({ text, link }: { text: string; link: string }) {
  return (
    <div className="space-y-2 rounded-md bg-surface-2 p-3 text-sm">
      {text && (
        <p className="scrollbar-thin max-h-72 overflow-y-auto break-words whitespace-pre-wrap">
          {text}
        </p>
      )}
      {link && isWebUrl(link) && (
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="flex min-w-0 items-center gap-1.5 font-medium text-accent-text hover:underline"
        >
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{link.replace(/^https?:\/\//i, '')}</span>
        </a>
      )}
    </div>
  );
}

function HandInForm({
  task,
  dirty,
  onBusy,
  onDone,
}: {
  task: Task;
  dirty: MutableRefObject<boolean>;
  onBusy: (busy: boolean) => void;
  onDone: () => void;
}) {
  const [text, setText] = useState(task.submissionText);
  const [link, setLink] = useState(task.submissionLink);
  const [error, setError] = useState('');
  const edit = (set: (v: string) => void) => (value: string) => {
    set(value);
    setError('');
    dirty.current = true;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const url = normalizeUrl(link);
    if (!text.trim() && !url) return setError('Write an answer or add a link first.');
    if (url && !URL.canParse(url)) return setError('That link doesn’t look right. Check it.');
    onBusy(true);
    try {
      await submitWork(task.id, text, url);
      const ui = useUIStore.getState();
      if (!task.submittedAt) ui.celebrate();
      ui.pushToast({
        variant: task.submittedAt ? 'success' : 'celebrate',
        title: task.submittedAt ? 'Your work was updated' : 'Handed in!',
        description: `"${task.title}" is done. Your teacher can see your work.`,
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check your connection and try again.');
    } finally {
      onBusy(false);
    }
  };

  return (
    <form id="hand-in-form" onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      <Field label="Your answer">
        {(id) => (
          <Textarea
            id={id}
            value={text}
            onChange={(e) => edit(setText)(e.target.value)}
            maxLength={20000}
            rows={6}
            placeholder="Write your answer here…"
          />
        )}
      </Field>
      <Field label="Link" hint="For work you did somewhere else, like a Google Doc or a photo.">
        {(id) => (
          <Input
            id={id}
            value={link}
            onChange={(e) => edit(setLink)(e.target.value)}
            maxLength={1990}
            inputMode="url"
            placeholder="https://…"
          />
        )}
      </Field>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger-text">
          {error}
        </p>
      )}
    </form>
  );
}

/** Students: a task from the teacher. Read it, hand in work (which finishes it), see the mark. */
export function AssignmentModal({
  taskId,
  open,
  onClose,
}: {
  taskId: string;
  open: boolean;
  onClose: () => void;
}) {
  const task = useTaskStore((s) => s.tasks.find((t) => t.id === taskId));
  const cls = useClassStore((s) => s.classes.find((c) => c.id === task?.classId));
  const toggleSubtask = useTaskStore((s) => s.toggleSubtask);
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);

  const close = () => {
    dirty.current = false;
    onClose();
  };
  const requestClose = () => {
    if (dirty.current && !window.confirm('Close without handing in? What you wrote will be lost.'))
      return;
    close();
  };

  const marked = task?.grade != null;
  const canHandIn = !!task && !!cls && !marked;
  const links = task?.links.filter((l) => isWebUrl(l.url)) ?? [];

  return (
    <Modal
      open={open}
      onClose={requestClose}
      title={task?.title ?? 'Task'}
      footer={
        <>
          <Button variant="secondary" onClick={requestClose}>
            Close
          </Button>
          {canHandIn && (
            <Button type="submit" form="hand-in-form" disabled={busy}>
              {busy ? 'Handing in…' : task.submittedAt ? 'Update my work' : 'Hand in'}
            </Button>
          )}
        </>
      }
    >
      {!task ? (
        <EmptyState
          compact
          icon={<Clock className="h-6 w-6" />}
          title="This task is gone"
          description="Your teacher removed it."
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {cls && <SubjectTag color={cls.color}>{cls.name}</SubjectTag>}
            <Badge>{TYPE_META[task.type].label}</Badge>
            <span>Due {formatDue(task.dueAt)}</span>
            <span>
              · Marks {task.gradeMin}–{task.gradeMax}
            </span>
          </div>

          {marked && (
            <section
              aria-label="Your mark"
              className="flex items-start gap-3 rounded-md border border-success/30 bg-success-soft p-4"
            >
              <Award className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
              <div className="min-w-0">
                <p className="text-lg leading-tight font-extrabold">
                  {task.grade} <span className="text-sm font-semibold">/ {task.gradeMax}</span>
                </p>
                {task.feedback && (
                  <p className="mt-1 text-sm break-words whitespace-pre-wrap">{task.feedback}</p>
                )}
              </div>
            </section>
          )}

          {task.description && (
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
              {task.description}
            </p>
          )}

          {links.length > 0 && (
            <ul className="space-y-1.5" aria-label="Links from your teacher">
              {links.map((l) => (
                <li key={l.id}>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-accent-text hover:underline"
                  >
                    <Link2 className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="truncate">{l.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          {task.subtasks.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Steps</legend>
              <ul className="space-y-1.5">
                {task.subtasks.map((s) => (
                  <li key={s.id}>
                    <label className="flex items-center gap-2 rounded-sm bg-surface-2 px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={s.done}
                        onChange={() => toggleSubtask(task.id, s.id)}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <span className={cn(s.done && 'text-muted line-through')}>{s.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}

          <section aria-label="Your work" className="space-y-3 border-t border-border pt-5">
            {task.submittedAt && (
              <p className="text-sm text-muted">
                Handed in {formatDue(task.submittedAt)}
                {isLate(task.submittedAt, task.dueAt) && ' (late)'}
                {canHandIn && '. You can change it until your teacher marks it.'}
              </p>
            )}
            {canHandIn ? (
              <HandInForm task={task} dirty={dirty} onBusy={setBusy} onDone={close} />
            ) : task.submittedAt ? (
              <HandedInWork text={task.submissionText} link={task.submissionLink} />
            ) : (
              <p className="text-sm text-muted">
                {marked
                  ? 'Your teacher marked this without online work.'
                  : 'You’re not in this class any more, so you can’t hand this in.'}
              </p>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
