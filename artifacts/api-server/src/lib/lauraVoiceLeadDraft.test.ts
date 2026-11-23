import assert from "node:assert/strict";
import { test } from "node:test";
import {
  extractLauraVoiceLeadDraft,
  inferLauraVoiceLeadDraftFromText,
} from "./lauraVoiceLeadDraft.ts";

test("extracts only customer and project fields from structured Vapi data", () => {
  const draft = extractLauraVoiceLeadDraft({
    lead: {
      customer_name: "  Jordan Lee ",
      requested_service: "Custom steel gate",
      project_details: "Wants a privacy panel and a manual latch.",
      phone_number: "+17185550123",
    },
    address: {
      street_address: "12 Oak Street",
      city: "Queens",
      state: "NY",
      postal_code: "11373",
    },
  });

  assert.deepEqual(draft, {
    customerName: "Jordan Lee",
    projectType: "Custom steel gate",
    phone: "+17185550123",
    notes: "Wants a privacy panel and a manual latch.",
    siteAddress: "12 Oak Street",
    city: "Queens",
    siteState: "NY",
    zipCode: "11373",
  });
});

test("does not infer or coerce customer data from unrelated values", () => {
  assert.equal(extractLauraVoiceLeadDraft({
    customerName: 123,
    projectType: false,
    phone: null,
    address: { city: 456 },
  }), null);
});

test("bounds stored lead-draft strings to the schema limits", () => {
  const draft = extractLauraVoiceLeadDraft({
    customerName: "N".repeat(140),
    projectType: "P".repeat(200),
    projectDetails: "D".repeat(5_000),
    siteAddress: "A".repeat(400),
    city: "C".repeat(150),
    siteState: "S".repeat(120),
    zipCode: "Z".repeat(30),
  });

  assert.equal(draft?.customerName?.length, 120);
  assert.equal(draft?.projectType?.length, 160);
  assert.equal(draft?.notes?.length, 4_500);
  assert.equal(draft?.siteAddress?.length, 300);
  assert.equal(draft?.city?.length, 120);
  assert.equal(draft?.siteState?.length, 100);
  assert.equal(draft?.zipCode?.length, 20);
});

test("infers only explicit quote details from a Spanish call summary", () => {
  const inferred = inferLauraVoiceLeadDraftFromText(
    "El usuario, DecoDeco, llamó a Iron Transformation para solicitar un presupuesto para una barandilla, proporcionó medidas específicas en milímetros (143, 2856, 4294, 5473), indicando que la ubicación del trabajo es Orlando.",
  );

  assert.deepEqual(inferred, {
    customerName: "DecoDeco",
    projectType: "Barandilla",
    city: "Orlando",
  });
});

test("does not mistake a caller's question for their name", () => {
  assert.equal(
    inferLauraVoiceLeadDraftFromText("The caller asked: How I can get a quote for a gate.").customerName,
    undefined,
  );
  assert.equal(
    extractLauraVoiceLeadDraft({ customerName: "How I can" })?.customerName,
    undefined,
  );
  assert.equal(
    extractLauraVoiceLeadDraft({ customerName: "Mia. How can I" })?.customerName,
    undefined,
  );
  assert.equal(
    extractLauraVoiceLeadDraft({ customerName: "This is Mía. How can I help you?" })?.customerName,
    undefined,
  );
  assert.equal(
    extractLauraVoiceLeadDraft({ customerName: "Mia. Can I help" })?.customerName,
    undefined,
  );
  assert.equal(
    inferLauraVoiceLeadDraftFromText("This is Mia. Can I help you? The caller requested a gate quote.").customerName,
    undefined,
  );
  assert.equal(
    inferLauraVoiceLeadDraftFromText("The caller's name is Jordan Lee.").customerName,
    "Jordan Lee",
  );
  assert.equal(
    inferLauraVoiceLeadDraftFromText("My name is Ana Morales.").customerName,
    "Ana Morales",
  );
  assert.equal(
    inferLauraVoiceLeadDraftFromText("Norma Maritz Hernandez llamó a Iron Transformation y solicitó hablar en español.").customerName,
    "Norma Maritz Hernandez",
  );
});

test("extracts labeled address details without guessing absent values", () => {
  const inferred = inferLauraVoiceLeadDraftFromText(
    "The caller requested a quote for a steel gate at 12 Oak Street, city Orlando, state FL, ZIP code 32801.",
  );

  assert.equal(inferred.siteAddress, "12 Oak Street");
  assert.equal(inferred.city, "Orlando");
  assert.equal(inferred.siteState, "FL");
  assert.equal(inferred.zipCode, "32801");
  assert.equal(inferLauraVoiceLeadDraftFromText("The caller asked about a project.").customerName, undefined);
});