import { test } from "node:test";
import assert from "node:assert/strict";
import { designationGroup } from "./designation.js";

test("groups messy designations by leading word", () => {
  const cases = {
    "Associate Professor(Contractual-2)": "associate",
    "Assoc. Professor": "associate",
    "Asstt. Professor": "assistant",
    "Assistant Prof. Term": "assistant",
    "(Research Faculty) Assistant Prof. Cont. I": "assistant",
    "Professor & Associate Dean (Dera Bassi)": "professor",
    "Professor": "professor",
    "System Analyst": "other",
    "": "other",
  };
  for (const [raw, group] of Object.entries(cases)) assert.equal(designationGroup(raw), group, raw);
  assert.equal(designationGroup(undefined), "other");
});
