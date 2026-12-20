import { describe, expect, it } from 'vitest';
import { revert } from './sync';

const a = { id: 'a', v: 1 };
const b = { id: 'b', v: 1 };

describe('revert', () => {
  it('puts back a failed edit and keeps other changes', () => {
    expect(revert([{ id: 'a', v: 2 }, b], 'a', a)).toEqual([a, b]);
  });
  it('drops an item whose create failed', () => {
    expect(revert([a, b], 'a', undefined)).toEqual([b]);
  });
  it('restores an item whose delete failed', () => {
    expect(revert([b], 'a', a)).toEqual([a, b]);
  });
});
