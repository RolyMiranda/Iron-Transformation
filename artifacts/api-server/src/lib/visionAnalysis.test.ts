import assert from "node:assert/strict";
import test from "node:test";
import { buildVisionJsonPrompt, runVisionProvidersInOrder } from "./visionAnalysis.ts";
import { showroomPortfolioAnalysisSchema } from "./showroomPortfolioAnalysisSchema.ts";

test("vision fallbacks receive the same explicit JSON structure as schema-capable providers", () => {
  const prompt = buildVisionJsonPrompt("Analyze this project.", showroomPortfolioAnalysisSchema);
  assert.ok(prompt.includes(JSON.stringify(showroomPortfolioAnalysisSchema)));
  assert.match(prompt, /pinAssignments/);
  assert.match(prompt, /titleEs/);
});

test("portfolio provider schema avoids dynamic pin enums and bounded nested arrays", () => {
  const schema = showroomPortfolioAnalysisSchema;
  assert.deepEqual(schema.properties.pinAssignments.items.properties.targetId, { type: "string" });
  assert.equal("maxItems" in schema.properties.pinAssignments, false);
  assert.equal(schema.properties.pinAssignments.items.properties.pinStyle.type, "string");
  assert.ok(schema.properties.pinAssignments.items.properties.pinStyle.enum.includes("unknown"));
});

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
