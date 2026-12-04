// Shared by the Timetable page and the dashboard.
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const STORAGE_KEY = "ucms_timetable_group";
const PERIOD_MINUTES = 50;
const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };

const toMinutes = (t) => {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
};
const pad = (n) => String(n).padStart(2, "0");
const toTime = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00`;

/** Same normalisation as the backend's group lookup: "3 x14" -> "3X14". */
export function normalizeGroupCode(text) {
  return text.toUpperCase().replace(/\s+/g, "");
}

/** Listbox heading for a group: its year (first digit of the code) and section
 * (last word of the sheet name, e.g. "3RD YEAR B"). */
export function groupHeading(group) {
  const year = ORDINAL[group.code[0]] ? `${ORDINAL[group.code[0]]} year` : "Other";
  const section = group.sheet_name ? group.sheet_name.trim().split(/\s+/).pop() : "";
  return section ? `${year} · Section ${section}` : year;
}

/** Grid rows: every 50-minute period from the earliest start to the latest
 * end (plus any start off that grid), so a 2-slot lab spans two real rows. */
export function gridSlots(entries) {
  if (entries.length === 0) return [];
  const starts = entries.map((e) => toMinutes(e.start_time));
  const lastEnd = Math.max(...entries.map((e) => toMinutes(e.end_time)));
  const slots = new Set(starts);
  for (let m = Math.min(...starts); m < lastEnd; m += PERIOD_MINUTES) slots.add(m);
  return [...slots].sort((a, b) => a - b).map(toTime);
}

/** Number of grid rows an entry covers. */
export function slotSpan(entry, slots) {
  return Math.max(1, slots.filter((slot) => slot >= entry.start_time && slot < entry.end_time).length);
}

export function fmtTime(t) {
  const [h, m] = t.split(":");
  const hour = parseInt(h, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${m} ${period}`;
}

/** Merges consecutive same-course slots (e.g. a 2-hour lab) into one block,
 * and collapses un-chosen elective options into a single placeholder. */
export function buildDisplayEntries(entries, choices) {
  const bySlot = new Map();
  const regular = [];

  for (const e of entries) {
    if (e.elective_slot_id) {
      if (!bySlot.has(e.elective_slot_id)) bySlot.set(e.elective_slot_id, []);
      bySlot.get(e.elective_slot_id).push(e);
    } else {
      regular.push(e);
    }
  }

  const resolved = [...regular];
  for (const [slotId, options] of bySlot) {
    const chosenCode = choices[slotId];
    const chosen = options.find((o) => o.course_code === chosenCode);
    if (chosen) {
      resolved.push(chosen);
    } else {
      // The placeholder covers the longest option (a 2-slot lab next to a 1-slot lecture).
      const end_time = options.reduce((end, o) => (o.end_time > end ? o.end_time : end), options[0].end_time);
      resolved.push({ ...options[0], end_time, isElectivePlaceholder: true, electiveOptions: options });
    }
  }

  resolved.sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));

  // join consecutive identical-course blocks (e.g. a 2-slot lab)
  const joined = [];
  for (const entry of resolved) {
    const prev = joined[joined.length - 1];
    if (
      prev &&
      prev.weekday === entry.weekday &&
      prev.end_time === entry.start_time &&
      prev.course_code === entry.course_code &&
      prev.kind === entry.kind &&
      !prev.isElectivePlaceholder &&
      !entry.isElectivePlaceholder
    ) {
      prev.end_time = entry.end_time;
    } else {
      joined.push({ ...entry });
    }
  }
  return joined;
}

/** Today's (display-merged) classes and the next upcoming one, searching
 * forward up to a week. `entries` are already merged/elective-resolved. */
export function computeToday(entries, now = new Date()) {
  const weekday = (now.getDay() + 6) % 7; // Monday = 0
  const pad = (n) => String(n).padStart(2, "0");
  const nowTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:00`;
  const todaysClasses = entries.filter((e) => e.weekday === weekday);

  for (let offset = 0; offset < 7; offset += 1) {
    const day = (weekday + offset) % 7;
    const candidates = entries.filter((e) => e.weekday === day && (offset > 0 || e.end_time > nowTime));
    if (candidates.length > 0) {
      const entry = candidates[0];
      const when =
        offset === 0 ? (entry.start_time <= nowTime ? "Now" : "Today") : offset === 1 ? "Tomorrow" : DAY_NAMES[day];
      return { todaysClasses, nextClass: { entry, when } };
    }
  }
  return { todaysClasses, nextClass: null };
}
