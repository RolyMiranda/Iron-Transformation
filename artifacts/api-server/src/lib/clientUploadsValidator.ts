export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
];
export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/heic": [".heic"],
  "image/heif": [".heif"],
  "application/pdf": [".pdf"],
};

export function isFileAllowed(contentType: string, size: number, filename?: string): boolean {
  if (!Number.isFinite(size) || size <= 0 || size > MAX_FILE_SIZE) {
    return false;
  }
  if (!ALLOWED_MIME_TYPES.includes(contentType)) {
    return false;
  }
  if (filename) {
    const normalized = filename.trim().toLowerCase();
    if (!ALLOWED_EXTENSIONS[contentType]?.some((extension) => normalized.endsWith(extension))) {
      return false;
    }
  }
  return true;
}

export function isUploadLinkActive(
  isRevoked: boolean,
  expiresAt: Date,
  now: Date = new Date()
): boolean {
  if (isRevoked) {
    return false;
  }
  if (expiresAt < now) {
    return false;
  }
  return true;
}
