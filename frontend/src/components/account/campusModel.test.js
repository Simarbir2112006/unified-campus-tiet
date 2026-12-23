import { test } from "node:test";
import assert from "node:assert/strict";
import { STRIDE, buildMesh } from "./campusModel.js";

test("the 404 model is whole triangles with finite, unit-length normals", () => {
  const mesh = buildMesh(new Proxy({}, { get: () => [0.5, 0.5, 0.5] }));
  assert.equal(mesh.length % (STRIDE * 3), 0);
  assert.ok(mesh.every(Number.isFinite));
  for (let i = 0; i < mesh.length; i += STRIDE) {
    assert.ok(Math.abs(Math.hypot(mesh[i + 3], mesh[i + 4], mesh[i + 5]) - 1) < 1e-3);
  }
});
