import type { Readable } from "node:stream";
import type { ObjectStorageService } from "./objectStorage";
import {
  getLocalObjectMetadata,
  isLocalStorage,
  readLocalObjectPrefix,
} from "./localStorage";
import {
  normalizeMimeType,
  sniffMimeType,
  type StoredObjectInspection,
} from "./uploadValidationCore";

export {
  normalizeMimeType,
  sniffMimeType,
  validateStoredUpload,
} from "./uploadValidationCore";
export type { StoredObjectInspection } from "./uploadValidationCore";

export const QUOTE_UPLOAD_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/pdf",
] as const;

export const PUBLIC_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const ADMIN_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
] as const;

export const ADMIN_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const CLIENT_UPLOAD_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
] as const;

export const PROJECT_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/pdf",
  "application/zip",
  "application/x-ole-storage",
  "application/x-autocad",
  "application/dxf",
  "application/rtf",
  "text/plain",
] as const;

export const CONSTRUCTION_PLAN_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/zip",
  "application/x-autocad",
  "application/dxf",
] as const;

const MIME_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".doc": "application/x-ole-storage",
  ".xls": "application/x-ole-storage",
  ".ppt": "application/x-ole-storage",
  ".docx": "application/zip",
  ".xlsx": "application/zip",
  ".pptx": "application/zip",
  ".dwg": "application/x-autocad",
  ".dxf": "application/dxf",
  ".txt": "text/plain",
  ".rtf": "application/rtf",
};

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "application/pdf": ".pdf",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "application/x-ole-storage": ".doc",
  "application/zip": ".zip",
  "application/x-autocad": ".dwg",
  "application/dxf": ".dxf",
  "application/rtf": ".rtf",
  "text/plain": ".txt",
};

export function inferUploadMime(name: string, suppliedMime: string | undefined): string {
  const supplied = normalizeMimeType(suppliedMime);
  if (supplied && supplied !== "application/octet-stream") return supplied;
  const extension = name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "";
  return MIME_BY_EXTENSION[extension] ?? supplied;
}

export function extensionForMime(mime: string): string {
  return EXTENSION_BY_MIME[normalizeMimeType(mime)] ?? ".bin";
}

async function readStreamPrefix(stream: Readable, maxBytes = 64): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let length = 0;
  try {
    for await (const value of stream) {
      const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value);
      const remaining = maxBytes - length;
      if (remaining > 0) {
        chunks.push(chunk.subarray(0, remaining));
        length += Math.min(chunk.length, remaining);
      }
      if (length >= maxBytes) {
        stream.destroy();
        break;
      }
    }
  } finally {
    if (!stream.destroyed) stream.destroy();
  }
  return Buffer.concat(chunks, length);
}

export async function inspectStoredObject(
  objectPath: string,
  objectStorageService: ObjectStorageService,
): Promise<StoredObjectInspection> {
  if (isLocalStorage()) {
    const metadata = await getLocalObjectMetadata(objectPath);
    const prefix = await readLocalObjectPrefix(objectPath, 64);
    return {
      size: metadata.size,
      storedMimeType: metadata.contentType,
      detectedMimeType: sniffMimeType(prefix),
    };
  }

  const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
  const [metadata] = await objectFile.getMetadata();
  const prefix = await readStreamPrefix(
    objectFile.createReadStream({ start: 0, end: 63 }) as Readable,
  );
  return {
    size: Number(metadata.size ?? 0),
    storedMimeType: typeof metadata.contentType === "string" ? metadata.contentType : undefined,
    detectedMimeType: sniffMimeType(prefix),
  };
}

export function validateUploadRequest(
  name: string,
  size: number,
  suppliedMime: string,
  allowedTypes: readonly string[],
  maxBytes: number,
): { contentType: string } | null {
  if (
    !name.trim() ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > maxBytes
  ) {
    return null;
  }
  const contentType = inferUploadMime(name, suppliedMime);
  if (!allowedTypes.includes(contentType)) return null;
  return { contentType };
}

export function normalizeStoredObjectPath(value: string): string | null {
  const marker = "/objects/";
  const index = value.indexOf(marker);
  if (index < 0) return null;
  const raw = value.slice(index).split(/[?#]/, 1)[0];
  if (!raw.startsWith(marker) || raw.includes("\\") || raw.includes("..")) return null;
  if (!/^\/objects\/[A-Za-z0-9._/-]+$/.test(raw)) return null;
  return raw;
}

export function safeObjectDisposition(
  detectedMimeType: string,
  filename: string,
  inlineMedia = false,
): string {
  const safeName = filename.replace(/[\r\n"\\]/g, "_").slice(0, 120) || "download";
  const disposition = inlineMedia && (
    detectedMimeType.startsWith("image/") ||
    detectedMimeType.startsWith("video/")
  )
    ? "inline"
    : "attachment";
  return `${disposition}; filename="${safeName}"`;
}