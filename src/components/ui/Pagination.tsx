import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import { pageButtons } from '@/utils/pagination';

interface Props {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  /** e.g. "Showing 21–40 of 43 tasks" */
  summary: string;
}

const button =
  'grid h-9 min-w-9 place-items-center rounded-sm px-2 text-sm font-semibold transition-colors duration-150';
const idle =
  'text-muted hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-40';

export function Pagination({ page, pages, onChange, summary }: Props) {
  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
    >
      <p aria-live="polite" className="text-sm text-muted">
        {summary}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className={cn(button, idle)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        {pageButtons(page, pages).map((p, i) =>
          p === null ? (
            <span key={`gap-${i}`} aria-hidden className="w-6 text-center text-sm text-muted">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-label={`Page ${p}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onChange(p)}
              className={cn(button, p === page ? 'bg-accent-soft text-accent-text' : idle)}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          className={cn(button, idle)}
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
