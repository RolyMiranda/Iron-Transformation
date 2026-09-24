import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";

const DEFAULT_DIR = "/data/uploads";
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function storageDir(): string {
  return resolve(process.env.STORAGE_LOCAL_DIR || DEFAULT_DIR);
}

export function isLocalStorage(): boolean {
  return (process.env.STORAGE_PROVIDER || "replit").toLowerCase() === "local";
}

function safeExtension(fileName: string, contentType: string): string {
  const extension = extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, "");
  if (extension && extension.length <= 10) return extension;
  const byType: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
    "application/pdf": ".pdf",
  };
  return byType[contentType] || ".bin";
}

function filePath(objectId: string): string {
  const safeId = basename(objectId);
  if (!safeId || safeId !== objectId || safeId.includes("..")) {
    throw new Error("Invalid object id");
  }
  return join(storageDir(), safeId);
}

export async function getLocalObjectMetadata(objectPath: string): Promise<{ size: number; contentType?: string }> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);
  const info = await stat(target);
  const metadata: { contentType?: string } = await readFile(`${target}.json`, "utf8")
    .then((value) => JSON.parse(value) as { contentType?: string })
    .catch(() => ({ contentType: undefined }));
  return { size: info.size, contentType: metadata.contentType };
}

export async function deleteLocalObjectPath(objectPath: string): Promise<void> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);
  await Promise.all([
    rm(target, { force: true }),
    rm(`${target}.json`, { force: true }),
  ]);
}

export async function createLocalUpload(fileName: string, contentType: string) {
  await mkdir(storageDir(), { recursive: true });
  const objectId = `${randomUUID()}${safeExtension(fileName, contentType)}`;
  const objectPath = `/objects/${objectId}`;
  await writeFile(`${filePath(objectId)}.json`, JSON.stringify({
    fileName,
    contentType,
  }));
  return {
    uploadURL: `/api/storage/local-upload/${objectId}`,
    objectPath,
  };
}

export async function receiveLocalUpload(
  req: Request,
  res: Response,
): Promise<void> {
  const rawId = Array.isArray(req.params.objectId)
    ? req.params.objectId[0]
    : req.params.objectId;
  const target = filePath(rawId);
  await mkdir(storageDir(), { recursive: true });

  let received = 0;
  let rejected = false;
  const output = createWriteStream(target, { flags: "wx" });

  const cleanup = async () => {
    await import("node:fs/promises").then(({ rm }) => rm(target, { force: true }));
  };

  req.on("data", (chunk: Buffer) => {
    received += chunk.length;
    if (received > MAX_UPLOAD_BYTES && !rejected) {
      rejected = true;
      req.destroy(new Error("Upload exceeds 25 MB limit"));
      output.destroy();
    }
  });

  req.on("error", async () => {
    output.destroy();
    await cleanup();
  });

  output.on("error", async (error) => {
    await cleanup();
    if (!res.headersSent) res.status(500).json({ error: error.message });
  });

  output.on("finish", async () => {
    if (rejected || res.headersSent) return;
    const rawMeta = req.headers["x-upload-metadata"];
    if (typeof rawMeta === "string") {
      try {
        await writeFile(`${target}.json`, rawMeta);
      } catch {
        // The file is still usable; content type falls back to the request header.
      }
    }
    res.status(200).json({ ok: true });
  });

  req.pipe(output);
}

const contentTypes: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

export async function serveLocalObject(
  req: Request,
  res: Response,
): Promise<void> {
  const raw = req.params.path;
  const objectId = Array.isArray(raw) ? raw.join("/") : raw;
  const target = filePath(objectId);

  try {
    const info = await stat(target);
    const metadata: { contentType?: string } = await readFile(`${target}.json`, "utf8")
      .then((value) => JSON.parse(value) as { contentType?: string })
      .catch(() => ({ contentType: undefined }));
    res.status(200);
    res.setHeader("Content-Length", info.size);
    res.setHeader(
      "Content-Type",
      metadata.contentType || contentTypes[extname(target).toLowerCase()] || "application/octet-stream",
    );
    createReadStream(target).pipe(res);
  } catch {
    res.status(404).json({ error: "File not found" });
  }
}

export async function serveLocalObjectPath(
  objectPath: string,
  res: Response,
): Promise<void> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);

  try {
    const info = await stat(target);
    const metadata: { contentType?: string } = await readFile(`${target}.json`, "utf8")
      .then((value) => JSON.parse(value) as { contentType?: string })
      .catch(() => ({ contentType: undefined }));
    res.status(200);
    res.setHeader("Content-Length", info.size);
    res.setHeader(
      "Content-Type",
      metadata.contentType || contentTypes[extname(target).toLowerCase()] || "application/octet-stream",
    );
    createReadStream(target).pipe(res);
  } catch {
    res.status(404).json({ error: "File not found" });
  }
}