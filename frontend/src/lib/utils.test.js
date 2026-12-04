import { test } from "node:test";
import assert from "node:assert/strict";
import { cn } from "./utils.js";

test("cn keeps a token font size and a colour together", () => {
  assert.equal(cn("text-body text-primary-foreground"), "text-body text-primary-foreground");
  assert.equal(cn("text-body", "text-small"), "text-small");
  assert.equal(cn("shadow-1", "shadow-2"), "shadow-2");
  assert.equal(cn("rounded-pill", "rounded-card"), "rounded-card");
});
