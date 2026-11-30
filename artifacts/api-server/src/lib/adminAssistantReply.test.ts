import assert from "node:assert/strict";
import test from "node:test";
import { extractAssistantReply, limitAssistantReply } from "./adminAssistantReply.ts";

test("extracts a normal JSON reply and decodes escaped line breaks", () => {
  assert.equal(
    extractAssistantReply('{"reply":"Hola.\\nHay 2 cotizaciones abiertas.","suggestedPath":null}'),
    "Hola.\nHay 2 cotizaciones abiertas.",
  );
});

test("recovers a reply when the model response has invalid trailing JSON", () => {
  assert.equal(
    extractAssistantReply('{"reply":"Hay una llamada para revisar.","suggestedPath":'),
    "Hay una llamada para revisar.",
  );
});

test("does not surface malformed JSON when no reply can be recovered", () => {
  assert.equal(extractAssistantReply('{"message":"raw provider output"}'), null);
});

test("limits long assistant output without cutting a complete sentence unnecessarily", () => {
  const reply = `${"Una respuesta clara. ".repeat(100)}`;
  const limited = limitAssistantReply(reply, 100);

  assert.ok(limited.length <= 100);
  assert.ok(limited.endsWith("."));
});
