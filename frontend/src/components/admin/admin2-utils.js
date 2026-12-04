// Pure helpers for the admin Appointments and Timetable tabs (node --test imports them).
const whenFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

/** "Mon 7 Dec 2026, 2:15 PM" in IST, built from parts so ICU punctuation and spaces don't leak in. */
export function formatWhen(iso) {
  const p = Object.fromEntries(whenFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}

/** Counts for the stat tiles: total, awaiting a reply (pending or a proposed reschedule), confirmed, completed. */
export function summarizeAppointments(appointments) {
  const by = {};
  appointments.forEach((a) => (by[a.status] = (by[a.status] || 0) + 1));
  return {
    total: appointments.length,
    awaiting: (by.pending || 0) + (by.reschedule_proposed || 0),
    confirmed: by.confirmed || 0,
    completed: by.completed || 0,
  };
}
