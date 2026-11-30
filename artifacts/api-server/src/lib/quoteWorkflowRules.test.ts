import assert from "node:assert/strict";
import test from "node:test";
import {
  canAdvanceQuoteWorkflowWithIncomplete,
  calculateQuoteWorkflowBalance,
  calculateQuoteWorkflowTotal,
  getMissingQuoteWorkflowFields,
  getQuoteWorkflowChannel,
  isQuoteWorkflowOverdue,
  isStaleUncontactedQuoteLead,
  mapLegacyQuoteToWorkflowStage,
} from "./quoteWorkflowRules.ts";

test("allows explicitly advancing an incomplete new lead only if it has a contact method", () => {
  assert.equal(canAdvanceQuoteWorkflowWithIncomplete(0, ["Dirección del proyecto", "Tipo de cliente"]), true);
  assert.equal(canAdvanceQuoteWorkflowWithIncomplete(0, ["Teléfono o correo válido"]), false);
  assert.equal(canAdvanceQuoteWorkflowWithIncomplete(1, ["Fecha de contacto"]), false);
});

const baseQuote = {
  customerName: "Alex Rivera",
  customerPhone: "5551234567",
  customerEmail: null,
  siteAddress: "123 Main St",
  projectType: "Gate",
  customerType: "homeowner",
  notes: "Replace the driveway gate.",
  pageSource: "home",
  gclid: null,
  utmSource: null,
  utmMedium: null,
  status: "pending",
};

test("maps existing quote/order/dossier states to the nearest workflow stage", () => {
  assert.deepEqual(mapLegacyQuoteToWorkflowStage({
    quote: { ...baseQuote, followUpStatus: "visited" },
  }), { stage: 2, lost: false });

  assert.deepEqual(mapLegacyQuoteToWorkflowStage({
    quote: { ...baseQuote, followUpStatus: "needs_review" },
    dossierStatus: "production",
  }), { stage: 5, lost: false });

  assert.deepEqual(mapLegacyQuoteToWorkflowStage({
    quote: { ...baseQuote, status: "accepted", followUpStatus: "closed" },
    orderPaymentStatus: "pending",
    dossierStatus: "approved",
  }), { stage: 4, lost: false });

  assert.deepEqual(mapLegacyQuoteToWorkflowStage({
    quote: { ...baseQuote, status: "rejected", followUpStatus: "closed" },
  }), { stage: 3, lost: true });
});

test("identifies Google Ads and phone call channels without treating all attribution as paid search", () => {
  assert.equal(getQuoteWorkflowChannel({
    pageSource: "home",
    gclid: "click-id",
    utmSource: null,
    utmMedium: null,
    status: "pending",
  }), "google_ads");

  assert.equal(getQuoteWorkflowChannel({
    pageSource: "vapi-call",
    gclid: null,
    utmSource: null,
    utmMedium: null,
    status: "pending",
  }), "phone");

  assert.equal(getQuoteWorkflowChannel({
    pageSource: "home",
    gclid: null,
    utmSource: "facebook",
    utmMedium: "social",
    status: "pending",
  }), "social");
});

test("requires at least one reachable contact method on the new-lead step", () => {
  const missing = getMissingQuoteWorkflowFields({
    stage: 0,
    quote: { ...baseQuote, customerPhone: null, customerEmail: null },
    data: {},
    quoteNumber: null,
    invoiceNumber: null,
  });
  assert.deepEqual(missing, ["Teléfono o correo válido"]);

  const invalidContacts = getMissingQuoteWorkflowFields({
    stage: 0,
    quote: { ...baseQuote, customerPhone: "123", customerEmail: "no-es-correo" },
    data: {},
    quoteNumber: null,
    invoiceNumber: null,
  });
  assert.deepEqual(invalidContacts, ["Teléfono o correo válido"]);

  const emailIsEnough = getMissingQuoteWorkflowFields({
    stage: 0,
    quote: { ...baseQuote, customerPhone: null, customerEmail: "alex@example.com" },
    data: {},
    quoteNumber: null,
    invoiceNumber: null,
  });
  assert.deepEqual(emailIsEnough, []);
});

test("requires an address with enough detail before advancing from a new lead", () => {
  const missing = getMissingQuoteWorkflowFields({
    stage: 0,
    quote: { ...baseQuote, siteAddress: "1" },
    data: {},
    quoteNumber: null,
    invoiceNumber: null,
  });
  assert.deepEqual(missing, ["Dirección del proyecto"]);
});

test("uses explicit false answers as completed answers and calculates a deposit balance", () => {
  const stage4Data = {
    materialCost: 1200,
    fabricationCost: 800,
    finishCost: 0,
    installationCost: 500,
    otherCost: 0,
    depositAmount: 1000,
    approvalDate: "2026-11-20",
    contractSigned: false,
    paymentMethod: "check" as const,
  };
  assert.equal(calculateQuoteWorkflowTotal(stage4Data), 2500);
  assert.equal(calculateQuoteWorkflowBalance(stage4Data), 1500);

  const missing = getMissingQuoteWorkflowFields({
    stage: 4,
    quote: baseQuote,
    data: stage4Data,
    quoteNumber: "IT-2026-001",
    invoiceNumber: null,
  });
  assert.deepEqual(missing, []);
});

test("requires site measurements and a yes/no photo answer before leaving the visit step", () => {
  assert.deepEqual(getMissingQuoteWorkflowFields({
    stage: 2,
    quote: baseQuote,
    data: { siteVisitDate: "2026-11-20", sitePhotosTaken: false },
    quoteNumber: null,
    invoiceNumber: null,
  }), ["Medidas del sitio"]);
});

test("marks a step overdue only after its configured time limit", () => {
  const enteredAt = new Date("2026-11-01T12:00:00.000Z");
  assert.equal(isQuoteWorkflowOverdue(2, enteredAt, new Date("2026-11-04T11:59:00.000Z")), false);
  assert.equal(isQuoteWorkflowOverdue(2, enteredAt, new Date("2026-11-04T12:01:00.000Z")), true);
  assert.equal(isQuoteWorkflowOverdue(10, enteredAt, new Date("2026-11-20T12:00:00.000Z")), false);
});

test("only closes an uncontacted new lead after more than seven days", () => {
  const enteredAt = new Date("2026-11-01T12:00:00.000Z");
  assert.equal(isStaleUncontactedQuoteLead({
    stage: 0,
    hasContactDate: false,
    stageEnteredAt: enteredAt,
    now: new Date("2026-11-08T12:00:00.000Z"),
  }), false);
  assert.equal(isStaleUncontactedQuoteLead({
    stage: 0,
    hasContactDate: false,
    stageEnteredAt: enteredAt,
    now: new Date("2026-11-08T12:00:01.000Z"),
  }), true);
  assert.equal(isStaleUncontactedQuoteLead({
    stage: 1,
    hasContactDate: false,
    stageEnteredAt: enteredAt,
    now: new Date("2026-11-20T12:00:00.000Z"),
  }), false);
  assert.equal(isStaleUncontactedQuoteLead({
    stage: 0,
    hasContactDate: true,
    stageEnteredAt: enteredAt,
    now: new Date("2026-11-20T12:00:00.000Z"),
  }), false);
});
