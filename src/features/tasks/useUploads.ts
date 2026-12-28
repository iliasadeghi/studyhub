import { useCallback, useEffect, useRef, useState } from 'react';
import type { SubmittedFile, Task } from '@/types';
import { newId } from '@/stores/sync';
import { removeFiles, uploadFile } from '@/services/submissionFiles';
import { fileProblem, MAX_FILES } from '@/utils/files';

export interface Upload extends Omit<SubmittedFile, 'path'> {
  key: string;
  /** Set once the file is in storage */
  path?: string;
  /** 0–100 while uploading */
  progress?: number;
  error?: string;
  file?: File;
}

/** The files in the hand-in form: starts with the saved ones, uploads new ones right away. */
export function useUploads(task: Task) {
  const [uploads, setUploads] = useState<Upload[]>(() =>
    task.submissionFiles.map((f) => ({ ...f, key: f.path })),
  );
  const running = useRef(new Map<string, AbortController>());
  const patch = (key: string, change: Partial<Upload>) =>
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...change } : u)));

  const start = useCallback(
    (key: string, file: File) => {
      const control = new AbortController();
      running.current.set(key, control);
      patch(key, { progress: 0, error: undefined });
      uploadFile(task, file, (progress) => patch(key, { progress }), control.signal)
        .then(async (path) => {
          // Removed just as it finished.
          if (control.signal.aborted) return removeFiles([path]);
          patch(key, { path, progress: undefined });
        })
        .catch((err: unknown) => {
          if (control.signal.aborted) return;
          const error = err instanceof Error ? err.message : 'The upload failed.';
          patch(key, { error, progress: undefined });
        })
        .finally(() => running.current.delete(key));
    },
    [task],
  );

  /** Returns what is wrong with the files that can't be added. */
  const add = (files: File[]): string => {
    const good = files.filter((f) => !fileProblem(f));
    const fits = good.slice(0, Math.max(0, MAX_FILES - uploads.length));
    const added = fits.map((file) => ({
      key: newId(),
      name: file.name,
      size: file.size,
      type: file.type,
      progress: 0,
      file,
    }));
    setUploads((list) => [...list, ...added]);
    added.forEach((u) => start(u.key, u.file));
    return [
      ...files.map(fileProblem).filter(Boolean),
      ...(fits.length < good.length ? [`You can hand in up to ${MAX_FILES} files.`] : []),
    ].join(' ');
  };

  const remove = (key: string) => {
    running.current.get(key)?.abort();
    setUploads((list) => list.filter((u) => u.key !== key));
  };

  useEffect(() => {
    const active = running.current;
    return () => active.forEach((control) => control.abort());
  }, []);

  return {
    uploads,
    add,
    remove,
    retry: (u: Upload) => u.file && start(u.key, u.file),
    uploading: uploads.some((u) => u.progress !== undefined),
  };
}
