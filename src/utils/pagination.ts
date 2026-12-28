/** Page buttons to show: first, last and the current page's neighbours; null marks a gap. */
export function pageButtons(page: number, pages: number): (number | null)[] {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter(
    (p) => p >= 1 && p <= pages,
  );
  return shown.flatMap((p, i) => {
    const skipped = i > 0 ? p - shown[i - 1] - 1 : 0;
    // A gap of one page is shown as that page: "…" would take the same room.
    return skipped === 0 ? [p] : skipped === 1 ? [p - 1, p] : [null, p];
  });
}
