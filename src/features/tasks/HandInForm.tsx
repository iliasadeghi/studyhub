import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { Task } from '@/types';
import { toast, useUIStore } from '@/stores/uiStore';
import { saveDraft, submitWork, type Work } from '@/services/assignments';
import { removeFiles, removeLeftovers } from '@/services/submissionFiles';
import { pluralize } from '@/utils/format';
import { normalizeUrl } from '@/utils/url';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { FilePicker } from './FilePicker';
import { useUploads } from './useUploads';

const MAX_TEXT = 20000;
const reason = (err: unknown) =>
  err instanceof Error ? err.message : 'Check your connection and try again.';

/**
 * Write an answer, add files or a link, and hand it in. Until then everything is kept as a draft,
 * also when you leave the page. Changes to work that was already handed in are only saved by you.
 */
export function HandInForm({
  task,
  onDone,
  onCancel,
}: {
  task: Task;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(task.submissionText);
  const [link, setLink] = useState(task.submissionLink);
  const { uploads, add, remove, retry, uploading } = useUploads(task);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const isDraft = !task.submittedAt;
  const saved = task.submissionFiles.map((f) => f.path);
  const files = uploads.flatMap(({ path, name }) => (path ? [{ path, name }] : []));
  const url = normalizeUrl(link);
  const linkOk = !url || URL.canParse(url);
  // A half-typed link waits; the rest of the draft doesn't.
  const work: Work = { text: text.trim(), link: linkOk ? url : task.submissionLink, files };
  const changed =
    work.text !== task.submissionText ||
    work.link !== task.submissionLink ||
    files.map((f) => f.path).join() !== saved.join();

  // The newest values, for saves that start later.
  const latest = useRef({ work, changed, isDraft, saved });
  useEffect(() => {
    latest.current = { work, changed, isDraft, saved };
  });
  const finished = useRef(false);
  /** Every path this form has had, to clear out what the saved work no longer uses */
  const seen = useRef(new Set(saved));
  useEffect(() => files.forEach((f) => seen.current.add(f.path)));
  const clearExcept = (keep: string[]) => {
    const gone = [...seen.current].filter((p) => !keep.includes(p));
    gone.forEach((p) => seen.current.delete(p));
    void removeFiles(gone);
  };
  /** After a save. Files that finished uploading meanwhile aren't in it yet, so keep those too. */
  const clearUnused = (stored: Work) =>
    clearExcept([...stored.files, ...latest.current.work.files].map((f) => f.path));

  // One save at a time, so an older draft can't land after a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = <T,>(run: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => undefined);
    return next;
  };
  const storeDraft = () =>
    enqueue(async () => {
      const { work: now, changed: needed } = latest.current;
      if (finished.current || !needed) return;
      await saveDraft(task.id, now);
      clearUnused(now);
    });

  const draftKey = JSON.stringify(work);
  useEffect(() => {
    if (!isDraft || !changed || busy || attempt > 5) return;
    const timer = window.setTimeout(
      () => {
        storeDraft().then(
          () => {
            setDraftError('');
            setAttempt(0);
          },
          (err: unknown) => {
            setDraftError(reason(err));
            setAttempt((n) => n + 1);
          },
        );
      },
      attempt ? 6000 : 1000,
    );
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- storeDraft reads the newest values itself
  }, [draftKey, isDraft, changed, busy, attempt]);

  useEffect(() => {
    if (task.assignmentId) removeLeftovers(task).catch(() => undefined);
    return () => {
      const { isDraft: draft, changed: needed, saved: keep } = latest.current;
      if (finished.current) return;
      if (!draft) {
        // After a save that is still running: it may need the new files.
        void enqueue(async () => finished.current || clearExcept(keep));
        return;
      }
      if (needed)
        storeDraft().catch((err: unknown) =>
          toast({ variant: 'error', title: 'Couldn’t save your draft', description: reason(err) }),
        );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);

  // Leaving would lose something: ask first.
  const unsaved = !busy && (uploading || (!isDraft && changed));
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved && !finished.current && currentLocation.pathname !== nextLocation.pathname,
  );
  const question = uploading
    ? 'Your files are still uploading. Leave and stop the upload?'
    : 'Leave without saving your changes? The work you handed in before stays as it is.';
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(question)) blocker.proceed();
    else blocker.reset();
  }, [blocker, question]);
  const warn = unsaved || (isDraft && changed);
  useEffect(() => {
    if (!warn) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [warn]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (uploads.some((u) => u.error))
      return setError('One file didn’t upload. Try it again or remove it first.');
    if (!linkOk) return setError('That link doesn’t look right. Check it.');
    if (!work.text && !work.link && files.length === 0)
      return setError('Write an answer, add a file or add a link first.');
    setError('');
    setBusy(true);
    try {
      const first = isDraft;
      await enqueue(() => submitWork(task.id, work));
      finished.current = true;
      clearUnused(work);
      const ui = useUIStore.getState();
      if (first) ui.celebrate();
      ui.pushToast({
        variant: first ? 'celebrate' : 'success',
        title: first ? 'Handed in!' : 'Your work was updated',
        description: `Your teacher can see your work for "${task.title}".`,
      });
      onDone();
    } catch (err) {
      setError(reason(err));
    } finally {
      setBusy(false);
    }
  };

  const words = work.text ? work.text.split(/\s+/).length : 0;
  const edited = () => {
    setError('');
    setAttempt(0);
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-6" noValidate>
      <div>
        <Field label="Your answer">
          {(id) => (
            <Textarea
              id={id}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                edited();
              }}
              maxLength={MAX_TEXT}
              rows={9}
              placeholder="Write your answer here…"
              className="max-h-[70vh] text-base [field-sizing:content] min-h-56"
            />
          )}
        </Field>
        <p className="mt-1.5 text-xs text-muted">
          {text.length > MAX_TEXT * 0.9
            ? `${MAX_TEXT - text.length} characters left`
            : pluralize(words, 'word')}
        </p>
      </div>

      <FilePicker
        uploads={uploads}
        onAdd={(list) => {
          edited();
          setError(add(list));
        }}
        onRemove={(key) => {
          edited();
          remove(key);
        }}
        onRetry={retry}
        disabled={busy}
      />

      <Field label="Link" hint="For work you did somewhere else, like a Google Doc or a video.">
        {(id) => (
          <Input
            id={id}
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              edited();
            }}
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

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border pt-5">
        <Button type="submit" size="lg" disabled={busy || uploading || (!isDraft && !changed)}>
          {uploading ? 'Uploading files…' : busy ? 'Saving…' : isDraft ? 'Hand in' : 'Save changes'}
        </Button>
        {!isDraft && (
          <Button size="lg" variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
        {isDraft && (
          <p className="flex items-center gap-1.5 text-sm text-muted" aria-live="polite">
            {changed && draftError ? (
              <span className="text-danger-text">Draft not saved. {draftError}</span>
            ) : changed ? (
              'Saving draft…'
            ) : work.text || work.link || files.length > 0 ? (
              <>
                <Check className="h-4 w-4 text-success" aria-hidden /> Draft saved. Only you can see
                it.
              </>
            ) : (
              'You can change your work until your teacher marks it.'
            )}
          </p>
        )}
      </div>
    </form>
  );
}
