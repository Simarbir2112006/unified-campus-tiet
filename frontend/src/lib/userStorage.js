// Saved UI state is scoped to the signed-in user. Guests never touch persistent
// storage: their values live in memory for the current tab only.
import { isGuest } from "./guest.js";

export const GROUP_KEY = "timetable_group";
const PREFIX = "ucms:";
const LEGACY_KEYS = ["ucms_timetable_group"]; // unscoped; leaked across users
const guestMemory = new Map();

const keyFor = (user, name) => `${PREFIX}${user.id}:${name}`;

export function readSaved(user, name, storage = localStorage) {
  if (!user) return null;
  if (isGuest(user)) return guestMemory.get(name) ?? null;
  return storage.getItem(keyFor(user, name));
}

export function writeSaved(user, name, value, storage = localStorage) {
  if (!user) return;
  if (isGuest(user)) guestMemory.set(name, value);
  else storage.setItem(keyFor(user, name), value);
}

/** Logout and guest expiry: drop every user-scoped value. */
export function clearSaved(storage = localStorage) {
  guestMemory.clear();
  for (const k of Object.keys(storage)) if (k.startsWith(PREFIX)) storage.removeItem(k);
  dropLegacy(storage);
}

export function dropLegacy(storage = localStorage) {
  LEGACY_KEYS.forEach((k) => storage.removeItem(k));
}
