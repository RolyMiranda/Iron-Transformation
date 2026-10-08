import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { basename, extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { asc } from "drizzle-orm";
import { db, doorModelsTable, doorOptionsTable, fenceCatalogTable, gateCatalogTable, ornamentTechnicalSheetsTable, productsTable, stairRailingCatalogTable } from "@workspace/db";
import { ObjectNotFoundError, ObjectStorageService } from "./objectStorage";
import { getLocalObjectExportSource, isLocalStorage } from "./localStorage";

const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
const storage = new ObjectStorageService();
const IMAGE_EXTENSIONS = new Set([".avif", ".bmp", ".gif", ".heic", ".heif", ".jpeg", ".jpg", ".png", ".svg", ".webp"]);

export type CatalogExportMissingAsset = {
  catalog: string;
  record: string;
  field: string;
  reason: string;
};

export class CatalogExportAssetError extends Error {
  readonly missingAssets: CatalogExportMissingAsset[];

  constructor(missingAssets: CatalogExportMissingAsset[]) {
    super(`No se pudo exportar el ZIP: ${missingAssets.length} imagen(es) no están disponibles.`);
    this.name = "CatalogExportAssetError";
    this.missingAssets = missingAssets;
  }
}

export type CatalogArchiveEntry =
  | { name: string; content: string | Buffer }
  | { name: string; openStream: () => Readable };

type ResolvedImage = {
  size: number;
  openStream: () => Readable;
};

type ImageTask = {
  url: string;
  archivePath: string;
  catalog: string;
  record: string;
  field: string;
};

type CatalogRow = { id: number };

function safeSegment(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72) || "item";
}

function imageExtension(value: string): string {
  if (value.startsWith("data:")) {
    const mime = value.match(/^data:(image\/[a-z0-9.+-]+)/i)?.[1]?.toLowerCase();
    if (mime === "image/jpeg") return ".jpg";
    if (mime === "image/svg+xml") return ".svg";
    return mime?.startsWith("image/") ? `.${mime.slice(6).replace(/[^a-z0-9]+/g, "")}` : ".img";
  }
  try {
    const url = new URL(value, "https://irontransformation.com");
    const ext = extname(basename(decodeURIComponent(url.pathname))).toLowerCase();
    return IMAGE_EXTENSIONS.has(ext) ? ext : ".img";
  } catch {
    return ".img";
  }
}

function normalizeStoredPath(rawUrl: string): string {
  const url = new URL(rawUrl, "https://irontransformation.com");
  return decodeURIComponent(url.pathname);
}

function imageDataUrlSource(rawUrl: string): ResolvedImage | null {
  const match = rawUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/]+=*)$/i);
  if (!match) return null;
  const data = Buffer.from(match[2], "base64");
  if (!data.length || data.length > MAX_IMAGE_BYTES) {
    throw new Error("La imagen incrustada está vacía o supera el límite de 50 MB.");
  }
  return { size: data.length, openStream: () => Readable.from(data) };
}

function assertImageSize(size: number): number {
  if (!Number.isFinite(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
    throw new Error("La imagen está vacía o supera el límite de 50 MB.");
  }
  return size;
}

async function resolveLocalCatalogImage(pathname: string): Promise<ResolvedImage | null> {
  if (!pathname.startsWith("/images/")) return null;
  const relativePath = pathname.slice("/images/".length);
  const publicRoots = [
    resolve(process.cwd(), "../iron-transformation/public/images"),
    resolve(process.cwd(), "artifacts/iron-transformation/public/images"),
    resolve(process.cwd(), "../../artifacts/iron-transformation/public/images"),
  ];

  for (const root of publicRoots) {
    const target = resolve(root, relativePath);
    if (target === root || !target.startsWith(`${root}${sep}`)) {
      throw new Error("La ruta de la imagen no es válida.");
    }
    try {
      const info = await stat(target);
      assertImageSize(info.size);
      return { size: info.size, openStream: () => createReadStream(target) };
    } catch (error) {
      if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
  }
  return null;
}

async function objectSource(objectPath: string): Promise<ResolvedImage> {
  if (isLocalStorage()) {
    const local = await getLocalObjectExportSource(objectPath);
    assertImageSize(local.size);
    return { size: local.size, openStream: local.openStream };
  }

  const objectFile = await storage.getObjectEntityFile(objectPath);
  const [metadata] = await objectFile.getMetadata();
  const size = assertImageSize(Number(metadata.size));
  return { size, openStream: () => objectFile.createReadStream() };
}

async function publicObjectSource(relativePath: string): Promise<ResolvedImage> {
  const objectFile = await storage.searchPublicObject(relativePath);
  if (!objectFile) throw new ObjectNotFoundError();
  const [metadata] = await objectFile.getMetadata();
  const size = assertImageSize(Number(metadata.size));
  return { size, openStream: () => objectFile.createReadStream() };
}

function publicObjectRelativePath(storagePath: string): string | null {
  try {
    const searchPaths = storage.getPublicObjectSearchPaths();
    for (const configuredPath of searchPaths) {
      let prefix = configuredPath;
      if (prefix.startsWith("gs://")) {
        const parsed = new URL(prefix);
        prefix = `/${parsed.hostname}${parsed.pathname}`;
      }
      if (!prefix.startsWith("/")) prefix = `/${prefix}`;
      prefix = prefix.replace(/\/+$/, "");
      if (storagePath.startsWith(`${prefix}/`)) {
        return storagePath.slice(prefix.length + 1);
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function resolveImage(rawUrl: string): Promise<ResolvedImage> {
  const value = rawUrl.trim();
  const dataUrl = imageDataUrlSource(value);
  if (dataUrl) return dataUrl;
  const pathname = normalizeStoredPath(value);

  const localImage = await resolveLocalCatalogImage(pathname);
  if (localImage) return localImage;

  const publicObjectPrefix = ["/api/storage/public-objects/", "/storage/public-objects/"]
    .find((prefix) => pathname.startsWith(prefix));
  if (publicObjectPrefix) {
    return publicObjectSource(pathname.slice(publicObjectPrefix.length));
  }

  const objectPrefixes = ["/api/storage/objects/", "/storage/objects/", "/objects/"];
  const objectPrefix = objectPrefixes.find((prefix) => pathname.startsWith(prefix));
  if (objectPrefix) {
    const objectPath = `/objects/${pathname.slice(objectPrefix.length)}`;
    return objectSource(objectPath);
  }

  const parsed = new URL(value, "https://irontransformation.com");
  if (parsed.hostname === "storage.googleapis.com") {
    try {
      const objectPath = storage.normalizeObjectEntityPath(parsed.toString());
      if (objectPath.startsWith("/objects/")) return objectSource(objectPath);
    } catch {
      // The URL may refer to a configured public object instead of a private object.
    }
    const relativePath = publicObjectRelativePath(pathname);
    if (relativePath) return publicObjectSource(relativePath);
  }

  throw new Error("La ruta de la imagen no pertenece a los archivos públicos o al almacenamiento del catálogo.");
}

function recordIdentity(record: Record<string, unknown>): string {
  return String(record.code ?? record.internalCode ?? record.slug ?? record.name ?? `registro-${record.id}`);
}

function prepareRecords(
  catalog: string,
  rows: CatalogRow[],
  imageFields: string[],
  tasks: ImageTask[],
): Array<Record<string, unknown>> {
  return rows.map((row) => {
    const record = row as unknown as Record<string, unknown>;
    const identity = recordIdentity(record);
    const folder = `${safeSegment(identity)}-${row.id}`;
    const exportedImages: Record<string, string | string[]> = {};

    for (const field of imageFields) {
      const value = record[field];
      const values = Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
        : typeof value === "string" && value.trim()
          ? [value]
          : [];
      const archivePaths = values.map((url, index) => {
        const archivePath = `assets/${catalog}/${folder}/${safeSegment(field)}-${index + 1}${imageExtension(url)}`;
        tasks.push({ url, archivePath, catalog, record: identity, field });
        return archivePath;
      });
      exportedImages[field] = Array.isArray(value)
        ? archivePaths
        : archivePaths[0] ?? "";
    }

    return { ...record, exportedImages };
  });
}

function jsonEntry(name: string, data: unknown): CatalogArchiveEntry {
  return { name, content: `${JSON.stringify(data, null, 2)}\n` };
}

export async function prepareCatalogExport(): Promise<{
  entries: CatalogArchiveEntry[];
  counts: Array<{ name: string; records: number; images: number }>;
  generatedAt: string;
}> {
  const [
    products,
    doorModels,
    doorOptions,
    gates,
    fences,
    railings,
    technicalSheets,
  ] = await Promise.all([
    db.select().from(productsTable).orderBy(asc(productsTable.id)),
    db.select().from(doorModelsTable).orderBy(asc(doorModelsTable.id)),
    db.select().from(doorOptionsTable).orderBy(asc(doorOptionsTable.id)),
    db.select().from(gateCatalogTable).orderBy(asc(gateCatalogTable.id)),
    db.select().from(fenceCatalogTable).orderBy(asc(fenceCatalogTable.id)),
    db.select().from(stairRailingCatalogTable).orderBy(asc(stairRailingCatalogTable.id)),
    db.select().from(ornamentTechnicalSheetsTable).orderBy(asc(ornamentTechnicalSheetsTable.id)),
  ]);

  const tasks: ImageTask[] = [];
  const preparedGroups = [
    {
      name: "Productos",
      catalog: "products",
      file: "data/products.json",
      records: prepareRecords("products", products, ["imageUrls"], tasks),
    },
    {
      name: "Modelos de puertas",
      catalog: "doors/models",
      file: "data/doors/models.json",
      records: prepareRecords("doors/models", doorModels, ["imageUrls"], tasks),
    },
    {
      name: "Opciones de puertas",
      catalog: "doors/options",
      file: "data/doors/options.json",
      records: prepareRecords("doors/options", doorOptions, ["imageUrl"], tasks),
    },
    {
      name: "Portones",
      catalog: "gates",
      file: "data/gates.json",
      records: prepareRecords("gates", gates, ["imageUrl", "detailImageUrls", "developmentImageUrls"], tasks),
    },
    {
      name: "Cercas",
      catalog: "fences",
      file: "data/fences.json",
      records: prepareRecords("fences", fences, ["imageUrl", "detailImageUrls"], tasks),
    },
    {
      name: "Barandales",
      catalog: "stair-railings",
      file: "data/stair-railings.json",
      records: prepareRecords("stair-railings", railings, ["imageUrl", "detailImageUrls"], tasks),
    },
    {
      name: "Fichas técnicas de ornamentos",
      catalog: "ornament-technical-sheets",
      file: "data/ornament-technical-sheets.json",
      records: prepareRecords("ornament-technical-sheets", technicalSheets, ["imageUrls"], tasks),
    },
  ];

  const uniqueUrls = [...new Set(tasks.map((task) => task.url.trim()))];
  const sources = new Map<string, ResolvedImage>();
  const missingAssets: CatalogExportMissingAsset[] = [];
  for (let index = 0; index < uniqueUrls.length; index += 6) {
    await Promise.all(uniqueUrls.slice(index, index + 6).map(async (url) => {
      try {
        sources.set(url, await resolveImage(url));
      } catch (error) {
        const related = tasks.filter((task) => task.url.trim() === url);
        for (const task of related) {
          missingAssets.push({
            catalog: task.catalog,
            record: task.record,
            field: task.field,
            reason: error instanceof Error ? error.message : "No se pudo leer la imagen.",
          });
        }
      }
    }));
  }
  if (missingAssets.length) throw new CatalogExportAssetError(missingAssets);

  const generatedAt = new Date().toISOString();
  const counts = preparedGroups.map((group) => ({
    name: group.name,
    records: group.records.length,
    images: tasks.filter((task) => task.catalog === group.catalog).length,
  }));
  const manifest = {
    format: "iron-transformation-catalog-export",
    version: 1,
    generatedAt,
    includesInactiveRecords: true,
    recordCount: preparedGroups.reduce((sum, group) => sum + group.records.length, 0),
    imageCount: tasks.length,
    catalogs: counts,
  };
  const entries: CatalogArchiveEntry[] = [
    jsonEntry("manifest.json", manifest),
    {
      name: "README.txt",
      content: [
        "IRON TRANSFORMATION — EXPORTACIÓN DE CATÁLOGOS",
        "",
        "Los archivos JSON de data/ contienen todas las columnas de los registros, incluidos los que están inactivos.",
        "Las imágenes se guardan bajo assets/ y cada registro contiene exportedImages con las rutas que le corresponden.",
        "No se incluyeron clientes, cotizaciones, órdenes ni otros datos operativos.",
        "",
        `Fecha de exportación: ${generatedAt}`,
      ].join("\n") + "\n",
    },
    ...preparedGroups.map((group) => jsonEntry(group.file, group.records)),
    ...tasks.map((task) => ({
      name: task.archivePath,
      openStream: sources.get(task.url.trim())!.openStream,
    })),
  ];

  return { entries, counts, generatedAt };
}
