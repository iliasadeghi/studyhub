/** Highest mark the database can store. */
export const MAX_MARK = 99999.99;

/** A typed mark (comma or point): null when empty, undefined when it isn't a number in the range. */
export function parseMark(text: string, min: number, max: number): number | null | undefined {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return /^\d+(\.\d{1,2})?$/.test(clean) && n >= min && n <= max ? n : undefined;
}
