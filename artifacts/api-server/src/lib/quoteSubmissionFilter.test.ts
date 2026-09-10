import assert from "node:assert/strict";
import test from "node:test";
import { classifyQuoteSubmission } from "./quoteSubmissionFilter.ts";

test("filters English vendor service pitches", () => {
  const result = classifyQuoteSubmission({
    customerName: "Digital Growth Team",
    customerEmail: "hello@agency.example",
    projectType: "Gate",
    notes: "We offer SEO and website design services to help you rank higher on Google.",
  });

  assert.deepEqual(result, {
    isVendorSolicitation: true,
    reason: "service-pitch",
  });
});

test("filters the SEO pitch pattern copied from a submitted quote", () => {
  const result = classifyQuoteSubmission({
    customerName: "Tanishk Shekhar",
    customerEmail: "tanishk@example.com",
    projectType: "Gate",
    notes: [
      "I am a marketing manager at a reputable online marketing company.",
      "We can fairly quickly promote your website to the top of the search rankings.",
      "We can place your website at the top of the Natural Listings on Google, Yahoo, and MSN.",
      "Our Search Engine Optimization team delivers more top rankings than anyone else.",
      "Please get in touch with me so we can schedule a call.",
    ].join("\n"),
  });

  assert.deepEqual(result, {
    isVendorSolicitation: true,
    reason: "service-pitch",
  });
});

test("filters Spanish vendor service pitches", () => {
  const result = classifyQuoteSubmission({
    customerName: "Agencia Digital",
    customerEmail: "ventas@agency.example",
    projectType: "Gate",
    notes: "Ofrecemos servicios de marketing digital y diseño web para su empresa.",
  });

  assert.deepEqual(result, {
    isVendorSolicitation: true,
    reason: "service-pitch",
  });
});

test("filters unsolicited construction estimating pitch copied from a submitted quote", () => {
  const result = classifyQuoteSubmission({
    customerName: "Ron Roberts",
    customerEmail: "roberts@allstar-estimation.com",
    city: "Kalispell, 59901",
    projectType: "Gate",
    style: "Modern Minimalist",
    material: "Aluminum",
    notes: [
      "Hello! We offers precise estimates for construction, renovations, additions, and restorations.",
      "We provide labor and material cost breakdowns, material qty, labor hours, equipment, taxes, and allowances.",
      "Our team ensures accurate estimates to streamline your project planning.",
      "Get in touch for a free quote or to review our previous work.",
    ].join("\n"),
  });

  assert.deepEqual(result, {
    isVendorSolicitation: true,
    reason: "service-pitch",
  });
});

test("keeps genuine ironwork requests even when service is mentioned", () => {
  const result = classifyQuoteSubmission({
    customerName: "Maria Rodriguez",
    customerEmail: "maria@example.com",
    projectType: "Gate",
    notes: "I need a quote for installation service on a driveway iron gate.",
  });

  assert.equal(result.isVendorSolicitation, false);
});

test("keeps a customer asking for a detailed gate estimate", () => {
  const result = classifyQuoteSubmission({
    customerName: "Robert",
    customerEmail: "robert@example.com",
    projectType: "Gate",
    notes: "Can you provide an estimate with labor and material costs for a new aluminum driveway gate at my house?",
  });

  assert.equal(result.isVendorSolicitation, false);
});

test("does not filter a normal project request", () => {
  const result = classifyQuoteSubmission({
    customerName: "Carlos",
    customerEmail: "carlos@example.com",
    projectType: "Railing",
    notes: "Necesito una cotización para una baranda de escalera en mi casa.",
  });

  assert.equal(result.isVendorSolicitation, false);
});