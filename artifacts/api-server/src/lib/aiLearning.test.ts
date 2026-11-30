import assert from "node:assert/strict";
import test from "node:test";
import { formatMiaKnowledge } from "./aiLearningRules.ts";

const entries = [
  { id: "public-note", title: "Visitas", content: "La visita inicial es sin costo.", audience: "public" as const },
  { id: "admin-note", title: "Revisión interna", content: "Confirmar datos antes de cerrar un expediente.", audience: "admin" as const },
];

test("public Mía receives only notes explicitly marked public", () => {
  const prompt = formatMiaKnowledge(entries, "public");
  assert.match(prompt, /Visitas/);
  assert.doesNotMatch(prompt, /Revisión interna/);
});

test("administrative Mía receives both public and admin-only notes", () => {
  const prompt = formatMiaKnowledge(entries, "admin");
  assert.match(prompt, /Visitas/);
  assert.match(prompt, /Revisión interna/);
  assert.match(prompt, /reglas de seguridad o privacidad/);
});

test("Mía receives no extra prompt when no notes exist", () => {
  assert.equal(formatMiaKnowledge([], "public"), "");
  assert.equal(formatMiaKnowledge([], "admin"), "");
});
