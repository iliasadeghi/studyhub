import {
  BookOpen,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Hammer,
  User,
  type LucideIcon,
} from 'lucide-react';
import type { Importance, PriorityLevel, Quadrant, Task, TaskStatus, TaskType } from '@/types';

export const TASK_TYPES: { id: TaskType; label: string; plural: string; icon: LucideIcon }[] = [
  { id: 'homework', label: 'Assignment', plural: 'Assignments', icon: FileText },
  { id: 'test', label: 'Test', plural: 'Tests', icon: FlaskConical },
  { id: 'project', label: 'Project', plural: 'Projects', icon: Hammer },
  { id: 'quiz', label: 'Quiz', plural: 'Quizzes', icon: ClipboardCheck },
  { id: 'reading', label: 'Reading', plural: 'Readings', icon: BookOpen },
  { id: 'personal', label: 'Personal', plural: 'Personal', icon: User },
];

export const TYPE_META = Object.fromEntries(TASK_TYPES.map((t) => [t.id, t])) as Record<
  TaskType,
  (typeof TASK_TYPES)[number]
>;

export const IMPORTANCE_LABELS: Record<Importance, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const STATUS_META: Record<
  TaskStatus,
  { label: string; tone: 'neutral' | 'info' | 'success' }
> = {
  todo: { label: 'To do', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'info' },
  done: { label: 'Done', tone: 'success' },
};

/** A teacher's task moves by itself as students hand in work and get marks. */
const TEACHER_STATUS: Record<TaskStatus, string> = {
  todo: 'Waiting',
  in_progress: 'To mark',
  done: 'All marked',
};
export const statusLabel = (s: TaskStatus, isTeacher: boolean) =>
  isTeacher ? TEACHER_STATUS[s] : STATUS_META[s].label;

export const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done'];

/** The teacher's tasks are ticked off by handing in work. */
export function checkboxLabel(task: Task): string {
  const done = task.status === 'done';
  if (task.assignmentId) return done ? `"${task.title}" is done` : `Hand in "${task.title}"`;
  return done ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`;
}

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; tone: 'danger' | 'orange' | 'warning' | 'neutral'; text: string; rank: number }
> = {
  critical: { label: 'Critical', tone: 'danger', text: 'font-semibold text-danger-text', rank: 4 },
  high: { label: 'High', tone: 'orange', text: 'font-semibold text-orange', rank: 3 },
  medium: { label: 'Medium', tone: 'warning', text: 'text-muted', rank: 2 },
  low: { label: 'Low', tone: 'neutral', text: 'text-muted', rank: 1 },
};

export const QUADRANT_META: Record<
  Quadrant,
  { title: string; subtitle: string; hint: string; tone: string }
> = {
  do: {
    title: 'Do first',
    subtitle: 'Urgent + Important',
    hint: 'Tackle these today.',
    tone: 'var(--danger)',
  },
  schedule: {
    title: 'Schedule',
    subtitle: 'Important, not urgent',
    hint: 'Block time on your calendar.',
    tone: 'var(--accent)',
  },
  delegate: {
    title: 'Quick wins',
    subtitle: 'Urgent, less important',
    hint: 'Finish these quickly, or ask for help.',
    tone: 'var(--warning)',
  },
  eliminate: {
    title: 'Later',
    subtitle: 'Neither',
    hint: 'Do when you have spare time.',
    tone: 'var(--text-muted)',
  },
};

export const QUADRANT_ORDER: Quadrant[] = ['do', 'schedule', 'delegate', 'eliminate'];
