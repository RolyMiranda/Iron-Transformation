import { RequestUploadUrlBody, RequestUploadUrlResponse } from "@workspace/api-zod";
import { Router, type IRouter, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { adminAuth } from "../middleware/adminAuth";
import { ObjectStorageService } from "../lib/objectStorage";
import { createLocalUpload, isLocalStorage } from "../lib/localStorage";
import {
  ADMIN_IMAGE_TYPES,
  ADMIN_VIDEO_TYPES,
  inspectStoredObject,
  validateStoredUpload,
  validateUploadRequest,
} from "../lib/uploadValidation";
import { createUploadGrant, verifyUploadGrant } from "../lib/uploadGrant";
import { ConfirmAdminStorageUploadBody } from "@workspace/api-zod";
import { createHash } from "node:crypto";
import { requestSocketIpKey } from "../lib/requestIp";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const IMAGE_MAX_BYTES = 12 * 1024 * 1024;
const VIDEO_MAX_BYTES = 100 * 1024 * 1024;

const adminUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many media uploads. Please try again later." },
});

const adminUploadTokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const token = typeof req.body?.uploadToken === "string" ? req.body.uploadToken : "";
    return token ? createHash("sha256").update(token).digest("hex") : requestSocketIpKey(req);
  },
  validate: { xForwardedForHeader: false },
  message: { error: "Too many upload confirmation attempts." },
});

router.post(
  "/admin/storage/uploads/request-url",
  adminAuth,
  adminUploadLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid required fields" });
      return;
    }

    const { name, size, contentType } = parsed.data;
    const imageRequest = validateUploadRequest(name, size, contentType, ADMIN_IMAGE_TYPES, IMAGE_MAX_BYTES);
    const videoRequest = validateUploadRequest(name, size, contentType, ADMIN_VIDEO_TYPES, VIDEO_MAX_BYTES);
    const checked = imageRequest ?? videoRequest;
    if (!checked) {
      res.status(400).json({ error: "Only image or video files can be uploaded" });
      return;
    }
    const isImage = ADMIN_IMAGE_TYPES.includes(checked.contentType as typeof ADMIN_IMAGE_TYPES[number]);
    const maxBytes = isImage ? IMAGE_MAX_BYTES : VIDEO_MAX_BYTES;
    if (isImage && size > IMAGE_MAX_BYTES) {
      res.status(400).json({ error: "Product images must be smaller than 12 MB" });
      return;
    }
    if (!isImage && size > VIDEO_MAX_BYTES) {
      res.status(400).json({ error: "Reel videos must be smaller than 100 MB" });
      return;
    }

    try {
      let uploadURL: string;
      let objectPath: string;
      if (isLocalStorage()) {
        const local = await createLocalUpload(name, checked.contentType, {
          namespace: "public/site",
          expectedSize: size,
          maxBytes,
        });
        uploadURL = local.uploadURL;
        objectPath = local.objectPath;
      } else {
        uploadURL = await objectStorageService.getObjectEntityUploadURL({
          namespace: "public/site",
          contentType: checked.contentType,
        });
        objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      }
      const uploadToken = createUploadGrant({
        objectPath,
        contentType: checked.contentType,
        size,
        purpose: "public-site",
      });
      res.json(
        {
          ...RequestUploadUrlResponse.parse({
          uploadURL,
          objectPath,
            metadata: { name, size, contentType: checked.contentType },
          }),
          uploadToken,
        },
      );
    } catch (error) {
      req.log.error({ err: error }, "Error generating admin product image upload URL");
      res.status(500).json({ error: "Failed to generate product image upload URL" });
    }
  },
);

router.post(
  "/admin/storage/uploads/confirm",
  adminAuth,
  adminUploadLimiter,
  adminUploadTokenLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = ConfirmAdminStorageUploadBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid upload confirmation" });
      return;
    }
    const grant = verifyUploadGrant(parsed.data.uploadToken, "public-site");
    if (!grant || grant.objectPath !== parsed.data.objectPath) {
      res.status(403).json({ error: "Upload authorization is invalid or expired" });
      return;
    }

    try {
      const inspection = await inspectStoredObject(grant.objectPath, objectStorageService);
      const isImage = ADMIN_IMAGE_TYPES.includes(grant.contentType as typeof ADMIN_IMAGE_TYPES[number]);
      const valid = validateStoredUpload(inspection, {
        expectedSize: grant.size,
        expectedMimeType: grant.contentType,
        allowedTypes: isImage ? ADMIN_IMAGE_TYPES : ADMIN_VIDEO_TYPES,
        maxBytes: isImage ? IMAGE_MAX_BYTES : VIDEO_MAX_BYTES,
      });
      if (!valid) {
        res.status(400).json({ error: "Uploaded file does not match the authorized type and size" });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      req.log.error({ err: error }, "Failed to verify admin media upload");
      res.status(400).json({ error: "Uploaded file could not be verified" });
    }
  },
);

export default router;