export const PAGE_SIZE = 25;

/** One page of a list, which has already been searched and filtered as a whole. */
export function pageOf<T>(rows: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(Math.max(0, page), pages - 1);
  return { rows: rows.slice(at * size, (at + 1) * size), page: at, pages, total: rows.length };
}
