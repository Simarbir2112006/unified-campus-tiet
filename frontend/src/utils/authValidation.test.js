import { test } from "node:test";
import assert from "node:assert/strict";
import { isFacultyFormatEmail, isValidFullName } from "./authValidation.js";

test("isValidFullName accepts letters from any script", () => {
  for (const name of [
    "Simarbir Singh Sandhu",
    "Sean O'Brien",
    "Sean O’Brien",
    "A. B. Kumar-Singh",
    "José Ñandhu",
    "José", // decomposed accent
    "सिमरबीर सिंह",
    "ਸਿਮਰਬੀਰ ਸਿੰਘ ਸੰਧੂ",
    "李小龍",
    "A".repeat(70),
  ]) {
    assert.equal(isValidFullName(name), true, name);
  }
});

test("isValidFullName rejects digits, symbols and bad lengths", () => {
  for (const name of ["", "A", "--", "A".repeat(71), "Agent 007", "सिमर १२", "Simar_bir", "Simar@Sandhu", "Smile \u{1F600}", "Tab\tName", "<b>x</b>"]) {
    assert.equal(isValidFullName(name), false, name);
  }
});

test("validators stay fast on adversarial input", () => {
  const inputs = [
    "a".repeat(100_000) + "1",
    " ".repeat(100_000) + "a1",
    "सिमरबीर ".repeat(15_000) + "!",
    "ि".repeat(100_000),
    "a.".repeat(50_000) + "@thapar.edu",
    "a".repeat(100_000) + ".b@thapar.ed",
  ];
  for (const input of inputs) {
    const start = performance.now();
    isValidFullName(input);
    isFacultyFormatEmail(input);
    assert.ok(performance.now() - start < 100, `slow on ${input.slice(0, 12)}…`);
  }
});

test("isFacultyFormatEmail matches firstname.lastname only", () => {
  assert.equal(isFacultyFormatEmail("Neeraj.Kumar@Thapar.edu"), true);
  assert.equal(isFacultyFormatEmail("ravneet.kaur1@thapar.edu"), true);
  assert.equal(isFacultyFormatEmail("ssandhu_be23@thapar.edu"), false);
  assert.equal(isFacultyFormatEmail("simar@thapar.edu"), false);
  assert.equal(isFacultyFormatEmail("neeraj.kumar@thapar.edu.evil.com"), false);
});
