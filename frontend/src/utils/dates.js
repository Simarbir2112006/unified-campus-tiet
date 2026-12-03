// Calendar dates are plain "YYYY-MM-DD" strings from the API. They are built
// and parsed in local time so a date never shifts across a timezone boundary.

export function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseIsoDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function formatDateRange(start, end) {
  if (start === end) return dayFormat.format(parseIsoDate(start));
  return dayFormat.formatRange(parseIsoDate(start), parseIsoDate(end));
}
