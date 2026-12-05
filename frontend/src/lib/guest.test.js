import { test } from "node:test";
import assert from "node:assert/strict";
import { BANNER_DISMISSED_KEY, bookingAction, guestBannerVisible, guestButtonVisible, isGuest, tokenExpiresAt } from "./guest.js";

const guest = { role: "guest" };
const student = { role: "student" };
const storage = (values = {}) => ({ getItem: (key) => values[key] ?? null });

test("guest button shows only when the backend reports guest login enabled", () => {
  assert.equal(guestButtonVisible({ enabled: true }), true);
  assert.equal(guestButtonVisible({ enabled: false }), false);
  assert.equal(guestButtonVisible(null), false); // status request failed or still loading
  assert.equal(guestButtonVisible({ enabled: "true" }), false);
});

test("guest banner shows for guests until dismissed this session", () => {
  assert.equal(guestBannerVisible(guest, storage()), true);
  assert.equal(guestBannerVisible(guest, storage({ [BANNER_DISMISSED_KEY]: "1" })), false);
  assert.equal(guestBannerVisible(student, storage()), false);
  assert.equal(guestBannerVisible(null, storage()), false);
});

test("guests get the disabled sign-in-to-book state, everyone else can book", () => {
  assert.equal(bookingAction(guest), "sign-in");
  assert.equal(bookingAction(student), "book");
  assert.equal(bookingAction({ role: "faculty" }), "book");
  assert.equal(isGuest(undefined), false);
});

test("token expiry is read from the JWT payload", () => {
  const payload = btoa(JSON.stringify({ sub: "1", role: "guest", exp: 1900000000 })).replace(/=+$/, "");
  assert.equal(tokenExpiresAt(`h.${payload}.s`), 1900000000 * 1000);
  assert.equal(tokenExpiresAt("not-a-jwt"), null);
  assert.equal(tokenExpiresAt(""), null);
});
