import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeQuoteMetadata, sanitizeQuotePagePath } from "./analyticsEventSanitizer.ts";

test("persists only allowlisted, anonymous quote funnel metadata", () => {
  const sanitized = sanitizeQuoteMetadata({
    flow: "quote",
    session_id: "00000000-0000-4000-8000-000000000001",
    quote_flow_id: "00000000-0000-4000-8000-000000000002",
    stage: "contact",
    step: 2,
    project_type: "Gate",
    flow_type: "home_quick",
    quick_form: true,
    appointment_booked: false,
    customer_name: "Private Person",
    customer_email: "private@example.test",
    customer_phone: "+15555550100",
    address: "123 Private Street",
    notes: "Private project details",
    photos: 3,
    upload_path: "private/customer/photo.jpg",
    raw_error: "private error text",
    page_source: "/quote?email=private@example.test",
  });

  assert.deepEqual(sanitized, {
    flow: "quote",
    session_id: "00000000-0000-4000-8000-000000000001",
    quote_flow_id: "00000000-0000-4000-8000-000000000002",
    stage: "contact",
    step: 2,
    project_type: "gate",
    flow_type: "home_quick",
    quick_form: true,
    appointment_booked: false,
  });
});

test("reduces quote page paths to safe source categories", () => {
  assert.equal(sanitizeQuotePagePath("/quote/private-customer?email=private@example.test"), "/quote");
  assert.equal(sanitizeQuotePagePath("/gates/private-design#contact"), "/services");
  assert.equal(sanitizeQuotePagePath("/private/customer/path"), "/other");
  assert.equal(sanitizeQuotePagePath(undefined), null);
});