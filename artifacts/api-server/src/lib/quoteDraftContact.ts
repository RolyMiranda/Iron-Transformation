import { sql } from "drizzle-orm";
import { quoteDraftsTable } from "@workspace/db";

// Match the operational contact validators before ordering/limiting results.
// Contactless progress remains recoverable but is not an actionable lead.
export function usableQuoteDraftContactSql() {
  const phone = sql`btrim(coalesce(${quoteDraftsTable.formData}->>'customerPhone', ''))`;
  const email = sql`btrim(coalesce(${quoteDraftsTable.formData}->>'customerEmail', ''))`;
  return sql`(
    (${phone} ~ '^\\+?[0-9().[:space:]-]+$'
      AND length(regexp_replace(${phone}, '[^0-9]', '', 'g')) BETWEEN 7 AND 15)
    OR
    (length(${email}) <= 254 AND ${email} ~ '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$')
  )`;
}
