import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { z } from "zod";

export const QUOTE_COLOR_PALETTE_KEY = "quote_color_palette";

export const QuoteColorOptionSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/i),
  nameEn: z.string().trim().min(1).max(80),
  nameEs: z.string().trim().min(1).max(80),
  hex: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
  isActive: z.boolean(),
});

export const QuoteColorPaletteSchema = z.array(QuoteColorOptionSchema).min(1).max(24)
  .superRefine((colors, context) => {
    const ids = new Set<string>();
    colors.forEach((color, index) => {
      const normalizedId = color.id.toLowerCase();
      if (ids.has(normalizedId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "id"],
          message: "Color option IDs must be unique.",
        });
      }
      ids.add(normalizedId);
    });
    if (!colors.some((color) => color.isActive)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one color option must be active.",
      });
    }
  });

export type QuoteColorOption = z.infer<typeof QuoteColorOptionSchema>;

export const DEFAULT_QUOTE_COLOR_PALETTE: QuoteColorOption[] = [
  { id: "black", nameEn: "Black", nameEs: "Negro", hex: "#2b2a28", isActive: true },
  { id: "bronze", nameEn: "Bronze", nameEs: "Bronce", hex: "#6b4b2a", isActive: true },
  { id: "raw", nameEn: "Raw", nameEs: "Natural", hex: "#8a867e", isActive: true },
  { id: "custom", nameEn: "Custom", nameEs: "Personalizado", hex: null, isActive: true },
];

export async function getQuoteColorPalette(includeInactive = false): Promise<QuoteColorOption[]> {
  const [setting] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, QUOTE_COLOR_PALETTE_KEY))
    .limit(1);

  if (!setting?.value) {
    return includeInactive
      ? DEFAULT_QUOTE_COLOR_PALETTE
      : DEFAULT_QUOTE_COLOR_PALETTE.filter((color) => color.isActive);
  }

  let value: unknown;
  try {
    value = JSON.parse(setting.value);
  } catch {
    throw new Error("Saved quote color palette is not valid JSON.");
  }
  const parsed = QuoteColorPaletteSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Saved quote color palette is invalid: ${parsed.error.message}`);
  }
  return includeInactive ? parsed.data : parsed.data.filter((color) => color.isActive);
}

export async function saveQuoteColorPalette(colors: unknown): Promise<QuoteColorOption[]> {
  const parsed = QuoteColorPaletteSchema.safeParse(colors);
  if (!parsed.success) throw new Error(parsed.error.message);

  const value = JSON.stringify(parsed.data);
  await db.insert(systemSettingsTable).values({
    key: QUOTE_COLOR_PALETTE_KEY,
    value,
    label: "Quote color palette",
    category: "quotes",
    isSecret: false,
  }).onConflictDoUpdate({
    target: systemSettingsTable.key,
    set: { value, updatedAt: new Date() },
  });
  return parsed.data;
}