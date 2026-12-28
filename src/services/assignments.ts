/** Assignments: students hand in work, teachers mark it. The database checks every rule. */
import type { StudentWork, SubmittedFile, Task } from '@/types';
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

export interface Work {
  text: string;
  link: string;
  files: Pick<SubmittedFile, 'path' | 'name'>[];
}

const sendWork = (taskId: string, { text, link, files }: Work, handIn: boolean) =>
  change('submit_task', { target: taskId, answer: text, url: link, files, hand_in: handIn });

/** Students: hand in work (or replace it, until it's marked). This finishes the task. */
export const submitWork = (taskId: string, work: Work) => sendWork(taskId, work, true);

/** Students: keep unfinished work. The teacher can't see it. */
export const saveDraft = (taskId: string, work: Work) => sendWork(taskId, work, false);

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
