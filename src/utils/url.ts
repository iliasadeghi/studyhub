/** Add https:// when it's missing. Empty stays empty. */
export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  return isWebUrl(trimmed) ? trimmed : `https://${trimmed}`;
}

/** Links from other people are only opened when they are web links (no javascript: and the like). */
export const isWebUrl = (url: string) => /^https?:\/\//i.test(url);
