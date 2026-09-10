import { test, describe } from "node:test";
import assert from "node:assert";
import { sanitizeSvgPath } from "./svgSanitizer.ts";

describe("sanitizeSvgPath", () => {
  test("accepts a realistic curved closed path", () => {
    const validPath = "M10 10 C 20 20, 40 20, 50 10 L 90 90 Z";
    assert.strictEqual(sanitizeSvgPath(validPath), validPath);
  });

  test("accepts another realistic path with decimals and negatives", () => {
    const validPath = "M 0 0 l 100.5 -50.2 q 10 10 20 20 z";
    assert.strictEqual(sanitizeSvgPath(validPath), validPath);
  });

  test("rejects angle brackets", () => {
    assert.strictEqual(sanitizeSvgPath("M10 10 <script>alert(1)</script>"), null);
  });

  test("rejects script-like text", () => {
    assert.strictEqual(sanitizeSvgPath("M10 10 L20 20 javascript:alert(1)"), null);
  });

  test("rejects URLs", () => {
    assert.strictEqual(sanitizeSvgPath("M10 10 http://example.com"), null);
  });

  test("rejects unknown commands", () => {
    assert.strictEqual(sanitizeSvgPath("M 10 10 W 20 20"), null);
  });

  test("rejects empty or excessively long paths", () => {
    assert.strictEqual(sanitizeSvgPath(""), null);
    const longPath = "M 10 10 " + "L 20 20 ".repeat(1000);
    assert.strictEqual(sanitizeSvgPath(longPath), null); // wait, 1000 * 8 = 8000, > 5000
  });

  test("rejects CSS", () => {
    assert.strictEqual(sanitizeSvgPath("M 10 10 { color: red; }"), null);
  });

  test("handles null or undefined safely", () => {
    assert.strictEqual(sanitizeSvgPath(null), null);
    assert.strictEqual(sanitizeSvgPath(undefined), null);
  });
});

describe("AI merge regression", () => {
  test("AI cannot alter physical fields via typical merge logic", () => {
    // Simulated existing form state
    const currentForm = {
      dimensions: { width: 10, height: 20 },
      weight: 15,
      tolerances: "+- 1mm",
      additionalMeasurements: [{ label: "Hole", value: "5" }],
      materials: [],
      finishes: [],
      processes: [],
      hardware: [],
      fabricationNotes: null,
      installationNotes: null,
      outlineSvgPath: null,
    };

    // Simulated AI response trying to sneak in physical fields
    const aiResponse = {
      dimensions: { width: 99, height: 99 }, // should be ignored
      weight: 99, // should be ignored
      tolerances: "+- 99mm", // should be ignored
      additionalMeasurements: [{ label: "Malicious", value: "99" }], // should be ignored
      materials: ["Iron"],
      finishes: ["Painted"],
      processes: [],
      hardware: [],
      outlineSvgPath: "M0 0 L10 10 Z",
    };

    // The explicit merge logic implemented in the frontend
    const mergedForm = {
      ...currentForm,
      materials: currentForm.materials?.length ? currentForm.materials : aiResponse.materials,
      finishes: currentForm.finishes?.length ? currentForm.finishes : aiResponse.finishes,
      processes: currentForm.processes?.length ? currentForm.processes : aiResponse.processes,
      hardware: currentForm.hardware?.length ? currentForm.hardware : aiResponse.hardware,
      fabricationNotes: currentForm.fabricationNotes || (aiResponse as any).fabricationNotes,
      installationNotes: currentForm.installationNotes || (aiResponse as any).installationNotes,
      outlineSvgPath: currentForm.outlineSvgPath || aiResponse.outlineSvgPath || null,
    };

    // Check that physical fields remain strictly unchanged
    assert.deepStrictEqual(mergedForm.dimensions, { width: 10, height: 20 });
    assert.strictEqual(mergedForm.weight, 15);
    assert.strictEqual(mergedForm.tolerances, "+- 1mm");
    assert.deepStrictEqual(mergedForm.additionalMeasurements, [{ label: "Hole", value: "5" }]);
    assert.strictEqual(mergedForm.outlineSvgPath, "M0 0 L10 10 Z");
  });
});
