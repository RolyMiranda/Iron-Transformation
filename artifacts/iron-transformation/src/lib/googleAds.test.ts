import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  GOOGLE_ADS_ID,
  GOOGLE_ADS_LEAD_LABEL,
  GOOGLE_ADS_PHONE_CLICK_LABEL,
  hashAdsContact,
  normalizeAdsPhone,
  sendAdsLeadConversion,
  sendAdsPhoneClickConversion,
} from "./googleAds.ts";

const destination = `${GOOGLE_ADS_ID}/${GOOGLE_ADS_LEAD_LABEL}`;
const sha = (value: string) => createHash("sha256").update(value).digest("hex");

test("enhanced conversions normalize and hash contacts without returning raw PII", async () => {
  assert.deepEqual(await hashAdsContact({ email: " Test.Person@Gmail.com ", phone: "(813) 555-0100" }), {
    sha256_email_address: sha("testperson@gmail.com"),
    sha256_phone_number: sha("+18135550100"),
  });
  assert.deepEqual(await hashAdsContact({ email: "bad@", phone: "123" }), {});
  assert.equal(normalizeAdsPhone("+34 612 345 678"), "+34612345678");
});

test("consent denied sends nothing", async () => {
  const calls: unknown[][] = [];
  await sendAdsLeadConversion((...args) => calls.push(args), () => false, destination, { email: "test@example.com" });
  assert.deepEqual(calls, []);
});

test("consent withdrawn while hashing sends nothing", async () => {
  const calls: unknown[][] = [];
  let checks = 0;
  await sendAdsLeadConversion((...args) => calls.push(args), () => ++checks === 1, destination, { email: "test@example.com" });
  assert.deepEqual(calls, []);
});

test("phone-link conversion uses its own Google Ads label and requires consent", () => {
  const calls: unknown[][] = [];
  const gtag = (...args: unknown[]) => { calls.push(args); };

  sendAdsPhoneClickConversion(gtag, () => false);
  assert.deepEqual(calls, []);

  sendAdsPhoneClickConversion(gtag, () => true);
  assert.deepEqual(calls, [[
    "event",
    "conversion",
    {
      send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_PHONE_CLICK_LABEL}`,
      value: 1,
      currency: "USD",
    },
  ]]);
});

test("one exact lead conversion per quote with hashed contact scoped and cleared", async () => {
  const calls: unknown[][] = [];
  const gtag = (...args: unknown[]) => { calls.push(args); };
  const contact = { email: "test@example.com", transactionId: "fixture-lead-1" };
  await sendAdsLeadConversion(gtag, () => true, destination, contact);
  await sendAdsLeadConversion(gtag, () => true, destination, contact);
  assert.deepEqual(calls, [
    ["set", "user_data", { sha256_email_address: sha("test@example.com") }],
    ["event", "conversion", {
      send_to: "AW-649651735/S02CCNKIu7kcEJfM47UC",
      value: 1, currency: "USD", transaction_id: "fixture-lead-1",
    }],
    ["set", "user_data", null],
  ]);
  assert.ok(!JSON.stringify(calls).includes("test@example.com"));
});
