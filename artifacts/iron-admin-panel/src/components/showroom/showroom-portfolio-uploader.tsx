import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Archive, ImagePlus, LoaderCircle, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Progress } from "@workspace/iron-transformation-design-system/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { adminRequest, SessionExpiredError, uploadImage } from "./showroom-model";
import { readShowroomCatalogArchive, SHOWROOM_ARCHIVE_LIMIT_MB } from "./showroom-portfolio-zip";
import { portfolioCollectionForCategory, workSaveBlockers } from "./showroom-work-validation";

type PinOption = {
  id: string;
  sceneId: string;
  hotspotId: string;
  roomName: string;
  pinLabel: string;
  category: string;
  subcategory: string;
  visible: boolean;
};
type Collection = { slug: string; nameEn: string; nameEs: string; isActive?: boolean };
type ImageViewType = "product" | "installed" | "details" | "assembly" | "pattern" | "unknown";
type Analysis = {
  titleEn: string;
  titleEs: string;
  descriptionEn: string;
  descriptionEs: string;
  type: string;
  style: string;
  material: string;
  imageViews: ImageViewType[];
};
type PinAssignmentSource = "pending" | "ai" | "manual";
type WorkDraft = Analysis & {
  id: string;
  files: File[];
  sourceModelId?: string;
  sourceModelName?: string;
  pinIds: string[];
  proposedPinIds: string[];
  pinAssignmentSource: PinAssignmentSource;
  pinConfidenceById: Record<string, number>;
  pinSuggestions: Array<{ id: string; label: string; confidence: number; eligible: boolean }>;
  pinCandidateCount: number | null;
  pinReason: string;
  collectionSlug: string;
  city: string;
  installationStatus: "planned" | "in_progress" | "completed";
  analysisComplete: boolean;
  analyzing: boolean;
  error: string;
};
type PortfolioWorkAnalysis = Analysis & {
  assignments: Array<{ targetId: string; confidence: number }>;
  pinSuggestions: Array<{ targetId: string; pinLabel: string; confidence: number; eligible: boolean }>;
  candidateCount: number;
  pinReason: string;
};

const labelClass = "block text-xs font-semibold text-foreground";
const emptyAnalysis = (): Analysis => ({
  titleEn: "",
  titleEs: "",
  descriptionEn: "",
  descriptionEs: "",
  type: "",
  style: "",
  material: "",
  imageViews: [],
});
type WorkDestination = Pick<WorkDraft, "collectionSlug">;
const newWork = (destination: Partial<WorkDestination> = {}): WorkDraft => ({
  ...emptyAnalysis(),
  id: crypto.randomUUID(),
  files: [],
  pinIds: [],
  proposedPinIds: [],
  pinAssignmentSource: "pending",
  pinConfidenceById: {},
  pinSuggestions: [],
  pinCandidateCount: null,
  pinReason: "",
  collectionSlug: destination.collectionSlug ?? "",
  city: "",
  installationStatus: "completed",
  analysisComplete: false,
  analyzing: false,
  error: "",
});

function portfolioCollectionForPin(pin: PinOption) {
  const preset = portfolioPresetForPin(pin);
  return preset?.slug ?? "";
}

function portfolioPresetForPin(pin: PinOption) {
  // The pin's explicit family takes precedence over incidental room names.
  const category = portfolioCollectionForCategory(pin.category)
    || portfolioCollectionForCategory(`${pin.subcategory} ${pin.pinLabel} ${pin.roomName}`);
  if (category === "stairs") {
    return { slug: "stairs", nameEn: "Iron Staircase Projects", nameEs: "Proyectos de escaleras de hierro" };
  }
  if (category === "iron-doors") {
    return { slug: "iron-doors", nameEn: "Iron Door Projects", nameEs: "Proyectos de puertas de hierro" };
  }
  if (category === "gates") {
    return { slug: "gates", nameEn: "Iron Gate Projects", nameEs: "Proyectos de portones de hierro" };
  }
  if (category === "fencing") {
    return { slug: "fencing", nameEn: "Iron Fencing Projects", nameEs: "Proyectos de cercas de hierro" };
  }
  if (category === "lighting") {
    return { slug: "lighting", nameEn: "Iron Lighting Projects", nameEs: "Proyectos de iluminación en hierro" };
  }
  if (category === "railings") {
    return { slug: "railings", nameEn: "Iron Railing Projects", nameEs: "Proyectos de barandales de hierro" };
  }
  return null;
}

function normalizePinSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function pinSearchText(pin: PinOption) {
  const categoryTerms = pin.category.toLowerCase() === "lighting"
    ? "luz luces lampara lamparas iluminacion luminaria luminarias"
    : "";
  return normalizePinSearch([
    pin.roomName,
    pin.pinLabel,
    pin.category,
    pin.subcategory,
    categoryTerms,
  ].join(" "));
}

async function compressImages(files: File[]) {
  if (!files.length) throw new Error("Agrega al menos una imagen.");
  if (files.length > 20) throw new Error("Cada trabajo admite hasta 20 imágenes.");
  const bitmaps: ImageBitmap[] = [];
  try {
    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error(`"${file.name}" debe ser JPG, PNG o WebP.`);
      }
      if (file.size > 8 * 1024 * 1024) throw new Error(`"${file.name}" supera el límite de 8 MB.`);
      bitmaps.push(await createImageBitmap(file));
    }
    const columns = Math.min(4, Math.ceil(Math.sqrt(bitmaps.length)));
    const tileWidth = 320;
    const tileHeight = 250;
    const rows = Math.ceil(bitmaps.length / columns);
    const canvas = document.createElement("canvas");
    canvas.width = columns * tileWidth;
    canvas.height = rows * tileHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la lámina de imágenes.");
    bitmaps.forEach((bitmap, index) => {
      const x = index % columns * tileWidth;
      const y = Math.floor(index / columns) * tileHeight;
      context.fillStyle = "#f3f1ec";
      context.fillRect(x, y, tileWidth, tileHeight);
      const maxWidth = tileWidth - 20;
      const maxHeight = tileHeight - 42;
      const scale = Math.min(maxWidth / bitmap.width, maxHeight / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, x + (tileWidth - width) / 2, y + 6 + (maxHeight - height) / 2, width, height);
      context.fillStyle = "#ffffff";
      context.fillRect(x + 6, y + tileHeight - 30, tileWidth - 12, 24);
      context.fillStyle = "#17202a";
      context.font = "12px sans-serif";
      context.fillText(`${index + 1}. ${files[index].name}`, x + 12, y + tileHeight - 14, tileWidth - 24);
    });
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("No se pudo comprimir la lámina.")), "image/jpeg", 0.8);
    });
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo leer la lámina."));
      reader.onerror = () => reject(new Error("No se pudo leer la lámina."));
      reader.readAsDataURL(blob);
    });
    const separator = dataUrl.indexOf(",");
    if (separator < 0) throw new Error("La lámina de imágenes no es válida.");
    return {
      imageData: dataUrl.slice(separator + 1),
      mimeType: blob.type,
      imageLabels: files.map((file, index) => `${index + 1}. ${file.name}`),
    };
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }
}

function ImagePreview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setSrc(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return (
    <figure className="relative aspect-video overflow-hidden border border-border bg-background">
      {src && <img src={src} alt={file.name} className="h-full w-full object-contain" />}
      <figcaption className="absolute inset-x-0 bottom-0 truncate bg-background/90 px-2 py-1 text-xs">{file.name}</figcaption>
      <Button
        type="button"
        size="icon"
        variant="secondary"
        className="absolute right-2 top-2"
        onClick={onRemove}
        aria-label={`Quitar foto ${file.name}`}
        title={`Quitar ${file.name}`}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </figure>
  );
}

export function ShowroomPortfolioUploader({
  pins,
  pinSourceIsPublished,
  onSessionExpired,
  onProjectsCreated,
}: {
  pins: PinOption[];
  pinSourceIsPublished: boolean;
  onSessionExpired: () => void;
  onProjectsCreated: () => Promise<void>;
}) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [rows, setRows] = useState<WorkDraft[]>([newWork()]);
  const [collectionsError, setCollectionsError] = useState("");
  const [saveProgress, setSaveProgress] = useState<{ done: number; total: number } | null>(null);
  const [notice, setNotice] = useState("");
  const [archiveError, setArchiveError] = useState("");
  const [selectedArchive, setSelectedArchive] = useState<{ name: string; size: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [creatingCollectionSlug, setCreatingCollectionSlug] = useState("");
  const [lastDestination, setLastDestination] = useState<WorkDestination>({ collectionSlug: "" });
  const [pinSearchTerms, setPinSearchTerms] = useState<Record<string, string>>({});
  const [archiveProgress, setArchiveProgress] = useState<number | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState<{ done: number; total: number } | null>(null);
  const archiveInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    adminRequest<Collection[]>("/portfolio/collections/admin")
      .then((result) => { if (mounted) setCollections(result.filter((collection) => collection.isActive !== false)); })
      .catch((cause) => {
        if (cause instanceof SessionExpiredError) onSessionExpired();
        else if (mounted) setCollectionsError(cause instanceof Error ? cause.message : "No se pudieron cargar los portfolios.");
      });
    return () => { mounted = false; };
  }, [onSessionExpired]);

  const pinsById = useMemo(() => new Map(pins.map((pin) => [pin.id, pin])), [pins]);
  const patchRow = (id: string, patch: Partial<WorkDraft>) =>
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row));
  const createPortfolioForPin = async (row: WorkDraft, pin: PinOption) => {
    const preset = portfolioPresetForPin(pin);
    if (!preset || creatingCollectionSlug || saving) return;
    const assignCollectionToRows = (collectionSlug: string) => {
      setRows((current) => current.map((item) =>
        item.id === row.id || (row.sourceModelId && item.sourceModelId
          && portfolioCollectionForCategory(item.type) === collectionSlug)
          ? { ...item, collectionSlug }
          : item,
      ));
    };
    const existing = collections.find((collection) => collection.slug === preset.slug);
    if (existing) {
      assignCollectionToRows(existing.slug);
      setLastDestination({ collectionSlug: existing.slug });
      return;
    }
    setCreatingCollectionSlug(preset.slug);
    setCollectionsError("");
    try {
      const created = await adminRequest<Collection>("/portfolio/collections", {
        method: "POST",
        body: JSON.stringify({ ...preset, sortOrder: collections.length, isActive: true }),
      });
      setCollections((current) => [...current.filter((collection) => collection.slug !== created.slug), created]);
      assignCollectionToRows(created.slug);
      setLastDestination({ collectionSlug: created.slug });
      setNotice(`Portfolio creado: ${created.nameEs} / ${created.nameEn}.`);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) {
        onSessionExpired();
      } else {
        setCollectionsError(cause instanceof Error ? cause.message : "No se pudo crear el portfolio.");
      }
    } finally {
      setCreatingCollectionSlug("");
    }
  };
  const updateFiles = (row: WorkDraft, event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;
    const preserveCurrentPins = row.pinAssignmentSource === "manual";
    patchRow(row.id, {
      files: [...row.files, ...selected].slice(0, 20),
      analysisComplete: false,
      error: "",
      pinIds: preserveCurrentPins ? row.pinIds : [],
      pinAssignmentSource: preserveCurrentPins ? row.pinAssignmentSource : "pending",
      pinConfidenceById: {},
      pinSuggestions: [],
      pinCandidateCount: null,
      pinReason: "",
    });
  };

  const analyze = async (row: WorkDraft): Promise<boolean> => {
    patchRow(row.id, { analyzing: true, error: "" });
    try {
      const image = await compressImages(row.files);
      const analysis = await adminRequest<PortfolioWorkAnalysis>(
        "/admin/showroom/analyze-portfolio-work",
        {
          method: "POST",
          body: JSON.stringify({
            ...image,
            collectionSlug: row.collectionSlug || undefined,
            proposedPinIds: row.pinAssignmentSource === "manual" ? row.pinIds : row.proposedPinIds,
            catalogModelName: row.sourceModelId && row.sourceModelName
              ? `${row.sourceModelId} · ${row.sourceModelName}`
              : undefined,
          }),
        },
      );
      const keepCatalogId = (title: string) => {
        if (!row.sourceModelId || !row.sourceModelName) return title;
        const identity = `${row.sourceModelId} · ${row.sourceModelName}`;
        const normalizedTitle = normalizePinSearch(title);
        return normalizedTitle.includes(normalizePinSearch(row.sourceModelId))
          && normalizedTitle.includes(normalizePinSearch(row.sourceModelName))
          ? title
          : `${identity} — ${title}`;
      };
      const confidentAssignments = analysis.assignments.filter((assignment) => pinsById.has(assignment.targetId));
      const preserveManualPins = !confidentAssignments.length
        && row.pinAssignmentSource === "manual"
        && row.pinIds.length > 0;
      const selectedPinIds = confidentAssignments.length
        ? confidentAssignments.map((assignment) => assignment.targetId)
        : preserveManualPins ? row.pinIds : [];
      const primaryPin = selectedPinIds.length ? pinsById.get(selectedPinIds[0]) : undefined;
      const suggestedCollection = row.collectionSlug
        || portfolioCollectionForCategory(row.type)
        || portfolioCollectionForCategory(analysis.type)
        || (primaryPin ? portfolioCollectionForPin(primaryPin) : "");
      patchRow(row.id, {
        descriptionEn: analysis.descriptionEn,
        descriptionEs: analysis.descriptionEs,
        type: analysis.type,
        style: analysis.style,
        material: analysis.material,
        titleEn: keepCatalogId(analysis.titleEn),
        titleEs: keepCatalogId(analysis.titleEs),
        imageViews: row.sourceModelId ? row.imageViews : analysis.imageViews,
        pinIds: selectedPinIds,
        pinAssignmentSource: confidentAssignments.length ? "ai" : preserveManualPins ? "manual" : "pending",
        pinConfidenceById: Object.fromEntries(confidentAssignments.map(({ targetId, confidence }) => [targetId, confidence])),
        pinSuggestions: analysis.pinSuggestions.map((suggestion) => ({
          id: suggestion.targetId,
          label: suggestion.pinLabel,
          confidence: suggestion.confidence,
          eligible: suggestion.eligible,
        })),
        pinCandidateCount: analysis.candidateCount,
        pinReason: analysis.pinReason,
        collectionSlug: suggestedCollection,
        analysisComplete: true,
        analyzing: false,
      });
      return true;
    } catch (cause) {
      if (cause instanceof SessionExpiredError) {
        onSessionExpired();
        patchRow(row.id, { analyzing: false, error: "La sesión expiró. Inicia sesión y vuelve a intentarlo." });
        return false;
      }
      patchRow(row.id, { analyzing: false, error: cause instanceof Error ? cause.message : "No se pudo analizar este trabajo." });
      return false;
    }
  };

  const runAnalysisBatch = async (targets: WorkDraft[]) => {
    const withPhotos = targets.filter((row) => row.files.length && !row.analysisComplete);
    if (!withPhotos.length) return { total: 0, succeeded: 0 };

    setNotice(`La IA está analizando ${withPhotos.length} modelos en lote.`);
    setAnalysisProgress({ done: 0, total: withPhotos.length });
    let nextIndex = 0;
    let done = 0;
    let succeeded = 0;
    const worker = async () => {
      while (nextIndex < withPhotos.length) {
        const row = withPhotos[nextIndex++];
        if (await analyze(row)) succeeded += 1;
        done += 1;
        setAnalysisProgress({ done, total: withPhotos.length });
      }
    };
    await Promise.all([worker(), worker()]);
    setAnalysisProgress(null);
    return { total: withPhotos.length, succeeded };
  };

  const importArchive = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const archive = input.files?.[0];
    if (!archive || saving || archiveProgress !== null || analysisProgress) return;
    setSelectedArchive({ name: archive.name, size: archive.size });
    setArchiveError("");
    setArchiveProgress(0);
    setNotice(`Abriendo ${archive.name} (${(archive.size / 1024 / 1024).toFixed(1)} MB)…`);
    try {
      const models = await readShowroomCatalogArchive(archive, (loaded, total) => {
        setArchiveProgress(Math.round((loaded / total) * 100));
      });
      // A mixed package can introduce a family (for example Lighting) whose
      // portfolio does not exist yet. Create only its collection, never move
      // the other imported families into that same portfolio.
      const availableCollections = await adminRequest<Collection[]>("/portfolio/collections/admin");
      for (const category of new Set(models.map((model) => model.category))) {
        const slug = portfolioCollectionForCategory(category);
        if (!slug || availableCollections.some((collection) => collection.slug === slug)) continue;
        const pin = pins.find((candidate) => portfolioCollectionForCategory(candidate.category) === slug);
        const preset = pin && portfolioPresetForPin(pin);
        if (!preset) throw new Error(`No hay un portfolio compatible con la categoría ${category}.`);
        try {
          const created = await adminRequest<Collection>("/portfolio/collections", {
            method: "POST",
            body: JSON.stringify({ ...preset, sortOrder: availableCollections.length, isActive: true }),
          });
          availableCollections.push(created);
        } catch (cause) {
          if (cause instanceof SessionExpiredError) throw cause;
          // Another admin/import may have created this same family meanwhile.
          const refreshed = await adminRequest<Collection[]>("/portfolio/collections/admin");
          const existing = refreshed.find((collection) => collection.slug === slug);
          if (!existing) throw cause;
          availableCollections.push(existing);
        }
      }
      setCollections(availableCollections);
      let unmatchedProposalCount = 0;
      const importedRows = models.map((model) => {
        const collectionSlug = portfolioCollectionForCategory(model.category);
        const proposedPinIds = model.proposedPinIds.filter((pinId) => {
          const destination = pinsById.get(pinId);
          const available = Boolean(destination?.visible);
          if (!available) unmatchedProposalCount += 1;
          return available;
        });
        return {
          ...newWork({ collectionSlug }),
          files: model.files,
          sourceModelId: model.id,
          sourceModelName: model.name,
          imageViews: model.imageViews,
          pinIds: [],
          proposedPinIds,
          pinAssignmentSource: "pending" as const,
          type: model.category,
          style: "Modern",
          material: "",
          city: "",
          installationStatus: "planned" as const,
        };
      });
      setRows((current) => [
        ...current.filter((row) => row.files.length || row.titleEn.trim() || row.titleEs.trim()),
        ...importedRows,
      ]);
      const missingCollections = importedRows.filter((row) => !row.collectionSlug).length;
      const proposalModelCount = models.filter((model) => model.proposedPinIds.length > 0).length;
      const importSummary =
        `ZIP leído: ${models.length} modelos y ${models.reduce((total, model) => total + model.files.length, 0)} imágenes. `
        + (proposalModelCount
          ? `El CSV incluye propuestas para ${proposalModelCount} productos; la IA las evaluará y podrá sumar otros pins compatibles.`
          : "El CSV no propone pins; la IA elegirá los compatibles al analizar las fotos.")
        + (unmatchedProposalCount ? ` Se ignoraron ${unmatchedProposalCount} pins inexistentes u ocultos.` : "")
        + (missingCollections ? ` Falta seleccionar el portfolio para ${missingCollections}.` : "")
        + " Los diseños quedan planificados y no se publican en el mapa.";
      setNotice(`${importSummary} Iniciando el análisis automático con IA.`);
      setArchiveProgress(null);
      const result = await runAnalysisBatch(importedRows);
      setNotice(
        `${importSummary} Análisis automático con IA: ${result.succeeded} de ${result.total} modelos completados.`
        + (result.total - result.succeeded ? ` ${result.total - result.succeeded} fallaron; revisa el error del modelo y vuelve a analizarlos.` : ""),
      );
    } catch (cause) {
      setNotice("");
      setArchiveError(cause instanceof Error ? cause.message : "No se pudo importar el ZIP.");
    } finally {
      setArchiveProgress(null);
      input.value = "";
    }
  };

  const analyzeAll = async () => {
    if (analysisProgress || saving) return;
    const result = await runAnalysisBatch(rows);
    if (!result.total) {
      setNotice("No hay modelos pendientes de análisis.");
      return;
    }
    setNotice(
      `${result.succeeded} de ${result.total} modelos analizados con IA.`
      + (result.total - result.succeeded ? ` ${result.total - result.succeeded} fallaron; revisa el error de cada modelo.` : ""),
    );
  };

  const availablePinIds = new Set(pinsById.keys());
  const saveCandidates = rows.map((row) => ({
    ...row,
    collectionSlug: row.collectionSlug || portfolioCollectionForCategory(row.type)
      || (row.pinIds[0] && pinsById.has(row.pinIds[0]) ? portfolioCollectionForPin(pinsById.get(row.pinIds[0])!) : ""),
  }));
  const readyRows = saveCandidates.filter((row) => !row.analyzing && !workSaveBlockers(row, availablePinIds).length);
  const blockedRows = saveCandidates.filter((row) => row.files.length && workSaveBlockers(row, availablePinIds).length);
  const pendingAnalysisCount = rows.filter((row) => row.files.length && !row.analysisComplete).length;
  const photoWorkCount = rows.filter((row) => row.files.length > 0).length;

  const saveAll = async () => {
    if (saving || !readyRows.length) return;
    setSaving(true);
    setNotice("");
    setSaveProgress({ done: 0, total: readyRows.length });
    const savedIds = new Set<string>();
    try {
      for (let index = 0; index < readyRows.length; index += 1) {
        const row = readyRows[index];
        const assignedPins = row.pinIds.flatMap((pinId) => {
          const pin = pinsById.get(pinId);
          return pin ? [pin] : [];
        });
        if (!assignedPins.length || assignedPins.length !== row.pinIds.length) {
          throw new Error("Uno de los pins seleccionados ya no existe. Recarga el showroom.");
        }
        const primaryPin = assignedPins[0];
        if (!collections.some((collection) => collection.slug === row.collectionSlug)) {
          const preset = assignedPins.map(portfolioPresetForPin).find((entry) => entry?.slug === row.collectionSlug);
          if (!preset) throw new Error(`No se encontró el portfolio "${row.collectionSlug}". Selecciona un portfolio disponible.`);
          const existing = await adminRequest<Collection[]>("/portfolio/collections/admin");
          const collection = existing.find((entry) => entry.slug === row.collectionSlug)
            ?? await adminRequest<Collection>("/portfolio/collections", {
              method: "POST",
              body: JSON.stringify({ ...preset, sortOrder: existing.length, isActive: true }),
            });
          setCollections((current) => [...current.filter((entry) => entry.slug !== collection.slug), collection]);
        }
        const imageUrls: string[] = [];
        for (const file of row.files) imageUrls.push(await uploadImage(file));
        const imageViews = imageUrls.map((imageUrl, imageIndex) => ({
          imageUrl,
          type: row.imageViews[imageIndex] ?? "unknown",
        }));
        await adminRequest("/portfolio", {
          method: "POST",
          body: JSON.stringify({
            title: row.titleEn.trim(),
            titleEn: row.titleEn.trim(),
            titleEs: row.titleEs.trim(),
            type: row.type.trim(),
            style: row.style.trim(),
            material: row.material.trim(),
            city: row.city.trim(),
            description: row.descriptionEn.trim(),
            descriptionEn: row.descriptionEn.trim(),
            descriptionEs: row.descriptionEs.trim(),
            galleryImages: imageUrls,
            beforeImages: [],
            afterImages: [],
            collectionSlugs: [row.collectionSlug],
            pageSlugs: [],
            installationStatus: row.installationStatus,
            mapPublished: false,
            showroomSceneId: primaryPin.sceneId,
            showroomHotspotId: primaryPin.hotspotId,
            showroomPinIds: assignedPins.map((pin) => pin.id),
            showroomImageViews: imageViews,
          }),
        });
        savedIds.add(row.id);
        setRows((current) => current.filter((item) => item.id !== row.id));
        setSaveProgress({ done: index + 1, total: readyRows.length });
      }
      await onProjectsCreated();
       setNotice(`${savedIds.size} ${savedIds.size === 1 ? "trabajo guardado" : "trabajos guardados"} en sus portfolios y vinculado(s) a todos los pins seleccionados del showroom.`);
      if (!rows.some((row) => !savedIds.has(row.id))) setRows([newWork(lastDestination)]);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) onSessionExpired();
      setNotice(savedIds.size
        ? `${savedIds.size} trabajo(s) se guardaron; el siguiente no pudo completarse. Revisa el mensaje de error y vuelve a intentarlo.`
        : "");
      setRows((current) => current.map((row) => readyRows.some((ready) => ready.id === row.id)
        ? { ...row, error: cause instanceof Error ? cause.message : "No se pudo guardar el trabajo." }
        : row));
    } finally {
      setSaving(false);
      setSaveProgress(null);
    }
  };

  return (
    <section className="space-y-6 border border-border bg-card p-4 sm:p-6" data-testid="showroom-portfolio-uploader" aria-labelledby="showroom-portfolio-uploader-title">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Portfolio + showroom</p>
          <h2 id="showroom-portfolio-uploader-title" className="mt-1 text-xl font-semibold">Carga de trabajos</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Sube trabajos individuales o importa un catálogo ZIP. Al terminar la importación, la IA analiza automáticamente las fotos, asigna cada trabajo a todos sus pins compatibles y propone los datos bilingües antes de guardarlos en sus portfolios.
          </p>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            Si el ZIP incluye un CSV con `producto`, `categoria_web` y `todos_los_pines_ids` —o con `pin_principal_id` y `pines_adicionales_ids`—, esos pins se proponen primero; la IA los comprueba con las fotos.
          </p>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            {pinSourceIsPublished
              ? "Los destinos corresponden a la versión publicada del showroom."
              : "Todavía no hay una versión publicada: los trabajos aparecerán cuando publiques el showroom."}
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <span className="border border-border px-3 py-2 font-mono text-xs text-muted-foreground" aria-label={`${pins.length} pines existentes disponibles`}>
            {pins.length} pines disponibles
          </span>
          <input
            ref={archiveInputRef}
            data-testid="input-showroom-catalog-zip"
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            disabled={archiveProgress !== null || saving || Boolean(analysisProgress)}
            onChange={(event) => void importArchive(event)}
            aria-label="Importar catálogo ZIP"
          />
          <Button
            type="button"
            variant="outline"
            disabled={archiveProgress !== null || saving || Boolean(analysisProgress)}
            onClick={() => archiveInputRef.current?.click()}
            aria-busy={archiveProgress !== null}
            data-testid="button-import-showroom-catalog"
          >
            {archiveProgress !== null
              ? <LoaderCircle className="animate-spin" aria-hidden="true" />
              : <Archive aria-hidden="true" />}
            {archiveProgress !== null ? `Leyendo ZIP ${archiveProgress}%` : "Importar catálogo ZIP"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!rows.some((row) => row.files.length && !row.analysisComplete) || saving || Boolean(analysisProgress)}
            onClick={() => void analyzeAll()}
            aria-busy={Boolean(analysisProgress)}
          >
            {analysisProgress
              ? <LoaderCircle className="animate-spin" aria-hidden="true" />
              : <Sparkles aria-hidden="true" />}
            {analysisProgress
              ? `Analizando ${analysisProgress.done}/${analysisProgress.total}`
              : pendingAnalysisCount
                ? `Analizar lote con IA (${pendingAnalysisCount})`
                : photoWorkCount
                  ? "Análisis completo · 0 pendientes"
                  : "Añade fotos para analizar"}
          </Button>
        </div>
      </header>
      <div className="space-y-2" data-testid="showroom-import-feedback">
        <p className="text-xs text-muted-foreground">
          ZIP de hasta {SHOWROOM_ARCHIVE_LIMIT_MB} MB · hasta 100 productos · PNG, JPG o WebP de hasta 8 MB por imagen.
        </p>
        {selectedArchive && (
          <p className="break-words text-sm font-medium" data-testid="showroom-selected-archive">
            Archivo seleccionado: {selectedArchive.name} · {(selectedArchive.size / 1024 / 1024).toFixed(1)} MB
          </p>
        )}
        {archiveProgress !== null && (
          <div role="status" aria-live="polite" className="border border-border bg-background p-3 text-sm" data-testid="showroom-archive-progress">
            Leyendo el ZIP: {archiveProgress}%.
            <Progress className="mt-2" value={archiveProgress} aria-valuenow={archiveProgress} aria-label="Progreso de lectura del ZIP" />
          </div>
        )}
        {archiveError && (
          <p role="alert" className="border border-destructive bg-destructive/5 p-3 text-sm text-destructive" data-testid="showroom-archive-error">
            No se pudo cargar el ZIP: {archiveError} No se guardó ningún producto.
          </p>
        )}
        {notice && (
          <p role="status" aria-live="polite" className="border border-primary/30 bg-primary/5 p-3 text-sm text-primary" data-testid="showroom-uploader-notice">
            {notice}
          </p>
        )}
      </div>
      <p className="border border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
        Los diseños importados desde un catálogo se guardan como planificados, sin inventar ciudad ni marcarlos como instalaciones reales; tampoco se publican en el mapa.
      </p>

      {collectionsError && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{collectionsError}</p>}
      {!pins.length && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">No se encontraron pines en las salas actuales. No se puede guardar sin elegir un destino real.</p>}
      {collections.length === 0 && !collectionsError && <p role="status" aria-live="polite" className="border border-border p-3 text-sm text-muted-foreground">Cargando colecciones del portfolio…</p>}

      <div className="space-y-4">
        {rows.map((row, index) => {
          const assignedPins = row.pinIds.flatMap((pinId) => {
            const match = pinsById.get(pinId);
            return match ? [match] : [];
          });
          const pin = assignedPins[0];
          const collection = collections.find((entry) => entry.slug === row.collectionSlug);
          const collectionLabel = collection ? `${collection.nameEs} / ${collection.nameEn}` : "Selecciona portfolio";
          const pinPortfolioPreset = pin ? portfolioPresetForPin(pin) : null;
          const pinPortfolioExists = Boolean(pinPortfolioPreset && collections.some((entry) => entry.slug === pinPortfolioPreset.slug));
          const pinSearchTerm = pinSearchTerms[row.id] ?? "";
          const visiblePins = pins.filter((option) => pinSearchText(option).includes(normalizePinSearch(pinSearchTerm)));
          const blockers = workSaveBlockers(saveCandidates[index], availablePinIds);
          const rowCard = (
            <article key={row.id} className="space-y-6 border border-border bg-background p-4 sm:p-5" data-testid={`showroom-work-draft-${index + 1}`} aria-labelledby={`showroom-work-title-${row.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center border border-border font-mono text-xs text-muted-foreground" aria-hidden="true">{index + 1}</span>
                  <h3 id={`showroom-work-title-${row.id}`} className="text-base font-semibold">
                    {row.sourceModelId && row.sourceModelName
                      ? `${row.sourceModelId} · ${row.sourceModelName}`
                      : `Trabajo ${index + 1}`}
                  </h3>
                </div>
                {rows.length > 1 && (
                  <Button type="button" size="sm" variant="ghost" disabled={saving || row.analyzing} onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))} aria-label={`Quitar trabajo ${index + 1}`}>
                    <Trash2 aria-hidden="true" /> Quitar trabajo
                  </Button>
                )}
              </div>

              <section className="space-y-3" aria-labelledby={`showroom-destination-heading-${row.id}`}>
                <div>
                  <h4 id={`showroom-destination-heading-${row.id}`} className="text-sm font-semibold">Destino</h4>
                  <p className="mt-1 text-xs text-muted-foreground">La IA asigna el pin a partir de las fotos. Puedes corregirlo aquí; el portfolio se selecciona por separado.</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <details className="border border-border" data-testid={`details-showroom-pin-overrides-${row.id}`}>
                    <summary className="cursor-pointer px-3 py-2 text-xs font-semibold" data-testid={`summary-showroom-pin-overrides-${row.id}`}>
                      Corregir pins manualmente (opcional) · {assignedPins.length} asignados
                    </summary>
                    <div className="space-y-2 border-t border-border p-3">
                      <label className={labelClass} htmlFor={`showroom-pin-search-${row.id}`}>Buscar pins existentes</label>
                      <Input
                        id={`showroom-pin-search-${row.id}`}
                        data-testid={`input-showroom-pin-search-${row.id}`}
                        type="search"
                        value={pinSearchTerm}
                        onChange={(event) => setPinSearchTerms((current) => ({ ...current, [row.id]: event.target.value }))}
                        placeholder="Luces, luminarias, geometría…"
                        aria-label={`Buscar sala o pin para trabajo ${index + 1}`}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        {pinSearchTerm
                          ? `${visiblePins.length} ${visiblePins.length === 1 ? "destino encontrado" : "destinos encontrados"}`
                          : `${pins.length} destinos disponibles`}
                      </p>
                      <div className="max-h-60 space-y-1 overflow-y-auto border border-border p-2" role="group" aria-label={`Seleccionar uno o varios pins para trabajo ${index + 1}`}>
                        {visiblePins.map((option) => {
                          const selected = row.pinIds.includes(option.id);
                          const confidence = row.pinConfidenceById[option.id];
                          return (
                            <label key={option.id} className="flex cursor-pointer items-start gap-2 border-b border-border/60 px-2 py-2 last:border-b-0">
                              <Checkbox
                                checked={selected}
                                disabled={saving || row.analyzing}
                                data-testid={`checkbox-showroom-pin-${row.id}-${option.id}`}
                                onCheckedChange={(checked) => {
                                  const nextPinIds = checked === true
                                    ? [...new Set([...row.pinIds, option.id])]
                                    : row.pinIds.filter((id) => id !== option.id);
                                  const nextPrimary = nextPinIds.length ? pinsById.get(nextPinIds[0]) : undefined;
                                  const collectionSlug = nextPrimary
                                    ? portfolioCollectionForPin(nextPrimary) || row.collectionSlug
                                    : row.collectionSlug;
                                  setLastDestination({ collectionSlug });
                                  patchRow(row.id, {
                                    pinIds: nextPinIds,
                                    proposedPinIds: nextPinIds,
                                    collectionSlug,
                                    pinAssignmentSource: nextPinIds.length ? "manual" : "pending",
                                    pinConfidenceById: {},
                                    pinSuggestions: [],
                                    pinCandidateCount: null,
                                    pinReason: nextPinIds.length ? "Pins seleccionados manualmente." : "",
                                    ...(nextPrimary ? { type: `${nextPrimary.category} · ${nextPrimary.subcategory || nextPrimary.pinLabel}` } : {}),
                                  });
                                }}
                              />
                              <span className="min-w-0 text-xs">
                                <span className="block font-medium">{option.roomName} · {option.subcategory || option.pinLabel}</span>
                                <span className="block text-muted-foreground">
                                  {option.category}{option.visible ? "" : " · Oculto"}{confidence !== undefined ? ` · IA ${Math.round(confidence * 100)}%` : ""}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                        {!visiblePins.length && (
                          <p className="px-2 py-3 text-xs text-muted-foreground">No hay pins que coincidan. Prueba con el nombre de la sala, la categoría o la subcategoría.</p>
                        )}
                      </div>
                    </div>
                  </details>
                  {assignedPins.length > 0 && (
                    <p id={`showroom-pin-status-${row.id}`} role="status" className="text-xs text-muted-foreground">
                      {row.pinAssignmentSource === "ai"
                        ? "Asignación automática de IA"
                        : "Selección manual"}: {assignedPins.length} {assignedPins.length === 1 ? "pin" : "pins"} ·{" "}
                      {assignedPins.map((selectedPin) => {
                        const confidence = row.pinConfidenceById[selectedPin.id];
                        return `${selectedPin.subcategory || selectedPin.pinLabel}${confidence !== undefined ? ` (${Math.round(confidence * 100)}%)` : ""}${selectedPin.visible ? "" : " · oculto"}`;
                      }).join("; ")}
                      {" · Portfolio: "}{collectionLabel}
                    </p>
                  )}
                  {row.analysisComplete && row.pinSuggestions.some((suggestion) => !suggestion.eligible) && (
                    <p role="status" className="text-xs text-muted-foreground">
                      Posibles pins por debajo de confianza o incompatibles: {row.pinSuggestions.filter((suggestion) => !suggestion.eligible).map((suggestion) => `${suggestion.label} (${Math.round(suggestion.confidence * 100)}%)`).join("; ")}
                    </p>
                  )}
                  {row.analysisComplete && !row.pinIds.length && (
                    <p id={`showroom-pin-status-${row.id}`} role="status" className="text-xs text-muted-foreground">
                      {row.pinReason || "La IA no encontró pins compatibles. Puedes seleccionarlos manualmente en la lista."}
                      {row.pinCandidateCount !== null ? ` La IA revisó ${row.pinCandidateCount} pins disponibles para esta categoría.` : ""}
                    </p>
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <label className={labelClass} htmlFor={`showroom-collection-${row.id}`}>Portfolio público</label>
                  <Select value={row.collectionSlug} onValueChange={(collectionSlug) => {
                    const updateCollection = (item: WorkDraft): WorkDraft => {
                      const clearPreviousAnalysis = item.collectionSlug !== collectionSlug;
                      return {
                        ...item,
                        collectionSlug,
                        ...(clearPreviousAnalysis ? {
                          pinIds: [],
                          pinAssignmentSource: "pending" as const,
                          pinConfidenceById: {},
                          pinSuggestions: [],
                          pinCandidateCount: null,
                          pinReason: "",
                          analysisComplete: false,
                        } : {}),
                      };
                    };
                    setRows((current) => current.map((item) =>
                      row.sourceModelId ? (item.sourceModelId ? updateCollection(item) : item)
                        : item.id === row.id ? updateCollection(item) : item,
                    ));
                    setLastDestination({ collectionSlug });
                  }}>
                    <SelectTrigger id={`showroom-collection-${row.id}`} aria-label={`Seleccionar portfolio de destino para trabajo ${index + 1}`}><SelectValue placeholder="Selecciona la colección relacionada" /></SelectTrigger>
                    <SelectContent>
                      {collections.map((option) => <SelectItem key={option.slug} value={option.slug}>{option.nameEs} / {option.nameEn}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {pin && pinPortfolioPreset && !pinPortfolioExists && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-2"
                      disabled={saving || Boolean(creatingCollectionSlug)}
                      aria-busy={creatingCollectionSlug === pinPortfolioPreset.slug}
                      onClick={() => void createPortfolioForPin(row, pin)}
                    >
                      {creatingCollectionSlug === pinPortfolioPreset.slug
                        ? <LoaderCircle className="animate-spin" aria-hidden="true" />
                        : <Plus aria-hidden="true" />}
                      Crear portfolio: {pinPortfolioPreset.nameEs}
                    </Button>
                  )}
                </div>
                </div>
              </section>

              <section className="space-y-3" aria-labelledby={`showroom-photos-heading-${row.id}`}>
                <div>
                  <h4 id={`showroom-photos-heading-${row.id}`} className="text-sm font-semibold">Fotos del trabajo</h4>
                  <p id={`showroom-photos-help-${row.id}`} className="mt-1 text-xs text-muted-foreground">Hasta 20 imágenes · JPG, PNG o WebP · máximo 8 MB por archivo.</p>
                </div>
                <input
                  id={`showroom-work-files-${row.id}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="peer sr-only"
                  disabled={saving || row.analyzing}
                  onChange={(event) => updateFiles(row, event)}
                  aria-describedby={`showroom-photos-help-${row.id}`}
                />
                <label htmlFor={`showroom-work-files-${row.id}`} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-dashed border-primary px-3 py-3 text-sm font-semibold text-primary hover:bg-primary/5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  {row.files.length ? `Agregar fotos (${row.files.length}/20)` : "Seleccionar fotos"}
                </label>
                {row.files.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6" role="list" aria-label={`Fotos seleccionadas para trabajo ${index + 1}`}>
                    {row.files.map((file, fileIndex) => (
                      <div key={`${file.name}-${file.lastModified}-${fileIndex}`} role="listitem">
                        <ImagePreview file={file} onRemove={() => patchRow(row.id, {
                          files: row.files.filter((_, index_) => index_ !== fileIndex),
                          analysisComplete: false,
                          ...(row.pinAssignmentSource === "manual" ? {} : {
                            pinIds: [],
                            pinAssignmentSource: "pending",
                            pinConfidenceById: {},
                            pinSuggestions: [],
                            pinCandidateCount: null,
                            pinReason: "",
                          }),
                        })} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3" aria-labelledby={`showroom-copy-heading-${row.id}`}>
                <div>
                  <h4 id={`showroom-copy-heading-${row.id}`} className="text-sm font-semibold">Copy bilingüe</h4>
                  <p className="mt-1 text-xs text-muted-foreground">Genera una propuesta con IA y revisa cada campo antes de guardar.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                <Button type="button" size="sm" variant="outline" disabled={!row.files.length || row.analyzing || saving || Boolean(analysisProgress)} onClick={() => void analyze(row)} aria-busy={row.analyzing}>
                  {row.analyzing ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                  {row.analyzing ? "Analizando fotos y asignando pins…" : row.analysisComplete ? "Volver a analizar y asignar pins" : "Analizar fotos y asignar pins con IA"}
                </Button>
                  {row.files.length > 0 && row.pinAssignmentSource === "pending" && !row.analysisComplete && (
                    <p className="text-xs text-muted-foreground">No necesitas elegir los pins: la IA analizará las fotos y asignará todos los pins compatibles que superen el umbral de confianza.</p>
                )}
                {row.analysisComplete && <p role="status" className="text-xs font-semibold text-primary">Propuesta bilingüe lista. {row.pinAssignmentSource === "ai" ? `La IA asignó ${row.pinIds.length} ${row.pinIds.length === 1 ? "pin" : "pins"}.` : "Revisa la asignación de pins antes de guardar."}</p>}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div><label className={labelClass} htmlFor={`showroom-title-en-${row.id}`}>Título en inglés</label><Input id={`showroom-title-en-${row.id}`} value={row.titleEn} onChange={(event) => patchRow(row.id, { titleEn: event.target.value })} /></div>
                  <div><label className={labelClass} htmlFor={`showroom-title-es-${row.id}`}>Título en español</label><Input id={`showroom-title-es-${row.id}`} value={row.titleEs} onChange={(event) => patchRow(row.id, { titleEs: event.target.value })} /></div>
                  <div><label className={labelClass} htmlFor={`showroom-description-en-${row.id}`}>Descripción en inglés</label><Textarea id={`showroom-description-en-${row.id}`} rows={3} value={row.descriptionEn} onChange={(event) => patchRow(row.id, { descriptionEn: event.target.value })} /></div>
                  <div><label className={labelClass} htmlFor={`showroom-description-es-${row.id}`}>Descripción en español</label><Textarea id={`showroom-description-es-${row.id}`} rows={3} value={row.descriptionEs} onChange={(event) => patchRow(row.id, { descriptionEs: event.target.value })} /></div>
                </div>
              </section>

              <section className="space-y-3" aria-labelledby={`showroom-details-heading-${row.id}`}>
                <div>
                  <h4 id={`showroom-details-heading-${row.id}`} className="text-sm font-semibold">Detalles del proyecto</h4>
                  <p className="mt-1 text-xs text-muted-foreground">Confirma la información visible en las fotos y el estado de instalación.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div><label className={labelClass} htmlFor={`showroom-type-${row.id}`}>Tipo / categoría</label><Input id={`showroom-type-${row.id}`} value={row.type} onChange={(event) => patchRow(row.id, { type: event.target.value })} /></div>
                  <div><label className={labelClass} htmlFor={`showroom-style-${row.id}`}>Estilo visual</label><Input id={`showroom-style-${row.id}`} value={row.style} onChange={(event) => patchRow(row.id, { style: event.target.value })} /></div>
                  <div><label className={labelClass} htmlFor={`showroom-material-${row.id}`}>Material visible</label><Input id={`showroom-material-${row.id}`} value={row.material} onChange={(event) => patchRow(row.id, { material: event.target.value })} /></div>
                  <div>
                    <label className={labelClass} htmlFor={`showroom-city-${row.id}`}>
                      Ciudad {row.installationStatus === "planned" ? "(opcional para planificados)" : "del proyecto"}
                    </label>
                    <Input
                      id={`showroom-city-${row.id}`}
                      required={row.installationStatus !== "planned"}
                      value={row.city}
                      onChange={(event) => patchRow(row.id, { city: event.target.value })}
                      placeholder={row.installationStatus === "planned" ? "Sin ubicación de instalación" : "Escribe la ciudad"}
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className={labelClass} htmlFor={`showroom-status-${row.id}`}>Estado del trabajo</label>
                  <Select value={row.installationStatus} onValueChange={(installationStatus) => patchRow(row.id, { installationStatus: installationStatus as WorkDraft["installationStatus"] })}>
                    <SelectTrigger id={`showroom-status-${row.id}`} aria-label={`Estado del trabajo ${index + 1}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="completed">Completado</SelectItem>
                      <SelectItem value="in_progress">En progreso</SelectItem>
                      <SelectItem value="planned">Planificado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="self-end text-xs leading-relaxed text-muted-foreground">
                  La IA no inventa ciudad ni medidas. Los diseños de catálogo quedan planificados; para marcar una instalación como completada o en progreso se requiere ciudad.
                </p>
              </div>
              </section>
              {row.error && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{row.error}</p>}
            </article>
          );
          if (!row.sourceModelId) return rowCard;
          return (
            <details key={row.id} className="border border-border bg-background">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="font-semibold">{row.sourceModelId} · {row.sourceModelName}</span>
                <span className={row.error ? "text-destructive" : "text-muted-foreground"}>
                  {row.pinAssignmentSource === "ai" && assignedPins.length
                    ? `IA: ${assignedPins.length} pins · `
                    : row.pinAssignmentSource === "manual" && assignedPins.length
                      ? `Manual: ${assignedPins.length} pins · `
                      : assignedPins.length
                        ? `${assignedPins.length} pins · `
                        : "Pins pendientes · "}
                  {row.error ? "Revisar error" : row.analysisComplete
                    ? blockers.length ? `IA lista · falta: ${blockers.join(", ")}` : "Listo para guardar"
                    : `${row.files.length} imágenes · pendiente de IA`}
                </span>
              </summary>
              {rowCard}
            </details>
          );
        })}
      </div>

      {saveProgress && (
        <p className="border border-border bg-background p-3 text-sm text-muted-foreground" role="status" aria-live="polite">
          Subiendo y guardando {saveProgress.done} de {saveProgress.total} trabajos…
        </p>
      )}
      {blockedRows.length > 0 && !analysisProgress && (
        <div role="status" className="space-y-2 border border-border bg-background p-3 text-sm">
          <p>{readyRows.length} trabajos listos para guardar. {blockedRows.length} requieren completar datos:</p>
          <ul className="list-inside list-disc">
            {blockedRows.map((row) => (
              <li key={row.id}>{row.sourceModelId || row.titleEs || "Trabajo"}: falta {workSaveBlockers(row, availablePinIds).join(", ")}.</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" disabled={saving || archiveProgress !== null || Boolean(analysisProgress)} onClick={() => setRows((current) => {
          const previousDestination = [...current].reverse().find((row) => row.collectionSlug);
          const destination = previousDestination
            ? { collectionSlug: previousDestination.collectionSlug }
            : lastDestination;
          return [...current, newWork(destination)];
        })}>
          <Plus aria-hidden="true" /> Añadir otro trabajo
        </Button>
        <Button type="button" disabled={saving || archiveProgress !== null || Boolean(analysisProgress) || !readyRows.length} onClick={() => void saveAll()} aria-busy={saving}>
          {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
          {saving ? "Guardando…" : `Guardar ${readyRows.length} ${readyRows.length === 1 ? "trabajo" : "trabajos"}`}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Para guardar, cada trabajo necesita fotos, un pin asignado por IA o corregido manualmente, un portfolio, títulos y descripciones en ambos idiomas. Los planificados pueden quedar sin ciudad; las instalaciones requieren una.
      </p>
    </section>
  );
}
