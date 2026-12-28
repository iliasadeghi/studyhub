import { describe, expect, it } from 'vitest';
import type { Note, Task } from '@/types';
import { makeTask } from '@/stores/taskStore';
import { allSectionIds, buildClassIndex } from './classContents';

const now = new Date('2026-12-27T12:00:00');
const task = (title: string, patch: Partial<Task>): Task => ({
  ...makeTask({ title }),
  id: title,
  classId: 'c1',
  dueAt: '2026-12-29T20:00:00',
  ...patch,
});
const note = (title: string, unit: string, visibility: Note['visibility'] = 'class') =>
  ({ id: title, title, unit, visibility, classId: 'c1' }) as Note;

const build = (isTeacher: boolean, tasks: Task[], notes: Note[] = []) =>
  buildClassIndex({ classId: 'c1', tasks, notes, people: 'Dana Rivera', isTeacher, now });
const labels = (sections: ReturnType<typeof build>, id: string) =>
  sections.find((s) => s.id === id)?.groups.map((g) => [g.title, ...g.items.map((i) => i.label)]);

describe('class contents list', () => {
  const mine = [
    task('Later', { assignmentId: 'a1', dueAt: '2027-01-05T20:00:00' }),
    task('Late', { assignmentId: 'a2', dueAt: '2026-12-26T20:00:00' }),
    task('Waiting', { assignmentId: 'a3', status: 'done', submittedAt: '2026-12-20T10:00:00' }),
    task('Marked', { assignmentId: 'a4', status: 'done', grade: 9, gradeMax: 10 }),
    task('Own', {}),
    task('Own, finished', { status: 'done' }),
  ];

  it('groups a student’s assignments by what is left to do, soonest first', () => {
    const list = build(false, mine);
    expect(labels(list, 'homework')).toEqual([
      ['To hand in', 'Late', 'Later'],
      ['Handed in', 'Waiting'],
      ['Marked', 'Marked'],
    ]);
    const [late, later] = list[1].groups[0].items;
    expect([late.late, later.late, later.meta]).toEqual([true, false, 'Jan 5']);
    expect(list[1].groups[2].items[0].meta).toBe('9/10');
  });

  it('keeps a student’s own open tasks apart, without a page', () => {
    const own = build(false, mine).find((s) => s.id === 'own-tasks');
    expect(own?.items.map((i) => [i.label, i.to])).toEqual([['Own', undefined]]);
  });

  it('groups a teacher’s assignments by marking', () => {
    const list = build(true, [task('A', { status: 'in_progress' }), task('B', { status: 'done' })]);
    expect(labels(list, 'homework')).toEqual([
      ['To mark', 'A'],
      ['All marked', 'B'],
    ]);
    expect(list.some((s) => s.id === 'own-tasks')).toBe(false);
  });

  it.each([true, false])('keeps each type of work apart (teacher: %s)', (isTeacher) => {
    const types = ['reading', 'quiz', 'test', 'project', 'homework'] as const;
    const list = build(
      isTeacher,
      types.map((type) => task(`A ${type}`, { type, assignmentId: type })),
    );
    const group = isTeacher ? 'Waiting for work' : 'To hand in';
    expect(list.slice(1, -1).map((s) => [s.title, labels(list, s.id)])).toEqual([
      ['Assignments', [[group, 'A homework']]],
      ['Tests', [[group, 'A test']]],
      ['Projects', [[group, 'A project']]],
      ['Quizzes', [[group, 'A quiz']]],
      ['Readings', [[group, 'A reading']]],
    ]);
  });

  it('shows an empty list only when nothing was assigned', () => {
    const titles = (tasks: Task[]) => build(true, tasks).map((s) => s.empty ?? s.title);
    expect(titles([])).toContain('No assignments yet');
    expect(titles([task('Unit 3', { type: 'test' })])).toEqual([
      'Class information',
      'Tests',
      'No notes yet',
    ]);
  });

  it('lists notes by unit and flags private ones', () => {
    const list = build(false, [], [note('Acids', 'Unit 2'), note('Mine', 'Unit 2', 'private')]);
    expect(labels(list, 'notes')).toEqual([['Unit 2', 'Acids', 'Mine']]);
    expect(list.at(-1)?.groups[0].items[1]).toMatchObject({
      to: '/classes/c1/notes/Mine',
      isPrivate: true,
    });
    expect(allSectionIds(list)).toEqual(['info', 'homework', 'notes', 'notes/unit-Unit 2']);
  });
});
