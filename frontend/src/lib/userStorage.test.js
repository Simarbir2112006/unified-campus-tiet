import test from "node:test";
import assert from "node:assert/strict";
import { GROUP_KEY, clearSaved, dropLegacy, readSaved, writeSaved } from "./userStorage.js";

const store = () => {
  const m = new Map();
  const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  return new Proxy(s, { ownKeys: () => [...m.keys(), ...Object.keys(s)], getOwnPropertyDescriptor: (t, k) => (m.has(k) || k in t ? { enumerable: true, configurable: true, value: t[k] } : undefined) });
};
const a = { id: 1, role: "student" };
const b = { id: 2, role: "student" };
const guest = { id: 9, role: "guest" };

test("a value saved by one user is invisible to another user and to a guest", () => {
  const s = store();
  writeSaved(a, GROUP_KEY, "G1", s);
  assert.equal(readSaved(a, GROUP_KEY, s), "G1");
  assert.equal(readSaved(b, GROUP_KEY, s), null);
  assert.equal(readSaved(guest, GROUP_KEY, s), null);
  assert.equal(readSaved(null, GROUP_KEY, s), null);
});

test("guests never persist but keep an in-memory value; logout clears it", () => {
  const s = store();
  writeSaved(guest, GROUP_KEY, "G2", s);
  assert.equal(readSaved(guest, GROUP_KEY, s), "G2");
  assert.deepEqual(Object.keys(s).filter((k) => !["getItem", "setItem", "removeItem"].includes(k)), []);
  clearSaved(s);
  assert.equal(readSaved(guest, GROUP_KEY, s), null);
});

test("clearSaved removes every scoped value", () => {
  const s = store();
  writeSaved(a, GROUP_KEY, "G1", s);
  writeSaved(b, GROUP_KEY, "G3", s);
  clearSaved(s);
  assert.equal(readSaved(a, GROUP_KEY, s), null);
  assert.equal(readSaved(b, GROUP_KEY, s), null);
});

test("the legacy unscoped key is never read and is removed", () => {
  const s = store();
  s.setItem("ucms_timetable_group", "OLD");
  assert.equal(readSaved(a, GROUP_KEY, s), null);
  dropLegacy(s);
  assert.equal(s.getItem("ucms_timetable_group"), null);
});
