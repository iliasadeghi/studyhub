import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, PERSONAL } from '@/features/tasks/filters';
import { searchArgs } from './taskSearch';

const NOW = new Date(2026, 2, 10, 12); // a Tuesday

describe('searchArgs', () => {
  it('sends null for filters with nothing picked', () => {
    expect(searchArgs('list', DEFAULT_FILTERS, 1, NOW, 1)).toMatchObject({
      class_ids: null,
      include_personal: false,
      types: null,
      statuses: null,
      priorities: null,
      page_size: 20,
    });
  });

  it('sends every picked value', () => {
    const f = { ...DEFAULT_FILTERS, classIds: ['chem', 'algebra', PERSONAL], search: ' lab ' };
    expect(searchArgs('board', { ...f, types: ['test', 'quiz'] }, 3, NOW, 1)).toMatchObject({
      class_ids: ['chem', 'algebra'],
      include_personal: true,
      types: ['test', 'quiz'],
      search: 'lab',
      page_number: 3,
      page_size: 10,
    });
  });

  it('keeps "personal" on its own from matching every class', () => {
    expect(
      searchArgs('list', { ...DEFAULT_FILTERS, classIds: [PERSONAL] }, 1, NOW, 1),
    ).toMatchObject({ class_ids: [], include_personal: true });
  });

  it('sends the ends of today, tomorrow and this week in local time', () => {
    expect(searchArgs('list', DEFAULT_FILTERS, 1, NOW, 1).due_ends).toEqual([
      new Date(2026, 2, 10, 23, 59, 59, 999).toISOString(),
      new Date(2026, 2, 11, 23, 59, 59, 999).toISOString(),
      new Date(2026, 2, 17).toISOString(),
    ]);
  });
});
