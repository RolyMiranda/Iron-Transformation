import { strFromU8, Unzip, UnzipInflate, UnzipPassThrough } from "fflate";

export type CatalogShowroomModel = {
  id: string;
  name: string;
  category: string;
  files: File[];
  imageViews: CatalogImageView[];
  proposedPinIds: string[];
};

export type CatalogImageView = "product" | "assembly" | "installed";

export type CatalogCsvProduct = {
  id: string;
  name: string;
  category: string;
  pinIds: string[];
  imagePaths: Record<CatalogImageView, string[]>;
};

type CatalogManifest = {
  models?: Array<{
    id?: unknown;
    name?: unknown;
    category?: unknown;
    images?: Record<string, unknown>;
  }>;
};

export const SHOWROOM_ARCHIVE_LIMIT_MB = 512;
const MAX_ARCHIVE_SIZE = SHOWROOM_ARCHIVE_LIMIT_MB * 1024 * 1024;
const MAX_EXTRACTED_SIZE = 512 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 2048;
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const MAX_METADATA_SIZE = 2 * 1024 * 1024;
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const IMAGE_VIEWS = [
  { source: "white", target: "product" },
  { source: "exploded", target: "assembly" },
  { source: "installed", target: "installed" },
] as const;
const CSV_IMAGE_VIEW_ORDER: CatalogImageView[] = ["product", "assembly", "installed"];
const IMAGE_PATH_PATTERN = /\.(?:png|jpe?g|webp)$/i;

class PinProposalCsvError extends Error {}

function safeArchivePath(path: string) {
  const normalized = path.replaceAll("\\", "/");
  if (
    normalized.startsWith("/")
    || /^[a-z]:/i.test(normalized)
    || normalized.split("/").some((part) => part === "..")
  ) return null;
  return normalized.split("/").filter((part) => part && part !== ".").join("/");
}

function concatChunks(chunks: Uint8Array[], size: number) {
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

function imageMimeFromBytes(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length >= PNG_SIGNATURE.length && PNG_SIGNATURE.every((value, index) => bytes[index] === value)) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function extensionForMime(mimeType: "image/png" | "image/jpeg" | "image/webp") {
  return mimeType === "image/jpeg" ? "jpg" : mimeType === "image/webp" ? "webp" : "png";
}

function parseCsvRows(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const text = source.replace(/^\uFEFF/, "");

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("El CSV de propuestas de pin tiene comillas sin cerrar.");
  if (field.length || row.length) {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  return rows;
}

function imageViewFromCsv(type: string, view: string, path: string): CatalogImageView | null {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase();
  const typeValue = normalize(type);
  if (typeValue === "product" || typeValue === "producto" || typeValue === "white") return "product";
  if (typeValue === "assembly" || typeValue === "despiece" || typeValue === "exploded") return "assembly";
  if (typeValue === "installed" || typeValue === "installation") return "installed";
  const viewValue = normalize(view);
  if (/montaje|instal|installed|install/.test(viewValue)) return "installed";
  if (/assembly|exploded|despiece|component/.test(viewValue)) return "assembly";
  if (/product|white|fondo blanco|producto/.test(viewValue)) return "product";
  const fileValue = normalize(path.split("/").at(-1) ?? path);
  if (/installed|install/.test(fileValue)) return "installed";
  if (/exploded|assembly|despiece/.test(fileValue)) return "assembly";
  if (/white|product|producto/.test(fileValue)) return "product";
  return null;
}

export function parseShowroomPinProposalCsv(source: string): Map<string, CatalogCsvProduct> | null {
  const rows = parseCsvRows(source);
  if (!rows.length) return null;
  const normalizeHeader = (value: string) => value.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, "_");
  const headers = rows[0].map(normalizeHeader);
  const indexOf = (name: string) => headers.indexOf(name);
  const productIndex = indexOf("producto");
  const primaryIndex = indexOf("pin_principal_id");
  const additionalIndex = indexOf("pines_adicionales_ids");
  const allPinsIndex = indexOf("todos_los_pines_ids");
  const categoryIndex = indexOf("categoria_web");
  const nameIndex = indexOf("nombre");
  const imagePathIndex = indexOf("ruta_imagen");
  const imageNameIndex = indexOf("archivo_imagen");
  const imageTypeIndex = indexOf("tipo_imagen_web");
  const imageViewIndex = indexOf("vista");
  const hasPinColumns = primaryIndex >= 0 || additionalIndex >= 0 || allPinsIndex >= 0;
  const hasImageColumns = imagePathIndex >= 0 || imageNameIndex >= 0;
  const isProposal = productIndex >= 0 && (hasPinColumns || hasImageColumns);
  if (!isProposal) return null;

  const products = new Map<string, {
    id: string;
    name: string;
    category: string;
    pinIds: Set<string>;
    imagePaths: Record<CatalogImageView, Set<string>>;
  }>();
  const normalizeProductId = (value: string) => value.trim().toLocaleUpperCase();
  const pinIdsFromCell = (value: string) => value
    .split(/[|;]/)
    .map((pinId) => pinId.trim())
    .filter((pinId) => pinId.length > 0 && pinId.length <= 160);

  for (const values of rows.slice(1)) {
    const productId = normalizeProductId(values[productIndex] ?? "");
    if (!productId) continue;
    const category = categoryIndex >= 0 ? values[categoryIndex]?.trim() ?? "" : "";
    const name = nameIndex >= 0 ? values[nameIndex]?.trim() ?? "" : "";
    const product = products.get(productId) ?? {
      id: values[productIndex]?.trim() ?? productId,
      name: "",
      category: "",
      pinIds: new Set<string>(),
      imagePaths: {
        product: new Set<string>(),
        assembly: new Set<string>(),
        installed: new Set<string>(),
      },
    };
    if (category && product.category && category.toLocaleLowerCase() !== product.category.toLocaleLowerCase()) {
      throw new PinProposalCsvError(`El producto ${productId} tiene categorías web distintas en el CSV.`);
    }
    if (category) product.category = category;
    if (name && !product.name) product.name = name;
    for (const columnIndex of [allPinsIndex, primaryIndex, additionalIndex]) {
      if (columnIndex >= 0) {
        for (const pinId of pinIdsFromCell(values[columnIndex] ?? "")) product.pinIds.add(pinId);
      }
    }
    const imagePath = (imagePathIndex >= 0 ? values[imagePathIndex] : "")
      || (imageNameIndex >= 0 ? values[imageNameIndex] : "")
      || "";
    if (imagePath.trim()) {
      const imageView = imageViewFromCsv(
        imageTypeIndex >= 0 ? values[imageTypeIndex] ?? "" : "",
        imageViewIndex >= 0 ? values[imageViewIndex] ?? "" : "",
        imagePath,
      );
      if (imageView) product.imagePaths[imageView].add(imagePath.trim());
    }
    products.set(productId, product);
  }

  if (!products.size) throw new PinProposalCsvError("El CSV de propuestas de pin no contiene productos.");
  return new Map([...products].map(([id, product]) => [id, {
    id: product.id,
    name: product.name,
    category: product.category,
    pinIds: [...product.pinIds],
    imagePaths: Object.fromEntries(CSV_IMAGE_VIEW_ORDER.map((view) => [view, [...product.imagePaths[view]]])) as Record<CatalogImageView, string[]>,
  }]));
}

export async function readShowroomCatalogArchive(
  archive: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<CatalogShowroomModel[]> {
  if (!archive.name.toLowerCase().endsWith(".zip")) {
    throw new Error("Selecciona un archivo ZIP de catálogo.");
  }
  if (!archive.size) throw new Error("El archivo ZIP está vacío.");
  if (archive.size > MAX_ARCHIVE_SIZE) {
    throw new Error(`El ZIP pesa ${(archive.size / 1024 / 1024).toFixed(1)} MB. El máximo permitido es ${SHOWROOM_ARCHIVE_LIMIT_MB} MB.`);
  }

  const extracted = new Map<string, Uint8Array>();
  let extractedBytes = 0;
  let entryCount = 0;
  let extractionError: Error | null = null;

  const unzip = new Unzip((entry) => {
    entryCount += 1;
    if (entryCount > MAX_ARCHIVE_ENTRIES) {
      extractionError ??= new Error("El ZIP contiene demasiados archivos.");
      entry.terminate();
      return;
    }
    const safePath = safeArchivePath(entry.name);
    const lowerPath = safePath?.toLowerCase() ?? "";
    const isCatalog = lowerPath.endsWith("/catalog.json") || lowerPath === "catalog.json";
    const isCsv = lowerPath.endsWith(".csv");
    const isImage = IMAGE_PATH_PATTERN.test(lowerPath);
    if (!safePath || (!isCatalog && !isCsv && !isImage)) {
      entry.terminate();
      return;
    }
    if (extracted.has(safePath)) {
      extractionError ??= new Error(`El ZIP repite el archivo "${safePath}".`);
      entry.terminate();
      return;
    }
    if (entry.originalSize && entry.originalSize > (isCatalog || isCsv ? MAX_METADATA_SIZE : MAX_EXTRACTED_SIZE)) {
      extractionError ??= new Error("El ZIP contiene un archivo demasiado grande.");
      entry.terminate();
      return;
    }

    const chunks: Uint8Array[] = [];
    let entryBytes = 0;
    entry.ondata = (error, chunk, final) => {
      if (error) {
        extractionError ??= new Error(`No se pudo descomprimir "${safePath}".`);
        return;
      }
      if (chunk?.length) {
        entryBytes += chunk.length;
        extractedBytes += chunk.length;
        if (entryBytes > MAX_IMAGE_SIZE && isImage) {
          extractionError ??= new Error(`"${safePath}" supera el límite de 8 MB.`);
          entry.terminate();
          return;
        }
        if (entryBytes > MAX_METADATA_SIZE && (isCatalog || isCsv)) {
          extractionError ??= new Error(`"${safePath}" supera el límite de metadatos permitido.`);
          entry.terminate();
          return;
        }
        if (extractedBytes > MAX_EXTRACTED_SIZE) {
          extractionError ??= new Error("El contenido descomprimido del ZIP supera el máximo de 512 MB.");
          entry.terminate();
          return;
        }
        chunks.push(chunk);
      }
      if (final && !extractionError) {
        extracted.set(safePath, concatChunks(chunks, entryBytes));
      }
    };
    try {
      entry.start();
    } catch {
      extractionError ??= new Error(`No se pudo leer "${safePath}" dentro del ZIP.`);
    }
  });
  unzip.register(UnzipInflate);
  unzip.register(UnzipPassThrough);

  const chunkSize = 2 * 1024 * 1024;
  for (let offset = 0; offset < archive.size; offset += chunkSize) {
    const end = Math.min(offset + chunkSize, archive.size);
    const chunk = new Uint8Array(await archive.slice(offset, end).arrayBuffer());
    try {
      unzip.push(chunk, end === archive.size);
    } catch {
      throw new Error("No se pudo abrir el ZIP. Comprueba que el archivo no esté dañado.");
    }
    onProgress?.(end, archive.size);
    if (extractionError) throw extractionError;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  if (extractionError) throw extractionError;

  const manifests = [...extracted.entries()].filter(([path]) => {
    const lower = path.toLowerCase();
    return lower.endsWith("/catalog.json") || lower === "catalog.json";
  });
  const manifestModels: Array<NonNullable<CatalogManifest["models"]>[number] & { rootPrefix: string }> = [];
  for (const [manifestPath, bytes] of manifests) {
    let manifest: CatalogManifest;
    try {
      manifest = JSON.parse(strFromU8(bytes)) as CatalogManifest;
    } catch {
      throw new Error(`No se pudo leer ${manifestPath}.`);
    }
    if (!Array.isArray(manifest.models) || !manifest.models.length || manifest.models.length > 100) {
      throw new Error(`${manifestPath} no contiene una lista válida de modelos.`);
    }
    const rootPrefix = manifestPath.slice(0, manifestPath.lastIndexOf("/") + 1);
    manifestModels.push(...manifest.models.map((model) => ({ ...model, rootPrefix })));
    if (manifestModels.length > 100) throw new Error("El ZIP supera el máximo de 100 productos.");
  }

  const csvEntries = [...extracted.entries()].filter(([path]) => path.toLowerCase().endsWith(".csv"));
  const pinProposalEntries: Array<[string, Map<string, CatalogCsvProduct>]> = [];
  for (const [path, bytes] of csvEntries) {
    const filename = path.split("/").at(-1)?.toLocaleLowerCase() ?? "";
    // Pin inventories and product↔pin relation tables are supporting metadata,
    // not malformed product/image proposal CSVs.
    const namedProposal = /asign|assign/.test(filename);
    try {
      const proposals = parseShowroomPinProposalCsv(strFromU8(bytes));
      if (proposals) pinProposalEntries.push([path, proposals]);
      else if (namedProposal) throw new Error("El CSV debe incluir producto y datos de pins o imágenes.");
    } catch (error) {
      if (namedProposal || error instanceof PinProposalCsvError) {
        throw error instanceof Error ? error : new Error("No se pudo leer el CSV de propuestas de pin.");
      }
    }
  }
  const pinProposals = new Map<string, CatalogCsvProduct>();
  for (const [, proposals] of pinProposalEntries) {
    for (const [id, proposal] of proposals) {
      const existing = pinProposals.get(id);
      if (!existing) {
        pinProposals.set(id, proposal);
        continue;
      }
      if (existing.category && proposal.category
        && existing.category.toLocaleLowerCase() !== proposal.category.toLocaleLowerCase()) {
        throw new PinProposalCsvError(`El producto ${id} tiene categorías web distintas entre los CSV.`);
      }
      existing.name ||= proposal.name;
      existing.category ||= proposal.category;
      existing.pinIds = [...new Set([...existing.pinIds, ...proposal.pinIds])];
      for (const view of CSV_IMAGE_VIEW_ORDER) {
        existing.imagePaths[view] = [...new Set([...existing.imagePaths[view], ...proposal.imagePaths[view]])];
      }
    }
  }
  if (!manifestModels.length && !pinProposals.size) {
    throw new Error("El ZIP debe incluir catalog.json o un CSV con producto, rutas de imagen y pins.");
  }

  const definitions = new Map<string, {
    id: string;
    name: string;
    category: string;
    images?: Record<string, unknown>;
    rootPrefix?: string;
  }>();
  for (const [index, model] of manifestModels.entries()) {
    const id = typeof model.id === "string" ? model.id.trim() : "";
    const normalizedId = id.toLocaleUpperCase();
    const csvProduct = pinProposals.get(normalizedId);
    const name = (typeof model.name === "string" ? model.name.trim() : "") || csvProduct?.name || "";
    const category = (typeof model.category === "string" ? model.category.trim() : "") || csvProduct?.category || "";
    const images = model.images && typeof model.images === "object" && !Array.isArray(model.images)
      ? model.images as Record<string, unknown>
      : undefined;
    if (!/^[A-Z0-9][A-Z0-9_-]{0,30}$/i.test(id) || !name || (!images && !csvProduct)) {
      throw new Error(`El modelo ${index + 1} de catalog.json tiene datos incompletos.`);
    }
    if (definitions.has(normalizedId)) throw new Error(`catalog.json repite el identificador ${id}.`);
    definitions.set(normalizedId, { id, name, category, images, rootPrefix: model.rootPrefix });
  }
  for (const [normalizedId, product] of pinProposals) {
    if (!definitions.has(normalizedId)) {
      if (!/^[A-Z0-9][A-Z0-9_-]{0,30}$/i.test(product.id) || !product.name) {
        throw new Error(`El producto ${product.id || normalizedId} del CSV no tiene un ID o nombre válido.`);
      }
      definitions.set(normalizedId, {
        id: product.id,
        name: product.name,
        category: product.category,
      });
    }
  }
  if (definitions.size > 100) throw new Error("El ZIP supera el máximo de 100 productos.");

  const imagePathsByBasename = new Map<string, string[]>();
  for (const path of extracted.keys()) {
    if (!IMAGE_PATH_PATTERN.test(path)) continue;
    const basename = path.split("/").at(-1)?.toLocaleLowerCase();
    if (!basename) continue;
    imagePathsByBasename.set(basename, [...(imagePathsByBasename.get(basename) ?? []), path]);
  }
  const resolveImage = (reference: string, rootPrefix = "") => {
    const safeReference = safeArchivePath(reference);
    if (!safeReference) throw new Error(`La ruta de imagen "${reference}" no es válida.`);
    const exactPaths = [...new Set([safeReference, `${rootPrefix}${safeReference}`])];
    let resolvedPath = exactPaths.find((path) => extracted.has(path));
    if (!resolvedPath) {
      const basename = safeReference.split("/").at(-1)?.toLocaleLowerCase();
      const matches = basename ? imagePathsByBasename.get(basename) ?? [] : [];
      if (matches.length > 1) throw new Error(`El CSV no identifica de forma única la imagen "${reference}".`);
      resolvedPath = matches[0];
    }
    if (!resolvedPath) throw new Error(`No se encontró dentro del ZIP la imagen "${reference}".`);
    const bytes = extracted.get(resolvedPath)!;
    const mimeType = imageMimeFromBytes(bytes);
    if (!mimeType) throw new Error(`La imagen "${resolvedPath}" no es PNG, JPG o WebP válido.`);
    return { path: resolvedPath, bytes, mimeType };
  };

  const models: CatalogShowroomModel[] = [];
  for (const [normalizedId, model] of definitions) {
    const csvProduct = pinProposals.get(normalizedId);
    const files: File[] = [];
    const imageViews: CatalogImageView[] = [];
    const usedViews = new Set<CatalogImageView>();
    const usedImagePaths = new Set<string>();
    const appendImage = (path: string, view: CatalogImageView) => {
      const image = resolveImage(path, model.rootPrefix);
      if (usedImagePaths.has(image.path)) return;
      if (files.length >= 20) throw new Error(`El producto ${model.id} supera el límite de 20 imágenes.`);
      const roleIndex = imageViews.filter((existingView) => existingView === view).length;
      const suffix = roleIndex > 0 ? `_${roleIndex + 1}` : "";
      const filename = `${model.id}_${view}${suffix}.${extensionForMime(image.mimeType)}`;
      files.push(new File([image.bytes.slice().buffer as ArrayBuffer], filename, { type: image.mimeType }));
      imageViews.push(view);
      usedViews.add(view);
      usedImagePaths.add(image.path);
    };

    for (const view of CSV_IMAGE_VIEW_ORDER) {
      for (const path of csvProduct?.imagePaths[view] ?? []) appendImage(path, view);
    }
    if (model.images) {
      for (const view of IMAGE_VIEWS) {
        if (usedViews.has(view.target)) continue;
        const reference = model.images[view.source];
        if (typeof reference === "string" && reference.trim()) appendImage(reference, view.target);
      }
    }
    if (!files.length) throw new Error(`El producto ${model.id} no tiene imágenes válidas para analizar.`);
    models.push({
      id: model.id,
      name: model.name,
      category: csvProduct?.category || model.category,
      files,
      imageViews,
      proposedPinIds: csvProduct?.pinIds ?? [],
    });
  }

  return models;
}
