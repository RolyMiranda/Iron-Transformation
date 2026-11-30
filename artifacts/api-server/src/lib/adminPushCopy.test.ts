import assert from "node:assert/strict";
import test from "node:test";
import { getAdminPushCopy, getAdminPushTag } from "./adminPushCopy.ts";

test("admin push distinguishes new calls from new quotes without exposing customer data", () => {
  const call = getAdminPushCopy("voice_call_new");
  const phoneLead = getAdminPushCopy("voice_call_lead");
  const quote = getAdminPushCopy("quote_created");

  assert.notEqual(call.title, quote.title);
  assert.match(call.title, /Llamada/);
  assert.match(call.title, /Mía/);
  assert.match(call.body, /Llamadas/);
  assert.match(phoneLead.title, /Cotización por llamada/);
  assert.match(phoneLead.title, /Mía/);
  assert.match(phoneLead.body, /durante una llamada/);
  assert.match(quote.title, /Cotización recibida/);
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

test("an abandoned quote is clearly labeled as an unsubmitted attempt", () => {
  const copy = getAdminPushCopy("quote_abandoned");
  assert.match(copy.title, /Intento de cotización/);
  assert.match(copy.title, /sin enviar/);
  assert.match(copy.body, /no completó el envío/);
});

test("each new quote has its own push tag and a retry keeps the same tag", () => {
  assert.notEqual(getAdminPushTag("quote_created",101),getAdminPushTag("quote_created",102));
  assert.equal(getAdminPushTag("quote_created",101),getAdminPushTag("quote_created",101));
  assert.equal(getAdminPushTag("quote_created",101),"admin-quote_created-101");
});