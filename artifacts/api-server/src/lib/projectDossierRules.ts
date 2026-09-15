import { z } from "zod";

export const projectDossierSourceSchema = z.enum(["phone", "manual"]);
export const projectDossierActionTypeSchema = z.enum(["call", "site_visit", "meeting", "estimate", "other"]);

export const manualProjectDossierInputSchema = z.object({
  source: projectDossierSourceSchema,
  customerName: z.string().trim().min(1).max(160),
  customerPhone: z.string().trim().min(7).max(40).regex(/^\+?[0-9().\-\s]+$/),
  customerEmail: z.string().trim().email().max(254).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  projectTitle: z.string().trim().max(240).nullable().optional(),
  projectDescription: z.string().trim().max(12000).nullable().optional(),
  actionType: projectDossierActionTypeSchema.default("call"),
  status: z.enum([
    "new",
    "contacting",
    "site_visit",
    "estimating",
    "approved",
    "production",
    "installation",
    "complete",
    "on_hold",
    "lost",
  ]).default("new"),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
  internalNotes: z.string().max(12000).nullable().optional(),
});

export type ManualProjectDossierInput = z.infer<typeof manualProjectDossierInputSchema>;

export function formatProjectNumber(sequenceValue: number | bigint): string {
  return `PRJ-${String(sequenceValue).padStart(6, "0")}`;
}

/**
 * Returns the next number after all existing human-readable project numbers.
 * This is intentionally pure so import/backup tooling and tests can use the
 * same format independently of the database sequence used by the API.
 */
export function nextProjectNumber(existingNumbers: readonly string[]): string {
  let highest = 0;
  for (const value of existingNumbers) {
    const match = /^PRJ-(\d+)$/i.exec(value.trim());
    if (!match) continue;
    const parsed = Number(match[1]);
    if (Number.isSafeInteger(parsed) && parsed > highest) highest = parsed;
  }
  return formatProjectNumber(highest + 1);
}

export function normalizeCustomerEmail(value: string | null | undefined): string | null {
  const normalized = value?.trim().toLowerCase();
  return normalized || null;
}

export function normalizeCustomerPhone(value: string | null | undefined): string | null {
  const normalized = value?.replace(/\D/g, "");
  return normalized || null;
}