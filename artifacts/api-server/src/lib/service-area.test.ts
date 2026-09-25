import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVE_SERVICE_CITY_SLUGS,
  SERVICE_AREA_ZIPS,
  isServiceAreaZipAllowed,
  normalizeServiceAreaZip,
} from "@workspace/service-area";

test("approved workbook and named-destination ZIPs are accepted", () => {
  for (const zip of [
    "33701", // Pinellas
    "34610", // Shared by the workbook's Pasco and Hernando entries
    "33801", // Lakeland
    "34236", // Sarasota city
    "32801", // Orlando
    "34747", // Kissimmee
    "32821", // Disney area
    "34787", // Winter Garden
    "33901", // Fort Myers
    "33993", // Cape Coral
    "34119", // Naples
  ]) {
    assert.equal(isServiceAreaZipAllowed(zip), true, `${zip} should be allowed`);
  }

  assert.equal(SERVICE_AREA_ZIPS.length, 231, "the normalized allowlist should contain 231 unique ZIPs");
  assert.equal(new Set(SERVICE_AREA_ZIPS).size, SERVICE_AREA_ZIPS.length);
});

test("unsupported destinations stay blocked, including ZIP+4 forms", () => {
  for (const zip of ["33880", "33880-1234", "33101", "32099", "32703", "not-a-zip"]) {
    assert.equal(isServiceAreaZipAllowed(zip), false, `${zip} should be outside coverage`);
  }
});

test("ZIP+4 input normalizes to its five-digit service-area ZIP", () => {
  assert.equal(normalizeServiceAreaZip(" 33701-1234 "), "33701");
  assert.equal(normalizeServiceAreaZip("1234"), null);
});

test("public city pages include named destinations but omit retired cities", () => {
  for (const slug of ["kissimmee", "disney-area", "winter-garden", "cape-coral"]) {
    assert.equal(ACTIVE_SERVICE_CITY_SLUGS.has(slug), true, `${slug} should have a public city page`);
  }

  for (const slug of ["jacksonville", "miami", "fort-lauderdale", "winter-haven"]) {
    assert.equal(ACTIVE_SERVICE_CITY_SLUGS.has(slug), false, `${slug} should not have a public city page`);
  }
});