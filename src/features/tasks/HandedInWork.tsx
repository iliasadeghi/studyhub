import { ExternalLink } from 'lucide-react';
import type { SubmittedFile } from '@/types';
import { isWebUrl } from '@/utils/url';
import { FileRow, OpenFileButton } from './FileRow';

/** What was handed in: text, files and a link. Used by students and teachers. */
export function HandedInWork({
  text,
  link,
  files,
}: {
  text: string;
  link: string;
  files: SubmittedFile[];
}) {
  return (
    <div className="space-y-3 text-sm">
      {text && (
        <p className="scrollbar-thin max-h-96 overflow-y-auto rounded-md bg-surface-2 p-4 leading-relaxed break-words whitespace-pre-wrap">
          {text}
        </p>
      )}
      {files.length > 0 && (
        <ul
          aria-label="Files"
          className="divide-y divide-border rounded-md border border-border bg-surface"
        >
          {files.map((f) => (
            <FileRow key={f.path} name={f.name} size={f.size} type={f.type}>
              <OpenFileButton file={f} />
            </FileRow>
          ))}
        </ul>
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
