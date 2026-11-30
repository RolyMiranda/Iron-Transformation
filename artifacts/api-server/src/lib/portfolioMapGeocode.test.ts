import { test } from "node:test";
import assert from "node:assert/strict";
import {
  didPortfolioMapGeocodeTargetChange,
  portfolioMapGeocodeAddress,
} from "./portfolioMapGeocode.ts";

test("map geocoding does not change for equivalent address formatting", () => {
  assert.equal(
    didPortfolioMapGeocodeTargetChange(
      { city: "Tampa", mapAddress: "  12 Main   St, Tampa " },
      { city: "Tampa", mapAddress: "12 main st, tampa" },
    ),
    false,
  );
});

test("public area edits change the geocode target when no private address exists", () => {
  assert.equal(
    didPortfolioMapGeocodeTargetChange(
      { city: "Tampa", mapNeighborhood: "Downtown" },
      { mapNeighborhood: "Westshore" },
    ),
    true,
  );
});

test("public label edits keep the exact installation point when private address is unchanged", () => {
  assert.equal(
    didPortfolioMapGeocodeTargetChange(
      { city: "Tampa", mapNeighborhood: "Downtown", mapAddress: "12 Main St, Tampa" },
      { mapNeighborhood: "Westshore" },
    ),
    false,
  );
});

test("clearing a private address switches geocoding to the public area", () => {
  const existing = {
    city: "Tampa",
    mapNeighborhood: "Downtown",
    mapAddress: "12 Main St, Tampa",
  };
  assert.equal(portfolioMapGeocodeAddress({ ...existing, mapAddress: null }), "Downtown, Tampa");
  assert.equal(
    didPortfolioMapGeocodeTargetChange(existing, { mapAddress: null }),
    true,
  );
});
