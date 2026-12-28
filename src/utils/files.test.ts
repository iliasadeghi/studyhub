import { describe, expect, it } from 'vitest';
import { fileExtension, fileProblem, formatBytes, opensInTab } from './files';

const MB = 1024 * 1024;

describe('files to hand in', () => {
  it('accepts normal files up to the limit', () => {
    expect(fileProblem({ name: 'essay.pdf', size: 10 * MB })).toBe('');
    expect(fileProblem({ name: 'main.py', size: 1 })).toBe('');
  });
  it('refuses empty, large and program files', () => {
    expect(fileProblem({ name: 'folder', size: 0 })).toMatch(/empty/);
    expect(fileProblem({ name: 'video.mp4', size: 10 * MB + 1 })).toMatch(/limit is 10 MB/);
    expect(fileProblem({ name: 'Game.EXE', size: 5 })).toMatch(/program/);
  });
  it('writes sizes people can read', () => {
    expect([12, 2048, 1000 * 1024, 2.5 * MB].map(formatBytes)).toEqual([
      '12 B',
      '2 KB',
      '1.0 MB',
      '2.5 MB',
    ]);
  });
  it('only takes simple extensions into the storage path', () => {
    expect(['Lab.PDF', 'notes', 'a.tar.gz', 'x.p/df', 'odd.té'].map(fileExtension)).toEqual([
      '.pdf',
      '',
      '.gz',
      '',
      '',
    ]);
  });
  it('never opens pages or drawings with scripts in a tab', () => {
    expect(opensInTab('application/pdf')).toBe(true);
    expect(['text/html', 'image/svg+xml', 'image/png; x', ''].some(opensInTab)).toBe(false);
  });
});
