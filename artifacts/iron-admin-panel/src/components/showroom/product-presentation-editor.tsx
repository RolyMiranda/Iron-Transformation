import { useMemo, useState, type ChangeEvent } from "react";
import { Expand, ImagePlus, LoaderCircle, RotateCcw, Search, Sparkles, Trash2 } from "lucide-react";
import { batchProcess } from "@workspace/integrations-gemini-ai/batch";
import type { ShowroomProductImageAnalysisSuggestion } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { adminRequest, SessionExpiredError, uploadImage, type LocalizedText, type Product, type ProductImageView, type ProductImageViewType, type ProductPresentation, type ShowroomImageAssignment, type ShowroomImageAutoPublishResponse, type ShowroomPinAssignmentTarget } from "./showroom-model";
import { ProductReviewDialog } from "./product-review-dialog";

const label = "mb-1 block text-sm font-semibold uppercase tracking-wide text-muted-foreground";
const presentationStyles = ["modern", "ornamental", "ranch"] as const;
const presentationFormats = ["simple", "double-leaf", "panel", "luminaire", "staircase"] as const;
const presentationSources = ["supplied", "reference", "concept"] as const;

type Props = {
  products: Product[];
  value: ProductPresentation[];
  onChange: (value: ProductPresentation[]) => void;
  pinTargets: ShowroomPinAssignmentTarget[];
  rooms: { id: string; label: string }[];
  onCreateCustomPin: (productId: number, sceneId: string) => void;
  onAssignSelectedToPin: (target: ShowroomPinAssignmentTarget, productIds: number[]) => boolean;
  onChangeProductPins: (productId: number, pinIds: string[]) => void;
  onAutoPublishImageAssignments: (assignments: ShowroomImageAssignment[]) => Promise<ShowroomImageAutoPublishResponse | null>;
  canAutoPublish: boolean;
  onSessionExpired: () => void;
  onDeleteProduct: (product: Product) => Promise<void>;
  canDelete: boolean;
};

type ProductImageAnalysisRow = ShowroomProductImageAnalysisSuggestion & {
  productName: string;
  imageUrl: string;
  sourceImages: string[];
  autoPublished?: boolean;
  publishError?: string;
  analysisError?: string;
};

function localized(entry: LocalizedText | undefined, language: "en" | "es") {
  return entry?.[language] ?? "";
}

function imageLabel(imageUrl: string, index: number) {
  const url = new URL(imageUrl, window.location.origin);
  const rawFilename = url.pathname.split("/").pop() || `imagen-${index + 1}`;
  let filename = rawFilename;
  try {
    filename = decodeURIComponent(rawFilename);
  } catch {
    // Keep the original path segment when its percent-encoding is malformed.
  }
  const normalized = filename.toLowerCase();
  const hint = /install|installed|in-situ/.test(normalized)
    ? "instalada"
    : /detail|details|close.?up|zoom/.test(normalized)
      ? "detalle"
      : /pattern|texture/.test(normalized)
        ? "patrón"
        : "producto";
  return `${index + 1}. ${hint} · ${filename}`.slice(0, 160);
}

async function compressCatalogImages(imageUrls: string[]): Promise<{ imageData: string; mimeType: string; imageLabels: string[] }> {
  const uniqueUrls = [...new Set(imageUrls.filter(Boolean))];
  if (!uniqueUrls.length) throw new Error("Este producto no tiene imágenes para analizar.");
  if (uniqueUrls.length > 40) throw new Error("Este producto supera el límite de 40 vistas para análisis. Reduce las imágenes del showroom.");

  const imageLabels = uniqueUrls.map(imageLabel);
  const bitmaps: ImageBitmap[] = [];
  try {
    for (const imageUrl of uniqueUrls) {
      const url = new URL(imageUrl, window.location.origin);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Las imágenes deben usar una URL pública HTTP o HTTPS.");
      }
      const response = await fetch(url, {
        credentials: url.origin === window.location.origin ? "include" : "omit",
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`No se pudo cargar ${url.pathname} (${response.status}).`);
      bitmaps.push(await createImageBitmap(await response.blob()));
    }

    const columns = Math.min(4, Math.ceil(Math.sqrt(bitmaps.length)));
    const tileWidth = 360;
    const tileHeight = 280;
    const rows = Math.ceil(bitmaps.length / columns);
    const canvas = document.createElement("canvas");
    canvas.width = columns * tileWidth;
    canvas.height = rows * tileHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("El navegador no pudo preparar las imágenes.");

    bitmaps.forEach((bitmap, index) => {
      const x = (index % columns) * tileWidth;
      const y = Math.floor(index / columns) * tileHeight;
      context.fillStyle = "#f3f1ec";
      context.fillRect(x, y, tileWidth, tileHeight);
      const imageArea = { x: x + 10, y: y + 8, width: tileWidth - 20, height: tileHeight - 48 };
      const scale = Math.min(imageArea.width / bitmap.width, imageArea.height / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, imageArea.x + (imageArea.width - width) / 2, imageArea.y + (imageArea.height - height) / 2, width, height);
      context.fillStyle = "#ffffff";
      context.fillRect(x + 8, y + tileHeight - 34, tileWidth - 16, 26);
      context.fillStyle = "#17202a";
      context.font = "14px sans-serif";
      context.fillText(imageLabels[index], x + 14, y + tileHeight - 16, tileWidth - 28);
    });

    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No se pudo comprimir la lámina de imágenes.")), "image/jpeg", 0.82);
    });
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo leer la imagen comprimida."));
      reader.onerror = () => reject(new Error("No se pudo leer la imagen comprimida."));
      reader.readAsDataURL(compressed);
    });
    const separator = dataUrl.indexOf(",");
    if (separator < 0) throw new Error("La lámina comprimida no es válida.");
    return { imageData: dataUrl.slice(separator + 1), mimeType: compressed.type, imageLabels };
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }
}

export function ProductPresentationEditor({
  products, value, onChange, pinTargets, rooms, onCreateCustomPin, onAssignSelectedToPin, onChangeProductPins, onAutoPublishImageAssignments, canAutoPublish, onSessionExpired, onDeleteProduct, canDelete,
}: Props) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [pinSearch, setPinSearch] = useState("");
  const [customSceneId, setCustomSceneId] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [selectedPinTargetId, setSelectedPinTargetId] = useState("");
  const [assignmentMessage, setAssignmentMessage] = useState("");
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [analysisResults, setAnalysisResults] = useState<ProductImageAnalysisRow[]>([]);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [publishingResults, setPublishingResults] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<{ completed: number; total: number } | null>(null);
  const [review, setReview] = useState<{ productId: number; index: number } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const deletionBlocked = !canDelete || analysisBusy || publishingResults || uploadingId !== null || deletingId !== null;
  const activeProducts = useMemo(() => products.filter((product) => product.isActive), [products]);
  const categories = useMemo(() => Array.from(new Set(activeProducts.map((product) => product.category.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [activeProducts]);
  const filteredProducts = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return activeProducts.filter((product) =>
      (categoryFilter === "all" || product.category.trim() === categoryFilter)
      && (!term || `${product.name} ${product.category} ${product.slug ?? ""} ${product.sourceType ?? ""} ${product.style ?? ""}`.toLocaleLowerCase().includes(term)),
    );
  }, [activeProducts, categoryFilter, query]);
  const allVisibleSelected = filteredProducts.length > 0
    && filteredProducts.every((product) => selectedProductIds.includes(product.id));
  const compatiblePinTargets = selectedProductIds.length
    ? pinTargets.filter((target) => target.subcategory && selectedProductIds.every((id) => target.eligibleProductIds.includes(id)))
    : [];
  const selectedPinTarget = compatiblePinTargets.find((target) => target.id === selectedPinTargetId);
  const selectedCategoryCount = new Set(
    activeProducts.filter((product) => selectedProductIds.includes(product.id))
      .map((product) => product.category.trim().toLocaleLowerCase()),
  ).size;

  const findPresentation = (productId: number) => value.find((entry) => entry.productId === productId);
  const patch = (productId: number, changes: Partial<ProductPresentation>) => {
    const current = findPresentation(productId);
    const next = current
      ? value.map((entry) => entry.productId === productId ? { ...entry, ...changes } : entry)
      : [...value, { productId, ...changes }];
    onChange(next);
  };
  const patchLocalized = (productId: number, field: "nameI18n" | "descriptionI18n", language: "en" | "es", text: string) => {
    const current = findPresentation(productId)?.[field] ?? { en: "", es: "" };
    patch(productId, { [field]: { ...current, [language]: text } });
  };
  const removePresentation = (productId: number) => {
    const manual = findPresentation(productId)?.pinIds;
    onChange([
      ...value.filter((entry) => entry.productId !== productId),
      ...(manual !== undefined ? [{ productId, pinIds: manual }] : []),
    ]);
  };
  const toggleProductSelection = (productId: number, checked: boolean) => {
    setAssignmentMessage("");
    setSelectedProductIds((current) => checked
      ? [...new Set([...current, productId])]
      : current.filter((id) => id !== productId));
  };
  const toggleVisibleSelection = () => {
    setAssignmentMessage("");
    setSelectedProductIds((current) => {
      const next = new Set(current);
      for (const product of filteredProducts) {
        if (allVisibleSelected) next.delete(product.id);
        else next.add(product.id);
      }
      return [...next];
    });
  };
  const assignSelectedProducts = () => {
    if (!selectedPinTarget || !selectedProductIds.length) return;
    const assigned = onAssignSelectedToPin(selectedPinTarget, selectedProductIds);
    if (!assigned) return;
    setAssignmentMessage(`${selectedProductIds.length} productos asignados a “${selectedPinTarget.subcategory}” en el borrador. Guarda y publica para mostrarlos en el showroom.`);
    setSelectedProductIds([]);
    setSelectedPinTargetId("");
  };
  const analyzeProducts = async (productIds: number[] = selectedProductIds) => {
    const ids = [...new Set(productIds)].filter((id) => activeProducts.some((product) => product.id === id));
    if (!ids.length || analysisBusy) return;
    setAnalysisBusy(true);
    setError("");
    setAssignmentMessage("");
    setAnalysisResults([]);
    setAnalysisProgress({ completed: 0, total: ids.length });
    const productById = new Map(activeProducts.map((product) => [product.id, product]));
    const results = new Map<number, ProductImageAnalysisRow>();
    let completed = 0;
    let sessionExpired = false;
    let stopForProviderFailure = false;
    const analyzeOneProduct = async (productId: number): Promise<void> => {
        if (sessionExpired || stopForProviderFailure) return;
        const product = productById.get(productId);
        if (!product) return;
        const presentationImages = findPresentation(productId)?.imageUrls ?? [];
        const sourceImages = [...new Set([
          ...presentationImages,
          ...(product.imageUrls ?? []),
          ...(product.detailImageUrls ?? []),
        ].filter(Boolean))];
        const imageUrl = sourceImages[0] ?? "";
        try {
          if (!sourceImages.length) throw new Error("Este producto no tiene imágenes para analizar.");
          const image = await compressCatalogImages(sourceImages);
          const suggestion = await adminRequest<ShowroomProductImageAnalysisSuggestion>(
            "/admin/showroom/analyze-product-image",
            { method: "POST", body: JSON.stringify({ productId, ...image }) },
          );
          results.set(productId, {
            ...suggestion,
            productName: product.name,
            imageUrl,
            sourceImages,
          });
        } catch (cause) {
          if (cause instanceof SessionExpiredError) {
            sessionExpired = true;
            onSessionExpired();
            return;
          }
          const failureReason = cause instanceof Error ? cause.message : "No se pudo analizar la imagen.";
          if (/429|rate.?limit|cuota|límite de uso|saldo disponible|credit balance/i.test(failureReason)) {
            stopForProviderFailure = true;
          }
          results.set(productId, {
            productId,
            targetId: null,
            targetLabel: null,
            category: product.category,
            subcategory: null,
            style: null,
            format: null,
            imageViews: sourceImages.map(() => "unknown"),
            visualType: "",
            confidence: 0,
            reason: failureReason,
            productName: product.name,
            imageUrl,
            sourceImages,
            analysisError: failureReason,
          });
        } finally {
          completed += 1;
          setAnalysisProgress({ completed, total: ids.length });
        }
    };
    try {
      await batchProcess(ids, analyzeOneProduct, {
        concurrency: 1,
        retries: 0,
        onProgress: () => setAnalysisProgress({ completed, total: ids.length }),
      });
      if (!sessionExpired) {
        const rows = ids.map((id) => results.get(id)).filter((row): row is ProductImageAnalysisRow => Boolean(row));
        const publishable = rows.filter((row) => row.targetId && row.confidence >= 0.7 && !row.analysisError);
        setAnalysisResults(rows);
        if (publishable.length) {
          setPublishingResults(true);
          const outcome = await onAutoPublishImageAssignments(publishable.map((row) => ({
            productId: row.productId,
            targetId: row.targetId!,
            confidence: row.confidence,
            ...(row.style ? { style: row.style } : {}),
            ...(row.format ? { format: row.format } : {}),
            imageViews: row.imageViews.map((type, index): ProductImageView => ({
              imageUrl: row.sourceImages[index],
              type: type as ProductImageViewType,
            })).filter((view) => Boolean(view.imageUrl)),
          })));
          if (outcome) {
            const publishedIds = new Set(outcome.publishedProductIds);
            const skipped = new Map(outcome.skippedProducts.map((item) => [item.productId, item.reason]));
            setAnalysisResults(rows.map((row) => ({
              ...row,
              autoPublished: publishedIds.has(row.productId),
              publishError: skipped.get(row.productId),
            })));
            setSelectedProductIds([]);
            setSelectedPinTargetId("");
          } else {
            setAnalysisResults(rows.map((row) => ({
              ...row,
              publishError: row.targetId && row.confidence >= 0.7 && !row.analysisError
                ? "No se pudo confirmar la publicación automática."
                : undefined,
            })));
          }
        }
        if (stopForProviderFailure) {
          setAssignmentMessage("El lote se detuvo por el límite o la cuota del servicio de IA. Los demás productos quedaron sin analizar.");
        } else if (!publishable.length) {
          setAssignmentMessage("Ningún producto alcanzó 70% de confianza y compatibilidad con un pin; no se publicó ninguna asignación.");
        }
      }
    } finally {
      setPublishingResults(false);
      setAnalysisBusy(false);
      setAnalysisProgress(null);
    }
  };

  const confirmDelete = async () => {
    const product = deleteTarget;
    if (!product || deletionBlocked) return;
    setDeletingId(product.id);
    setDeleteError("");
    try {
      await onDeleteProduct(product);
      setSelectedProductIds((current) => current.filter((id) => id !== product.id));
      setAnalysisResults((current) => current.filter((row) => row.productId !== product.id));
      setActiveId((current) => current === product.id ? null : current);
      setReview((current) => current?.productId === product.id ? null : current);
      setDeleteTarget(null);
      setAssignmentMessage(product.sourceType === "portfolio"
        ? `Se eliminó “${product.name}” del portafolio y de todos los pines del showroom.`
        : `Se retiró “${product.name}” del catálogo público y de todos los pines del showroom.`);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      setDeleteError(cause instanceof Error ? cause.message : "No se pudo completar la acción. Inténtalo de nuevo.");
    } finally {
      setDeletingId(null);
    }
  };

  const uploadProductImage = async (product: Product, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadingId(product.id);
    setError("");
    try {
      const imageUrl = await uploadImage(file);
      const current = findPresentation(product.id)?.imageUrls ?? product.imageUrls ?? [];
      patch(product.id, { imageUrls: [imageUrl, ...current.filter((url) => url !== imageUrl)].slice(0, 20) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo subir la imagen.");
    } finally {
      setUploadingId(null);
    }
  };

  const deleteIsPortfolio = deleteTarget?.sourceType === "portfolio";
  const reviewProduct = (() => {
    if (!review) return null;
    const product = activeProducts.find((item) => item.id === review.productId);
    if (!product) return null;
    const entry = findPresentation(product.id);
    const pinIds = entry?.pinIds ?? pinTargets.filter((target) => target.assignedProductIds.includes(product.id)).map((target) => target.id);
    const imageUrls = entry?.imageUrls?.length ? entry.imageUrls : [...(product.imageUrls ?? []), ...(product.detailImageUrls ?? [])].filter((url, index, all) => url && all.indexOf(url) === index);
    return {
      title: entry?.nameI18n?.es || entry?.nameI18n?.en || product.name,
      subtitle: `${product.name} · ${product.category}`,
      pinLabels: pinTargets.filter((target) => pinIds.includes(target.id)).map((target) => `${target.subcategory || target.pinLabel} (${target.roomName})`),
      imageUrls,
    };
  })();

  return (
    <section className="space-y-4 border border-border bg-card p-4 sm:p-5" data-testid="showroom-product-presentation-editor">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-primary">Solo para el showroom</p>
          <h2 className="mt-1 text-2xl font-semibold">Presentación del catálogo</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Elige productos activos que ya existen. Los nombres, descripciones, estilo, formato e imágenes configurados aquí no cambian el catálogo de la tienda.
          </p>
        </div>
        <span className="font-mono text-sm text-muted-foreground">{activeProducts.length} productos activos</span>
      </header>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ej.: double, single, ornamental…" aria-label="Buscar productos del catálogo" />
        </label>
        <label className="space-y-1">
          <span className={label}>Filtrar categoría</span>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger aria-label="Filtrar productos por categoría"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las categorías</SelectItem>
              {categories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border border-primary/30 bg-primary/5 p-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">Asignar automáticamente el catálogo existente</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Analiza todas las imágenes y asigna al pin compatible con categoría, estilo y formato (70% mínimo). Un producto puede conservarse en varios pines.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={!activeProducts.length || analysisBusy || !canAutoPublish}
          onClick={() => void analyzeProducts(activeProducts.map((product) => product.id))}
        >
          {analysisBusy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
          {publishingResults
            ? "Publicando asignaciones…"
            : analysisBusy && analysisProgress
            ? `Analizando ${analysisProgress.completed}/${analysisProgress.total}`
            : `Analizar catálogo completo (${activeProducts.length})`}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {selectedProductIds.length
            ? `${selectedProductIds.length} ${selectedProductIds.length === 1 ? "producto seleccionado" : "productos seleccionados"}`
            : "Marca productos para asignarlos en lote a un pin del showroom."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {selectedProductIds.length > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => { setSelectedProductIds([]); setSelectedPinTargetId(""); setAssignmentMessage(""); }}>
              Limpiar selección
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" disabled={!selectedProductIds.length || analysisBusy || !canAutoPublish} onClick={() => void analyzeProducts()}>
            {analysisBusy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
            {publishingResults
              ? "Publicando resultados…"
              : analysisBusy && analysisProgress
              ? `Analizando ${analysisProgress.completed}/${analysisProgress.total}`
              : "Analizar imágenes"}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={!filteredProducts.length} onClick={toggleVisibleSelection}>
            {allVisibleSelected ? "Quitar selección visible" : `Seleccionar ${filteredProducts.length} visibles`}
          </Button>
        </div>
      </div>
      {!canAutoPublish && (
        <p className="text-sm text-muted-foreground">
          El análisis automático publica en vivo y requiere acceso de administrador general.
        </p>
      )}
      {selectedProductIds.length > 0 && (
        <div className="space-y-3 border border-primary/40 bg-primary/5 p-3">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <label className="min-w-0 space-y-1">
              <span className={label}>Añadir selección a otro pin existente</span>
              <Select value={selectedPinTarget?.id ?? ""} onValueChange={setSelectedPinTargetId} disabled={!compatiblePinTargets.length}>
                <SelectTrigger className="w-full" aria-label="Seleccionar pin o subcategoría del showroom">
                  <SelectValue placeholder={compatiblePinTargets.length ? "Elige sala y subcategoría" : "No hay un pin compatible"} />
                </SelectTrigger>
                <SelectContent>
                  {compatiblePinTargets.map((target) => (
                    <SelectItem key={target.id} value={target.id}>
                      {target.roomName} · {target.pinLabel} — {target.subcategory} ({target.category}){target.visible ? "" : " · Oculto"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <Button type="button" disabled={!selectedPinTarget} onClick={assignSelectedProducts}>
              Añadir a {selectedPinTarget ? selectedPinTarget.subcategory : "pin"} · {selectedProductIds.length} {selectedProductIds.length === 1 ? "producto" : "productos"}
            </Button>
          </div>
          {!compatiblePinTargets.length && (
            <p className="text-sm text-muted-foreground" role="status">
              {selectedCategoryCount > 1
                ? "La selección mezcla categorías. Selecciona productos de una sola categoría para asignarlos a un pin."
                : pinTargets.length
                  ? "No hay un pin con subcategoría compatible con estos productos. Revisa la categoría del pin o la selección."
                  : "Primero define una subcategoría en un pin existente del showroom."}
            </p>
          )}
        </div>
      )}
      {assignmentMessage && <p className="border border-primary/30 bg-primary/5 p-3 text-sm font-semibold text-primary" role="status">{assignmentMessage}</p>}
      {error && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {analysisBusy && analysisProgress && (
        <div className="space-y-2 border border-border bg-card p-3" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Analizando imágenes de productos</span>
            <span className="font-mono">{analysisProgress.completed}/{analysisProgress.total}</span>
          </div>
          <div className="h-1.5 overflow-hidden bg-muted">
            <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round((analysisProgress.completed / analysisProgress.total) * 100)}%` }} />
          </div>
        </div>
      )}
      {analysisResults.length > 0 && (
        <section className="space-y-3 border border-primary/40 bg-card p-3 sm:p-4" data-testid="showroom-image-analysis-results">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Resultado del análisis automático</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Se revisan todas las vistas del producto; solo se publican coincidencias compatibles con 70% o más. Las ambiguas quedan sin asignar.
              </p>
            </div>
          </header>
          <div className="space-y-2">
            {analysisResults.map((row) => {
              return (
                <article key={row.productId} className="grid gap-3 border border-border p-3 sm:grid-cols-[8rem_minmax(10rem,1fr)_minmax(13rem,0.9fr)] sm:items-center">
                  <span className="aspect-[4/3] w-full overflow-hidden border border-border bg-muted sm:w-32">
                    {row.imageUrl && <img src={row.imageUrl} alt="" className="h-full w-full object-contain" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-base font-semibold">{row.productName}</p>
                    <p className="text-sm text-muted-foreground">{row.category}{row.visualType ? ` · ${row.visualType}` : ""}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {row.analysisError
                        ? `Análisis interrumpido · ${row.sourceImages.length} imágenes disponibles`
                        : `${row.style ? `Estilo: ${row.style}` : "Estilo: no concluyente"}${row.format ? ` · Formato: ${row.format}` : ""} · ${row.sourceImages.length} vistas analizadas`}
                    </p>
                    {!row.analysisError && (
                      <p className="text-sm text-muted-foreground">
                        Vistas: {[...new Set(row.imageViews)].join(" · ")}
                      </p>
                    )}
                    <p className={`mt-1 text-sm ${row.analysisError ? "text-destructive" : "text-muted-foreground"}`}>{row.reason}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">
                      {row.analysisError ? "Sin resultado: la IA no completó el análisis" : row.targetLabel ?? "Sin subcategoría confiable"}
                    </p>
                    {!row.analysisError && (
                      <p className={`text-sm font-semibold ${row.confidence >= 0.7 ? "text-primary" : "text-muted-foreground"}`}>
                        Confianza: {Math.round(row.confidence * 100)}%
                      </p>
                    )}
                    <p className={`text-sm font-semibold ${row.autoPublished ? "text-primary" : row.analysisError || row.publishError ? "text-destructive" : "text-muted-foreground"}`}>
                      {row.autoPublished
                        ? "Publicado automáticamente"
                        : row.analysisError
                          ? "Análisis fallido; no se publicó."
                          : row.publishError || (row.targetId && row.confidence < 0.7
                          ? "No publicado: confianza inferior a 70%."
                          : "Sin cambios publicados.")}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      {filteredProducts.length === 0 && <p className="border border-border p-4 text-sm text-muted-foreground">No hay productos activos que coincidan con la búsqueda.</p>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredProducts.map((product) => {
          const entry = findPresentation(product.id);
          const isOpen = activeId === product.id;
          const isSelected = selectedProductIds.includes(product.id);
          const assignedPinIds = entry?.pinIds ?? pinTargets
            .filter((target) => target.assignedProductIds.includes(product.id))
            .map((target) => target.id);
          const assignedPinLabels = pinTargets.filter((target) => assignedPinIds.includes(target.id))
            .map((target) => target.subcategory || target.pinLabel);
          const editablePinTargets = pinTargets.filter((target) =>
            assignedPinIds.includes(target.id)
            || `${target.pinLabel} ${target.subcategory ?? ""} ${target.roomName} ${target.category}`
              .toLocaleLowerCase().includes(pinSearch.trim().toLocaleLowerCase()),
          );
          const originalImages = product.imageUrls ?? [];
          const imageUrls = entry?.imageUrls?.length ? entry.imageUrls : originalImages;
          const formatLabels: Record<(typeof presentationFormats)[number], string> = {
            simple: "Simple", "double-leaf": "Doble hoja", panel: "Panel", luminaire: "Luminaria", staircase: "Escalera",
          };
          return (
            <article key={product.id} className={`min-w-0 border bg-background ${isOpen ? "md:col-span-2 xl:col-span-3" : ""} ${isOpen || isSelected ? "border-primary" : "border-border"}`}>
              <div className="relative">
                <button
                  type="button"
                  className={`group block w-full overflow-hidden bg-muted ${isOpen ? "h-72 sm:h-96" : "aspect-[4/3]"}`}
                  onClick={() => setReview({ productId: product.id, index: 0 })}
                  aria-label={`Ampliar imágenes de ${product.name}`}
                  data-testid={`button-review-product-${product.id}`}
                >
                  {imageUrls[0]
                    ? <img src={imageUrls[0]} alt={product.name} className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" loading="lazy" />
                    : <span className="flex h-full items-center justify-center text-sm text-muted-foreground">Sin imagen</span>}
                </button>
                <div className="absolute left-2 top-2 grid h-10 w-10 place-items-center border border-border bg-background">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={(checked) => toggleProductSelection(product.id, checked === true)}
                    aria-label={`Seleccionar ${product.name} para asignación al showroom`}
                    data-testid={`checkbox-select-product-${product.id}`}
                  />
                </div>
                {imageUrls.length > 1 && <span className="pointer-events-none absolute bottom-2 right-2 border border-border bg-background px-2 py-1 text-sm font-semibold">{imageUrls.length} fotos</span>}
              </div>
              <div className="space-y-2 p-4">
                <h3 className="text-lg font-semibold leading-snug" data-testid={`text-product-name-${product.id}`}>{entry?.nameI18n?.es || entry?.nameI18n?.en || product.name}</h3>
                <p className="text-sm text-muted-foreground">{product.category} · {product.sourceType ?? "Catálogo"}{entry?.format ? ` · ${formatLabels[entry.format]}` : ""}</p>
                {assignedPinLabels.length > 0
                  ? <p className="text-sm font-semibold text-primary" data-testid={`text-product-pins-${product.id}`}>Pines: {assignedPinLabels.join(", ")}</p>
                  : <p className="text-sm text-muted-foreground" data-testid={`text-product-pins-${product.id}`}>{entry?.pinIds !== undefined ? "Sin pines asignados" : entry?.subcategory?.trim() ? `Pin sugerido: ${entry.subcategory}` : "Sin pines asignados"}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => setReview({ productId: product.id, index: 0 })} data-testid={`button-enlarge-product-${product.id}`}>
                    <Expand />Ampliar
                  </Button>
                  <Button type="button" size="sm" variant={isOpen ? "default" : "outline"} aria-expanded={isOpen} onClick={() => setActiveId(isOpen ? null : product.id)} data-testid={`button-edit-product-${product.id}`}>
                    {isOpen ? "Cerrar edición" : "Editar"}
                  </Button>
                  {!isOpen && <Button type="button" size="sm" variant="outline" onClick={() => { setPinSearch(""); setActiveId(product.id); }} data-testid={`button-edit-pins-${product.id}`}>Editar pines</Button>}
                  {canDelete && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={deletionBlocked}
                      onClick={() => { setDeleteError(""); setDeleteTarget(product); }}
                      aria-label={`${product.sourceType === "portfolio" ? "Eliminar trabajo" : "Retirar diseño"} ${product.name}`}
                      data-testid={`button-delete-product-${product.id}`}
                    >
                      {deletingId === product.id ? <LoaderCircle className="animate-spin" /> : <Trash2 />}{product.sourceType === "portfolio" ? "Eliminar trabajo" : "Retirar diseño"}
                    </Button>
                  )}
                </div>
              </div>
              {isOpen && (
                <div className="space-y-4 border-t border-border p-3">
                  <fieldset className="space-y-2" disabled={analysisBusy}>
                    <legend className={label}>Pines del showroom · selección múltiple</legend>
                    <p className="text-sm text-muted-foreground">Añade los pines correctos y quita los incorrectos, aunque la IA haya clasificado mal la categoría. Puedes seleccionar varios. Tu selección sustituye la asignación de la IA. Guarda y publica los cambios.</p>
                    <Input aria-label={`Buscar pines para ${product.name}`} placeholder="Buscar pin o sala: Entry Doors, puertas de entrada…" value={pinSearch} onChange={(event) => setPinSearch(event.target.value)} />
                    {assignedPinIds.length > 0 && (
                      <Button type="button" size="sm" variant="outline" onClick={() => onChangeProductPins(product.id, [])}>
                        Quitar todos los pines
                      </Button>
                    )}
                    <div className="max-h-64 space-y-2 overflow-y-auto border border-border p-3">
                      {editablePinTargets.map((target) => {
                        const checked = assignedPinIds.includes(target.id);
                        const compatible = target.eligibleProductIds.includes(product.id);
                        return (
                          <label key={target.id} className="flex items-start gap-2 text-sm">
                            <Checkbox
                              checked={checked}
                              aria-label={`${product.name}: ${target.roomName} · ${target.pinLabel}`}
                              data-testid={`checkbox-product-pin-${product.id}-${target.id}`}
                              onCheckedChange={(selected) => onChangeProductPins(product.id, selected === true
                                ? [...assignedPinIds, target.id]
                                : assignedPinIds.filter((id) => id !== target.id))}
                            />
                            <span className="min-w-0">
                              <span className="block font-semibold">{target.pinLabel}</span>
                              <span className="text-muted-foreground">{target.roomName} · {target.category}{!target.visible ? " · Oculto" : ""}{!compatible ? " · Cambio manual de categoría" : ""}</span>
                            </span>
                          </label>
                        );
                      })}
                      {!editablePinTargets.length && <p className="text-sm text-muted-foreground">No hay pines que coincidan con la búsqueda.</p>}
                    </div>
                    <div className="space-y-2 border border-border p-3">
                      <p className="text-sm font-semibold">Pin Custom / Personalizado</p>
                      <p className="text-sm text-muted-foreground">Elige la sala. Se añadirá Custom para la categoría de este trabajo, sin quitar sus otros pines. Si ya existe, se reutiliza.</p>
                      <Select value={customSceneId || rooms[0]?.id || ""} onValueChange={setCustomSceneId}>
                        <SelectTrigger aria-label={`Sala para pin Custom de ${product.name}`}><SelectValue placeholder="Elegir sala" /></SelectTrigger>
                        <SelectContent>{rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.label}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button type="button" size="sm" variant="outline" disabled={!rooms.length} onClick={() => { setPinSearch(""); onCreateCustomPin(product.id, customSceneId || rooms[0].id); }} data-testid={`button-custom-pin-${product.id}`}>Crear y asignar pin Custom</Button>
                      <p className="text-sm text-muted-foreground">El pin nuevo aparece en el centro de la sala; ajusta su posición en el editor de escenas. Después guarda y publica.</p>
                    </div>
                  </fieldset>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label><span className={label}>Nombre alternativo · English</span><Input value={localized(entry?.nameI18n, "en")} onChange={(event) => patchLocalized(product.id, "nameI18n", "en", event.target.value)} placeholder={product.name} /></label>
                    <label><span className={label}>Nombre alternativo · Español</span><Input value={localized(entry?.nameI18n, "es")} onChange={(event) => patchLocalized(product.id, "nameI18n", "es", event.target.value)} placeholder={product.name} /></label>
                    <label><span className={label}>Descripción · English</span><Textarea rows={3} value={localized(entry?.descriptionI18n, "en")} onChange={(event) => patchLocalized(product.id, "descriptionI18n", "en", event.target.value)} placeholder={product.descriptionEn ?? product.description ?? "Usar descripción del catálogo"} /></label>
                    <label><span className={label}>Descripción · Español</span><Textarea rows={3} value={localized(entry?.descriptionI18n, "es")} onChange={(event) => patchLocalized(product.id, "descriptionI18n", "es", event.target.value)} placeholder={product.descriptionEs ?? "Usar descripción del catálogo"} /></label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label>
                      <span className={label}>Estilo</span>
                      <Select value={entry?.style ?? "catalog"} onValueChange={(next) => patch(product.id, { style: next === "catalog" ? undefined : next as ProductPresentation["style"] })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="catalog">Usar catálogo</SelectItem>{presentationStyles.map((style) => <SelectItem key={style} value={style}>{style === "modern" ? "Moderno" : style === "ornamental" ? "Ornamental" : "Ranchero"}</SelectItem>)}</SelectContent>
                      </Select>
                    </label>
                    <label>
                      <span className={label}>Formato</span>
                      <Select value={entry?.format ?? "catalog"} onValueChange={(next) => patch(product.id, { format: next === "catalog" ? undefined : next as ProductPresentation["format"] })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="catalog">Sin especificar</SelectItem>{presentationFormats.map((format) => <SelectItem key={format} value={format}>{formatLabels[format]}</SelectItem>)}</SelectContent>
                      </Select>
                    </label>
                    <label>
                      <span className={label}>Tipo de contenido</span>
                      <Select value={entry?.source ?? "catalog"} onValueChange={(next) => patch(product.id, { source: next === "catalog" ? undefined : next as ProductPresentation["source"] })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="catalog">Sin clasificar</SelectItem><SelectItem value="supplied">Producto del catálogo</SelectItem><SelectItem value="reference">Referencia</SelectItem><SelectItem value="concept">Concepto visual</SelectItem></SelectContent>
                      </Select>
                    </label>
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div><span className={label}>Vistas del producto</span><p className="text-sm text-muted-foreground">Primera imagen = portada. JPG, PNG o WebP; máximo 8 MB por archivo.</p></div>
                      <div>
                        <input id={`showroom-product-image-${product.id}`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploadingId === product.id} onChange={(event) => void uploadProductImage(product, event)} />
                        <label htmlFor={`showroom-product-image-${product.id}`} className={`flex cursor-pointer items-center gap-2 border border-border px-3 py-2 text-sm font-semibold hover:border-primary ${uploadingId === product.id ? "cursor-wait opacity-50" : ""}`}>
                          <ImagePlus className="h-4 w-4" />{uploadingId === product.id ? "Subiendo…" : "Añadir imagen"}
                        </label>
                      </div>
                    </div>
                    {imageUrls.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {imageUrls.map((url, imageIndex) => (
                          <button key={`${url}-${imageIndex}`} type="button" className="aspect-square overflow-hidden border border-border bg-muted hover:border-primary" onClick={() => setReview({ productId: product.id, index: imageIndex })} aria-label={`Ampliar imagen ${imageIndex + 1} de ${product.name}`} data-testid={`button-review-image-${product.id}-${imageIndex}`}>
                            <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                          </button>
                        ))}
                      </div>
                    )}
                    <Textarea rows={4} aria-label={`Rutas de imágenes para ${product.name}`} value={imageUrls.join("\n")} onChange={(event) => patch(product.id, { imageUrls: event.target.value.split(/\r?\n/).map((url) => url.trim()).filter(Boolean).slice(0, 20) })} placeholder="Una ruta o URL por línea" />
                  </div>
                  {entry && <Button type="button" size="sm" variant="outline" onClick={() => removePresentation(product.id)}><RotateCcw />Restaurar presentación del catálogo</Button>}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {reviewProduct && (
        <ProductReviewDialog
          open
          onOpenChange={(open) => { if (!open) setReview(null); }}
          title={reviewProduct.title}
          subtitle={reviewProduct.subtitle}
          pinLabels={reviewProduct.pinLabels}
          imageUrls={reviewProduct.imageUrls}
          initialIndex={review?.index ?? 0}
        />
      )}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && deletingId === null) { setDeleteTarget(null); setDeleteError(""); } }}>
        <AlertDialogContent data-testid="dialog-delete-product">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl">{deleteIsPortfolio ? "Eliminar trabajo" : "Retirar diseño"}: “{deleteTarget?.name}”</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-base">
                {deleteIsPortfolio
                  ? <p className="font-semibold">Se eliminará este trabajo de su portafolio y de todos los pines. No se puede deshacer desde esta pantalla.</p>
                  : <p className="font-semibold">Se retirará este diseño del catálogo público y de todos los pines. El registro quedará inactivo para conservar el historial.</p>}
                <p>El cambio se aplica de inmediato; no hace falta publicar.</p>
                <p>Las imágenes y archivos guardados no se borran.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId !== null} data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              disabled={deletingId !== null || analysisBusy || uploadingId !== null || !canDelete}
              onClick={(event) => { event.preventDefault(); void confirmDelete(); }}
              data-testid="button-confirm-delete"
            >
              {deletingId !== null ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
              {deletingId !== null ? (deleteIsPortfolio ? "Eliminando…" : "Retirando…") : (deleteIsPortfolio ? "Eliminar trabajo" : "Retirar diseño")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
