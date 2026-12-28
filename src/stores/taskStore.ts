import { create } from 'zustand';
import type { Task, TaskStatus } from '@/types';
import { supabase } from '@/lib/supabase';
import { taskFromRow, taskToRow, type TaskRow } from '@/services/rows';
import { useAuthStore } from './authStore';
import { newId, remote, restore, revert } from './sync';

export type TaskInput = Partial<Omit<Task, 'id' | 'createdAt'>> & { title: string };

interface TaskState {
  tasks: Task[];
  /** Changes still being saved; the task page waits for them before it reads from the server. */
  pendingWrites: number;
  /** Goes up when the list is reloaded, so the task page reads its page again. */
  version: number;
  hydrate: (tasks: Task[]) => void;
  reset: () => void;
  /** Add or refresh tasks read from the server. */
  merge: (fresh: Task[]) => void;
  /** Count a server change as pending while it runs. */
  track: <T>(op: () => Promise<T>) => Promise<T>;
  /** Read the tasks again, for changes made by others (new assignments, work handed in, marks). */
  reload: () => Promise<void>;
  addTask: (input: TaskInput) => Task;
  saveTask: (task: Task) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => Task | undefined;
  restoreTask: (task: Task) => void;
  setStatus: (id: string, status: TaskStatus) => void;
  toggleComplete: (id: string) => Task | undefined;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  detachClass: (classId: string) => void;
}

export function makeTask(input: TaskInput): Task {
  const now = new Date();
  const due = new Date(now);
  due.setDate(due.getDate() + 1);
  due.setHours(23, 59, 0, 0);
  return {
    id: newId(),
    description: '',
    classId: null,
    type: 'homework',
    dueAt: due.toISOString(),
    estimatedMinutes: 30,
    importance: 'medium',
    status: 'todo',
    subtasks: [],
    links: [],
    completedAt: null,
    quadrantOverride: null,
    assignmentId: null,
    gradeMin: 0,
    gradeMax: 100,
    submissionText: '',
    submissionLink: '',
    submissionFiles: [],
    submittedAt: null,
    grade: null,
    feedback: '',
    assignedCount: 0,
    submittedCount: 0,
    gradedCount: 0,
    ...input,
    createdAt: now.toISOString(),
  };
}

function withStatus(task: Task, status: TaskStatus): Task {
  return {
    ...task,
    status,
    completedAt: status === 'done' ? (task.completedAt ?? new Date().toISOString()) : null,
  };
}

export const useTaskStore = create<TaskState>()((set, get) => {
  let writes = 0;
  const track = async <T>(op: () => Promise<T>) => {
    writes += 1;
    set((s) => ({ pendingWrites: s.pendingWrites + 1 }));
    try {
      return await op();
    } finally {
      set((s) => ({ pendingWrites: s.pendingWrites - 1 }));
    }
  };
  const save = async (...args: Parameters<typeof remote>) => {
    const ok = await track(() => remote(...args));
    // A teacher's change also updates the students' copies; read the new counts.
    if (ok && useAuthStore.getState().profile?.role === 'teacher') await get().reload();
  };

  /** Apply a change locally, then persist; roll back to the previous list on failure. */
  const patchRemote = (id: string, next: Task, action = 'save the task') => {
    const prev = get().tasks.find((t) => t.id === id);
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? next : t)) }));
    void save(
      supabase
        .from('tasks')
        .update(taskToRow({ ...next, id: undefined, createdAt: undefined }))
        .eq('id', id),
      () => set((s) => ({ tasks: revert(s.tasks, id, prev) })),
      action,
    );
  };

  const upsert = (task: Task, action: string) => {
    const prev = get().tasks.find((t) => t.id === task.id);
    set((s) => ({ tasks: restore(revert(s.tasks, task.id, task), task) }));
    void save(
      supabase.from('tasks').upsert(taskToRow(task)),
      () => set((s) => ({ tasks: revert(s.tasks, task.id, prev) })),
      action,
    );
  };

  return {
    tasks: [],
    pendingWrites: 0,
    version: 0,
    track,
    reload: async () => {
      const before = writes;
      if (get().pendingWrites > 0) return;
      const { data } = await supabase.from('tasks').select('*').order('due_at');
      // Failed (keep what we have), or a change was saved meanwhile (this read may predate it).
      if (!data || writes !== before) return;
      set((s) => ({ tasks: (data as TaskRow[]).map(taskFromRow), version: s.version + 1 }));
    },
    hydrate: (tasks) => set({ tasks }),
    reset: () => set({ tasks: [] }),
    merge: (fresh) =>
      set((s) => {
        const byId = new Map([...s.tasks, ...fresh].map((t) => [t.id, t]));
        return { tasks: [...byId.values()] };
      }),
    addTask: (input) => {
      const task = makeTask(input);
      upsert(task, 'add the task');
      return task;
    },
    saveTask: (task) => upsert(task, 'save the task'),
    updateTask: (id, patch) => {
      const cur = get().tasks.find((t) => t.id === id);
      if (!cur) return;
      const merged = { ...cur, ...patch };
      patchRemote(id, patch.status ? withStatus(merged, patch.status) : merged);
    },
    deleteTask: (id) => {
      const task = get().tasks.find((t) => t.id === id);
      set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
      void save(
        supabase.from('tasks').delete().eq('id', id),
        () => set((s) => ({ tasks: restore(s.tasks, task) })),
        'delete the task',
      );
      return task;
    },
    restoreTask: (task) => upsert(task, 'restore the task'),
    setStatus: (id, status) => {
      const cur = get().tasks.find((t) => t.id === id);
      if (cur) patchRemote(id, withStatus(cur, status), 'update the task');
    },
    toggleComplete: (id) => {
      const before = get().tasks.find((t) => t.id === id);
      if (!before) return undefined;
      patchRemote(
        id,
        withStatus(before, before.status === 'done' ? 'todo' : 'done'),
        'update the task',
      );
      return before;
    },
    toggleSubtask: (taskId, subtaskId) => {
      const cur = get().tasks.find((t) => t.id === taskId);
      if (!cur) return;
      patchRemote(taskId, {
        ...cur,
        subtasks: cur.subtasks.map((st) => (st.id === subtaskId ? { ...st, done: !st.done } : st)),
      });
    },
    // When a class is deleted or you leave it, the database unlinks your tasks and drops
    // assignments you haven't worked on; mirror it locally.
    detachClass: (classId) =>
      set((s) => ({
        tasks: s.tasks
          .filter(
            (t) =>
              t.classId !== classId ||
              !t.assignmentId ||
              t.submittedAt !== null ||
              t.grade !== null,
          )
          .map((t) => (t.classId === classId ? { ...t, classId: null } : t)),
      })),
  };
});
