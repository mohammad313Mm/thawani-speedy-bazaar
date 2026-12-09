/**
 * Order lists must show every row the database still keeps (cleanup removes
 * rows 30 days after creation). A fixed row cap silently hides older orders
 * once the list grows, which looks exactly like an early deletion.
 */
export const FETCH_PAGE_SIZE = 1000;

type Page<T> = { data: T[] | null; error: { message: string } | null };

export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<Page<T>>,
  pageSize: number = FETCH_PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}
