// Pure helpers for the timetable page: the IST clock and the .ics export. No imports, so node:test can load it.
const TZ = "Asia/Kolkata";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BYDAY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const istFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** `date` on the IST clock: weekday (Monday = 0), minutes since midnight and "YYYY-MM-DD". */
export function istParts(date = new Date()) {
  const p = Object.fromEntries(istFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    weekday: WEEKDAYS.indexOf(p.weekday),
    minutes: Number(p.hour) * 60 + Number(p.minute),
    ymd: `${p.year}-${p.month}-${p.day}`,
  };
}

/** RFC 5545 TEXT escaping. */
export function escapeText(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// shortcut: folds by characters, not UTF-8 octets; fine for ASCII course data, switch to a byte count if names gain non-ASCII text.
function fold(line) {
  const out = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) out.push(` ${line.slice(i, i + 74)}`);
  return out;
}

const icsTime = (time) => time.replace(/:/g, "").padEnd(6, "0").slice(0, 6);
const unique = (items) => [...new Set(items)];

/** Displayed timetable entries (buildDisplayEntries output) as an iCalendar file:
 * one weekly VEVENT per entry, starting on its next occurrence (today included) in IST. */
export function buildIcs(entries, { group, now = new Date() }) {
  const { weekday: today, ymd } = istParts(now);
  const [y, m, d] = ymd.split("-").map(Number);
  const base = Date.UTC(y, m - 1, d);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Thapar University//Timetable//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(`${group} timetable`)}`,
    `X-WR-TIMEZONE:${TZ}`,
    "BEGIN:VTIMEZONE",
    `TZID:${TZ}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530",
    "TZOFFSETTO:+0530",
    "TZNAME:IST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const entry of entries) {
    const offset = (entry.weekday - today + 7) % 7;
    const day = new Date(base + offset * 86400000).toISOString().slice(0, 10).replace(/-/g, "");
    const options = entry.isElectivePlaceholder ? entry.electiveOptions : null;
    const summary = options ? `Elective (not chosen): ${options.map((o) => o.course_name || o.course_code).join(" or ")}` : entry.course_name || entry.course_code;
    const rooms = options ? unique(options.flatMap((o) => o.rooms)) : entry.rooms;
    const faculty = options ? unique(options.flatMap((o) => o.faculty)) : entry.faculty;
    const description = [`${entry.course_code} (${options ? "elective" : entry.kind})`, faculty.length ? `Faculty: ${faculty.join(", ")}` : ""]
      .filter(Boolean)
      .join("\n");

    lines.push(
      "BEGIN:VEVENT",
      `UID:${group}-${entry.weekday}-${icsTime(entry.start_time)}-${entry.course_code}@timetable.thapar-ucms`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${TZ}:${day}T${icsTime(entry.start_time)}`,
      `DTEND;TZID=${TZ}:${day}T${icsTime(entry.end_time)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[entry.weekday]}`,
      `SUMMARY:${escapeText(summary)}`,
      ...(rooms.length ? [`LOCATION:${escapeText(rooms.join(", "))}`] : []),
      `DESCRIPTION:${escapeText(description)}`,
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.flatMap(fold).join("\r\n")}\r\n`;
}
