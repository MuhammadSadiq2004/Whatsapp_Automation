/**
 * Supabase (PostgREST) returns at most 1000 rows per request by default,
 * whatever .limit() asks for. fetchAll() pages through with .range() so lists
 * like campaign audiences aren't silently cut at 1000.
 *
 * buildQuery must return a NEW query each call, with a stable .order() so
 * pages don't overlap.
 */
const PAGE_SIZE = 1000;

const fetchAll = async (buildQuery, { max = 100000, what = 'rows' } = {}) => {
  const rows = [];
  for (let from = 0; from < max; from += PAGE_SIZE) {
    const to = Math.min(from + PAGE_SIZE, max) - 1;
    const { data, error } = await buildQuery().range(from, to);
    if (error) throw new Error(error.message || `Failed to load ${what}`);
    rows.push(...(data || []));
    if (!data || data.length < to - from + 1) break;
  }
  return rows;
};

module.exports = { fetchAll, PAGE_SIZE };
