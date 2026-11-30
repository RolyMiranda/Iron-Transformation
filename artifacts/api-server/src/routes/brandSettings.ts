import { eq } from "drizzle-orm";
import { db, seoSettingsTable } from "@workspace/db";
import { RequestUploadUrlBody, RequestUploadUrlResponse } from "@workspace/api-zod";
import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";

import { createLocalUpload, isLocalStorage } from "../lib/localStorage";
import { ObjectStorageService } from "../lib/objectStorage";
import { ADMIN_IMAGE_TYPES, validateUploadRequest } from "../lib/uploadValidation";
import { fullAdminAuth } from "../middleware/adminAuth";
import rateLimit from "express-rate-limit";
import { requestSocketIpKey } from "../lib/requestIp";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const brandUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
});

const DEFAULT_BRAND_SETTINGS = {
  siteName: "Iron Transformation",
  publicLogoUrl: "/logo.png",
  adminLogoUrl: "/logo.png",
  faviconUrl: "/favicon.svg",
  updatedAt: null,
};

const nullableAssetUrl = z.union([
  z.string().trim().max(2048).refine(
    (value) =>
      value.startsWith("/") ||
      value.startsWith("https://") ||
      value.startsWith("http://") ||
      value.startsWith("data:image/"),
    "Asset URL must be an app path or an image URL",
  ),
  z.null(),
]);

const patchBrandSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(120).optional(),
  publicLogoUrl: nullableAssetUrl.optional(),
  adminLogoUrl: nullableAssetUrl.optional(),
  faviconUrl: nullableAssetUrl.optional(),
}).strict();

function serializeBrandSettings(settings?: {
  siteName: string;
  publicLogoUrl: string | null;
  adminLogoUrl: string | null;
  faviconUrl: string | null;
  updatedAt: Date;
} | null) {
  return {
    siteName: settings?.siteName || DEFAULT_BRAND_SETTINGS.siteName,
    publicLogoUrl: settings?.publicLogoUrl || DEFAULT_BRAND_SETTINGS.publicLogoUrl,
    adminLogoUrl: settings?.adminLogoUrl || DEFAULT_BRAND_SETTINGS.adminLogoUrl,
    faviconUrl: settings?.faviconUrl || DEFAULT_BRAND_SETTINGS.faviconUrl,
    updatedAt: settings?.updatedAt?.toISOString() ?? null,
  };
}

router.get("/admin/brand-settings", fullAdminAuth, async (_req, res): Promise<void> => {
  const [settings] = await db.select({
    siteName: seoSettingsTable.siteName,
    publicLogoUrl: seoSettingsTable.publicLogoUrl,
    adminLogoUrl: seoSettingsTable.adminLogoUrl,
    faviconUrl: seoSettingsTable.faviconUrl,
    updatedAt: seoSettingsTable.updatedAt,
  }).from(seoSettingsTable).limit(1);

  res.json(serializeBrandSettings(settings));
});

router.patch("/admin/brand-settings", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = patchBrandSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid brand settings", issues: parsed.error.issues });
    return;
  }

  const [existing] = await db.select({ id: seoSettingsTable.id }).from(seoSettingsTable).limit(1);
  const [saved] = existing
    ? await db.update(seoSettingsTable)
      .set(parsed.data)
      .where(eq(seoSettingsTable.id, existing.id))
      .returning({
        siteName: seoSettingsTable.siteName,
        publicLogoUrl: seoSettingsTable.publicLogoUrl,
        adminLogoUrl: seoSettingsTable.adminLogoUrl,
        faviconUrl: seoSettingsTable.faviconUrl,
        updatedAt: seoSettingsTable.updatedAt,
      })
    : await db.insert(seoSettingsTable)
      .values(parsed.data)
      .returning({
        siteName: seoSettingsTable.siteName,
        publicLogoUrl: seoSettingsTable.publicLogoUrl,
        adminLogoUrl: seoSettingsTable.adminLogoUrl,
        faviconUrl: seoSettingsTable.faviconUrl,
        updatedAt: seoSettingsTable.updatedAt,
      });

  res.json(serializeBrandSettings(saved));
});

router.post(
  "/admin/brand-settings/upload-url",
  fullAdminAuth,
  brandUploadLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid required fields" });
      return;
    }

    const { name, size, contentType } = parsed.data;
    const checked = validateUploadRequest(name, size, contentType, ADMIN_IMAGE_TYPES, 10 * 1024 * 1024);
    if (!checked || !["image/png", "image/jpeg", "image/webp"].includes(checked.contentType)) {
      res.status(400).json({ error: "Only PNG, JPEG, or WebP images can be uploaded" });
      return;
    }

    try {
      if (isLocalStorage()) {
        const local = await createLocalUpload(name, checked.contentType, {
          namespace: "public/site",
          expectedSize: size,
          maxBytes: 10 * 1024 * 1024,
        });
        res.json(RequestUploadUrlResponse.parse({
          ...local,
          metadata: { name, size, contentType: checked.contentType },
        }));
        return;
      }

      const uploadURL = await objectStorageService.getObjectEntityUploadURL({
        namespace: "public/site",
        contentType: checked.contentType,
      });
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      res.json(RequestUploadUrlResponse.parse({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType: checked.contentType },
      }));
    } catch (error) {
      req.log.error({ err: error }, "Error generating brand asset upload URL");
      res.status(500).json({ error: "Failed to generate brand asset upload URL" });
    }
  },
);

export default router;