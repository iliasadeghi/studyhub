import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link, Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ListTree } from 'lucide-react';
import type { ClassItem, Contact } from '@/types';
import { useIsTeacher } from '@/stores/authStore';
import { useClassStore } from '@/stores/classStore';
import { useClassIndexStore } from '@/stores/classIndexStore';
import { useNoteStore } from '@/stores/noteStore';
import { useTaskStore } from '@/stores/taskStore';
import { useTeacherStore } from '@/stores/teacherStore';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { pluralize } from '@/utils/format';
import { Modal } from '@/components/ui/Modal';
import { PageSkeleton } from '@/components/ui/Misc';
import NotFoundPage from '@/features/NotFoundPage';
import type { ClassContext } from './classContext';
import { ClassIndex } from './ClassIndex';
import { buildClassIndex } from './classContents';

export type ClassTab = 'overview' | 'tasks' | 'notes' | 'teacher';

const NO_STUDENTS: Contact[] = [];

function ClassBar({
  base,
  tab,
  labels,
  contentsOpen,
  onContents,
  contentsRef,
}: {
  base: string;
  tab: ClassTab;
  labels: Record<ClassTab, string>;
  contentsOpen: boolean;
  onContents: () => void;
  contentsRef: RefObject<HTMLButtonElement>;
}) {
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [tab]);
  // Accent outlines would vanish on this bar.
  const focus = 'focus-visible:-outline-offset-4 focus-visible:outline-current';
  return (
    <div className="sticky top-16 z-10 flex h-12 items-stretch bg-bar text-bar-fg sm:px-2 lg:px-4 print:hidden">
      <button
        ref={contentsRef}
        type="button"
        onClick={onContents}
        aria-expanded={contentsOpen}
        aria-label="Contents"
        title={contentsOpen ? 'Close contents' : 'Open contents'}
        className={cn('flex shrink-0 items-center px-3 hover:bg-black/15', focus)}
      >
        <ListTree className="h-5 w-5" aria-hidden />
      </button>
      <nav aria-label="Class sections" className="flex overflow-x-auto [scrollbar-width:none]">
        {(Object.keys(labels) as ClassTab[]).map((id) => {
          const active = id === tab;
          return (
            <Link
              key={id}
              ref={active ? activeRef : undefined}
              to={id === 'overview' ? base : `${base}?tab=${id}`}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'relative flex shrink-0 items-center px-2.5 whitespace-nowrap hover:bg-black/15 max-sm:text-sm sm:px-4',
                focus,
                active &&
                  'font-bold after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-current sm:after:inset-x-4',
              )}
            >
              {labels[id]}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

const page =
  'mx-auto w-full max-w-[1100px] min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-12 lg:px-8';

function ClassShell({ cls }: { cls: ClassItem }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const base = `/classes/${cls.id}`;
  const isTeacher = useIsTeacher();
  const now = useNow();
  const allTasks = useTaskStore((s) => s.tasks);
  const allNotes = useNoteStore((s) => s.notes);
  // A stable fallback: a new [] on every render makes Zustand re-render forever (students have no roster).
  const roster = useClassStore((s) => s.rosters[cls.id] ?? NO_STUDENTS);
  const teacherName = useTeacherStore((s) => s.teachers.find((t) => t.id === cls.teacherId)?.name);

  const context = useMemo<ClassContext>(
    () => ({
      cls,
      tasks: allTasks.filter((t) => t.classId === cls.id),
      notes: allNotes.filter((n) => n.classId === cls.id),
      roster,
    }),
    [cls, allTasks, allNotes, roster],
  );
  const { tasks, notes } = context;
  const sections = buildClassIndex({
    classId: cls.id,
    tasks,
    notes,
    people: isTeacher ? pluralize(roster.length, 'student') : (teacherName ?? 'Teacher'),
    isTeacher,
    now,
  });

  // Next to the page on a computer, a panel over it on smaller screens.
  const docked = useIsDesktop();
  const open = useClassIndexStore((s) => s.open);
  const setOpen = useClassIndexStore((s) => s.setOpen);
  const [drawer, setDrawer] = useState(false);
  const contentsRef = useRef<HTMLButtonElement>(null);

  const labels: Record<ClassTab, string> = {
    overview: 'Overview',
    tasks: `Tasks (${tasks.filter((t) => t.status !== 'done').length})`,
    notes: `Notes (${notes.length})`,
    teacher: isTeacher ? `Students (${roster.length})` : 'Teacher',
  };
  const asked = params.get('tab') ?? '';
  const tab: ClassTab = pathname.startsWith(`${base}/tasks/`)
    ? 'tasks'
    : pathname.startsWith(`${base}/notes/`)
      ? 'notes'
      : asked in labels
        ? (asked as ClassTab)
        : 'overview';
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const index = { classId: cls.id, className: cls.name, sections };
  return (
    <div className="[--sticky-top:136px]">
      <ClassBar
        base={base}
        tab={tab}
        labels={labels}
        contentsOpen={docked ? open : drawer}
        contentsRef={contentsRef}
        onContents={() => (docked ? setOpen(!open) : setDrawer(true))}
      />
      <div className="flex items-start">
        {docked && open && (
          <aside className="sticky top-28 h-[calc(100dvh-7rem)] w-72 shrink-0 border-r border-border 2xl:w-80 print:hidden">
            <ClassIndex
              {...index}
              onClose={() => {
                setOpen(false);
                contentsRef.current?.focus();
              }}
            />
          </aside>
        )}
        <div className={page}>
          <Suspense fallback={<PageSkeleton />}>
            <Outlet context={context} />
          </Suspense>
        </div>
      </div>
      <Modal
        open={drawer && !docked}
        onClose={() => setDrawer(false)}
        title="Contents"
        bare
        side="left"
      >
        <ClassIndex {...index} onClose={() => setDrawer(false)} onPick={() => setDrawer(false)} />
      </Modal>
    </div>
  );
}

/** A class: its sections in a bar across the top, its contents on the left, and the open page. */
export default function ClassLayout() {
  const { classId } = useParams();
  const cls = useClassStore((s) => s.classes.find((c) => c.id === classId));
  if (!cls)
    return (
      <div className={page}>
        <NotFoundPage />
      </div>
    );
  return <ClassShell key={cls.id} cls={cls} />;
}
