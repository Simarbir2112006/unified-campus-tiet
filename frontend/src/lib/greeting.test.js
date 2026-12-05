import test from "node:test";
import assert from "node:assert/strict";
import { greetingForHour } from "./greeting.js";

test("greetingForHour covers every hour", () => {
  for (let h = 0; h < 24; h++) {
    const want = h >= 5 && h <= 11 ? "Good morning" : h <= 16 && h >= 12 ? "Good afternoon" : h >= 17 && h <= 21 ? "Good evening" : "Hello";
    assert.equal(greetingForHour(h), want, `hour ${h}`);
  }
  assert.equal(greetingForHour(4), "Hello");
  assert.equal(greetingForHour(22), "Hello");
});
