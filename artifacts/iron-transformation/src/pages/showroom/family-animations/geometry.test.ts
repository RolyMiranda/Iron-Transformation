import assert from "node:assert/strict";
import { test } from "node:test";
import { createFamilyAnimation, families, partIds } from "@workspace/showroom-animations";
import { buildModel, explodeOffset } from "./geometry.ts";

test("every family has independently built geometry and all selectable groups", () => {
  const fingerprints = [];
  for (const family of families) {
    const config = createFamilyAnimation(family, family);
    const model = buildModel(config);
    assert(model.els.length > 0);
    assert.deepEqual([...new Set(model.els.map((el) => el.part))].sort(), [...partIds].sort());
    assert.equal(model.leaves.length, family === "door" ? 1 : 0);
    assert.equal(model.beams.length, family === "lighting" ? 2 : 0);
    fingerprints.push(JSON.stringify(model.els));
  }
  assert.equal(new Set(fingerprints).size, 4);
});

test("all allowed extreme visual proportions yield finite positive geometry", () => {
  for (const family of families) {
    for (const widthRatio of [0.5, 5]) for (const heightRatio of [0.5, 4]) for (const depthRatio of [0.04, 1]) {
      const config = { ...createFamilyAnimation(family, family), widthRatio, heightRatio, depthRatio };
      const model = buildModel(config);
      for (const el of model.els) {
        assert(el.s.every((n) => Number.isFinite(n) && n > 0), `${family}: invalid size ${el.s}`);
        assert(el.c.every(Number.isFinite), `${family}: invalid position`);
      }
    }
  }
});

test("three glass door panes mean two cross rails, with independent fixed frame and hinged leaf", () => {
  const config = createFamilyAnimation("door", "glass-door");
  if (config.family !== "door") throw new Error("Wrong family");
  const model = buildModel(config);
  assert.equal(model.els.filter((e) => e.part === "detail" && e.kind === "bar").length, 2);
  assert(model.els.filter((e) => e.part === "frame").every((e) => e.leaf === undefined));
  assert(model.els.filter((e) => e.part !== "frame").every((e) => e.leaf === 0));
  const double = buildModel({ ...config, parameters: { ...config.parameters, leafCount: 2 } });
  assert.equal(double.leaves.length, 2);
  assert(double.leaves[0].pivotX < 0 && double.leaves[1].pivotX > 0);
  assert.notEqual(double.leaves[0].dir, double.leaves[1].dir);
});

test("railing slope matches its configured angle instead of silently clamping", () => {
  const config = createFamilyAnimation("railing", "railing");
  if (config.family !== "railing") throw new Error("Wrong family");
  const model = buildModel({ ...config, parameters: { ...config.parameters, slopeDegrees: 45 } });
  const handrail = model.els.find((el) => el.part === "detail");
  assert(Math.abs((handrail?.rz ?? 0) - Math.PI / 4) < 0.001);
});

test("fence counts are per panel, and light beams respect the configured direction", () => {
  const fence = createFamilyAnimation("fence", "fence");
  if (fence.family !== "fence") throw new Error("Wrong family");
  assert.equal(buildModel(fence).els.filter((e) => e.part === "infill").length, fence.parameters.picketCount * fence.parameters.panelCount);
  const lamp = createFamilyAnimation("lighting", "lamp");
  if (lamp.family !== "lighting") throw new Error("Wrong family");
  const down = buildModel({ ...lamp, parameters: { ...lamp.parameters, beam: "down" } });
  assert.equal(down.beams.length, 1);
  assert.equal(down.beams[0].dir, -1);
});

test("0%, 50%, 100% and reset are absolute poses with no cumulative drift", () => {
  for (const family of families) {
    const config = createFamilyAnimation(family, family);
    const original = JSON.stringify(buildModel(config));
    for (const part of partIds) {
      const zero = explodeOffset(config, part, 0);
      assert(zero.every((n) => n === 0));
      const half = explodeOffset(config, part, 50), full = explodeOffset(config, part, 100);
      assert.deepEqual(half.map((n) => n * 2), full);
      for (let i = 0; i < 20; i++) {
        explodeOffset(config, part, 100);
        assert.deepEqual(explodeOffset(config, part, 0), zero);
      }
    }
    assert.equal(JSON.stringify(buildModel(config)), original);
  }
});

test("each family moves its four exploded groups in distinct directions instead of stacking them", () => {
  for (const family of families) {
    const config = createFamilyAnimation(family, family);
    const positions = partIds.map((part) => explodeOffset(config, part, 100).map((n) => Math.round(n * 10000) / 10000).join(","));
    assert.equal(new Set(positions).size, partIds.length, `${family}: exploded groups share a position`);
  }
});
