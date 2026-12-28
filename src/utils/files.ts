/** Rules for files students hand in. The database checks the same limits. */
export const MAX_FILES = 10;
export const MAX_FILE_MB = 10;
const PROGRAM = /\.(exe|msi|bat|cmd|com|scr|pif|vbs|hta|lnk|reg|ps1)$/i;

/** Why a file can't be added, in plain words. Empty when it's fine. */
export function fileProblem({ name, size }: { name: string; size: number }): string {
  if (size === 0) return `"${name}" is empty or is a folder. Add the files themselves.`;
  if (size > MAX_FILE_MB * 1024 * 1024)
    return `"${name}" is ${formatBytes(size)}. The limit is ${MAX_FILE_MB} MB a file.`;
  if (PROGRAM.test(name)) return `"${name}" is a program. Add your source files or a ZIP instead.`;
  return '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1000) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/** Lowercase extension with the dot, or '' when there's no simple one. */
export const fileExtension = (name: string) =>
  /\.[a-z0-9]{1,10}$/i.exec(name)?.[0].toLowerCase() ?? '';

/** Safe to show in a browser tab. Everything else is downloaded. */
export const opensInTab = (type: string) =>
  /^(application\/pdf|image\/(png|jpeg|gif|webp))$/.test(type);
