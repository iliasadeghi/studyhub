import { format } from 'date-fns';
import type { Note, Task } from '@/types';
import { isOverdue } from '@/utils/dates';
import { groupByUnit } from '@/features/notes/noteUtils';
import { TASK_TYPES } from '@/features/tasks/taskMeta';

export interface IndexItem {
  id: string;
  label: string;
  /** Page it opens, or the student's own task (which opens as a window) */
  to?: string;
  task?: Task;
  /** Short note on the right: a due date or a mark */
  meta?: string;
  late?: boolean;
  isPrivate?: boolean;
}

export interface IndexSection {
  id: string;
  title: string;
  items: IndexItem[];
  groups: IndexSection[];
  /** Shown when there is nothing in it */
  empty?: string;
}

interface Input {
  classId: string;
  tasks: Task[];
  notes: Note[];
  /** Label for the last tab: the teacher's name, or how many students there are */
  people: string;
  isTeacher: boolean;
  now: Date;
}

const section = (id: string, title: string, items: IndexItem[] = []): IndexSection => ({
  id,
  title,
  items,
  groups: [],
});
const byDue = (a: Task, b: Task) => a.dueAt.localeCompare(b.dueAt);

/** Everything in a class, in the order of the list on the left of its page. */
export function buildClassIndex(input: Input): IndexSection[] {
  const { classId, tasks, notes, people, isTeacher, now } = input;
  const base = `/classes/${classId}`;
  const assigned = tasks.filter((t) => isTeacher || t.assignmentId).sort(byDue);
  const own = tasks.filter((t) => !isTeacher && !t.assignmentId && t.status !== 'done').sort(byDue);

  const toItem = (t: Task): IndexItem => ({
    id: t.id,
    label: t.title,
    ...(isTeacher || t.assignmentId ? { to: `${base}/tasks/${t.id}` } : { task: t }),
    meta: t.grade === null ? format(new Date(t.dueAt), 'MMM d') : `${t.grade}/${t.gradeMax}`,
    late: !isTeacher && isOverdue(t, now),
  });
  const states: [id: string, title: string, test: (t: Task) => boolean][] = isTeacher
    ? [
        ['to-mark', 'To mark', (t) => t.status === 'in_progress'],
        ['waiting', 'Waiting for work', (t) => t.status === 'todo'],
        ['all-marked', 'All marked', (t) => t.status === 'done'],
      ]
    : [
        ['to-hand-in', 'To hand in', (t) => t.grade === null && !t.submittedAt],
        ['handed-in', 'Handed in', (t) => t.grade === null && !!t.submittedAt],
        ['marked', 'Marked', (t) => t.grade !== null],
      ];

  // Assignments, tests, quizzes… each have their own section, once there is one.
  const work = TASK_TYPES.map(({ id: type, plural }) => ({
    ...section(type, plural),
    groups: states
      .map(([id, title, test]) =>
        section(id, title, assigned.filter((t) => t.type === type && test(t)).map(toItem)),
      )
      .filter((g) => g.items.length > 0),
  })).filter((s) => s.groups.length > 0);

  return [
    section('info', 'Class information', [
      { id: 'overview', label: 'Overview', to: base },
      { id: 'people', label: people, to: `${base}?tab=teacher` },
    ]),
    ...(work.length > 0
      ? work
      : [{ ...section('homework', 'Assignments'), empty: 'No assignments yet' }]),
    ...(own.length > 0 ? [section('own-tasks', 'My own tasks', own.map(toItem))] : []),
    {
      ...section('notes', 'Notes'),
      groups: groupByUnit(notes).map(([unit, list]) =>
        section(
          `unit-${unit}`,
          unit,
          list.map((n) => ({
            id: n.id,
            label: n.title,
            to: `${base}/notes/${n.id}`,
            isPrivate: n.visibility === 'private',
          })),
        ),
      ),
      empty: 'No notes yet',
    },
  ];
}

/** Ids of every section and group, for "Collapse all". */
export const allSectionIds = (sections: IndexSection[]): string[] =>
  sections.flatMap((s) => [s.id, ...s.groups.map((g) => `${s.id}/${g.id}`)]);
