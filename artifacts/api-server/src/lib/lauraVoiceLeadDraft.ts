import type { LauraVoiceLeadDraft } from "@workspace/db";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

function firstString(records: JsonRecord[], keys: string[], maxLength: number): string | undefined {
  for (const record of records) {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value.trim().slice(0, maxLength);
    }
  }
  return undefined;
}

export function extractLauraVoiceLeadDraft(value: unknown): LauraVoiceLeadDraft | null {
  const root = asRecord(value);
  const records = [
    root,
    asRecord(root.lead),
    asRecord(root.customer),
    asRecord(root.project),
  ];
  const address = asRecord(root.address);

  const draft: LauraVoiceLeadDraft = {
    customerName: firstString(records, ["customerName", "customer_name", "callerName", "caller_name", "name"], 120),
    projectType: firstString(records, ["projectType", "project_type", "requestedService", "requested_service", "service"], 160),
    phone: firstString(records, ["customerPhone", "customer_phone", "phoneNumber", "phone_number", "phone"], 40),
    notes: firstString(records, ["projectDetails", "project_details", "whatTheyWant", "what_they_want", "requestDetails", "request_details", "notes", "request"], 4_500),
    siteAddress: firstString(records, ["siteAddress", "site_address", "streetAddress", "street_address", "address"], 300)
      ?? firstString([address], ["streetAddress", "street_address", "line1", "address"], 300),
    city: firstString(records, ["city", "siteCity", "site_city"], 120)
      ?? firstString([address], ["city"], 120),
    siteState: firstString(records, ["siteState", "site_state", "state"], 100)
      ?? firstString([address], ["state"], 100),
    zipCode: firstString(records, ["zipCode", "zip_code", "postalCode", "postal_code", "zip"], 20)
      ?? firstString([address], ["zipCode", "zip_code", "postalCode", "postal_code", "zip"], 20),
  };

  return Object.values(draft).some(Boolean) ? draft : null;
}