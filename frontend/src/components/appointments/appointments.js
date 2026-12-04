// Pure appointment helpers (IST). Kept JSX-free so node --test can import them.
import { formatTime } from "../booking/slots.js";

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

/** "Fri 4 Dec, 11:30 PM" in IST. */
export function formatWhen(iso) {
  const p = Object.fromEntries(dateFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${p.month}, ${formatTime(iso)}`;
}

export { formatTime };

export const TABS = [
  { value: "action-needed", label: "Action needed" },
  { value: "upcoming", label: "Upcoming" },
  { value: "history", label: "History" },
];

/** Which "My appointments" tab a status belongs to: a proposal waits on the student, pending/confirmed are upcoming, the rest is history. */
export function appointmentTab(status) {
  if (status === "reschedule_proposed") return "action-needed";
  if (status === "pending" || status === "confirmed") return "upcoming";
  return "history";
}

export const ACTION_LABELS = {
  requested: "requested this appointment",
  confirmed: "confirmed the appointment",
  declined: "declined the request",
  proposed: "proposed new times",
  accepted_proposal: "accepted a proposed time",
  requested_other_day: "requested a different day",
  withdrawn: "withdrew the request",
  cancelled: "cancelled the appointment",
  auto_declined: "was declined automatically (slot taken)",
  expired: "expired automatically",
  completed: "was marked completed",
  marked_no_show: "was marked as a no-show",
  migrated: "migrated from the old booking system",
};
