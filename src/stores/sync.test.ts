import { describe, expect, it } from 'vitest';
import { restore, revert } from './sync';

const a = { id: 'a', v: 1 };
const b = { id: 'b', v: 1 };

describe('revert', () => {
  it('puts back a failed edit and keeps other changes', () => {
    expect(revert([{ id: 'a', v: 2 }, b], 'a', a)).toEqual([a, b]);
  });
  it('drops an item whose create failed', () => {
    expect(revert([a, b], 'a', undefined)).toEqual([b]);
  });
  it('does not bring back an item deleted after the failed edit', () => {
    expect(revert([b], 'a', a)).toEqual([b]);
  });
});

describe('restore', () => {
  it('puts back an item whose delete failed', () => {
    expect(restore([b], a)).toEqual([a, b]);
  });
  it('leaves the list alone if the item is already there or unknown', () => {
    expect(restore([a, b], a)).toEqual([a, b]);
    expect(restore([b], undefined)).toEqual([b]);
  });
});
