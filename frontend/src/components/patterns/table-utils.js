/** Sort by a column's sortValue (or row[key]), nulls last, numbers numerically, strings by locale. */
export function sortRows(rows, columns, sort) {
  if (!sort) return rows;
  const col = columns.find((c) => c.key === sort.key);
  if (!col) return rows;
  const get = col.sortValue || ((r) => r[col.key]);
  const dir = sort.direction === "descending" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (x == null || x === "") return y == null || y === "" ? 0 : 1;
    if (y == null || y === "") return -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" }) * dir;
  });
}

/** Rows for 1-based `page`, plus the page count (at least 1). */
export function paginate(rows, page, pageSize) {
  if (!pageSize) return { rows, pageCount: 1 };
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(Math.max(1, page), pageCount);
  return { rows: rows.slice((p - 1) * pageSize, p * pageSize), pageCount };
}

/** Next sort state when a header is clicked: ascending, then descending, then off. */
export function nextSort(sort, key) {
  if (!sort || sort.key !== key) return { key, direction: "ascending" };
  return sort.direction === "ascending" ? { key, direction: "descending" } : null;
}
