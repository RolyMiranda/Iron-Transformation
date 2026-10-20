import assert from "node:assert/strict";
import test from "node:test";
import { getAdminPushCopy } from "./adminPushCopy.ts";

test("admin push distinguishes new calls from new quotes without exposing customer data", () => {
  const call = getAdminPushCopy("voice_call_new");
  const phoneLead = getAdminPushCopy("voice_call_lead");
  const quote = getAdminPushCopy("quote_created");

  assert.notEqual(call.title, quote.title);
  assert.match(call.title, /Llamada/);
  assert.match(call.body, /Llamadas/);
  assert.match(phoneLead.title, /Lead de llamada/);
  assert.match(phoneLead.body, /seguimiento tras una llamada/);
  assert.match(quote.title, /Cotización/);
  assert.match(quote.body, /Cotizaciones/);
  assert.doesNotMatch(`${call.title} ${call.body} ${phoneLead.title} ${phoneLead.body} ${quote.title} ${quote.body}`, /(?:email|phone|teléfono|@)/i);
});

test("non-call and non-quote push events keep the generic fallback", () => {
  assert.deepEqual(getAdminPushCopy("email_sent"), {
    title: "Nueva actividad en Iron Transformation",
    body: "Hay una actualización pendiente en el panel administrativo.",
  });
});

test("other quote events remain visibly identified as quotes", () => {
  const copy = getAdminPushCopy("quote_follow_up");

  assert.match(copy.title, /cotización/i);
  assert.match(copy.body, /Cotizaciones/);
});