import { strFromU8, Unzip, UnzipInflate, UnzipPassThrough } from "fflate";

export type CatalogRailingModel = {
  id: string;
  name: string;
  category: string;
  files: File[];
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
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const IMAGE_VIEWS = ["white", "exploded", "installed"] as const;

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

export async function readModernRailingArchive(
  archive: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<CatalogRailingModel[]> {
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
    const isPng = lowerPath.endsWith(".png");
    if (!safePath || (!isCatalog && !isPng)) {
      entry.terminate();
      return;
    }
    if (extracted.has(safePath)) {
      extractionError ??= new Error(`El ZIP repite el archivo "${safePath}".`);
      entry.terminate();
      return;
    }
    if (entry.originalSize && entry.originalSize > MAX_EXTRACTED_SIZE) {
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

  const manifestPath = manifests[0][0];
  const rootPrefix = manifestPath.slice(0, manifestPath.lastIndexOf("/") + 1);
  const seenIds = new Set<string>();
  const models: CatalogRailingModel[] = [];

  for (const [index, model] of manifest.models.entries()) {
    const id = typeof model.id === "string" ? model.id.trim() : "";
    const name = typeof model.name === "string" ? model.name.trim() : "";
    const category = typeof model.category === "string" ? model.category.trim() : "";
    if (!/^[A-Z0-9][A-Z0-9_-]{0,30}$/i.test(id) || !name || !category || !model.images) {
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
    models.push({ id, name, category, files });
  }

  return models;
}
