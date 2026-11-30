import test from "node:test";
import assert from "node:assert/strict";
import { hasAcceptedAnalyticsConsent } from "./analyticsConsent.ts";

test("requires the current analytics consent cookie to be accepted", () => {
  assert.equal(hasAcceptedAnalyticsConsent(undefined), false);
  assert.equal(hasAcceptedAnalyticsConsent(""), false);
  assert.equal(hasAcceptedAnalyticsConsent("it_cookie_consent_v2=rejected"), false);
  assert.equal(hasAcceptedAnalyticsConsent("it_cookie_consent=accepted"), false);
  assert.equal(hasAcceptedAnalyticsConsent("it_cookie_consent_v2=accepted"), true);
  assert.equal(
    hasAcceptedAnalyticsConsent("session=abc; it_cookie_consent_v2=accepted; theme=light"),
    true,
  );
  assert.equal(hasAcceptedAnalyticsConsent("it_cookie_consent_v2=%61ccepted"), true);
  assert.equal(
    hasAcceptedAnalyticsConsent("it_cookie_consent_v2=accepted; it_cookie_consent_v2=rejected"),
    false,
  );
});