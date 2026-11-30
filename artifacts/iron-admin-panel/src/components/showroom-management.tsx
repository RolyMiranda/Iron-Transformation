import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Check, ChevronDown, ChevronUp, Download, Eye, ImagePlus, Minus, Monitor, Plus, RotateCcw, Save, Send, Smartphone, Trash2, Undo2, Upload, X, AlertTriangle } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { SceneCanvas } from "./showroom/scene-canvas";
import { ProductPresentationEditor } from "./showroom/product-presentation-editor";
import { assignedProductPins, replaceProductPins, removeProductBindings } from "./showroom/product-pin-membership";
import { ShowroomPortfolioUploader } from "./showroom/showroom-portfolio-uploader";
import { PilotEditor } from "./showroom/pilot-editor";
import { FamilyAnimationEditor } from "./showroom/family-animation-editor";
import { ProductTechnicalDetailsEditor } from "./showroom/product-technical-editor";
import { animationPublicationErrors, FamilyAnimationSchema } from "@workspace/showroom-animations";
import {
  DEFAULT_DOOR_SLOT, SessionExpiredError, adminRequest, emptyHotspot, emptyScene, inferShowroomPinSubcategory, uploadImage, validateConfig,
  type Config, type Hotspot, type Product, type Scene, type ShowroomImageAssignment, type ShowroomImageAutoPublishResponse, type ShowroomPinAssignmentTarget, type State,
} from "./showroom/showroom-model";

const field = "w-full border border-border bg-background px-3 py-2 text-[12px] text-foreground";
const label = "mb-1 block text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground";
const panel = "border border-border bg-card p-4";

function mergeImageAssignments(
  config: Config,
  assignments: ShowroomImageAssignment[],
  targets: ShowroomPinAssignmentTarget[],
): Config | null {
  const targetsById = new Map(targets.map((target) => [target.id, target]));
  const assignmentsByTarget = new Map<string, number[]>();
  const presentations = new Map(config.productPresentations.map((entry) => [entry.productId, entry]));
  for (const assignment of assignments) {
    const target = targetsById.get(assignment.targetId);
    if (!target || !target.visible || !target.eligibleProductIds.includes(assignment.productId)) return null;
    const productId = assignment.productId;
    assignmentsByTarget.set(target.id, [...(assignmentsByTarget.get(target.id) ?? []), productId]);
    const current = presentations.get(productId) ?? { productId };
    presentations.set(productId, { ...current, subcategory: current.subcategory ?? target.subcategory });
  }
  return {
    ...config,
    productPresentations: [...presentations.values()],
    scenes: config.scenes.map((scene) => ({
      ...scene,
      hotspots: scene.hotspots.map((hotspot) => {
        const targetId = `${scene.id}:${hotspot.id}`;
        const assignedHere = assignmentsByTarget.get(targetId) ?? [];
        const nextProductIds = [...new Set(hotspot.productIds)];
        if (!assignedHere.length) {
          return nextProductIds.length === hotspot.productIds.length ? hotspot : { ...hotspot, productIds: nextProductIds };
        }
        const target = targetsById.get(targetId);
        if (!target) return hotspot;
        return {
          ...hotspot,
          subcategory: target.subcategory,
          productIds: [...new Set([...nextProductIds, ...assignedHere])],
        };
      }),
    })),
  };
}

export default function ShowroomManagement({ onSessionExpired, canPublish = false, onOpenProducts, onOpenQuotes }: { onSessionExpired: () => void; canPublish?: boolean; onOpenProducts?: () => void; onOpenQuotes?: () => void }) {
  const [state, setState] = useState<State | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [hotspotId, setHotspotId] = useState("");
  const [pinSubcategory, setPinSubcategory] = useState("");
  const [pinProductQuery, setPinProductQuery] = useState("");
  const [selectedPinProductIds, setSelectedPinProductIds] = useState<number[]>([]);
  const [mobile, setMobile] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [history, setHistory] = useState<Config[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const stateRef = useRef<State | null>(null);
  const dirtyRef = useRef(false);
  const jsonImportRef = useRef<HTMLInputElement>(null);
  stateRef.current = state;
  dirtyRef.current = dirty;

  const fail = useCallback((cause: unknown, fallback: string) => {
    if (cause instanceof SessionExpiredError) { onSessionExpired(); return; }
    setError(cause instanceof Error ? cause.message : fallback);
  }, [onSessionExpired]);

  const load = useCallback(async () => {
    setError("");
    try {
      const [config, list] = await Promise.all([
        adminRequest<State>("/admin/showroom"),
        adminRequest<Product[]>("/showroom/products"),
      ]);
      setState(config); setProducts(list); setDirty(false); setHistory([]);
    } catch (cause) { fail(cause, "No se pudo cargar el showroom."); }
  }, [fail]);
  const refreshShowroomProducts = useCallback(async () => {
    setProducts(await adminRequest<Product[]>("/showroom/products"));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const pushHistory = () => setHistory((h) => stateRef.current ? [...h.slice(-29), stateRef.current.draft] : h);
  const edit = (updater: (d: Config) => Config, record = true) => {
    if (record) pushHistory();
    setState((cur) => cur ? { ...cur, draft: updater(cur.draft) } : cur);
    setDirty(true);
  };
  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setState((cur) => cur ? { ...cur, draft: prev } : cur);
    setDirty(true);
  };
  const patchScene = (patch: Partial<Scene>, record = true) =>
    edit((d) => ({ ...d, scenes: d.scenes.map((s, i) => i === sceneIndex ? { ...s, ...patch } : s) }), record);
  const patchHotspot = (id: string, patch: Partial<Hotspot>, record = true) =>
    edit((d) => ({ ...d, scenes: d.scenes.map((s, i) => i !== sceneIndex ? s : { ...s, hotspots: s.hotspots.map((h) => h.id === id ? { ...h, ...patch } : h) }) }), record);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await fn(); } catch (cause) {
      const details = (cause as { details?: unknown })?.details;
      fail(cause, "Ocurrió un error.");
      if (details) setError((e) => `${e} ${JSON.stringify(details)}`);
    } finally { setBusy(false); }
  };
  const saveDraft = async () => {
    const draft = stateRef.current!.draft;
    const result = await adminRequest<State>("/admin/showroom", { method: "PUT", body: JSON.stringify(draft) });
    setState(result); setDirty(false);
  };
  const onSave = () => run(async () => { await saveDraft(); setNotice("Borrador guardado."); });
  const deleteShowroomProduct = async (product: Product) => {
    if (!canPublish) throw new Error("Se requiere acceso de administrador general.");
    if (busy) throw new Error("Espera a que termine la operación actual antes de eliminar.");
    setBusy(true);
    try {
      await adminRequest(`/admin/showroom/products/${product.id}`, { method: "DELETE" });
      // Keep unrelated unsaved edits; never reload the entire draft after a deletion.
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setState((current) => current ? {
        ...current,
        draft: removeProductBindings(current.draft, product.id),
        published: current.published ? removeProductBindings(current.published, product.id) : null,
        versions: current.versions.map((version) => ({ ...version, config: removeProductBindings(version.config, product.id) })),
      } : current);
      // Undo must never resurrect a deleted work or an inactive catalog design.
      setHistory((current) => current.map((draft) => removeProductBindings(draft, product.id)));
      setSelectedPinProductIds((current) => current.filter((id) => id !== product.id));
      setNotice(product.sourceType === "portfolio"
        ? "Trabajo eliminado del portafolio y de todos los pines."
        : "Diseño retirado del catálogo público y de todos los pines. Se conserva inactivo para el historial.");
    } finally {
      setBusy(false);
    }
  };
  const onPreview = () => {
    const win = window.open("about:blank", "_blank");
    return run(async () => {
      try {
        await saveDraft();
      } catch (cause) {
        win?.close();
        throw cause;
      }
      if (win) { win.location.href = "/virtual-showroom?preview=1"; setNotice("Borrador guardado. Vista previa abierta."); }
      else setNotice("Borrador guardado, pero el navegador bloqueó la ventana. Permite ventanas emergentes e inténtalo de nuevo.");
    });
  };
  const onPublish = () => {
    if (!canPublish) return;
    return run(async () => {
      const draft = stateRef.current!.draft;
      const warnings = validateConfig(draft, products).filter((check) => !check.ok && check.blocksPublish === false);
      const pilotIsInvalid = !!draft.interactivePilot && !products.some((product) =>
        product.id === draft.interactivePilot?.productId
        && product.isActive
        && product.slug === "spear-ring-arched-driveway-gate",
      );
      await saveDraft();
      const result = await adminRequest<State>("/admin/showroom/publish", { method: "POST" });
      setState(result);
      const caveats = [
        warnings.length ? "Los pines sin productos se publicaron vacíos." : "",
        pilotIsInvalid ? "El piloto incompatible se omitió de la versión publicada." : "",
      ].filter(Boolean);
      setNotice(`Showroom publicado y visible en el sitio.${caveats.length ? ` ${caveats.join(" ")}` : ""}`);
    });
  };
  const onRestore = (versionId: string, n: number) => {
    if (!canPublish) return;
    if (!window.confirm(`¿Restaurar la versión ${n}? Se reemplazará el borrador y el contenido publicado.`)) return;
    return run(async () => {
      const result = await adminRequest<State>("/admin/showroom/restore", { method: "POST", body: JSON.stringify({ versionId }) });
      setState(result); setDirty(false); setHistory([]); setNotice("Versión restaurada.");
    });
  };
  const onStatus = (enabled: boolean) => {
    if (!canPublish) return;
    return run(async () => {
      const result = await adminRequest<State>("/admin/showroom/status", { method: "PATCH", body: JSON.stringify({ enabled }) });
      setState((cur) => cur ? { ...cur, enabled: result.enabled } : result);
      setNotice(enabled ? "Showroom activado." : "Showroom desactivado.");
    });
  };

  const moveScene = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= scenes.length) return;
    edit((draft) => {
      const next = [...draft.scenes];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...draft, scenes: next };
    });
    setSceneIndex(target);
  };

  const exportConfig = () => {
    const blob = new Blob([JSON.stringify(stateRef.current?.draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "iron-transformation-showroom.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const importConfig = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("El archivo supera el límite de 2 MB.");
      const imported: unknown = JSON.parse(await file.text());
      if (!imported || typeof imported !== "object") throw new Error("El archivo no contiene una configuración válida.");
      const candidate = imported as Config;
      if (typeof candidate.title !== "string" || typeof candidate.description !== "string" || !Array.isArray(candidate.scenes)
        || candidate.scenes.length < 1 || candidate.scenes.length > 30
        || candidate.scenes.some((s) => !s || typeof s.id !== "string" || typeof s.title !== "string" || typeof s.imageUrl !== "string" || !Array.isArray(s.hotspots))) {
        throw new Error("El JSON debe ser una configuración exportada del showroom con 1–30 escenas.");
      }
      const normalized: Config = {
        ...candidate,
        defaultLocale: candidate.defaultLocale ?? "en",
        doorSlot: candidate.doorSlot ?? DEFAULT_DOOR_SLOT,
        defaultDoorProductId: candidate.defaultDoorProductId ?? null,
        productPresentations: candidate.productPresentations ?? [],
        scenes: candidate.scenes.map((importedScene) => ({
          ...importedScene,
          nameI18n: importedScene.nameI18n ?? importedScene.titleI18n ?? { en: importedScene.title, es: importedScene.title },
          primaryCategory: importedScene.primaryCategory ?? "Gates",
          mobileFocus: importedScene.mobileFocus ?? { x: 50, y: 50 },
          hotspots: importedScene.hotspots.map((importedHotspot) => ({ ...importedHotspot, styleFilter: importedHotspot.styleFilter ?? "all" })),
        })),
      };
      edit(() => normalized);
      setSceneIndex(0);
      setHotspotId("");
      setNotice("Configuración cargada como borrador. Revisa los cambios y guarda antes de publicar.");
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo importar la configuración.");
    }
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true); setError(""); setNotice("");
    try { patchScene({ imageUrl: await uploadImage(file) }); setNotice("Imagen subida. Guarda el borrador para conservarla."); }
    catch (cause) { fail(cause, "No se pudo subir la imagen."); }
    finally { setUploading(false); }
  };

  if (!state) {
    return (
      <section className="dark space-y-4 text-foreground" data-testid="showroom-management">
        <h1 className="text-2xl font-semibold">Showroom virtual</h1>
        {error ? <p role="alert" className="text-destructive">{error}</p> : <div className="h-40 animate-pulse bg-secondary" />}
        <Button variant="outline" onClick={() => void load()}>Reintentar</Button>
      </section>
    );
  }

  const scenes = state.draft.scenes;
  const scene = scenes[Math.min(sceneIndex, scenes.length - 1)];
  const hotspot = scene?.hotspots.find((h) => h.id === hotspotId);
  const inferredPinSubcategory = hotspot?.subcategory?.trim() ? "" : inferShowroomPinSubcategory(scene, hotspot);
  const pinSubcategoryFromExistingLabel = !hotspot?.subcategory?.trim() && !!inferredPinSubcategory;
  const checks = validateConfig(state.draft, products);
  if (state.draft.interactivePilot) {
    checks.push({
      ok: products.some((p) => p.id === state.draft.interactivePilot?.productId && p.isActive && p.slug === "spear-ring-arched-driveway-gate"),
      blocksPublish: false,
      title: "Portón piloto", detail: "No se incluirá en la versión publicada hasta vincularlo con un portón activo compatible.",
    });
  }
  if (state.draft.familyAnimations?.length) {
    const configs = state.draft.familyAnimations;
    const valid = configs.every((config) => FamilyAnimationSchema.safeParse(config).success);
    const bindingErrors = valid ? animationPublicationErrors(configs, products) : [];
    checks.push({
      ok: valid && bindingErrors.length === 0,
      title: "Animaciones por familia",
      detail: valid && !bindingErrors.length
        ? "Parámetros válidos y diseños activos compatibles; los borradores desactivados no se muestran."
        : "Revisa parámetros, confirmación visual y vínculos: un diseño activo por animación, sin duplicados.",
    });
  }
  const allOk = checks.every((c) => c.ok || c.blocksPublish === false);
  const categories = Array.from(new Set(["Doors", "Gates", "Railings", "Lighting", "Fencing", "Stairs", ...products.map((p) => p.category)]));
  const primaryCategories = Array.from(new Set([
    ...products.filter((product) => product.isActive).map((product) => product.category),
    ...(scene?.primaryCategory ? [scene.primaryCategory] : []),
  ]));
  const portfolioPinScenes = (state.published ?? state.draft).scenes;
  const portfolioPinOptions = portfolioPinScenes.flatMap((targetScene) => targetScene.hotspots.map((targetHotspot) => ({
    id: `${targetScene.id}:${targetHotspot.id}`,
    sceneId: targetScene.id,
    hotspotId: targetHotspot.id,
    roomName: targetScene.nameI18n?.es || targetScene.titleI18n?.es || targetScene.title,
    pinLabel: targetHotspot.labelI18n?.es || targetHotspot.label,
    category: targetHotspot.category,
    subcategory: inferShowroomPinSubcategory(targetScene, targetHotspot),
    visible: targetHotspot.visible,
  })));
  const doorProducts = products.filter((product) => product.isActive && product.category.toLowerCase().includes("door"));
  const matchesPinCategory = (product: Product, category: string) => {
    const productCategory = product.category.trim().toLocaleLowerCase();
    const targetCategory = category.trim().toLocaleLowerCase();
    return productCategory === targetCategory
      || (targetCategory === "doors" && ["iron doors", "entry doors"].includes(productCategory));
  };
  const pinAssignmentTargets: ShowroomPinAssignmentTarget[] = scenes.flatMap((targetScene) =>
    targetScene.hotspots.flatMap((targetHotspot) => {
      const subcategory = inferShowroomPinSubcategory(targetScene, targetHotspot);
      const eligibleProductIds = products
        .filter((product) => product.isActive && matchesPinCategory(product, targetHotspot.category))
        .map((product) => product.id);
      return [{
        id: `${targetScene.id}:${targetHotspot.id}`,
        sceneId: targetScene.id,
        hotspotId: targetHotspot.id,
        roomName: targetScene.nameI18n?.es || targetScene.titleI18n?.es || targetScene.title,
        pinLabel: targetHotspot.labelI18n?.es || targetHotspot.label,
        category: targetHotspot.category,
        subcategory,
        eligibleProductIds,
        assignedProductIds: products.filter((product) =>
          assignedProductPins(state.draft, product).includes(`${targetScene.id}:${targetHotspot.id}`),
        ).map((product) => product.id),
        visible: targetHotspot.visible,
      }];
    }),
  );
  const changeProductPins = (productId: number, pinIds: string[]) => {
    const product = products.find((item) => item.id === productId && item.isActive);
    if (!product || pinIds.some((id) => !pinAssignmentTargets.some((target) =>
      target.id === id,
    ))) {
      setError("Selecciona pines existentes del showroom para este trabajo.");
      return;
    }
    edit((draft) => replaceProductPins(draft, productId, pinIds));
    setError("");
    setNotice("Pines corregidos en el borrador. Guarda y publica para actualizar el showroom público.");
  };
  const createCustomProductPin = (productId: number, targetSceneId: string) => {
    const current = stateRef.current?.draft;
    const product = products.find((item) => item.id === productId && item.isActive);
    const targetScene = current?.scenes.find((item) => item.id === targetSceneId);
    if (!current || !product || !targetScene) return;
    const existing = targetScene.hotspots.find((pin) =>
      (pin.subcategory || pin.label).trim().toLowerCase() === "custom"
      && pin.category.trim().toLowerCase() === product.category.trim().toLowerCase(),
    );
    const pin: Hotspot = existing ?? {
      ...emptyHotspot(), label: "Custom", labelI18n: { en: "Custom", es: "Personalizado" },
      subcategory: "Custom", category: product.category,
    };
    const pinId = `${targetScene.id}:${pin.id}`;
    edit((draft) => replaceProductPins({
      ...draft,
      scenes: draft.scenes.map((room) => room.id === targetSceneId
        ? { ...room, hotspots: existing
          ? room.hotspots.map((point) => point.id === pin.id ? { ...point, visible: true } : point)
          : [...room.hotspots, pin] }
        : room),
    }, productId, [...assignedProductPins(draft, product), pinId]));
    setError("");
    setNotice("Pin Custom asignado en el borrador. Los pines nuevos aparecen en el centro de la sala; puedes moverlos en el editor de escenas. Guarda y publica para mostrarlos.");
  };
  const assignCatalogProductsToPin = (target: ShowroomPinAssignmentTarget, productIds: number[]) => {
    const currentDraft = stateRef.current?.draft;
    if (!currentDraft) return false;
    const targetScene = currentDraft.scenes.find((item) => item.id === target.sceneId);
    const targetHotspot = targetScene?.hotspots.find((item) => item.id === target.hotspotId);
    const subcategory = inferShowroomPinSubcategory(targetScene, targetHotspot);
    if (!targetScene || !targetHotspot || !subcategory) {
      setError("El pin seleccionado ya no está disponible. Vuelve a cargar el showroom.");
      return false;
    }
    const selectedIds = [...new Set(productIds)];
    const eligibleIds = new Set(products
      .filter((product) => product.isActive && matchesPinCategory(product, targetHotspot.category))
      .map((product) => product.id));
    if (!selectedIds.length || selectedIds.some((id) => !eligibleIds.has(id))) {
      setError("Selecciona productos activos de la misma categoría que el pin.");
      return false;
    }
    const presentations = new Map((currentDraft.productPresentations ?? []).map((entry) => [entry.productId, entry]));
    for (const productId of selectedIds) {
      const current = presentations.get(productId) ?? { productId };
      presentations.set(productId, {
        ...current,
        subcategory: current.subcategory ?? subcategory,
        ...(current.pinIds !== undefined ? { pinIds: [...new Set([...current.pinIds, target.id])] } : {}),
      });
    }
    edit((draft) => ({
      ...draft,
      productPresentations: [...presentations.values()],
      scenes: draft.scenes.map((item) => ({
        ...item,
        hotspots: item.hotspots.map((point) => {
          if (item.id === targetScene.id && point.id === targetHotspot.id) {
            return { ...point, subcategory, productIds: [...new Set([...(point.productIds ?? []), ...selectedIds])] };
          }
          return point;
        }),
      })),
    }));
    setError("");
    setNotice(`${selectedIds.length} ${selectedIds.length === 1 ? "producto asignado" : "productos asignados"} a “${subcategory}”. Se conservarán también en los demás pines donde ya estén. Guarda el borrador para conservar el cambio.`);
    return true;
  };
  const autoPublishImageAssignments = async (assignments: ShowroomImageAssignment[]) => {
    if (!canPublish || busy || !assignments.length) return null;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await adminRequest<ShowroomImageAutoPublishResponse>(
        "/admin/showroom/auto-publish-image-assignments",
        { method: "POST", body: JSON.stringify({ assignments }) },
      );
      const current = stateRef.current;
      const hadLocalDraftChanges = dirtyRef.current;
      const mergedLocalDraft = hadLocalDraftChanges && current
        ? mergeImageAssignments(current.draft, assignments, pinAssignmentTargets) ?? current.draft
        : result.state.draft;
      setState({ ...result.state, draft: mergedLocalDraft });
      setDirty(hadLocalDraftChanges);
      setHistory([]);
      const publishedCount = result.publishedProductIds.length;
      const skippedCount = result.skippedProducts.length;
      setNotice(
        `${publishedCount} ${publishedCount === 1 ? "producto publicado" : "productos publicados"} automáticamente en el showroom.`
        + (skippedCount ? ` ${skippedCount} no se publicaron porque ya no cumplían las reglas del pin.` : ""),
      );
      return result;
    } catch (cause) {
      fail(cause, "No se pudieron publicar las asignaciones por imagen.");
      return null;
    } finally {
      setBusy(false);
    }
  };
  const categoryProducts = hotspot ? products.filter((p) => p.isActive && matchesPinCategory(p, hotspot.category)) : [];
  const subcategories = hotspot
    ? Array.from(new Set([
      ...state.draft.scenes.flatMap((targetScene) => targetScene.hotspots
        .map((targetHotspot) => inferShowroomPinSubcategory(targetScene, targetHotspot))
        .filter(Boolean)),
      ...(state.draft.productPresentations ?? [])
        .filter((entry) => entry.subcategory?.trim() && categoryProducts.some((product) => product.id === entry.productId))
        .map((entry) => entry.subcategory!.trim()),
    ]))
      .sort((a, b) => a.localeCompare(b))
    : [];
  if (hotspot?.subcategory && !subcategories.some((value) => value.toLowerCase() === hotspot.subcategory?.toLowerCase())) {
    subcategories.push(hotspot.subcategory);
  }
  const pinFilteredProducts = categoryProducts.filter((product) =>
    !pinProductQuery.trim()
      || `${product.name} ${product.category} ${product.slug ?? ""}`.toLocaleLowerCase().includes(pinProductQuery.trim().toLocaleLowerCase()),
  );
  const allPinResultsSelected = pinFilteredProducts.length > 0
    && pinFilteredProducts.every((product) => selectedPinProductIds.includes(product.id));
  const selectHotspot = (id: string) => {
    const next = scene?.hotspots.find((candidate) => candidate.id === id);
    const nextSubcategory = inferShowroomPinSubcategory(scene, next);
    setHotspotId(id);
    setPinSubcategory(nextSubcategory);
    setPinProductQuery("");
    const nextCategoryProducts = next
      ? products.filter((product) => product.isActive && matchesPinCategory(product, next.category))
      : [];
    const assignedIds = nextSubcategory
      ? (state.draft.productPresentations ?? [])
        .filter((entry) => nextCategoryProducts.some((product) => product.id === entry.productId)
          && entry.subcategory?.trim().toLocaleLowerCase() === nextSubcategory.toLocaleLowerCase())
        .map((entry) => entry.productId)
      : [];
    setSelectedPinProductIds(next?.productIds.length ? [...next.productIds] : assignedIds);
  };
  const toggleVisiblePinProducts = () => {
    setSelectedPinProductIds((current) => {
      const next = new Set(current);
      for (const product of pinFilteredProducts) {
        if (allPinResultsSelected) next.delete(product.id);
        else next.add(product.id);
      }
      return [...next];
    });
  };
  const assignProductsToPin = () => {
    if (!hotspot || !pinSubcategory.trim() || !selectedPinProductIds.length) return;
    const subcategory = pinSubcategory.trim();
    const selectedIds = categoryProducts.filter((product) => selectedPinProductIds.includes(product.id)).map((product) => product.id);
    if (!selectedIds.length) return;
    const entries = new Map((state.draft.productPresentations ?? []).map((entry) => [entry.productId, entry]));
    for (const product of categoryProducts.filter((item) => selectedIds.includes(item.id))) {
      const current = entries.get(product.id) ?? { productId: product.id };
      entries.set(product.id, { ...current, subcategory: current.subcategory ?? subcategory });
    }
    edit((draft) => ({
      ...draft,
      productPresentations: [...entries.values()],
      scenes: draft.scenes.map((item, index) => index !== sceneIndex ? item : ({
        ...item,
        hotspots: item.hotspots.map((point) => point.id === hotspot.id
          ? { ...point, subcategory, productIds: selectedIds }
          : point),
      })),
    }));
  };
  const resetPinSelection = () => {
    setHotspotId("");
    setPinSubcategory("");
    setPinProductQuery("");
    setSelectedPinProductIds([]);
  };
  const clearPinSubcategory = () => {
    if (!hotspot) return;
    patchHotspot(hotspot.id, { subcategory: undefined, productIds: [] });
    setPinSubcategory("");
    setSelectedPinProductIds([]);
  };
  const doorSlot = state.draft.doorSlot ?? DEFAULT_DOOR_SLOT;
  const patchDoorSlot = (key: keyof typeof doorSlot, rawValue: number) => {
    const value = Math.max(0, Math.min(100, Number.isFinite(rawValue) ? rawValue : 0)) / 100;
    edit((draft) => {
      const current = draft.doorSlot ?? DEFAULT_DOOR_SLOT;
      const next = { ...current, [key]: value };
      if (key === "x") next.x = Math.min(next.x, 1 - next.width);
      if (key === "y") next.y = Math.min(next.y, 1 - next.height);
      if (key === "width") next.width = Math.max(0.01, Math.min(1 - next.x, next.width));
      if (key === "height") next.height = Math.max(0.01, Math.min(1 - next.y, next.height));
      return { ...draft, doorSlot: next };
    });
  };

  return (
    <section className="dark space-y-4 text-foreground" data-testid="showroom-management">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-primary">Contenido</p>
          <h1 className="mt-1 text-2xl font-semibold">Editor de escenas</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {dirty ? "Cambios sin guardar" : "Borrador al día"} · {state.published ? "Hay versión publicada" : "Sin publicar"} · {state.enabled ? "Visible en el sitio" : "Oculto en el sitio"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={jsonImportRef} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void importConfig(event)} />
          <Button variant="outline" disabled={busy} onClick={() => jsonImportRef.current?.click()}><Upload />Importar JSON</Button>
          <Button variant="outline" disabled={busy} onClick={exportConfig}><Download />Exportar JSON</Button>
          <Button variant="outline" disabled={busy} onClick={() => void onSave()}><Save />Guardar borrador</Button>
          <Button variant="outline" disabled={busy} onClick={() => void onPreview()}><Eye />Vista previa</Button>
          {canPublish && <Button disabled={busy || !allOk} onClick={() => void onPublish()}><Send />Publicar</Button>}
        </div>
      </header>
      {error && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive break-words">{error}</p>}
      {notice && <p role="status" className="border border-primary/40 bg-primary/10 p-3 text-sm">{notice}</p>}

      <div className={`${panel} grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center`}>
        <div>
          <h2 className="text-sm font-semibold">Idioma inicial del showroom</h2>
          <p className="mt-1 text-xs text-muted-foreground">Solo afecta el idioma inicial de esta experiencia; el visitante puede cambiarlo desde el navbar.</p>
        </div>
        <Select value={state.draft.defaultLocale} onValueChange={(defaultLocale) => edit((draft) => ({ ...draft, defaultLocale: defaultLocale as "en" | "es" }))}>
          <SelectTrigger aria-label="Idioma inicial del showroom"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="es">Español</SelectItem></SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
        {/* scenes */}
        <aside className={`${panel} space-y-3`}>
          <h2 className="text-sm font-semibold">Escenas <span className="font-mono text-muted-foreground">({scenes.length})</span></h2>
          {scenes.map((s, i) => (
            <div key={s.id} className="grid grid-cols-[minmax(0,1fr)_2rem] gap-1">
              <button type="button" onClick={() => { setSceneIndex(i); resetPinSelection(); }} className={`flex min-w-0 items-center gap-2 border p-2 text-left text-xs ${i === sceneIndex ? "border-primary bg-secondary" : "border-border"}`}>
                <span className="h-8 w-10 shrink-0 bg-background">{s.imageUrl && <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />}</span>
                <span className="truncate">{s.nameI18n?.es || s.titleI18n?.es || s.title}</span>
              </button>
              <div className="flex flex-col">
                <Button size="icon" variant="ghost" className="h-5 w-8" disabled={i === 0} aria-label="Subir escena" onClick={() => moveScene(i, -1)}><ChevronUp /></Button>
                <Button size="icon" variant="ghost" className="h-5 w-8" disabled={i === scenes.length - 1} aria-label="Bajar escena" onClick={() => moveScene(i, 1)}><ChevronDown /></Button>
              </div>
            </div>
          ))}
          <Button size="sm" variant="outline" className="w-full" onClick={() => { edit((d) => ({ ...d, scenes: [...d.scenes, emptyScene()] })); setSceneIndex(scenes.length); }}><Plus />Añadir escena</Button>
          {scene && (
            <>
              <h3 className="border-t border-border pt-3 text-xs font-semibold">Puntos de esta escena</h3>
              {scene.hotspots.length === 0 && <p className="text-[11px] text-muted-foreground">Sin puntos todavía.</p>}
              {scene.hotspots.map((h) => (
                 <button key={h.id} type="button" onClick={() => selectHotspot(h.id)} className={`flex w-full items-center justify-between border px-2 py-1.5 text-left text-xs ${h.id === hotspotId ? "border-primary" : "border-border"} ${h.visible ? "" : "opacity-50"}`}>
                   <span className="min-w-0 truncate">{h.label}</span>
                   {inferShowroomPinSubcategory(scene, h) && <span className="ml-2 max-w-24 truncate text-[10px] text-primary">{inferShowroomPinSubcategory(scene, h)}</span>}
                </button>
              ))}
            </>
          )}
        </aside>

        {/* canvas */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!scene} onClick={() => { const h = emptyHotspot(); patchScene({ hotspots: [...(scene?.hotspots ?? []), h] }); setHotspotId(h.id); setPinSubcategory(""); setPinProductQuery(""); setSelectedPinProductIds([]); }}><Plus />Añadir punto</Button>
            <Button size="sm" variant="outline" disabled={history.length === 0} onClick={undo}><Undo2 />Deshacer</Button>
            <div className="ml-auto flex items-center gap-1">
              <Button size="icon" variant="outline" aria-label="Alejar" onClick={() => setZoom((z) => Math.max(1, z - 0.25))}><Minus /></Button>
              <span className="w-12 text-center font-mono text-xs">{Math.round(zoom * 100)}%</span>
              <Button size="icon" variant="outline" aria-label="Acercar" onClick={() => setZoom((z) => Math.min(2, z + 0.25))}><Plus /></Button>
              <Button size="icon" variant={mobile ? "outline" : "default"} aria-label="Escritorio" onClick={() => setMobile(false)}><Monitor /></Button>
              <Button size="icon" variant={mobile ? "default" : "outline"} aria-label="Móvil" onClick={() => setMobile(true)}><Smartphone /></Button>
            </div>
          </div>
          {scene ? (
            <SceneCanvas scene={scene} mobile={mobile} zoom={zoom} selectedId={hotspotId} onSelect={selectHotspot} onCommit={pushHistory}
              onMove={(id, x, y) => patchHotspot(id, { x, y }, false)}
              onFocusChange={(x, y) => patchScene({ mobileFocus: { x, y } }, false)}
              doorSlot={doorSlot}
              onDoorSlotChange={(slot) => edit((draft) => ({ ...draft, doorSlot: slot }), false)} />
          ) : <div className={`${panel} text-sm text-muted-foreground`}>Añade una escena para comenzar.</div>}
          <p className="text-[11px] text-muted-foreground">Arrastra los puntos o la abertura de puerta en la sala inicial. {scene?.hotspots.length ?? 0} puntos.</p>
        </div>

        {/* inspector */}
        <aside className={`${panel} min-w-0 space-y-3`}>
          {hotspot ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Punto seleccionado</h2>
                <Button size="icon" variant="ghost" aria-label="Eliminar punto" onClick={() => { if (!window.confirm("¿Eliminar este punto?")) return; patchScene({ hotspots: scene.hotspots.filter((h) => h.id !== hotspot.id) }); setHotspotId(""); }}><Trash2 /></Button>
              </div>
               <label><span className={label}>Etiqueta en inglés</span><Input value={hotspot.labelI18n?.en ?? hotspot.label} onChange={(e) => patchHotspot(hotspot.id, { label: e.target.value, labelI18n: { en: e.target.value, es: hotspot.labelI18n?.es ?? hotspot.label } })} /></label>
               <label><span className={label}>Etiqueta en español</span><Input value={hotspot.labelI18n?.es ?? hotspot.label} onChange={(e) => patchHotspot(hotspot.id, { labelI18n: { en: hotspot.labelI18n?.en ?? hotspot.label, es: e.target.value } })} /></label>
               <label><span className={label}>Filtro de estilo</span>
                 <Select value={hotspot.styleFilter ?? "all"} onValueChange={(styleFilter) => patchHotspot(hotspot.id, { styleFilter: styleFilter as Hotspot["styleFilter"] })}>
                   <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                   <SelectContent>
                     <SelectItem value="all">Todos los estilos</SelectItem>
                     <SelectItem value="modern">Modernos</SelectItem>
                     <SelectItem value="ornamental">Ornamentales</SelectItem>
                     <SelectItem value="ranch">Rancheros</SelectItem>
                   </SelectContent>
                 </Select>
               </label>
               <label><span className={label}>Categoría del catálogo</span>
                  <Select value={hotspot.category} onValueChange={(category) => {
                    setPinSubcategory("");
                    setPinProductQuery("");
                    setSelectedPinProductIds([]);
                    patchHotspot(hotspot.id, { category, subcategory: undefined, productIds: [] });
                  }}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{categories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent>
                </Select>
              </label>
                <label><span className={label}>Subcategoría de este pin</span>
                  <Input
                    list={`showroom-pin-subcategories-${hotspot.id}`}
                    value={pinSubcategory}
                    onChange={(event) => setPinSubcategory(event.target.value)}
                    placeholder="Ej.: Single Gates"
                    maxLength={80}
                    readOnly={pinSubcategoryFromExistingLabel}
                  />
                  <datalist id={`showroom-pin-subcategories-${hotspot.id}`}>
                    {subcategories.map((subcategory) => <option key={subcategory} value={subcategory} />)}
                  </datalist>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {pinSubcategoryFromExistingLabel
                      ? "Este pin existente ya define la subcategoría por su nombre. Asigna aquí los productos; no crees otro pin."
                      : "La subcategoría se define aquí en el pin. Selecciona abajo los productos de esta categoría para asignarlos."}
                  </span>
               </label>
              <div className="grid grid-cols-2 gap-2">
                <label><span className={label}>X (%)</span><Input type="number" min="0" max="100" step="0.1" value={hotspot.x} onChange={(e) => patchHotspot(hotspot.id, { x: Math.max(0, Math.min(100, Number(e.target.value))) })} /></label>
                <label><span className={label}>Y (%)</span><Input type="number" min="0" max="100" step="0.1" value={hotspot.y} onChange={(e) => patchHotspot(hotspot.id, { y: Math.max(0, Math.min(100, Number(e.target.value))) })} /></label>
              </div>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={hotspot.visible} onChange={(e) => patchHotspot(hotspot.id, { visible: e.target.checked })} className="accent-primary" />Visible</label>
               <div className="space-y-2 border-t border-border pt-3">
                 <div>
                   <h3 className="text-xs font-semibold">Productos de este pin</h3>
                   <p className="mt-1 text-[11px] text-muted-foreground">Filtra y selecciona los productos que pertenecen a “{pinSubcategory.trim() || "esta subcategoría"}”.</p>
                 </div>
                 <Input value={pinProductQuery} onChange={(event) => setPinProductQuery(event.target.value)} placeholder="Buscar en la categoría…" aria-label="Buscar productos para asignar a este pin" />
                 <Button type="button" size="sm" variant="outline" className="w-full" disabled={!pinFilteredProducts.length} onClick={toggleVisiblePinProducts}>
                   {allPinResultsSelected ? "Deseleccionar resultados visibles" : `Seleccionar ${pinFilteredProducts.length} productos visibles`}
                 </Button>
                 <div className="max-h-48 space-y-1 overflow-auto border border-border p-2">
                   {pinFilteredProducts.length === 0
                     ? <p className="text-[11px] text-muted-foreground">No hay productos activos en esta categoría que coincidan.</p>
                     : pinFilteredProducts.map((product) => (
                       <label key={product.id} className="flex min-h-9 items-center gap-2 text-xs">
                         <input
                           type="checkbox"
                           className="h-4 w-4 accent-primary"
                           checked={selectedPinProductIds.includes(product.id)}
                           onChange={(event) => setSelectedPinProductIds((current) => event.target.checked
                             ? [...new Set([...current, product.id])]
                             : current.filter((id) => id !== product.id))}
                         />
                         <span className="min-w-0 flex-1 truncate">{product.name}</span>
                         <span className="shrink-0 text-[10px] text-muted-foreground">{product.category}</span>
                       </label>
                     ))}
                 </div>
                 <Button type="button" className="w-full" disabled={!pinSubcategory.trim() || !selectedPinProductIds.length} onClick={assignProductsToPin}>
                   Asignar {selectedPinProductIds.length} {selectedPinProductIds.length === 1 ? "producto" : "productos"} al pin
                 </Button>
                 {hotspot.subcategory && !inferredPinSubcategory && <Button type="button" variant="outline" className="w-full" onClick={clearPinSubcategory}>Quitar subcategoría y mostrar toda la categoría</Button>}
                 <p className="text-[10px] text-muted-foreground">Al asignar, este pin queda limitado a la categoría, subcategoría y productos elegidos. Solo cambia la presentación del showroom.</p>
               </div>
            </>
          ) : scene ? (
            <>
              <h2 className="text-sm font-semibold">Escena</h2>
               <label><span className={label}>Nombre de sala en inglés</span><Input value={scene.nameI18n?.en ?? scene.titleI18n?.en ?? scene.title} onChange={(e) => patchScene({ nameI18n: { en: e.target.value, es: scene.nameI18n?.es ?? scene.titleI18n?.es ?? scene.title } })} /></label>
               <label><span className={label}>Nombre de sala en español</span><Input value={scene.nameI18n?.es ?? scene.titleI18n?.es ?? scene.title} onChange={(e) => patchScene({ nameI18n: { en: scene.nameI18n?.en ?? scene.titleI18n?.en ?? scene.title, es: e.target.value } })} /></label>
               <label><span className={label}>Encabezado en inglés</span><Input value={scene.titleI18n?.en ?? scene.title} onChange={(e) => patchScene({ title: e.target.value, titleI18n: { en: e.target.value, es: scene.titleI18n?.es ?? scene.title } })} /></label>
               <label><span className={label}>Encabezado en español</span><Input value={scene.titleI18n?.es ?? scene.title} onChange={(e) => patchScene({ titleI18n: { en: scene.titleI18n?.en ?? scene.title, es: e.target.value } })} /></label>
               <label><span className={label}>Descripción en inglés</span><Textarea rows={2} value={scene.descriptionI18n?.en ?? ""} onChange={(e) => patchScene({ descriptionI18n: { en: e.target.value, es: scene.descriptionI18n?.es ?? "" } })} /></label>
               <label><span className={label}>Descripción en español</span><Textarea rows={2} value={scene.descriptionI18n?.es ?? ""} onChange={(e) => patchScene({ descriptionI18n: { en: scene.descriptionI18n?.en ?? "", es: e.target.value } })} /></label>
               <label><span className={label}>Colección principal de esta sala</span>
                 <Select value={scene.primaryCategory ?? scene.hotspots.find((point) => point.visible)?.category ?? primaryCategories[0] ?? "Gates"} onValueChange={(primaryCategory) => patchScene({ primaryCategory })}>
                   <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                   <SelectContent>{primaryCategories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent>
                 </Select>
               </label>
               <label><span className={label}>Ancla para enlace</span><Input value={scene.anchor ?? ""} onChange={(e) => patchScene({ anchor: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} placeholder="ej. railings" /></label>
               <div>
                 <span className={label}>Enfoque para móvil (%)</span>
                 <p className="mb-2 text-[11px] text-muted-foreground">Selecciona qué parte de la foto queda centrada en pantallas verticales.</p>
                 <div className="grid grid-cols-2 gap-2">
                   <label><span className={label}>X</span><Input type="number" min="0" max="100" step="0.1" value={scene.mobileFocus?.x ?? 50} onChange={(e) => patchScene({ mobileFocus: { ...(scene.mobileFocus ?? { x: 50, y: 50 }), x: Math.max(0, Math.min(100, Number(e.target.value))) } })} /></label>
                   <label><span className={label}>Y</span><Input type="number" min="0" max="100" step="0.1" value={scene.mobileFocus?.y ?? 50} onChange={(e) => patchScene({ mobileFocus: { ...(scene.mobileFocus ?? { x: 50, y: 50 }), y: Math.max(0, Math.min(100, Number(e.target.value))) } })} /></label>
                 </div>
               </div>
              <div>
                <span className={label}>Imagen de fondo</span>
                {scene.imageUrl && <img src={scene.imageUrl} alt="" className="mb-2 aspect-video w-full object-cover" />}
                 <input id="showroom-image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onUpload} disabled={uploading} />
                <label htmlFor="showroom-image" className={`flex cursor-pointer items-center justify-center gap-2 border border-dashed border-primary px-3 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-primary ${uploading ? "cursor-wait opacity-50" : ""}`}>
                   <ImagePlus className="h-4 w-4" />{uploading ? "Subiendo..." : scene.imageUrl ? "Cambiar imagen" : "Subir imagen"} · máx. 8 MB
                </label>
                <label className="mt-2 block"><span className={label}>O URL manual</span><input className={field} value={scene.imageUrl} onChange={(e) => patchScene({ imageUrl: e.target.value })} /></label>
              </div>
              <Button size="sm" variant="outline" className="w-full" disabled={scenes.length <= 1} onClick={() => { if (!window.confirm(`¿Eliminar la escena "${scene.title}"?`)) return; edit((d) => ({ ...d, scenes: d.scenes.filter((_, i) => i !== sceneIndex) })); setSceneIndex(Math.max(0, sceneIndex - 1)); }}><Trash2 />Eliminar escena</Button>
              <div className="space-y-2 border-t border-border pt-3">
                <label><span className={label}>Título del showroom</span><Input value={state.draft.title} onChange={(e) => edit((d) => ({ ...d, title: e.target.value }))} /></label>
                <label><span className={label}>Descripción</span><Textarea rows={2} value={state.draft.description} onChange={(e) => edit((d) => ({ ...d, description: e.target.value }))} /></label>
              </div>
            </>
          ) : null}
          {hotspot && <Button size="sm" variant="ghost" className="w-full" onClick={() => setHotspotId("")}><X />Cerrar punto</Button>}
        </aside>
      </div>
      <ShowroomPortfolioUploader
        pins={portfolioPinOptions}
        pinSourceIsPublished={Boolean(state.published)}
        onSessionExpired={onSessionExpired}
        onProjectsCreated={refreshShowroomProducts}
      />
      <ProductPresentationEditor
        products={products}
        value={state.draft.productPresentations ?? []}
        onChange={(productPresentations) => edit((draft) => ({ ...draft, productPresentations }))}
        pinTargets={pinAssignmentTargets}
        rooms={scenes.map((room) => ({ id: room.id, label: room.nameI18n?.es || room.titleI18n?.es || room.title }))}
        onCreateCustomPin={createCustomProductPin}
        onAssignSelectedToPin={assignCatalogProductsToPin}
        onChangeProductPins={changeProductPins}
        onDeleteProduct={deleteShowroomProduct}
        canDelete={canPublish && !busy}
        onAutoPublishImageAssignments={autoPublishImageAssignments}
        canAutoPublish={canPublish}
        onSessionExpired={onSessionExpired}
      />
      <PilotEditor
        value={state.draft.interactivePilot}
        gateProducts={products.filter((product) => product.isActive && product.slug === "spear-ring-arched-driveway-gate")}
        onChange={(interactivePilot) => edit((draft) => ({ ...draft, interactivePilot }))}
      />
      <FamilyAnimationEditor
        value={state.draft.familyAnimations ?? []}
        products={products}
        onChange={(familyAnimations) => edit((draft) => ({ ...draft, familyAnimations }))}
      />
      <ProductTechnicalDetailsEditor
        products={products}
        value={state.draft.productTechnicalDetails ?? []}
        onChange={(productTechnicalDetails) => edit((draft) => ({ ...draft, productTechnicalDetails }))}
      />
      <section className={`${panel} space-y-4`} aria-labelledby="showroom-door-slot-title">
        <div>
          <h2 id="showroom-door-slot-title" className="text-sm font-semibold">Vista previa de puertas en el showroom</h2>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            Elige un producto real del catálogo y ajusta su abertura sobre la escena inicial. Esta vista es ilustrativa: no altera el producto ni sus opciones para cotizar.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label>
            <span className={label}>Producto inicial</span>
            <Select
              value={state.draft.defaultDoorProductId === null ? "none" : String(state.draft.defaultDoorProductId)}
              onValueChange={(value) => edit((draft) => ({ ...draft, defaultDoorProductId: value === "none" ? null : Number(value) }))}
            >
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin puerta seleccionada</SelectItem>
                {doorProducts.map((product) => <SelectItem key={product.id} value={String(product.id)}>{product.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {doorProducts.length === 0 && <p className="mt-1 text-xs text-muted-foreground">No hay puertas activas en el catálogo.</p>}
          </label>
          <div>
            <span className={label}>Área sobre la imagen (%)</span>
            <div className="grid grid-cols-2 gap-2">
              {([
                ["x", "X"],
                ["y", "Y"],
                ["width", "Ancho"],
                ["height", "Alto"],
              ] as const).map(([key, title]) => (
                <label key={key}>
                  <span className={label}>{title}</span>
                  <Input
                    type="number"
                    min={key === "width" || key === "height" ? "1" : "0"}
                    max="100"
                    step="0.1"
                    value={Math.round(doorSlot[key] * 1000) / 10}
                    onChange={(event) => patchDoorSlot(key, Number(event.target.value))}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${panel} space-y-2`}>
          <h2 className="text-sm font-semibold">Validación del borrador</h2>
          {checks.map((c) => (
            <div key={c.title} className="flex items-start gap-2 text-xs">
              {c.ok ? <Check className="mt-0.5 h-4 w-4 text-primary" /> : <AlertTriangle className={`mt-0.5 h-4 w-4 ${c.blocksPublish === false ? "text-primary" : "text-destructive"}`} />}
              <div><p className="font-semibold">{c.title}</p><p className="text-muted-foreground">{c.detail}</p></div>
            </div>
          ))}
          {canPublish ? (
            <label className="flex items-center gap-2 border-t border-border pt-3 text-xs">
              <input type="checkbox" className="accent-primary" disabled={busy} checked={state.enabled} onChange={(e) => void onStatus(e.target.checked)} />Mostrar showroom publicado en el sitio
            </label>
          ) : <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">Solo un administrador puede publicar o activar el showroom.</p>}
        </div>
        <div className={`${panel} space-y-2`}>
          <h2 className="text-sm font-semibold">Historial de versiones</h2>
          {state.versions.length === 0 && <p className="text-xs text-muted-foreground">Aún no hay versiones publicadas.</p>}
          {state.versions.map((v, i) => {
            const n = state.versions.length - i;
            return (
              <div key={v.id} className="flex items-center justify-between gap-2 border-t border-border py-2">
                <div><p className="text-xs font-medium">Versión {n}{i === 0 ? " (más reciente)" : ""}</p><p className="text-[11px] text-muted-foreground">{new Date(v.publishedAt).toLocaleString()}</p></div>
                {canPublish && <Button size="sm" variant="outline" disabled={busy} onClick={() => void onRestore(v.id, n)}><RotateCcw />Restaurar</Button>}
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <Button size="sm" variant="outline" disabled={!onOpenProducts} onClick={onOpenProducts}>Abrir productos</Button>
            <Button size="sm" variant="outline" disabled={!onOpenQuotes} onClick={onOpenQuotes}>Abrir solicitudes</Button>
          </div>
          <p className="text-[11px] text-muted-foreground">Las solicitudes llegan a Cotizaciones con origen virtual-showroom.</p>
        </div>
      </div>
    </section>
  );
}
