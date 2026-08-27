import { z } from "zod";

export const imageUrlSchema = z.string().trim().refine(
  (value) => value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://"),
  "Image URL must be an absolute URL or a local path",
);

export const hrefSchema = z.preprocess(
  (value) => value === "" ? null : value,
  z.string().trim().refine(
    (value) => value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://"),
    "Link must be an absolute URL or a local path",
  ).nullable(),
);

export const marketingPostBodySchema = z.object({
  imageUrl: imageUrlSchema,
  altText: z.string().trim().min(1, "Alt text is required"),
  language: z.enum(["both", "en", "es"]).optional().default("both"),
  labelEn: z.string().trim().nullable().optional(),
  labelEs: z.string().trim().nullable().optional(),
  titleEn: z.string().trim().nullable().optional(),
  titleEs: z.string().trim().nullable().optional(),
  descriptionEn: z.string().trim().nullable().optional(),
  descriptionEs: z.string().trim().nullable().optional(),
  ctaEn: z.string().trim().nullable().optional(),
  ctaEs: z.string().trim().nullable().optional(),
  href: hrefSchema.optional(),
  sortOrder: z.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const marketingPostUpdateSchema = marketingPostBodySchema.partial();

export const marketingPostOrderSchema = z.array(z.object({
  id: z.number().int().positive(),
  sortOrder: z.number().int().nonnegative(),
}));

export function getMarketingPostId(rawId: string | string[]): number | null {
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}