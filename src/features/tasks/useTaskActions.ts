import { useCallback } from 'react';
import type { Task, TaskStatus } from '@/types';
import { useIsTeacher } from '@/stores/authStore';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';

const CHEERS = ['Nice work!', 'Crushed it!', 'One down!', 'Look at you go!', 'Done and dusted!'];

/** Task mutations that come with toasts, undo, and celebration. */
export function useTaskActions() {
  const pushToast = useUIStore((s) => s.pushToast);
  const celebrate = useUIStore((s) => s.celebrate);
  const openTaskForm = useUIStore((s) => s.openTaskForm);
  const isTeacher = useIsTeacher();

  const toggleComplete = useCallback(
    (task: Task, origin?: { x: number; y: number }) => {
      // The teacher's tasks are finished by handing in work.
      if (task.assignmentId) return openTaskForm(task);
      const store = useTaskStore.getState();
      const before = store.toggleComplete(task.id);
      if (!before) return;
      if (before.status !== 'done') {
        celebrate(origin);
        pushToast({
          variant: 'celebrate',
          title: CHEERS[Math.floor(Math.random() * CHEERS.length)],
          description: `"${task.title}" marked complete.`,
          action: { label: 'Undo', onClick: () => useTaskStore.getState().restoreTask(before) },
        });
      }
    },
    [pushToast, celebrate, openTaskForm],
  );

  const setStatus = useCallback(
    (task: Task, status: TaskStatus, origin?: { x: number; y: number }) => {
      if (task.status === status) return;
      if (status === 'done' || (task.assignmentId && task.status === 'done'))
        return toggleComplete(task, origin);
      useTaskStore.getState().setStatus(task.id, status);
    },
    [toggleComplete],
  );

  /** Returns false when the teacher decides to keep the task. */
  const remove = useCallback(
    (task: Task) => {
      if (
        isTeacher &&
        !window.confirm(
          `Delete "${task.title}"? Students lose it too, with the work they handed in and their marks. This can't be undone.`,
        )
      )
        return false;
      const deleted = useTaskStore.getState().deleteTask(task.id);
      if (!deleted) return true;
      if (isTeacher) {
        pushToast({ title: 'Task deleted', description: deleted.title });
        return true;
      }
      pushToast({
        title: 'Task deleted',
        description: deleted.title,
        action: { label: 'Undo', onClick: () => useTaskStore.getState().restoreTask(deleted) },
      });
      return true;
    },
    [pushToast, isTeacher],
  );

  return { toggleComplete, setStatus, remove };
}
