/** Assignments: students hand in work, teachers mark it. The database checks every rule. */
import type { StudentWork, Task } from '@/types';
import { supabase } from '@/lib/supabase';
import { unwrap } from '@/stores/sync';
import { useTaskStore } from '@/stores/taskStore';
import { studentWorkFromRow, taskFromRow, type StudentWorkRow, type TaskRow } from './rows';

export interface Mark {
  studentId: string;
  grade: number | null;
  feedback: string;
}

/** Run a change that returns the updated task, and show the result right away. */
function change(rpc: string, args: Record<string, unknown>): Promise<Task> {
  const { track, merge } = useTaskStore.getState();
  return track(async () => {
    const task = taskFromRow(unwrap(await supabase.rpc(rpc, args)) as TaskRow);
    merge([task]);
    return task;
  });
}

/** Students: hand in work (or replace it, until it's marked). This finishes the task. */
export const submitWork = (taskId: string, answer: string, url: string) =>
  change('submit_task', { target: taskId, answer, url });

/** Teachers: save marks for several students, all or nothing. */
export const saveMarks = (taskId: string, marks: Mark[]) =>
  change('save_marks', {
    target: taskId,
    marks: marks.map((m) => ({ student_id: m.studentId, grade: m.grade, feedback: m.feedback })),
  });

/** Teachers: every student who has the task, with their work and mark. */
export async function loadWork(taskId: string): Promise<StudentWork[]> {
  const rows = unwrap(await supabase.rpc('assignment_work', { target: taskId }));
  return (rows as StudentWorkRow[]).map(studentWorkFromRow);
}
