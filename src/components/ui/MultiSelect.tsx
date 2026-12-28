import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import { control } from './Field';

interface Props<T extends string> {
  /** What is being chosen, for screen readers, e.g. "Filter by class" */
  label: string;
  /** Shown when nothing is picked, e.g. "All classes" */
  allLabel: string;
  options: { value: T; label: string }[];
  value: T[];
  onChange: (value: T[]) => void;
  className?: string;
}

/** Dropdown of checkboxes. An empty value means "all". */
export function MultiSelect<T extends string>({
  label,
  allLabel,
  options,
  value,
  onChange,
  className,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const picked = options.filter((o) => value.includes(o.value));
  const summary =
    picked.length === 0
      ? allLabel
      : picked.length === 1
        ? picked[0].label
        : `${picked[0].label} +${picked.length - 1}`;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target as Node;
      // Clicking a label focuses the page's <main> around it; that isn't leaving.
      if (!wrapRef.current?.contains(el) && !el.contains(wrapRef.current)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (v: T) =>
    onChange(
      options.map((o) => o.value).filter((o) => (o === v ? !value.includes(o) : value.includes(o))),
    );

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${label}: ${picked.map((o) => o.label).join(', ') || allLabel}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          control,
          'flex h-10 items-center justify-between gap-2 text-left text-[13px]',
          picked.length > 0 && 'border-accent font-semibold',
        )}
      >
        <span className="truncate">{summary}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            'h-4 w-4 shrink-0 text-muted transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <motion.div
          id={id}
          role="group"
          aria-label={label}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="absolute left-0 z-30 mt-1.5 max-h-72 w-full overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-pop lg:w-max lg:max-w-72 lg:min-w-full"
        >
          {options.map((o) => (
            <label
              key={o.value}
              className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm font-medium hover:bg-surface-2 has-focus-visible:bg-surface-2"
            >
              <input
                type="checkbox"
                checked={value.includes(o.value)}
                onChange={() => toggle(o.value)}
                className="h-4 w-4 shrink-0 accent-accent"
              />
              <span className="min-w-0 break-words">{o.label}</span>
            </label>
          ))}
          {picked.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChange([]);
                triggerRef.current?.focus();
              }}
              className="mt-1 w-full rounded-sm border-t border-border px-2.5 py-2 text-left text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg"
            >
              Clear selection
            </button>
          )}
        </motion.div>
      )}
    </div>
  );
}
