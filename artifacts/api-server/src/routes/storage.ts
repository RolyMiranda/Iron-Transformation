import { Readable } from 'stream';
import { createHash } from 'node:crypto';
import {
  ConfirmStorageUploadBody,
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
} from '@workspace/api-zod';
import { Router, type IRouter, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';

import {
  ObjectNotFoundError,
  ObjectStorageService,
} from '../lib/objectStorage';
import {
  createLocalUpload,
  isLocalStorage,
  receiveLocalUpload,
  serveLocalObject,
} from '../lib/localStorage';
import {
  PUBLIC_MEDIA_TYPES,
  inspectStoredObject,
  normalizeMimeType,
  normalizeStoredObjectPath,
  validateStoredUpload,
} from '../lib/uploadValidation';
import { createUploadGrant, verifyUploadGrant } from '../lib/uploadGrant';
import { isPrivateObjectPath, isPublicObjectPath } from '../lib/objectPathClassification';
import { requestSocketIpKey } from '../lib/requestIp';

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const QUOTE_MAX_BYTES = 20 * 1024 * 1024;

const quoteUploadIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many upload requests. Please try again later." },
});

const localUploadIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many upload requests. Please try again later." },
});

const confirmationTokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const token = typeof req.body?.uploadToken === "string" ? req.body.uploadToken : "";
    return token
      ? createHash("sha256").update(token).digest("hex")
      : requestSocketIpKey(req);
  },
  validate: { xForwardedForHeader: false },
  message: { error: "Too many confirmation attempts." },
});

function setObjectSafetyHeaders(
  res: Response,
  contentType: string,
  disposition: string,
): void {
  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Disposition", disposition);
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; sandbox; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  );
}

function isActiveContentType(contentType: string): boolean {
  const type = normalizeMimeType(contentType);
  return (
    type === "text/html" ||
    type === "application/xhtml+xml" ||
    type === "image/svg+xml" ||
    type === "text/xml" ||
    type === "application/xml" ||
    type === "application/javascript" ||
    type === "text/javascript"
  );
}

/**
 * POST /storage/uploads/request-url
 *
 * Request a presigned URL for file upload.
 * The client sends JSON metadata (name, size, contentType) — NOT the file.
 * Then uploads the file directly to the returned presigned URL.
 */
router.post(
  '/storage/uploads/request-url',
  quoteUploadIpLimiter,
  async (req: Request, res: Response) => {
    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing or invalid required fields' });
      return;
    }

    try {
      const { name, size, contentType } = parsed.data;
      const normalizedType = normalizeMimeType(contentType);
      if (
        !Number.isSafeInteger(size) ||
        size <= 0 ||
        size > QUOTE_MAX_BYTES ||
        ![
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
          "image/heic",
          "image/heif",
          "application/pdf",
        ].includes(normalizedType)
      ) {
        res.status(400).json({ error: 'Upload must be an image or PDF up to 20 MB' });
        return;
      }

      let uploadURL: string;
      let objectPath: string;
      if (isLocalStorage()) {
        const local = await createLocalUpload(name, normalizedType, {
          namespace: "private/quote",
          expectedSize: size,
          maxBytes: QUOTE_MAX_BYTES,
        });
        uploadURL = local.uploadURL;
        objectPath = local.objectPath;
      } else {
        uploadURL = await objectStorageService.getObjectEntityUploadURL({
          namespace: "private/quote",
          contentType: normalizedType,
        });
        objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      }
      const uploadToken = createUploadGrant({
        objectPath,
        contentType: normalizedType,
        size,
        purpose: "quote",
      });

      res.json(
        {
          ...RequestUploadUrlResponse.parse({
          uploadURL,
          objectPath,
            metadata: { name, size, contentType: normalizedType },
          }),
          uploadToken,
        },
      );
    } catch (error) {
      req.log.error({ err: error }, 'Error generating upload URL');
      res.status(500).json({ error: 'Failed to generate upload URL' });
    }
  },
);

router.post(
  '/storage/uploads/confirm',
  quoteUploadIpLimiter,
  confirmationTokenLimiter,
  async (req: Request, res: Response) => {
    const parsed = ConfirmStorageUploadBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid upload confirmation" });
      return;
    }
    const grant = verifyUploadGrant(parsed.data.uploadToken, "quote");
    if (!grant || grant.objectPath !== parsed.data.objectPath) {
      res.status(403).json({ error: "Upload authorization is invalid or expired" });
      return;
    }

    try {
      const inspection = await inspectStoredObject(grant.objectPath, objectStorageService);
      const valid = validateStoredUpload(inspection, {
        expectedSize: grant.size,
        expectedMimeType: grant.contentType,
        allowedTypes: [
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
          "image/heic",
          "image/heif",
          "application/pdf",
        ],
        maxBytes: QUOTE_MAX_BYTES,
      });
      if (!valid) {
        res.status(400).json({ error: "Uploaded file does not match the authorized type and size" });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(400).json({ error: "Uploaded file could not be found" });
        return;
      }
      req.log.error({ err: error }, "Failed to verify quote upload");
      res.status(500).json({ error: "Failed to verify upload" });
    }
  },
);

// Local Docker storage uses a same-origin PUT instead of a Replit signed URL.
router.put(
  '/storage/local-upload/:objectId',
  localUploadIpLimiter,
  async (req: Request, res: Response) => {
    if (!isLocalStorage()) {
      res.status(404).json({ error: 'Local storage is not enabled' });
      return;
    }
    try {
      await receiveLocalUpload(req, res);
    } catch (error) {
      req.log.error({ err: error }, 'Error receiving local upload');
      if (!res.headersSent) res.status(500).json({ error: 'Failed to save upload' });
    }
  },
);

/**
 * GET /storage/public-objects/*
 *
 * Serve public assets from PUBLIC_OBJECT_SEARCH_PATHS.
 * Unconditionally public — no authentication or ACL checks.
 */
router.get(
  '/storage/public-objects/*filePath',
  async (req: Request, res: Response) => {
    try {
      const raw = req.params.filePath;
      const filePath = Array.isArray(raw) ? raw.join('/') : raw;
      const classifiedPath = normalizeStoredObjectPath(
        filePath.startsWith("/objects/") ? filePath : `/objects/${filePath}`,
      );
      if (
        !classifiedPath ||
        classifiedPath.startsWith("/objects/private/") ||
        (await isPrivateObjectPath(classifiedPath))
      ) {
        res.status(404).json({ error: "File not found" });
        return;
      }
      const file = await objectStorageService.searchPublicObject(filePath);
      if (!file) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      const response = await objectStorageService.downloadObject(file);

      res.status(response.status);
      response.headers.forEach((value, key) => {
        if (!["content-disposition", "content-security-policy"].includes(key.toLowerCase())) {
          res.setHeader(key, value);
        }
      });
      const contentType = response.headers.get("content-type") || "application/octet-stream";
      if (isActiveContentType(contentType)) {
        setObjectSafetyHeaders(res, contentType, "attachment");
      } else {
        res.setHeader("X-Content-Type-Options", "nosniff");
      }
      res.setHeader("Cache-Control", "public, max-age=3600");

      if (response.body) {
        const nodeStream = Readable.fromWeb(
          response.body as ReadableStream<Uint8Array>,
        );
        nodeStream.pipe(res);
      } else {
        res.end();
      }
    } catch (error) {
      req.log.error({ err: error }, 'Error serving public object');
      res.status(500).json({ error: 'Failed to serve public object' });
    }
  },
);

/**
 * GET /storage/objects/*
 *
 * Only explicitly public media may use this path. Private objects are served
 * through authenticated, record-scoped download routes.
 */
router.get('/storage/objects/*path', async (req: Request, res: Response) => {
  try {
    const raw = req.params.path;
    const wildcardPath = Array.isArray(raw) ? raw.join('/') : raw;
    const objectPath = `/objects/${wildcardPath}`;
    if (await isPrivateObjectPath(objectPath) || !(await isPublicObjectPath(objectPath))) {
      res.status(404).json({ error: 'Object not found' });
      return;
    }

    const inspection = await inspectStoredObject(objectPath, objectStorageService);
    const valid = validateStoredUpload(inspection, {
      allowedTypes: PUBLIC_MEDIA_TYPES,
      maxBytes: 100 * 1024 * 1024,
    });
    if (!valid || !inspection.detectedMimeType) {
      res.status(404).json({ error: 'Object not found' });
      return;
    }

    setObjectSafetyHeaders(
      res,
      inspection.detectedMimeType,
      inspection.detectedMimeType.startsWith("image/") ||
        inspection.detectedMimeType.startsWith("video/")
        ? "inline"
        : "attachment",
    );
    res.setHeader("Cache-Control", "public, max-age=300");
    if (isLocalStorage()) {
      await serveLocalObject(req, res);
      return;
    }

    const objectFile =
      await objectStorageService.getObjectEntityFile(objectPath);

    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (
        !["content-type", "content-disposition", "content-security-policy", "cache-control"].includes(
          key.toLowerCase(),
        )
      ) {
        res.setHeader(key, value);
      }
    });

    if (response.body) {
      const nodeStream = Readable.fromWeb(
        response.body as ReadableStream<Uint8Array>,
      );
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      req.log.warn({ err: error }, 'Object not found');
      res.status(404).json({ error: 'Object not found' });
      return;
    }
    req.log.error({ err: error }, 'Error serving object');
    res.status(500).json({ error: 'Failed to serve object' });
  }
});

export default router;
