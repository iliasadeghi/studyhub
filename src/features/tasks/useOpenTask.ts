import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Task } from '@/types';
import { useClassStore } from '@/stores/classStore';
import { useUIStore } from '@/stores/uiStore';

/** Open a task: work from a teacher has its own page to hand it in, the rest opens as a form. */
export function useOpenTask() {
  const navigate = useNavigate();
  const openTaskForm = useUIStore((s) => s.openTaskForm);
  return useCallback(
    (task: Task) => {
      if (!task.assignmentId) return openTaskForm(task);
      // Work from a class you left has no class page to open it in.
      const inClass = useClassStore.getState().classes.some((c) => c.id === task.classId);
      navigate(inClass ? `/classes/${task.classId}/tasks/${task.id}` : `/tasks/${task.id}`);
    },
    [navigate, openTaskForm],
  );
}
