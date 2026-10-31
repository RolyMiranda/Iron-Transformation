import assert from "node:assert/strict";
import test from "node:test";
import { runVisionProvidersInOrder } from "./visionAnalysis.ts";

test("image analysis tries the next configured provider after a provider error", async () => {
  const attempts: string[] = [];
  const result = await runVisionProvidersInOrder([
    {
      name: "provider one",
      generate: async () => {
        attempts.push("provider one");
        throw new Error("temporary quota");
      },
    },
    {
      name: "provider two",
      generate: async () => {
        attempts.push("provider two");
        return '{"ok":true}';
      },
    },
  ], (text) => text === '{"ok":true}');

  assert.equal(result, '{"ok":true}');
  assert.deepEqual(attempts, ["provider one", "provider two"]);
});

test("image analysis skips a provider that returns invalid structured output", async () => {
  const attempts: string[] = [];
  const result = await runVisionProvidersInOrder([
    { name: "provider one", generate: async () => { attempts.push("provider one"); return "not JSON"; } },
    { name: "provider two", generate: async () => { attempts.push("provider two"); return '{"valid":true}'; } },
  ], (text) => {
    try {
      return JSON.parse(text).valid === true;
    } catch {
      return false;
    }
  });

  assert.equal(result, '{"valid":true}');
  assert.deepEqual(attempts, ["provider one", "provider two"]);
});

test("image analysis stops at the first valid provider response", async () => {
  const attempts: string[] = [];
  await runVisionProvidersInOrder([
    { name: "provider one", generate: async () => { attempts.push("provider one"); return '{"valid":true}'; } },
    { name: "provider two", generate: async () => { attempts.push("provider two"); return '{"valid":true}'; } },
  ], (text) => JSON.parse(text).valid === true);

  assert.deepEqual(attempts, ["provider one"]);
});
