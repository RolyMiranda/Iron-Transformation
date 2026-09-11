import { z } from "zod";

const mediaUrl = z.string().trim().refine(
  (value) => value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://"),
  "Media URL must be an absolute URL or a local path",
);

const nullableText = z.preprocess(
  (value) => value === "" ? null : value,
  z.string().trim().max(500).nullable().optional(),
);

export const homeReelBodySchema = z.object({
  videoUrl: mediaUrl,
  posterUrl: mediaUrl.nullable().optional(),
  titleEn: nullableText,
  titleEs: nullableText,
  descriptionEn: z.preprocess((value) => value === "" ? null : value, z.string().trim().max(1000).nullable().optional()),
  descriptionEs: z.preprocess((value) => value === "" ? null : value, z.string().trim().max(1000).nullable().optional()),
  category: z.string().trim().min(1).max(80).default("Workshop"),
  language: z.enum(["both", "en", "es"]).default("both"),
  sortOrder: z.number().int().nonnegative().default(0),
  isActive: z.boolean().default(true),
});

export const homeReelUpdateSchema = homeReelBodySchema.partial();
export const homeReelOrderSchema = z.array(z.object({
  id: z.number().int().positive(),
  sortOrder: z.number().int().nonnegative(),
}));

export function getHomeReelId(rawId: string | string[]): number | null {
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}