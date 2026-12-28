import { useEffect, useRef, useState } from 'react';
import { Paperclip, RotateCw, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { MAX_FILE_MB, MAX_FILES } from '@/utils/files';
import { Button, IconButton } from '@/components/ui/Button';
import { FileRow } from './FileRow';
import type { Upload } from './useUploads';

const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

/** Choose files or drop them anywhere on the page, and follow their upload. */
export function FilePicker({
  uploads,
  onAdd,
  onRemove,
  onRetry,
  disabled,
}: {
  uploads: Upload[];
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  onRetry: (upload: Upload) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const addRef = useRef(onAdd);
  useEffect(() => {
    addRef.current = disabled ? () => undefined : onAdd;
  });

  // The whole page takes the drop: next to the box, a browser would open the file and leave the page.
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => !e.relatedTarget && setDragging(false);
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      addRef.current([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);

  return (
    <div role="group" aria-label="Files" className="space-y-2">
      <p className="text-sm font-semibold">Files</p>
      <div
        className={cn(
          'flex flex-wrap items-center justify-center gap-x-4 gap-y-3 rounded-md border border-dashed border-border-strong px-4 py-6 text-center transition-colors',
          dragging && 'border-accent bg-accent-soft',
        )}
      >
        <input
          ref={input}
          type="file"
          multiple
          tabIndex={-1}
          aria-hidden
          className="hidden"
          onChange={(e) => {
            onAdd([...(e.target.files ?? [])]);
            e.target.value = ''; // so the same file can be picked again
          }}
        />
        <Button
          variant="secondary"
          leftIcon={<Paperclip className="h-4 w-4" aria-hidden />}
          onClick={() => input.current?.click()}
          disabled={disabled || uploads.length >= MAX_FILES}
        >
          Choose files
        </Button>
        <p className="text-sm text-muted">
          {dragging ? (
            'Drop them here'
          ) : (
            <>
              <span className="hidden md:inline">or drop them here. </span>
              Up to {MAX_FILES} files, {MAX_FILE_MB} MB each.
            </>
          )}
        </p>
      </div>
      {uploads.length > 0 && (
        <ul
          aria-label="Your files"
          className="divide-y divide-border rounded-md border border-border"
        >
          {uploads.map((u) => (
            <FileRow
              key={u.key}
              name={u.name}
              size={u.size}
              type={u.type}
              status={
                u.error ? (
                  <p role="alert" className="text-xs text-danger-text">
                    {u.error}
                  </p>
                ) : (
                  u.progress !== undefined && (
                    <div
                      role="progressbar"
                      aria-label={`Uploading ${u.name}`}
                      aria-valuenow={u.progress}
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3"
                    >
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-200"
                        style={{ width: `${u.progress}%` }}
                      />
                    </div>
                  )
                )
              }
            >
              {u.error && (
                <IconButton label={`Try ${u.name} again`} size="sm" onClick={() => onRetry(u)}>
                  <RotateCw className="h-4 w-4" />
                </IconButton>
              )}
              <IconButton
                label={`Remove ${u.name}`}
                size="sm"
                onClick={() => onRemove(u.key)}
                disabled={disabled}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </FileRow>
          ))}
        </ul>
      )}
    </div>
  );
}
