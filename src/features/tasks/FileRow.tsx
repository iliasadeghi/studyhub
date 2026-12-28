import { useState, type ReactNode } from 'react';
import { Download, ExternalLink, File, FileArchive, FileImage, FileText } from 'lucide-react';
import type { SubmittedFile } from '@/types';
import { openFile } from '@/services/submissionFiles';
import { toast } from '@/stores/uiStore';
import { formatBytes, opensInTab } from '@/utils/files';
import { Button } from '@/components/ui/Button';

const iconFor = (type: string) =>
  type.startsWith('image/')
    ? FileImage
    : /zip|compressed|tar/.test(type)
      ? FileArchive
      : /pdf|text|word|document|sheet|presentation/.test(type)
        ? FileText
        : File;

/** One file as a line: name, size or status, and what you can do with it. */
export function FileRow({
  name,
  size,
  type,
  status,
  children,
}: {
  name: string;
  size: number;
  type: string;
  /** Replaces the size: upload progress or a problem */
  status?: ReactNode;
  children?: ReactNode;
}) {
  const Icon = iconFor(type);
  return (
    <li className="flex items-center gap-3 py-2.5 pr-2 pl-3">
      <Icon className="h-5 w-5 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={name}>
          {name}
        </p>
        {status || <p className="text-xs text-muted">{formatBytes(size)}</p>}
      </div>
      {children}
    </li>
  );
}

export function OpenFileButton({ file }: { file: SubmittedFile }) {
  const [busy, setBusy] = useState(false);
  const inTab = opensInTab(file.type);
  const Icon = inTab ? ExternalLink : Download;
  const open = async () => {
    setBusy(true);
    try {
      await openFile(file);
    } catch (err) {
      toast({
        variant: 'error',
        title: `Couldn't open ${file.name}`,
        description: err instanceof Error ? err.message : 'Check your connection and try again.',
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      leftIcon={<Icon className="h-4 w-4" aria-hidden />}
      onClick={() => void open()}
      disabled={busy}
      aria-label={`${inTab ? 'Open' : 'Download'} ${file.name}`}
    >
      {inTab ? 'Open' : 'Download'}
    </Button>
  );
}
