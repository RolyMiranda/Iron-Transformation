import assert from "node:assert/strict";
import test from "node:test";
import {
  getLeadRadarQueueDate,
  getLeadRadarSendBlockReason,
  isLeadRadarQueueCandidate,
  isRecentlyContacted,
  selectLeadRadarQueueCandidates,
} from "./leadRadarRules.ts";

const eligibleContact = {
  isActive: true,
  source: "public-b2b-prospect",
  consentStatus: "unknown",
  radarStatus: "pending",
  deliverabilityStatus: "unknown",
  lastContactedAt: null,
};

test("Lead Radar queue candidates require public B2B source and unknown consent", () => {
  assert.equal(isLeadRadarQueueCandidate(eligibleContact), true);
  assert.equal(isLeadRadarQueueCandidate({ ...eligibleContact, source: "website-form" }), false);
  assert.equal(isLeadRadarQueueCandidate({ ...eligibleContact, consentStatus: "subscribed" }), false);
  assert.equal(isLeadRadarQueueCandidate({ ...eligibleContact, radarStatus: "approved" }), false);
  assert.equal(isLeadRadarQueueCandidate({ ...eligibleContact, deliverabilityStatus: "bounced" }), false);
  assert.equal(isLeadRadarQueueCandidate({ ...eligibleContact, isActive: false }), false);
});

test("Lead Radar selection is deduplicated and never exceeds the daily limit", () => {
  const candidates = Array.from({ length: 12 }, (_, index) => ({
    ...eligibleContact,
    id: index + 1,
  }));
  candidates.splice(2, 0, { ...candidates[1] });

  const selected = selectLeadRadarQueueCandidates(candidates, new Set([1]), 25);

  assert.equal(selected.length, 10);
  assert.equal(new Set(selected.map((contact) => contact.id)).size, 10);
  assert.equal(selected.some((contact) => contact.id === 1), false);
});

test("Lead Radar queue dates use the configured Eastern calendar day", () => {
  assert.equal(
    getLeadRadarQueueDate(new Date("2026-08-31T03:30:00.000Z")),
    "2026-08-30",
  );
  assert.equal(
    getLeadRadarQueueDate(new Date("2026-08-31T04:30:00.000Z")),
    "2026-08-31",
  );
});

test("recently contacted prospects remain blocked for fourteen days", () => {
  const now = new Date("2026-08-31T16:00:00.000Z");
  assert.equal(isRecentlyContacted(new Date("2026-08-17T16:00:01.000Z"), now), true);
  assert.equal(isRecentlyContacted(new Date("2026-08-17T16:00:00.000Z"), now), false);
  assert.equal(isRecentlyContacted(null, now), false);
});

test("Lead Radar outreach requires approval and blocks unsafe states", () => {
  const now = new Date("2026-08-31T16:00:00.000Z");
  assert.equal(getLeadRadarSendBlockReason(eligibleContact, now), "El prospecto debe aprobarse antes de enviar.");
  assert.equal(
    getLeadRadarSendBlockReason({ ...eligibleContact, radarStatus: "approved" }, now),
    null,
  );
  assert.equal(
    getLeadRadarSendBlockReason({ ...eligibleContact, radarStatus: "approved", consentStatus: "unsubscribed" }, now),
    "El contacto se dio de baja.",
  );
  assert.equal(
    getLeadRadarSendBlockReason({ ...eligibleContact, radarStatus: "approved", deliverabilityStatus: "bounced" }, now),
    "El proveedor marcó este correo como rebotado.",
  );
  assert.equal(
    getLeadRadarSendBlockReason({ ...eligibleContact, radarStatus: "approved", lastContactedAt: new Date("2026-08-28T16:00:00.000Z") }, now),
    "Este contacto ya fue contactado en los últimos 14 días.",
  );
  assert.equal(
    getLeadRadarSendBlockReason({ ...eligibleContact, radarStatus: "do_not_contact" }, now),
    "El contacto está marcado como no contactar.",
  );
  assert.equal(
    getLeadRadarSendBlockReason({ ...eligibleContact, source: "website-form", radarStatus: "approved" }, now),
    "El contacto no pertenece a la cola de Lead Radar.",
  );
});