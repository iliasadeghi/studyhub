import { describe, expect, it } from 'vitest';
import { pageButtons } from './pagination';

describe('pageButtons', () => {
  it('shows every page when there are few', () => {
    expect(pageButtons(1, 1)).toEqual([1]);
    expect(pageButtons(2, 3)).toEqual([1, 2, 3]);
    expect(pageButtons(1, 4)).toEqual([1, 2, 3, 4]);
  });
  it('marks longer gaps', () => {
    expect(pageButtons(1, 9)).toEqual([1, 2, null, 9]);
    expect(pageButtons(5, 9)).toEqual([1, null, 4, 5, 6, null, 9]);
    expect(pageButtons(9, 9)).toEqual([1, null, 8, 9]);
  });
  it('shows a single skipped page instead of a gap', () => {
    expect(pageButtons(4, 9)).toEqual([1, 2, 3, 4, 5, null, 9]);
  });
});
