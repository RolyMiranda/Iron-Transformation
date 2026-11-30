import assert from "node:assert/strict";
import test from "node:test";
import { buildSafeProductionRow, isCompletedInstallation } from "./googleSheetsSyncRules.ts";

test("completed installation export requires both status and final date", () => {
  const finalDate = new Date("2026-09-23T00:00:00.000Z");
  assert.equal(isCompletedInstallation({ status: "complete", finalDate }), true);
  assert.equal(isCompletedInstallation({ status: "complete", finalDate: null }), false);
  assert.equal(isCompletedInstallation({ status: "production", finalDate }), false);
});

test("Google Sheets production row never contains client identity", () => {
  const row = buildSafeProductionRow({
    nom: "Gate",
    receivedDate: new Date("2026-09-01T00:00:00.000Z"),
    workOrder: "WO-123",
    finalDate: new Date("2026-09-23T00:00:00.000Z"),
    planNumber: "P-1",
    itemName: "Drive gate",
    welder: "Workshop",
    price: 1200,
    quantity: 1,
    total: 1200,
    process: "ENTREGADO",
    extraData: { "Columna 1": "A", "Columna 2": "B" },
    singleLine: true,
    dossierPrice: 1200,
    dossierQuantity: 1,
    dossierTotal: 1200,
  });

  assert.equal(row.length, 14);
  assert.equal(row[3], "WO-123");
  assert.equal(row[5], "");
  assert.equal(row.some((value) => String(value).includes("Customer")), false);
});