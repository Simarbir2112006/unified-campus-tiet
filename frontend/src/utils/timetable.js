// Shared by the Timetable page and the dashboard.
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const STORAGE_KEY = "ucms_timetable_group";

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
      resolved.push({ ...options[0], isElectivePlaceholder: true, electiveOptions: options });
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
