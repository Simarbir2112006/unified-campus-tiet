// Pure slot helpers (IST). Kept separate so node --test can import them.
const TZ = "Asia/Kolkata";
const partsFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });
const longFmt = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true });
const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const WEEKDAYS = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
const DAY_MS = 86400000;

export const formatSlot = (iso) => longFmt.format(new Date(iso));
export const formatTime = (iso) => timeFmt.format(new Date(iso)).toUpperCase();
export const formatDay = (date) => dayFmt.format(date);

function parts(iso) {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { key: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), weekday: WEEKDAYS[p.weekday] };
}

/** YYYY-MM-DD of the instant in IST. */
export const dayKey = (iso) => parts(iso).key;

/** Morning (< 12), Afternoon (12-17), Evening (>= 17); empty groups dropped. */
export function groupSlots(slots) {
  const groups = [
    { label: "Morning", slots: [] },
    { label: "Afternoon", slots: [] },
    { label: "Evening", slots: [] },
  ];
  slots.forEach((s) => {
    const h = parts(s).hour;
    groups[h < 12 ? 0 : h < 17 ? 1 : 2].slots.push(s);
  });
  return groups.filter((g) => g.slots.length > 0);
}

/** The next 14 IST days from `now`, each with its open-slot count and, when it can't be picked, a reason.
 * `blackouts` ([{date, reason}]) is only readable by the professor and admins; students see "No open slots". */
export function buildDays(slots, now, blackouts = []) {
  const counts = {};
  slots.forEach((s) => (counts[dayKey(s)] = (counts[dayKey(s)] || 0) + 1));
  const blocked = Object.fromEntries(blackouts.map((b) => [b.date, b.reason]));
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(now + i * DAY_MS);
    const { key, weekday } = parts(date);
    const count = counts[key] || 0;
    let reason = null;
    if (key in blocked) reason = blocked[key] ? `Unavailable: ${blocked[key]}` : "Unavailable";
    else if (count === 0) reason = weekday >= 5 ? "Weekend" : "No open slots";
    return { key, date, count, disabled: reason !== null, reason };
  });
}

/** Minutes between consecutive slots on one day (the window's slot length), or null if it can't be told. */
export function slotLength(slots) {
  let best = null;
  for (let i = 1; i < slots.length; i++) {
    if (dayKey(slots[i]) !== dayKey(slots[i - 1])) continue;
    const gap = (new Date(slots[i]) - new Date(slots[i - 1])) / 60000;
    if (gap > 0 && (best === null || gap < best)) best = gap;
  }
  return best;
}

/** Course code of a timetable entry overlapping the slot, or null. */
export function slotClash(iso, entries, minutes = 15) {
  const { weekday, hour, minute } = parts(iso);
  const start = hour * 60 + minute;
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hit = entries.find((e) => e.weekday === weekday && toMin(e.start_time) < start + minutes && start < toMin(e.end_time));
  return hit ? hit.course_code : null;
}
