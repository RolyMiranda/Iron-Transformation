import assert from "node:assert/strict";
import test from "node:test";
import { livePinRevision, LivePinConflict, LivePinValidationError, mergeLivePinChanges } from "./showroomLivePins.ts";

const base = () => ({
  title: "Published showroom",
  scenes: [
    { id: "main", imageUrl: "/original.jpg", hotspots: [
      { id: "gate", label: "Gates", category: "Gates", x: 20, y: 30, visible: true, productIds: [1] },
      { id: "door", label: "Doors", category: "Doors", x: 40, y: 50, visible: true, productIds: [] as number[] },
    ] },
    { id: "other", imageUrl: "/other.jpg", hotspots: [
      { id: "double", label: "Double", category: "Gates", x: 10, y: 10, visible: true, productIds: [1] },
    ] },
  ],
  productPresentations: [{ productId: 1, nameI18n: { en: "Original", es: "Original" }, pinIds: ["main:gate", "other:double"] }],
});

test("pin-only save preserves unrelated draft content and inputs", () => {
  const published = base(), draft = base();
  draft.title = "Unpublished new title";
  draft.scenes[0].imageUrl = "/unpublished.jpg";
  draft.productPresentations[0].nameI18n.en = "Pending copy";
  draft.scenes[0].hotspots[1].x = 75; // another pin's pending position
  const changes = { scenes: structuredClone(published.scenes.slice(0, 1)), assignments: [] };
  changes.scenes[0].hotspots[0].x = 55;
  changes.scenes[0].hotspots[0].label = "Custom gate";
  const nextPublished = mergeLivePinChanges(published, published, changes);
  const nextDraft = mergeLivePinChanges(published, draft, changes, true);
  assert.equal(nextPublished.title, "Published showroom");
  assert.equal(nextPublished.scenes[0].imageUrl, "/original.jpg");
  assert.equal(nextDraft.title, "Unpublished new title");
  assert.equal(nextDraft.scenes[0].imageUrl, "/unpublished.jpg");
  assert.equal(nextDraft.productPresentations[0].nameI18n.en, "Pending copy");
  assert.equal(nextDraft.scenes[0].hotspots[1].x, 75);
  assert.equal(nextDraft.scenes[0].hotspots[0].x, 55);
  assert.equal(published.scenes[0].hotspots[0].x, 20);
});

test("manual multipin changes preserve other assignments and presentation fields", () => {
  const published = base();
  const next = mergeLivePinChanges(published, published, {
    scenes: [], assignments: [{ productId: 1, pinIds: ["main:door", "other:double", "main:door"] }],
  });
  assert.deepEqual(next.productPresentations[0].pinIds, ["main:door", "other:double"]);
  assert.equal(next.productPresentations[0].nameI18n.en, "Original");
  assert.deepEqual(next.scenes[0].hotspots[0].productIds, []);
  assert.deepEqual(next.scenes[0].hotspots[1].productIds, [1]);
  assert.deepEqual(next.scenes[1].hotspots[0].productIds, [1]);
  const empty = mergeLivePinChanges(next, next, { scenes: [], assignments: [{ productId: 1, pinIds: [] }] });
  assert.deepEqual(empty.productPresentations[0].pinIds, []);
  assert.ok(empty.scenes.every((scene) => scene.hotspots.every((pin) => !pin.productIds.includes(1))));
});

test("adding and hiding pins keeps existing pin identity and does not remove works", () => {
  const published = base();
  const hotspots = structuredClone(published.scenes[0].hotspots);
  hotspots[0].visible = false;
  hotspots.push({ id: "custom", label: "Custom", category: "Gates", x: 50, y: 50, visible: true, productIds: [] });
  const next = mergeLivePinChanges(published, published, { scenes: [{ id: "main", hotspots }], assignments: [{ productId: 1, pinIds: ["main:custom", "other:double"] }] });
  assert.equal(next.scenes[0].hotspots[0].visible, false);
  assert.equal(next.scenes[0].hotspots.length, 3);
  assert.deepEqual(next.scenes[0].hotspots[2].productIds, [1]);
});

test("conflicting pending pin edits and assignments are rejected, not overwritten", () => {
  const published = base(), draft = base();
  draft.scenes[0].hotspots[0].x = 90;
  const scenes = structuredClone(published.scenes.slice(0, 1));
  scenes[0].hotspots[0].x = 60;
  assert.throws(() => mergeLivePinChanges(published, draft, { scenes, assignments: [] }, true), LivePinConflict);
  draft.productPresentations[0].pinIds = ["main:door"];
  assert.throws(() => mergeLivePinChanges(published, draft, { scenes: [], assignments: [{ productId: 1, pinIds: [] }] }, true), LivePinConflict);
  assert.throws(() => mergeLivePinChanges(published, published, { scenes: [{ id: "missing", hotspots: [] }], assignments: [] }), LivePinConflict);
  assert.throws(() => mergeLivePinChanges(published, published, { scenes: [{ id: "main", hotspots: [] }], assignments: [] }), LivePinValidationError);
});

test("revision covers published and pending state and roundtrips stable JSON", () => {
  const state = { published: base(), draft: base(), enabled: true, versions: [] };
  assert.equal(livePinRevision(state), livePinRevision(JSON.parse(JSON.stringify(state))));
  const revision = livePinRevision(state);
  state.draft.title = "Other session";
  assert.notEqual(livePinRevision(state), revision);
});
