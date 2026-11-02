import { strFromU8, Unzip, UnzipInflate, UnzipPassThrough } from "fflate";

export type CatalogShowroomModel = {
  id: string;
  name: string;
  category: string;
  files: File[];
  proposedPinIds: string[];
};

export type CatalogPinProposal = {
  category: string;
  pinIds: string[];
};

type CatalogManifest = {
  models?: Array<{
    id?: unknown;
    name?: unknown;
    category?: unknown;
    images?: Record<string, unknown>;
  }>;
};

const MAX_ARCHIVE_SIZE = 150 * 1024 * 1024;
const MAX_EXTRACTED_SIZE = 180 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 128;
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const MAX_METADATA_SIZE = 2 * 1024 * 1024;
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const IMAGE_VIEWS = ["white", "exploded", "installed"] as const;

class PinProposalCsvError extends Error {}

function safeArchivePath(path: string) {
  const normalized = path.replaceAll("\\", "/");
  if (
    normalized.startsWith("/")
    || /^[a-z]:/i.test(normalized)
    || normalized.split("/").some((part) => part === "..")
  ) return null;
  return normalized.split("/").filter(Boolean).join("/");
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

export function parseShowroomPinProposalCsv(source: string): Map<string, CatalogPinProposal> | null {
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
  const isProposal = productIndex >= 0
    && (primaryIndex >= 0 || additionalIndex >= 0 || allPinsIndex >= 0);
  if (!isProposal) return null;

  const proposals = new Map<string, { category: string; pinIds: Set<string> }>();
  const normalizeProductId = (value: string) => value.trim().toLocaleUpperCase();
  const pinIdsFromCell = (value: string) => value
    .split(/[|;]/)
    .map((pinId) => pinId.trim())
    .filter((pinId) => pinId.length > 0 && pinId.length <= 160);

  for (const values of rows.slice(1)) {
    const productId = normalizeProductId(values[productIndex] ?? "");
    if (!productId) continue;
    const category = categoryIndex >= 0 ? values[categoryIndex]?.trim() ?? "" : "";
    const proposal = proposals.get(productId) ?? { category: "", pinIds: new Set<string>() };
    if (category && proposal.category && category.toLocaleLowerCase() !== proposal.category.toLocaleLowerCase()) {
      throw new PinProposalCsvError(`El producto ${productId} tiene categorías web distintas en el CSV.`);
    }
    if (category) proposal.category = category;
    for (const columnIndex of [allPinsIndex, primaryIndex, additionalIndex]) {
      if (columnIndex >= 0) {
        for (const pinId of pinIdsFromCell(values[columnIndex] ?? "")) proposal.pinIds.add(pinId);
      }
    }
    proposals.set(productId, proposal);
  }

  if (!proposals.size) throw new PinProposalCsvError("El CSV de propuestas de pin no contiene productos.");
  return new Map([...proposals].map(([id, proposal]) => [id, {
    category: proposal.category,
    pinIds: [...proposal.pinIds],
  }]));
}

export async function readShowroomCatalogArchive(
  archive: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<CatalogShowroomModel[]> {
  if (!archive.name.toLowerCase().endsWith(".zip")) {
    throw new Error("Selecciona un archivo ZIP de catálogo.");
  }
  if (!archive.size || archive.size > MAX_ARCHIVE_SIZE) {
    throw new Error("El ZIP debe pesar menos de 150 MB.");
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
    const isPng = lowerPath.endsWith(".png");
    if (!safePath || (!isCatalog && !isCsv && !isPng)) {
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
        if (entryBytes > MAX_IMAGE_SIZE && isPng) {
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
          extractionError ??= new Error("El contenido descomprimido del ZIP supera el límite permitido.");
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
  if (manifests.length !== 1) {
    throw new Error("El ZIP debe incluir un único catalog.json.");
  }

  let manifest: CatalogManifest;
  try {
    manifest = JSON.parse(strFromU8(manifests[0][1])) as CatalogManifest;
  } catch {
    throw new Error("No se pudo leer catalog.json.");
  }
  if (!Array.isArray(manifest.models) || !manifest.models.length || manifest.models.length > 100) {
    throw new Error("catalog.json no contiene una lista válida de modelos.");
  }

  const csvEntries = [...extracted.entries()].filter(([path]) => path.toLowerCase().endsWith(".csv"));
  const pinProposalEntries: Array<[string, Map<string, CatalogPinProposal>]> = [];
  for (const [path, bytes] of csvEntries) {
    const filename = path.split("/").at(-1)?.toLocaleLowerCase() ?? "";
    const namedProposal = /pin|asign|assign/.test(filename);
    try {
      const proposals = parseShowroomPinProposalCsv(strFromU8(bytes));
      if (proposals) pinProposalEntries.push([path, proposals]);
      else if (namedProposal) throw new Error("El CSV de propuestas debe incluir las columnas producto y pins.");
    } catch (error) {
      if (namedProposal || error instanceof PinProposalCsvError) {
        throw error instanceof Error ? error : new Error("No se pudo leer el CSV de propuestas de pin.");
      }
    }
  }
  if (pinProposalEntries.length > 1) {
    throw new Error("El ZIP debe incluir un solo CSV de propuestas de pin.");
  }
  const pinProposals = pinProposalEntries[0]?.[1] ?? new Map<string, CatalogPinProposal>();
  const catalogModelIds = new Set(manifest.models.flatMap((model) =>
    typeof model.id === "string" && model.id.trim()
      ? [model.id.trim().toLocaleUpperCase()]
      : [],
  ));
  const unmatchedProposalIds = [...pinProposals.keys()].filter((id) => !catalogModelIds.has(id));
  if (unmatchedProposalIds.length) {
    throw new Error(`El CSV propone pins para productos que no están en catalog.json: ${unmatchedProposalIds.slice(0, 5).join(", ")}.`);
  }

  const manifestPath = manifests[0][0];
  const rootPrefix = manifestPath.slice(0, manifestPath.lastIndexOf("/") + 1);
  const seenIds = new Set<string>();
  const models: CatalogShowroomModel[] = [];

  for (const [index, model] of manifest.models.entries()) {
    const id = typeof model.id === "string" ? model.id.trim() : "";
    const name = typeof model.name === "string" ? model.name.trim() : "";
    const manifestCategory = typeof model.category === "string" ? model.category.trim() : "";
    if (!/^[A-Z0-9][A-Z0-9_-]{0,30}$/i.test(id) || !name || !manifestCategory || !model.images) {
      throw new Error(`El modelo ${index + 1} de catalog.json tiene datos incompletos.`);
    }
    if (seenIds.has(id)) throw new Error(`catalog.json repite el identificador ${id}.`);
    seenIds.add(id);

    const files: File[] = [];
    for (const view of IMAGE_VIEWS) {
      const relativePath = typeof model.images[view] === "string"
        ? safeArchivePath(model.images[view] as string)
        : null;
      if (!relativePath || relativePath.split("/").includes("..")) {
        throw new Error(`Falta la ruta de la vista "${view}" del modelo ${id}.`);
      }
      const bytes = extracted.get(`${rootPrefix}${relativePath}`);
      if (!bytes) throw new Error(`No se encontró la imagen "${view}" del modelo ${id}.`);
      if (
        bytes.length < PNG_SIGNATURE.length
        || PNG_SIGNATURE.some((value, signatureIndex) => bytes[signatureIndex] !== value)
      ) {
        throw new Error(`La imagen "${view}" del modelo ${id} no es un PNG válido.`);
      }
      files.push(new File([bytes.slice().buffer as ArrayBuffer], `${id}_${view}.png`, { type: "image/png" }));
    }
    const proposal = pinProposals.get(id.toLocaleUpperCase());
    models.push({
      id,
      name,
      category: proposal?.category || manifestCategory,
      files,
      proposedPinIds: proposal?.pinIds ?? [],
    });
  }

  return models;
}
