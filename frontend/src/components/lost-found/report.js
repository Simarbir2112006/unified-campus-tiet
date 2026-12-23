import { isoDate, parseIsoDate } from "../../utils/dates.js";

/** The date default and max: the local calendar day (the UTC day is still yesterday until 5:30 AM IST). */
export const today = () => isoDate(new Date());

export function emptyReport(type = "LOST") {
  return { type, name: "", roll: "", contact: "", item: "", location: "", date: today(), description: "" };
}

const REQUIRED = {
  name: "Enter your name.",
  roll: "Enter your roll number.",
  contact: "Enter your contact number.",
  item: "Name the item.",
  location: "Say where it happened.",
  date: "Pick a date.",
  description: "Add a short description.",
};

/** The old form's native rules (required, 10-digit contact, date not in the future) as { field: message }. */
export function validateReport(form, max = today()) {
  const errors = {};
  for (const [field, message] of Object.entries(REQUIRED)) {
    if (!String(form[field] ?? "").trim()) errors[field] = message;
  }
  if (!errors.contact && !/^[0-9]{10}$/.test(form.contact)) errors.contact = "Enter a valid 10-digit contact number.";
  if (!errors.date && form.date > max) errors.date = "The date can't be in the future.";
  return errors;
}

/** Same field names the API has always received. */
export function reportFormData(form, photoFile) {
  const data = new FormData();
  data.append("type", form.type);
  data.append("item_name", form.item);
  data.append("description", form.description);
  data.append("location", form.location);
  data.append("date", form.date);
  data.append("reporter_name", form.name);
  data.append("roll_number", form.roll);
  data.append("contact_number", form.contact);
  if (photoFile) data.append("photo", photoFile);
  return data;
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** "2026-09-14" -> "Mon 14 Sep 2026"; anything unparseable is shown as given. */
export function formatReportDate(iso) {
  const d = iso ? parseIsoDate(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return iso || "";
  const p = Object.fromEntries(dayFormat.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${p.month.slice(0, 3)} ${p.year}`; // ICU writes "Sept"; keep three letters
}
