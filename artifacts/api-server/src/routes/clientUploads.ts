import crypto from "crypto";
import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { and, eq, desc, asc, count, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { clientUploadLinks, clientUploadedFiles } from "@workspace/db";
import { ObjectStorageService } from "../lib/objectStorage";
import { isLocalStorage, createLocalUpload, getLocalObjectMetadata, serveLocalObject } from "../lib/localStorage";
import { isFileAllowed, isUploadLinkActive } from "../lib/clientUploadsValidator";
import {
  CLIENT_UPLOAD_TYPES,
  inspectStoredObject,
  validateStoredUpload,
} from "../lib/uploadValidation";

import {
  CreateClientUploadLinkBody,
  RequestClientUploadUrlBody,
  ConfirmClientUploadBody,
} from "@workspace/api-zod";
import { adminAuth } from "../middleware/adminAuth";
import { requestSocketIpKey } from "../lib/requestIp";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const MAX_CLIENT_FILE_BYTES = 20 * 1024 * 1024;
const MAX_FILES_PER_LINK = 20;
const MAX_BYTES_PER_LINK = 100 * 1024 * 1024;

const publicUploadIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 80,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many upload requests. Please try again later." },
});

const publicUploadLinkLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => crypto.createHash("sha256").update(String(req.params.token ?? "")).digest("hex"),
  validate: { xForwardedForHeader: false },
  message: { error: "Too many upload requests for this link. Please try again later." },
});

/**
 * Generate a secure cryptographically random token
 */
function generateToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function safeDownloadName(filename: string): string {
  return filename.replace(/[\r\n"]/g, "_").slice(0, 180) || "archivo";
}

/**
 * Admin: List all client upload links
 */
router.get("/client-uploads", adminAuth, async (req: Request, res: Response) => {
  try {
    const links = await db.query.clientUploadLinks.findMany({
      orderBy: [desc(clientUploadLinks.createdAt)],
      with: {
        files: true,
      },
    });

    res.json(
      links.map((link) => ({
        id: link.id,
        token: link.token,
        label: link.label,
        notes: link.notes,
        expiresAt: link.expiresAt.toISOString(),
        isRevoked: link.isRevoked,
        createdAt: link.createdAt.toISOString(),
        fileCount: link.files.length,
      }))
    );
  } catch (error) {
    req.log.error({ err: error }, "Failed to list client upload links");
    res.status(500).json({ error: "Failed to fetch links" });
  }
});

/**
 * Admin: Create a new client upload link
 */
router.post("/client-uploads", adminAuth, async (req: Request, res: Response) => {
  const parsed = CreateClientUploadLinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { label, notes, expiresInDays } = parsed.data;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + (expiresInDays || 7));

  try {
    const [link] = await db
      .insert(clientUploadLinks)
      .values({
        token: generateToken(),
        label,
        notes,
        expiresAt,
      })
      .returning();

    res.status(201).json({
      id: link.id,
      token: link.token,
      label: link.label,
      notes: link.notes,
      expiresAt: link.expiresAt.toISOString(),
      isRevoked: link.isRevoked,
      createdAt: link.createdAt.toISOString(),
      fileCount: 0,
    });
  } catch (error) {
    req.log.error({ err: error }, "Failed to create client upload link");
    res.status(500).json({ error: "Failed to create link" });
  }
});

/**
 * Admin: Revoke a client upload link
 */
router.patch("/client-uploads/:id/revoke", adminAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid link ID" });
    return;
  }

  try {
    const [link] = await db
      .update(clientUploadLinks)
      .set({ isRevoked: true, updatedAt: new Date() })
      .where(eq(clientUploadLinks.id, id))
      .returning();

    if (!link) {
      res.status(404).json({ error: "Link not found" });
      return;
    }

    const files = await db
      .select()
      .from(clientUploadedFiles)
      .where(eq(clientUploadedFiles.linkId, id));

    res.json({
      id: link.id,
      token: link.token,
      label: link.label,
      notes: link.notes,
      expiresAt: link.expiresAt.toISOString(),
      isRevoked: link.isRevoked,
      createdAt: link.createdAt.toISOString(),
      fileCount: files.length,
    });
  } catch (error) {
    req.log.error({ err: error }, "Failed to revoke client upload link");
    res.status(500).json({ error: "Failed to revoke link" });
  }
});

/**
 * Admin: List files uploaded to a link
 */
router.get("/client-uploads/:id/files", adminAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid link ID" });
    return;
  }

  try {
    const link = await db.query.clientUploadLinks.findFirst({
      where: eq(clientUploadLinks.id, id),
    });

    if (!link) {
      res.status(404).json({ error: "Link not found" });
      return;
    }

    const files = await db.query.clientUploadedFiles.findMany({
      where: and(eq(clientUploadedFiles.linkId, id), eq(clientUploadedFiles.status, "confirmed")),
      orderBy: [asc(clientUploadedFiles.createdAt)],
    });

    res.json(
      files.map((file) => ({
        id: file.id,
        originalFilename: file.originalFilename,
        contentType: file.contentType,
        size: file.size,
        createdAt: file.createdAt.toISOString(),
      }))
    );
  } catch (error) {
    req.log.error({ err: error }, "Failed to list uploaded files");
    res.status(500).json({ error: "Failed to list files" });
  }
});

/**
 * Admin: Get file download URL
 */
router.get("/client-uploads/files/:id/download", adminAuth, async (req: Request, res: Response) => {
  const fileId = parseInt(req.params.id as string, 10);
  if (isNaN(fileId)) {
    res.status(400).json({ error: "Invalid file ID" });
    return;
  }

  try {
    const file = await db.query.clientUploadedFiles.findFirst({
      where: eq(clientUploadedFiles.id, fileId),
    });

    if (!file) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    res.setHeader("Content-Disposition", `attachment; filename=\"${safeDownloadName(file.originalFilename)}\"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    const inspection = await inspectStoredObject(file.objectPath, objectStorageService);
    if (!validateStoredUpload(inspection, {
      expectedSize: file.size,
      expectedMimeType: file.contentType,
      allowedTypes: CLIENT_UPLOAD_TYPES,
      maxBytes: MAX_CLIENT_FILE_BYTES,
    })) {
      res.status(415).json({ error: "Stored file content is not safe to download" });
      return;
    }
    if (isLocalStorage()) {
      req.params.path = file.objectPath.replace(/^\/objects\//, "");
      await serveLocalObject(req, res);
      return;
    }
    const objectFile = await objectStorageService.getObjectEntityFile(file.objectPath);
    const response = await objectStorageService.downloadObject(objectFile);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!["content-disposition", "content-security-policy"].includes(key.toLowerCase())) res.setHeader(key, value);
    });
    if (response.body) {
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    req.log.error({ err: error }, "Failed to get download URL");
    res.status(500).json({ error: "Failed to get URL" });
  }
});

/**
 * Public: Get upload link details
 */
router.get("/client-uploads/public/:token", async (req: Request, res: Response) => {
  try {
    const link = await db.query.clientUploadLinks.findFirst({
      where: eq(clientUploadLinks.token, req.params.token as string),
    });

    if (!link) {
      res.status(404).json({ error: "Link not found" });
      return;
    }

    const now = new Date();
    const isActive = isUploadLinkActive(link.isRevoked, link.expiresAt, now);

    res.json({
      label: link.label,
      expiresAt: link.expiresAt.toISOString(),
      isActive,
    });
  } catch (error) {
    req.log.error({ err: error }, "Failed to get public link details");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Public: Request upload URL
 */
router.post(
  "/client-uploads/public/:token/request-url",
  publicUploadIpLimiter,
  publicUploadLinkLimiter,
  async (req: Request, res: Response) => {
  try {
    const link = await db.query.clientUploadLinks.findFirst({
      where: eq(clientUploadLinks.token, req.params.token as string),
    });

    if (!link) {
      res.status(404).json({ error: "Link not found" });
      return;
    }

    if (!isUploadLinkActive(link.isRevoked, link.expiresAt)) {
      res.status(404).json({ error: "Link has expired or been revoked" });
      return;
    }

    const parsed = RequestClientUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid upload request parameters" });
      return;
    }

    const { name, size, contentType } = parsed.data;

    if (
      !isFileAllowed(contentType, size, name) ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > MAX_CLIENT_FILE_BYTES
    ) {
      res.status(400).json({ error: "File exceeds 20MB limit or type not allowed" });
      return;
    }

    const [usage] = await db
      .select({
        fileCount: count(),
        totalBytes: sql<number>`coalesce(sum(${clientUploadedFiles.size}), 0)`,
      })
      .from(clientUploadedFiles)
      .where(and(
        eq(clientUploadedFiles.linkId, link.id),
        inArray(clientUploadedFiles.status, ["pending", "confirmed"]),
      ));
    if (
      Number(usage?.fileCount ?? 0) >= MAX_FILES_PER_LINK ||
      Number(usage?.totalBytes ?? 0) + size > MAX_BYTES_PER_LINK
    ) {
      res.status(429).json({ error: "This upload link has reached its file or storage limit." });
      return;
    }

    // Provide pre-signed URL
    if (isLocalStorage()) {
      const local = await createLocalUpload(name, contentType, {
        namespace: `private/client/${link.id}`,
        expectedSize: size,
        maxBytes: MAX_CLIENT_FILE_BYTES,
      });
      const confirmationToken = generateToken();
      const [pending] = await db.insert(clientUploadedFiles).values({
        linkId: link.id,
        originalFilename: name.trim().slice(0, 255),
        contentType,
        size,
        objectPath: local.objectPath,
        status: "pending",
        confirmationTokenHash: hashToken(confirmationToken),
      }).returning({ id: clientUploadedFiles.id });
      res.json({ uploadURL: local.uploadURL, uploadId: pending.id, confirmationToken });
      return;
    }

    const uploadURL = await objectStorageService.getObjectEntityUploadURL({
      namespace: `private/client/${link.id}`,
      contentType,
    });
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

    const confirmationToken = generateToken();
    const [pending] = await db.insert(clientUploadedFiles).values({
      linkId: link.id,
      originalFilename: name.trim().slice(0, 255),
      contentType,
      size,
      objectPath,
      status: "pending",
      confirmationTokenHash: hashToken(confirmationToken),
    }).returning({ id: clientUploadedFiles.id });
    res.json({ uploadURL, uploadId: pending.id, confirmationToken });
  } catch (error) {
    req.log.error({ err: error }, "Failed to generate public upload URL");
    res.status(500).json({ error: "Failed to generate upload URL" });
  }
  },
);

/**
 * Public: Confirm upload completion
 */
router.post(
  "/client-uploads/public/:token/confirm",
  publicUploadIpLimiter,
  publicUploadLinkLimiter,
  async (req: Request, res: Response) => {
  try {
    const link = await db.query.clientUploadLinks.findFirst({
      where: eq(clientUploadLinks.token, req.params.token as string),
    });

    if (!link) {
      res.status(404).json({ error: "Link not found" });
      return;
    }

    if (!isUploadLinkActive(link.isRevoked, link.expiresAt)) {
      res.status(404).json({ error: "Link has expired or been revoked" });
      return;
    }

    const parsed = ConfirmClientUploadBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid confirmation parameters" });
      return;
    }

    const { uploadId, confirmationToken } = parsed.data;
    const pending = await db.query.clientUploadedFiles.findFirst({
      where: and(
        eq(clientUploadedFiles.id, uploadId),
        eq(clientUploadedFiles.linkId, link.id),
        eq(clientUploadedFiles.status, "pending"),
      ),
    });
    if (!pending?.confirmationTokenHash) {
      res.status(404).json({ error: "Upload authorization not found" });
      return;
    }
    const suppliedHash = Buffer.from(hashToken(confirmationToken));
    const expectedHash = Buffer.from(pending.confirmationTokenHash);
    if (suppliedHash.length !== expectedHash.length || !crypto.timingSafeEqual(suppliedHash, expectedHash)) {
      res.status(403).json({ error: "Invalid upload confirmation" });
      return;
    }
    try {
      const inspection = await inspectStoredObject(pending.objectPath, objectStorageService);
      if (!validateStoredUpload(inspection, {
        expectedSize: pending.size,
        expectedMimeType: pending.contentType,
        allowedTypes: CLIENT_UPLOAD_TYPES,
        maxBytes: MAX_CLIENT_FILE_BYTES,
      })) {
        res.status(400).json({ error: "Uploaded file does not match the authorized file" });
        return;
      }
    } catch {
      res.status(400).json({ error: "The uploaded file could not be verified" });
      return;
    }
    await db.update(clientUploadedFiles).set({
      status: "confirmed",
      confirmationTokenHash: null,
      confirmedAt: new Date(),
    }).where(and(eq(clientUploadedFiles.id, pending.id), eq(clientUploadedFiles.status, "pending")));

    res.json({ success: true });
  } catch (error) {
    req.log.error({ err: error }, "Failed to confirm client upload");
    res.status(500).json({ error: "Internal server error" });
  }
  },
);

export default router;
