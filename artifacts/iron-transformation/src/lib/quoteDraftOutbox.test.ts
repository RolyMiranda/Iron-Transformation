import test from "node:test";
import assert from "node:assert/strict";
import { acknowledgeContactDraft, activeDraftFlows, replayContactDrafts, stageContactDraft } from "./quoteDraftOutbox.ts";

const KEY = "iron-transformation.pending-contact-drafts";
const data = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => data.set(key, value),
  removeItem: (key: string) => data.delete(key),
} });
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: true } });
const body = (phone: string) => JSON.stringify({ flowId: "qa-flow", formData: { customerPhone: phone } });

test("only contact-bearing drafts are retained; clearing contact removes pending data", () => {
  data.clear();
  stageContactDraft("qa-flow", body(""));
  assert.equal(data.has(KEY), false);
  stageContactDraft("qa-flow", body("+1 202 555 0101"));
  assert.equal(JSON.parse(data.get(KEY)!)["qa-flow"].body, body("+1 202 555 0101"));
  stageContactDraft("qa-flow", body(""));
  assert.equal(data.has(KEY), false);
});

test("an old acknowledgement cannot remove newer contact; completion clears it", () => {
  data.clear();
  stageContactDraft("qa-flow", body("1111111"));
  stageContactDraft("qa-flow", body("2222222"));
  acknowledgeContactDraft("qa-flow", body("1111111"));
  assert.equal(JSON.parse(data.get(KEY)!)["qa-flow"].body, body("2222222"));
  acknowledgeContactDraft("qa-flow");
  assert.equal(data.has(KEY), false);
});

test("failed replay remains pending and successful replay removes the exact saved payload", async () => {
  data.clear();
  stageContactDraft("qa-flow", body("+1 202 555 0102"));
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error("offline"); };
    await replayContactDrafts("https://example.test/api/quotes/drafts");
    assert.equal(data.has(KEY), true);
    globalThis.fetch = async (_url, init) => {
      assert.equal(init?.body, body("+1 202 555 0102"));
      return new Response('{"saved":true}', { status: 200 });
    };
    await replayContactDrafts("https://example.test/api/quotes/drafts");
    assert.equal(data.has(KEY), false);
  } finally { globalThis.fetch = originalFetch; }
});

test("background replay does not overwrite active forms or send expired contacts", async () => {
  data.clear();
  stageContactDraft("qa-flow", body("+1 202 555 0103"));
  activeDraftFlows.add("qa-flow");
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => { requests++; return new Response('{"saved":true}'); };
  try {
    await replayContactDrafts("https://example.test/api/quotes/drafts");
    assert.equal(requests, 0);
    activeDraftFlows.clear();
    data.set(KEY, JSON.stringify({ "qa-flow": { body: body("old"), savedAt: Date.now() - 31 * 86400000 } }));
    await replayContactDrafts("https://example.test/api/quotes/drafts");
    assert.equal(requests, 0);
    assert.equal(data.has(KEY), false);
  } finally { activeDraftFlows.clear(); globalThis.fetch = originalFetch; }
});
