import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { extensionForMime, normalizeMimeType, sniffMimeType } from "./uploadValidation";

const DEFAULT_DIR = "/data/uploads";
const DEFAULT_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const LOCAL_UPLOAD_TTL_MS = 30 * 60_000;

function storageDir(): string {
  return resolve(process.env.STORAGE_LOCAL_DIR || DEFAULT_DIR);
}

export function isLocalStorage(): boolean {
  return (process.env.STORAGE_PROVIDER || "replit").toLowerCase() === "local";
}

function filePath(objectId: string): string {
  const segments = objectId.split("/");
  if (
    !objectId ||
    segments.some((part) => !part || part === "." || part === ".." || !/^[a-zA-Z0-9._-]+$/.test(part))
  ) {
    throw new Error("Invalid object id");
  }
  const root = resolve(storageDir());
  const target = resolve(root, ...segments);
  const relativeTarget = relative(root, target);
  if (
    !relativeTarget ||
    relativeTarget === ".." ||
    relativeTarget.startsWith(`..${sep}`) ||
    isAbsolute(relativeTarget)
  ) {
    throw new Error("Invalid object id");
  }
  return target;
}

export async function getLocalObjectMetadata(objectPath: string): Promise<{ size: number; contentType?: string }> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);
  const info = await stat(target);
  const metadata = await readMetadata(`${target}.json`);
  return { size: info.size, contentType: metadata?.contentType };
}

export async function getLocalObjectExportSource(objectPath: string): Promise<{
  size: number;
  contentType: string;
  openStream: () => ReturnType<typeof createReadStream>;
}> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);
  const info = await stat(target);
  const metadata = await readMetadata(`${target}.json`);
  return {
    size: info.size,
    contentType: metadata?.contentType || contentTypes[extname(target).toLowerCase()] || "application/octet-stream",
    openStream: () => createReadStream(target),
  };
}

export async function deleteLocalObjectPath(objectPath: string): Promise<void> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);
  await Promise.all([
    rm(target, { force: true }),
    rm(`${target}.json`, { force: true }),
  ]);
}

export interface LocalUploadOptions {
  namespace?: string;
  expectedSize?: number;
  maxBytes?: number;
}

interface LocalUploadMetadata {
  fileName: string;
  contentType: string;
  expectedSize?: number;
  maxBytes: number;
  expiresAt: number;
}

function validNamespace(value: string): boolean {
  return value.split("/").every((segment) =>
    /^[a-z0-9-]+$/i.test(segment) && segment !== "." && segment !== "..",
  );
}

async function readMetadata(path: string): Promise<Partial<LocalUploadMetadata> | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as Partial<LocalUploadMetadata>;
  } catch {
    return null;
  }
}

export async function createLocalUpload(
  fileName: string,
  contentType: string,
  options: LocalUploadOptions = {},
) {
  const namespace = options.namespace ?? "uploads";
  if (!validNamespace(namespace)) throw new Error("Invalid upload namespace");
  const objectId = `${namespace}/${randomUUID()}${extensionForMime(contentType)}`;
  const objectPath = `/objects/${objectId}`;
  const target = filePath(objectId);
  await mkdir(dirname(target), { recursive: true });
  const metadata: LocalUploadMetadata = {
    fileName,
    contentType: normalizeMimeType(contentType),
    expectedSize: options.expectedSize,
    maxBytes: options.maxBytes ?? DEFAULT_MAX_UPLOAD_BYTES,
    expiresAt: Date.now() + LOCAL_UPLOAD_TTL_MS,
  };
  await writeFile(`${target}.json`, JSON.stringify(metadata), { flag: "wx" });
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

  const metadata = await readMetadata(`${target}.json`);
  if (!metadata?.contentType || !Number.isSafeInteger(metadata.maxBytes) || !metadata.expiresAt) {
    res.status(404).json({ error: "Upload authorization not found" });
    return;
  }
  if (metadata.expiresAt <= Date.now()) {
    await rm(`${target}.json`, { force: true });
    res.status(410).json({ error: "Upload authorization expired" });
    return;
  }

  const expectedMimeType = normalizeMimeType(metadata.contentType);
  const maxBytes = metadata.maxBytes ?? DEFAULT_MAX_UPLOAD_BYTES;
  const expectedSize = metadata.expectedSize;
  const contentLength = Number(req.headers["content-length"]);
  if (
    (Number.isFinite(contentLength) && contentLength > maxBytes) ||
    (expectedSize !== undefined && Number.isFinite(contentLength) && contentLength !== expectedSize)
  ) {
    res.status(413).json({ error: "Upload size does not match the authorization" });
    return;
  }

  const requestMimeType = normalizeMimeType(req.headers["content-type"]);
  if (
    requestMimeType &&
    requestMimeType !== "application/octet-stream" &&
    requestMimeType !== expectedMimeType
  ) {
    res.status(415).json({ error: "Upload content type does not match the authorization" });
    return;
  }

  let received = 0;
  let rejected = false;
  let header = Buffer.alloc(0);
  const output = createWriteStream(target, { flags: "wx" });

  const cleanup = async () => {
    await Promise.all([
      rm(target, { force: true }),
      rm(`${target}.json`, { force: true }),
    ]);
  };

  req.on("data", (chunk: Buffer) => {
    if (header.length < 64) {
      header = Buffer.concat([header, chunk.subarray(0, 64 - header.length)]);
    }
    received += chunk.length;
    if (received > maxBytes && !rejected) {
      rejected = true;
      req.unpipe(output);
      output.destroy();
      req.resume();
    }
  });

  req.on("error", async () => {
    output.destroy();
    await cleanup();
    if (!res.headersSent) res.status(400).json({ error: "Upload stream failed" });
  });

  output.on("error", async (error) => {
    await cleanup();
    if (!rejected && !res.headersSent) {
      req.log.error({ err: error }, "Failed to write local upload");
      res.status(500).json({ error: "Failed to save upload" });
    }
  });

  output.on("finish", async () => {
    if (rejected || res.headersSent) return;
    const detectedMimeType = sniffMimeType(header);
    if (
      !detectedMimeType ||
      detectedMimeType !== expectedMimeType ||
      (expectedSize !== undefined && received !== expectedSize)
    ) {
      await cleanup();
      res.status(400).json({ error: "Uploaded file type or size does not match the authorization" });
      return;
    }
    await writeFile(`${target}.json`, JSON.stringify({
      ...metadata,
      contentType: detectedMimeType,
      expectedSize: received,
      verified: true,
    }));
    res.status(200).json({ ok: true });
  });

  req.on("end", () => {
    if (rejected && !res.headersSent) {
      void cleanup().finally(() =>
        res.status(413).json({ error: "Upload exceeds the authorized size limit" }),
      );
    }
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

export async function readLocalObjectPrefix(
  objectPath: string,
  maxBytes = 64,
): Promise<Buffer> {
  const objectId = objectPath.replace(/^\/objects\//, "");
  const target = filePath(objectId);
  const stream = createReadStream(target, { start: 0, end: maxBytes - 1 });
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const value of stream) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value);
    chunks.push(chunk);
    length += chunk.length;
  }
  return Buffer.concat(chunks, length);
}