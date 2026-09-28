export interface StoredObjectInspection {
  size: number;
  storedMimeType: string | undefined;
  detectedMimeType: string | null;
}

const MIME_BY_TYPE: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "application/x-pdf": "application/pdf",
  "application/x-zip-compressed": "application/zip",
  "application/msword": "application/x-ole-storage",
  "application/vnd.ms-excel": "application/x-ole-storage",
  "application/vnd.ms-powerpoint": "application/x-ole-storage",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "application/zip",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "application/zip",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "application/zip",
  "application/acad": "application/x-autocad",
  "application/dwg": "application/x-autocad",
  "application/x-dwg": "application/x-autocad",
  "image/vnd.dwg": "application/x-autocad",
  "application/x-dxf": "application/dxf",
};

export function normalizeMimeType(value: string | undefined): string {
  const mime = (value ?? "").split(";")[0].trim().toLowerCase();
  return MIME_BY_TYPE[mime] ?? mime;
}

export function sniffMimeType(bytes: Uint8Array): string | null {
  const has = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...bytes.slice(start, start + length));

  if (has(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (has(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  if (has(0x1a, 0x45, 0xdf, 0xa3)) return "video/webm";
  if (has(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return "application/x-ole-storage";
  if (ascii(0, 4) === "PK\u0003\u0004" || ascii(0, 4) === "PK\u0005\u0006") return "application/zip";
  if (/^AC10\d{2}/.test(ascii(0, 6))) return "application/x-autocad";
  if (/^\s*0\s*\n\s*SECTION\b/i.test(ascii(0, 64))) return "application/dxf";
  if (ascii(0, 5) === "{\\rtf") return "application/rtf";
  if (bytes.length > 0 && bytes.every((byte) => byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte < 127))) {
    return "text/plain";
  }

  if (ascii(4, 4) === "ftyp") {
    const brand = ascii(8, 4).toLowerCase();
    if (brand === "qt  ") return "video/quicktime";
    if (["heic", "heix", "hevc", "hevx"].includes(brand)) return "image/heic";
    if (["mif1", "msf1"].includes(brand)) return "image/heif";
    return "video/mp4";
  }

  return null;
}

export function validateStoredUpload(
  inspection: StoredObjectInspection,
  options: {
    expectedSize?: number;
    expectedMimeType?: string;
    allowedTypes: readonly string[];
    maxBytes: number;
  },
): boolean {
  const actualType = inspection.detectedMimeType;
  if (
    !Number.isSafeInteger(inspection.size) ||
    inspection.size <= 0 ||
    inspection.size > options.maxBytes ||
    (options.expectedSize !== undefined && inspection.size !== options.expectedSize) ||
    !actualType ||
    !options.allowedTypes.includes(actualType)
  ) {
    return false;
  }

  if (
    options.expectedMimeType &&
    normalizeMimeType(options.expectedMimeType) !== actualType
  ) {
    return false;
  }

  if (
    inspection.storedMimeType &&
    normalizeMimeType(inspection.storedMimeType) !== "application/octet-stream" &&
    normalizeMimeType(inspection.storedMimeType) !== actualType
  ) {
    return false;
  }

  return true;
}