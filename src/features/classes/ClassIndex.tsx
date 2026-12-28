import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Lock, MoreVertical, X } from 'lucide-react';
import { useClassIndexStore } from '@/stores/classIndexStore';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/utils/cn';
import { IconButton } from '@/components/ui/Button';
import { Menu } from '@/components/ui/Menu';
import { allSectionIds, type IndexItem, type IndexSection } from './classContents';

const row =
  'flex w-full items-center gap-2 rounded-sm py-1.5 pr-2 text-left text-sm transition-colors hover:bg-surface-2';

function Item({ item, onPick }: { item: IndexItem; onPick?: () => void }) {
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get('tab');
  const active = item.to === pathname + (tab ? `?tab=${tab}` : '');
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const content = (
    <>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.isPrivate && (
        <span className="shrink-0 text-muted">
          <Lock className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">Private</span>
        </span>
      )}
      {item.meta && (
        <span
          className={cn(
            'shrink-0 text-xs text-muted tabular-nums',
            item.late && 'font-semibold text-danger-text',
          )}
        >
          {item.late && <span className="sr-only">Overdue: </span>}
          {item.meta}
        </span>
      )}
    </>
  );
  const className = cn(
    row,
    'pl-7',
    active && 'bg-accent-soft font-semibold text-accent-text hover:bg-accent-soft',
  );

  return (
    <li>
      {item.to ? (
        <Link
          ref={ref}
          to={item.to}
          onClick={onPick}
          title={item.label}
          aria-current={active ? 'page' : undefined}
          className={className}
        >
          {content}
        </Link>
      ) : (
        <button
          type="button"
          title={item.label}
          onClick={() => {
            onPick?.();
            useUIStore.getState().openTaskForm(item.task);
          }}
          className={className}
        >
          {content}
        </button>
      )}
    </li>
  );
}

function Section({
  section,
  path,
  nested,
  onPick,
}: {
  section: IndexSection;
  /** "classId/section", or "classId/section/group" */
  path: string;
  nested?: boolean;
  onPick?: () => void;
}) {
  const open = useClassIndexStore((s) => !s.closed.includes(path));
  const toggle = useClassIndexStore((s) => s.toggleSection);
  const isEmpty = section.items.length + section.groups.length === 0;
  return (
    <li>
      <button
        type="button"
        onClick={() => toggle(path)}
        aria-expanded={open}
        className={cn(row, 'pl-1.5', nested ? 'font-medium' : 'font-bold')}
      >
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted transition-transform duration-150',
            !open && '-rotate-90',
          )}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate">{section.title}</span>
      </button>
      {open && (
        <ul className={cn('pb-1', !nested && section.groups.length > 0 && 'pl-3')}>
          {isEmpty && <li className="py-1.5 pl-7 text-sm text-muted">{section.empty}</li>}
          {section.items.map((i) => (
            <Item key={i.id} item={i} onPick={onPick} />
          ))}
          {section.groups.map((g) => (
            <Section key={g.id} section={g} path={`${path}/${g.id}`} nested onPick={onPick} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Everything in the class as a folding list: information, work by type, and notes. */
export function ClassIndex({
  classId,
  className,
  sections,
  onClose,
  onPick,
}: {
  classId: string;
  /** Name of the class, as the heading */
  className: string;
  sections: IndexSection[];
  onClose: () => void;
  /** Called when something is opened from the list */
  onPick?: () => void;
}) {
  const setClosed = useClassIndexStore((s) => s.setClosed);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-1 px-3">
        <IconButton label="Close contents" size="sm" onClick={onClose}>
          <X className="h-5 w-5" />
        </IconButton>
        <p className="min-w-0 flex-1 truncate px-1 font-bold">{className}</p>
        <Menu
          items={[
            { label: 'Expand all', onSelect: () => setClosed(classId, []) },
            { label: 'Collapse all', onSelect: () => setClosed(classId, allSectionIds(sections)) },
          ]}
          trigger={(props) => (
            <IconButton {...props} label="Contents options" size="sm">
              <MoreVertical className="h-5 w-5" />
            </IconButton>
          )}
        />
      </div>
      <nav
        aria-label="Class contents"
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6"
      >
        <ul className="space-y-1">
          {sections.map((s) => (
            <Section key={s.id} section={s} path={`${classId}/${s.id}`} onPick={onPick} />
          ))}
        </ul>
      </nav>
    </div>
  );
}
