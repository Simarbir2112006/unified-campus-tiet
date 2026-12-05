import { test } from "node:test";
import assert from "node:assert/strict";
import { daySummary } from "./today.js";

test("daySummary covers no group, closures, none, one and many classes", () => {
  assert.match(daySummary({ group: null, todaysClasses: [] }), /Choose your group/);
  assert.equal(daySummary({ group: "3C11", todaysClasses: [{}], todaysClosures: [{ title: "Diwali break" }] }), "Diwali break today.");
  assert.equal(daySummary({ group: "3C11", todaysClasses: [] }), "No classes today for 3C11.");
  assert.equal(daySummary({ group: "3C11", todaysClasses: [{}] }), "1 class today for 3C11.");
  assert.equal(daySummary({ group: "3C11", todaysClasses: [{}, {}, {}] }), "3 classes today for 3C11.");
});
