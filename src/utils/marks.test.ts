import { describe, expect, it } from 'vitest';
import { parseMark } from './marks';

describe('parseMark', () => {
  it('accepts marks inside the range, with a point or a comma', () => {
    expect(parseMark('0', 0, 100)).toBe(0);
    expect(parseMark(' 100 ', 0, 100)).toBe(100);
    expect(parseMark('5.5', 1, 6)).toBe(5.5);
    expect(parseMark('5,25', 1, 6)).toBe(5.25);
  });
  it('treats an empty field as no mark, not zero', () => {
    expect(parseMark('  ', 0, 100)).toBeNull();
  });
  it('rejects marks outside the range and anything that is not a plain number', () => {
    for (const bad of ['101', '-1', 'A+', '1e2', '0x10', '7.555', 'NaN', '1,000.5'])
      expect(parseMark(bad, 0, 100), bad).toBeUndefined();
    expect(parseMark('0.5', 1, 6)).toBeUndefined();
  });
});
