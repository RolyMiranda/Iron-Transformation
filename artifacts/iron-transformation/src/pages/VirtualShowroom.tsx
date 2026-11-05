import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useGetShowroom, useListShowroomProducts, getGetShowroomQueryKey, getListShowroomProductsQueryKey, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { BookOpen, ChevronLeft, ChevronRight, DoorOpen, Fence, Heart, Lamp, LayoutGrid, RefreshCw, Search, TrendingUp } from "lucide-react";

import { useSEO } from "@/hooks/useSEO";
import PublicLayout from "@/components/layout/PublicLayout";
import { SceneViewer } from "./showroom/SceneViewer";
import { ProductDialog } from "./showroom/ProductDialog";
import { ProductPartsExplorer } from "./showroom/ProductPartsExplorer";
import { QuotePanel } from "./showroom/QuotePanel";
import { PhotoVisualizerDialog } from "./showroom/PhotoVisualizerDialog";
import { loadFavorites, loadSelection, productMatchesHotspot, saveFavorites, saveSelection, type SelectionItem, type ShowroomData, type ShowroomProduct, type ShowroomScene, type ShowroomVisualSettings } from "./showroom/model";
import { VisualStudioDialog } from "./showroom/VisualStudioDialog";
import { ShowroomEndSection } from "./showroom/ShowroomEndSection";
import { PublicFooterContext } from "@/components/layout/PublicLayout";
import type { QuotePanelProps } from "./showroom/QuotePanel";

const isPreview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "1";
const showroomCategories = [
  { label: "Railings", labelEs: "Barandas", icon: TrendingUp },
  { label: "Doors", labelEs: "Puertas", icon: DoorOpen },
  { label: "Gates", labelEs: "Portones", icon: Fence },
  { label: "Lighting", labelEs: "Iluminación", icon: Lamp },
  { label: "Fencing", labelEs: "Cercas", icon: Fence },
] as const;

function localizedScene(scene: ShowroomScene, spanish: boolean): ShowroomScene {
  return {
    ...scene,
    title: (spanish ? scene.titleI18n?.es : scene.titleI18n?.en) || scene.title,
    hotspots: scene.hotspots.map((hotspot) => ({
      ...hotspot,
      label: (spanish ? hotspot.labelI18n?.es : hotspot.labelI18n?.en) || hotspot.label,
      showroomPinId: `${scene.id}:${hotspot.id}`,
    })),
  };
}

function localizedSceneTitle(scene: ShowroomScene | undefined, spanish: boolean) {
  if (!scene) return "";
  return (spanish ? scene.titleI18n?.es : scene.titleI18n?.en) || scene.title;
}

function QuotePanelWithBusinessPhone(props: Omit<QuotePanelProps, "businessPhone">) {
  const footer = useContext(PublicFooterContext);
  return <QuotePanel {...props} businessPhone={footer?.profile.businessPhone ?? ""} />;
}

function localizedSceneName(scene: ShowroomScene | undefined, spanish: boolean) {
  if (!scene) return "";
  return (spanish ? scene.nameI18n?.es : scene.nameI18n?.en) || localizedSceneTitle(scene, spanish);
}

function CatalogOpenMarker({ open }: { open: boolean }) {
  useEffect(() => {
    if (!open) return;
    document.body.dataset.showroomCatalogOpen = "true";
    return () => { delete document.body.dataset.showroomCatalogOpen; };
  }, [open]);
  return null;
}

function normalized(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

function smoothStep(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function usePreviewDraft() {
  const [state, setState] = useState<{ data?: ShowroomData; error?: string; loading: boolean }>({ loading: isPreview });
  useEffect(() => {
    if (!isPreview) return;
    fetch("/api/admin/showroom", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 401 ? "Sign in to the admin panel to preview the draft." : "Draft could not be loaded.");
        return r.json() as Promise<{ draft: ShowroomData }>;
      })
      .then((j) => setState({ data: j.draft, loading: false }))
      .catch((e: Error) => setState({ error: e.message, loading: false }));
  }, []);
  return state;
}

export default function VirtualShowroom() {
  const { i18n } = useTranslation();
  const spanish = i18n.resolvedLanguage?.toLowerCase().startsWith("es") ?? false;
  const [location] = useLocation();
  const isHomepage = location.split("?")[0].replace(/\/+$/, "") === "";
  useSEO({
    title: isHomepage
      ? "Custom Iron Gates, Doors & Railings | Iron Transformation"
      : "Virtual Showroom | Iron Transformation",
    description: "Explore real gates, doors, railings, fencing, and ironwork in Iron Transformation's interactive showroom. Browse the current catalog and request a project quote.",
    canonical: "https://irontransformation.com/",
    seoSlug: "virtual-showroom",
    language: spanish ? "es" : "en",
  });
  const reducedMotion = useReducedMotion();
  const showroomQuery = useGetShowroom({ query: { queryKey: getGetShowroomQueryKey(), refetchInterval: 60_000, refetchOnWindowFocus: true, staleTime: 30_000 } });
  const preview = usePreviewDraft();
  const catalogQuery = useListShowroomProducts({ query: { queryKey: getListShowroomProductsQueryKey(), refetchInterval: 60_000, refetchOnWindowFocus: true, staleTime: 30_000 } });

  const [sceneId, setSceneId] = useState("");
  const [hotspotId, setHotspotId] = useState("");
  const [cameraFocusId, setCameraFocusId] = useState("");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<ShowroomProduct | null>(null);
  const [photoProduct, setPhotoProduct] = useState<Product | null>(null);
  const [previewDoorId, setPreviewDoorId] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [browseCategoryId, setBrowseCategoryId] = useState("");
  const [studioOpen, setStudioOpen] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionError, setMotionError] = useState("");
  const [visualSettings, setVisualSettings] = useState<ShowroomVisualSettings>({
    timeOfDay: 0, finish: "black", magnifier: false, metalShine: true, parallax: true,
  });
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [favorites, setFavorites] = useState<number[]>(() => loadFavorites());
  const [styleFilter, setStyleFilter] = useState("");
  const [quoteCategory, setQuoteCategory] = useState("Gates");
  const [activeCategoryLabel, setActiveCategoryLabel] = useState("Gates");
  const [quoteMobileExpanded, setQuoteMobileExpanded] = useState(false);
  const [quoteContactSaved, setQuoteContactSaved] = useState(false);
  const [pendingQuoteItem, setPendingQuoteItem] = useState<SelectionItem | null>(null);
  const [selection, setSelection] = useState<SelectionItem[]>(() => loadSelection());
  const journeyRef = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef<number | null>(null);
  const initialHashHandled = useRef(false);
  const defaultLocaleApplied = useRef(false);
  const [journeyHeight, setJourneyHeight] = useState(0);
  const [journeyProgress, setJourneyProgress] = useState(0);

  const showroom = (isPreview ? preview.data : (showroomQuery.data as unknown as ShowroomData | undefined));
  const scenes = showroom?.scenes ?? [];
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];

  useEffect(() => {
    if (!showroom?.defaultLocale || defaultLocaleApplied.current) return;
    defaultLocaleApplied.current = true;
    const savedLocale = typeof window !== "undefined" ? window.localStorage.getItem("i18nextLng") : null;
    if (!savedLocale) void i18n.changeLanguage(showroom.defaultLocale);
  }, [showroom?.defaultLocale, i18n]);
  const scenePosition = Math.min(Math.max(0, scenes.length - 1), journeyProgress * scenes.length);
  const layerBaseIndex = scenes.length > 1 ? Math.min(scenes.length - 2, Math.floor(scenePosition)) : 0;
  const layerProgress = scenes.length > 1 ? Math.max(0, Math.min(1, scenePosition - layerBaseIndex)) : 0;
  const activeSceneIndex = scenes.length > 1
    ? Math.min(scenes.length - 1, layerBaseIndex + (layerProgress > 0.42 ? 1 : 0))
    : 0;
  const sceneLayers = scenes.length > 1
    ? [
        {
          scene: scenes[layerBaseIndex],
          index: layerBaseIndex,
          opacity: reducedMotion ? (layerProgress > 0.42 ? 0 : 1) : 1 - smoothStep(0.20, 0.62, layerProgress),
          scale: 1,
          transformOrigin: "65% 51%",
        },
        {
          scene: scenes[layerBaseIndex + 1],
          index: layerBaseIndex + 1,
          opacity: reducedMotion ? (layerProgress > 0.42 ? 1 : 0) : smoothStep(0.22, 0.57, layerProgress),
          scale: 1,
          transformOrigin: "50% 50%",
        },
      ]
    : scenes.map((item, index) => ({ scene: item, index, opacity: 1, scale: 1, transformOrigin: "50% 50%" }));
  const hotspots = scene?.hotspots
    .filter((h) => h.visible)
    .map((hotspot) => ({ ...hotspot, showroomPinId: `${scene.id}:${hotspot.id}` })) ?? [];
  const categoryDestinations = showroomCategories.map((category) => {
    const key = normalized(category.label);
    const match = hotspots.find((item) => {
      if (item.subcategory?.trim()) return false;
      const values = [normalized(item.label), normalized(item.category)];
      return values.some((value) => value === key || value.includes(key) || key.includes(value));
    });
    return {
      ...category,
      displayLabel: spanish ? category.labelEs : category.label,
      id: match?.id ?? `showroom-category-${key.replace(/\s+/g, "-")}`,
      category: match?.category ?? category.label,
      productIds: match?.productIds ?? [],
      showroomPinId: match?.showroomPinId,
      x: match?.x ?? 0,
      y: match?.y ?? 0,
      visible: true,
    };
  });
  const activeHotspot = hotspots.find((item) => item.id === hotspotId) ?? categoryDestinations.find((item) => item.id === hotspotId);
  const selectedPoint = hotspots.find((item) => item.id === hotspotId);
  const activeCategory = categoryDestinations.find((item) => item.id === hotspotId)?.displayLabel
    ?? (selectedPoint ? ((spanish ? selectedPoint.labelI18n?.es : selectedPoint.labelI18n?.en) || selectedPoint.label) : activeCategoryLabel);
  const activeScene = scenes[activeSceneIndex] ?? scene;
  const activeSubcategory = selectedPoint?.subcategory?.trim();
  const finalSectionStart = scenes.length > 0 ? (scenes.length - 1) / scenes.length : 1;
  const finalSectionOpacity = smoothStep(finalSectionStart, 1, journeyProgress);
  const finalSectionActive = finalSectionOpacity >= 0.55;

  useEffect(() => {
    const viewport = journeyRef.current;
    if (!viewport) return;
    const measure = () => {
      setJourneyHeight(viewport.clientHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [scenes.length]);

  useEffect(() => {
    const viewport = journeyRef.current;
    if (!viewport) return;
    const syncProgress = () => {
      if (scrollFrame.current !== null) return;
      scrollFrame.current = requestAnimationFrame(() => {
        scrollFrame.current = null;
        const range = Math.max(1, viewport.scrollHeight - viewport.clientHeight);
        const progress = Math.max(0, Math.min(1, viewport.scrollTop / range));
        setJourneyProgress(progress);
        const position = Math.min(Math.max(0, scenes.length - 1), progress * scenes.length);
        const baseIndex = scenes.length > 1 ? Math.min(scenes.length - 2, Math.floor(position)) : 0;
        const localProgress = scenes.length > 1 ? Math.max(0, Math.min(1, position - baseIndex)) : 0;
        const nextIndex = scenes.length > 1
          ? Math.min(scenes.length - 1, baseIndex + (localProgress > 0.42 ? 1 : 0))
          : 0;
        const nextId = scenes[nextIndex]?.id;
        if (nextId) {
          setSceneId((current) => current === nextId ? current : nextId);
          if (initialHashHandled.current) {
            const reveal = smoothStep((scenes.length - 1) / scenes.length, 1, progress);
            const anchor = reveal >= 0.55
              ? "showroom-links"
              : (scenes[nextIndex]?.anchor || nextId);
            if (window.location.hash !== `#${anchor}`) {
              const url = new URL(window.location.href);
              url.hash = anchor;
              window.history.replaceState(null, "", url);
            }
          }
        }
      });
    };
    viewport.addEventListener("scroll", syncProgress, { passive: true });
    syncProgress();
    return () => {
      viewport.removeEventListener("scroll", syncProgress);
      if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = null;
    };
  }, [scenes.map((item) => item.id).join("|"), journeyHeight]);

  useEffect(() => {
    setHotspotId("");
    setCameraFocusId("");
    setStyleFilter("");
    const doorPreviewActive = scene?.id === "lobby"
      && (previewDoorId !== null || showroom?.defaultDoorProductId !== null && showroom?.defaultDoorProductId !== undefined);
    if (doorPreviewActive) {
      setActiveCategoryLabel(spanish ? "Puertas" : "Doors");
      setQuoteCategory("Doors");
      return;
    }
    const primaryCategory = scene?.primaryCategory
      || (scene?.id === "lobby" ? "Doors" : scene?.hotspots.find((hotspot) => hotspot.visible)?.category)
      || "Gates";
    const translatedCategory = showroomCategories.find((category) => normalized(category.label) === normalized(primaryCategory));
    setActiveCategoryLabel(translatedCategory ? (spanish ? translatedCategory.labelEs : translatedCategory.label) : primaryCategory);
    setQuoteCategory(primaryCategory);
  }, [scene?.id, scene?.primaryCategory, spanish, previewDoorId, showroom?.defaultDoorProductId]);

  useEffect(() => {
    setBrowseCategoryId("");
  }, [scene?.id]);

  const allProducts = useMemo(() => {
    const presentations = new Map((showroom?.productPresentations ?? []).map((presentation) => [presentation.productId, presentation]));
    const list = (catalogQuery.data ?? []).filter((p) => p.isActive !== false);
    return new Map<number, ShowroomProduct>(list.map((product) => {
      const presentation = presentations.get(product.id);
      const source = product as Product & {
        nameEn?: string;
        nameEs?: string;
        descriptionEn?: string;
        descriptionEs?: string;
        detailImageUrls?: string[];
        imageViews?: ShowroomProduct["imageViews"];
        showroomSubcategory?: string;
        showroomPinId?: string;
        showroomPinIds?: string[];
      };
      const localizedName = spanish
        ? presentation?.nameI18n?.es || source.nameEs
        : presentation?.nameI18n?.en || source.nameEn;
      const localizedDescription = spanish ? presentation?.descriptionI18n?.es : presentation?.descriptionI18n?.en;
      const imageUrls = presentation?.imageUrls?.length ? presentation.imageUrls : product.imageUrls;
      const classifiedDetailUrls = source.imageViews
        ?.filter((image) => ["details", "assembly", "pattern"].includes(image.type))
        .map((image) => image.imageUrl);
      return [product.id, {
        ...product,
        name: localizedName?.trim() || product.name,
        description: localizedDescription?.trim() || (spanish ? source.descriptionEs : source.descriptionEn) || product.description,
        style: presentation?.style ?? product.style,
        imageUrls,
        detailImageUrls: presentation?.imageUrls?.length
          ? presentation.imageUrls.slice(1)
          : classifiedDetailUrls?.length
            ? classifiedDetailUrls
            : source.detailImageUrls ?? imageUrls?.slice(1),
        imageViews: source.imageViews,
        showroomFormat: presentation?.format,
        showroomSource: presentation?.source,
        showroomSubcategory: source.showroomSubcategory || presentation?.subcategory,
        showroomPinId: source.showroomPinId,
        showroomPinIds: source.showroomPinIds,
      }] as const;
    }));
  }, [catalogQuery.data, showroom?.productPresentations, spanish]);
  const productsReady = !catalogQuery.isLoading;
  const productsFailed = catalogQuery.isError;

  // revalidate stored product IDs against current active products
  useEffect(() => {
    if (!productsReady || catalogQuery.isError) return;
    setSelection((cur) => {
      const next = cur.filter((i) => allProducts.has(i.productId));
      return next.length === cur.length ? cur : next;
    });
  }, [productsReady, productsFailed, allProducts]);
  useEffect(() => { saveSelection(selection); }, [selection]);
  useEffect(() => { saveFavorites(favorites); }, [favorites]);
  useEffect(() => {
    if (productsReady && !catalogQuery.isError) setFavorites((current) => current.filter((id) => allProducts.has(id)));
  }, [productsReady, catalogQuery.isError, allProducts]);

  const validSelection = useMemo(() => selection.filter((i) => allProducts.has(i.productId)), [selection, allProducts]);
  const categoryProducts = useMemo(() => {
    if (!activeHotspot) return [];
    return Array.from(allProducts.values()).filter((p) => productMatchesHotspot(p, activeHotspot));
  }, [activeHotspot, allProducts]);
  const drawerProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categoryProducts.filter((p) => (!q || `${p.name} ${p.showroomSubcategory ?? ""} ${p.style ?? ""} ${p.description ?? ""}`.toLowerCase().includes(q))
      && (!styleFilter || p.style?.trim().toLowerCase() === styleFilter.toLowerCase()));
  }, [categoryProducts, search, styleFilter]);
  const browseDestination = categoryDestinations.find((item) => item.id === browseCategoryId)
    ?? categoryDestinations.find((item) => item.displayLabel === activeCategory)
    ?? categoryDestinations.find((item) => normalized(item.category) === normalized(quoteCategory))
    ?? categoryDestinations[0];
  const browseIndex = Math.max(0, categoryDestinations.findIndex((item) => item.id === browseDestination?.id));
  const browseProductCount = browseDestination
    ? Array.from(allProducts.values()).filter((product) => productMatchesHotspot(product, browseDestination)).length
    : 0;
  const initialDoorId = showroom?.defaultDoorProductId ?? null;
  const candidateDoor = previewDoorId === null
    ? (initialDoorId === null ? null : allProducts.get(initialDoorId) ?? null)
    : allProducts.get(previewDoorId) ?? null;
  const previewDoor = candidateDoor?.category.toLowerCase().includes("door") ? candidateDoor : null;
  const availableStyles = useMemo(() => {
    const styles = new Set(categoryProducts.map((product) => product.style?.trim().toLowerCase()).filter((style): style is string => Boolean(style)));
    const pinStyle = selectedPoint?.styleFilter;
    if (pinStyle && pinStyle !== "all") styles.add(pinStyle);
    return Array.from(styles);
  }, [categoryProducts, selectedPoint]);
  const favoriteProducts = useMemo(() => favorites.map((id) => allProducts.get(id)).filter((product): product is Product => Boolean(product)), [favorites, allProducts]);
  const toggleFavorite = (id: number) => setFavorites((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);

  const quoteItem = useCallback((item: SelectionItem) => {
    const product = allProducts.get(item.productId);
    setQuoteCategory(product?.category ?? "");
    setQuoteMobileExpanded(true);
    setDetail(null);
    setHotspotId("");
    if (!quoteContactSaved) {
      setPendingQuoteItem(item);
      return;
    }
    setSelection([item]);
  }, [allProducts, quoteContactSaved]);
  useEffect(() => {
    if (quoteContactSaved && pendingQuoteItem) {
      setSelection([pendingQuoteItem]);
      setPendingQuoteItem(null);
    }
  }, [quoteContactSaved, pendingQuoteItem]);
  const openHotspot = (id: string) => {
    setCameraFocusId("");
    setHotspotId(id);
    setSearch("");
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
      setBrowseCategoryId(category.id);
      setActiveCategoryLabel(category.displayLabel);
      setQuoteCategory(category.category);
      setStyleFilter("");
    } else {
      const point = hotspots.find((item) => item.id === id);
      if (point) {
        setActiveCategoryLabel((spanish ? point.labelI18n?.es : point.labelI18n?.en) || point.label);
        setQuoteCategory(point.category);
        setStyleFilter(point.styleFilter && point.styleFilter !== "all" ? point.styleFilter : "");
      }
    }
  };
  const openCategory = (id: string) => {
    setCameraFocusId(id);
    setHotspotId(id);
    setSearch("");
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
      setBrowseCategoryId(category.id);
      setActiveCategoryLabel(category.displayLabel);
      setQuoteCategory(category.category);
      setStyleFilter("");
    }
  };
  const cycleBrowseCategory = (direction: -1 | 1) => {
    if (categoryDestinations.length === 0) return;
    const nextIndex = (browseIndex + direction + categoryDestinations.length) % categoryDestinations.length;
    const next = categoryDestinations[nextIndex];
    if (next) setBrowseCategoryId(next.id);
  };
  const navigateToScene = useCallback((id: string, historyMode: "push" | "none" = "push") => {
    const index = scenes.findIndex((item) => item.id === id);
    if (index < 0) return;
    setHotspotId("");
    setCameraFocusId("");
    setBrowseCategoryId("");
    const viewport = journeyRef.current;
    const maxScroll = viewport ? viewport.scrollHeight - viewport.clientHeight : 0;
    const targetProgress = scenes.length > 0 ? index / scenes.length : 0;
    if (historyMode === "push") {
      const url = new URL(window.location.href);
      url.hash = scenes[index].anchor || scenes[index].id;
      window.history.pushState(null, "", url);
    }
    if (viewport && maxScroll > 0) {
      viewport.scrollTo({
        top: targetProgress * maxScroll,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    } else {
      setJourneyProgress(targetProgress);
      setSceneId(id);
    }
  }, [scenes, reducedMotion]);
  const navigateToEndSection = useCallback((historyMode: "push" | "none" = "push") => {
    const viewport = journeyRef.current;
    const url = new URL(window.location.href);
    url.hash = "showroom-links";
    if (historyMode === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    if (!viewport) {
      setJourneyProgress(1);
      return;
    }
    viewport.scrollTo({
      top: viewport.scrollHeight - viewport.clientHeight,
      behavior: historyMode === "none" || reducedMotion ? "auto" : "smooth",
    });
  }, [reducedMotion]);
  const previewDoorInShowroom = (product: ShowroomProduct) => {
    setPreviewDoorId(product.id);
    setDetail(null);
    navigateToScene(scenes.find((item) => item.id === "lobby")?.id ?? scenes[0]?.id ?? "");
  };

  useEffect(() => {
    if (!scenes.length || journeyHeight <= 0 || initialHashHandled.current) return;
    initialHashHandled.current = true;
    const anchor = window.location.hash.slice(1);
    if (anchor === "showroom-links") {
      navigateToEndSection("none");
      return;
    }
    const target = scenes.find((item) => item.anchor === anchor || item.id === anchor);
    navigateToScene(target?.id ?? scenes[0].id, "none");
  }, [scenes, journeyHeight, navigateToScene, navigateToEndSection]);

  useEffect(() => {
    const followAddress = () => {
      const anchor = window.location.hash.slice(1);
      if (anchor === "showroom-links") {
        navigateToEndSection("none");
        return;
      }
      const target = scenes.find((item) => item.anchor === anchor || item.id === anchor);
      if (target) navigateToScene(target.id, "none");
    };
    window.addEventListener("popstate", followAddress);
    window.addEventListener("hashchange", followAddress);
    return () => {
      window.removeEventListener("popstate", followAddress);
      window.removeEventListener("hashchange", followAddress);
    };
  }, [scenes, navigateToScene, navigateToEndSection]);

  const motionSupported = typeof window !== "undefined" && "DeviceOrientationEvent" in window;
  const enableDeviceMotion = async () => {
    setMotionError("");
    if (!motionSupported) {
      setMotionError(spanish ? "Este dispositivo no ofrece sensor de movimiento." : "This device does not provide a motion sensor.");
      return;
    }
    try {
      const orientation = (window as unknown as {
        DeviceOrientationEvent?: { requestPermission?: () => Promise<string> };
      }).DeviceOrientationEvent;
      if (orientation?.requestPermission) {
        const permission = await orientation.requestPermission();
        if (permission !== "granted") {
          setMotionError(spanish ? "El permiso de movimiento no fue concedido." : "Motion access was not granted.");
          return;
        }
      }
      setMotionEnabled(true);
    } catch {
      setMotionError(spanish ? "No se pudo activar el sensor. Puedes seguir usando el showroom sin él." : "The sensor could not be enabled. You can keep using the showroom without it.");
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.isContentEditable
        || target.closest("input, textarea, select, [role='combobox'], [contenteditable='true']")
        || document.querySelector("[role='dialog']")) return;
      const key = event.key.toLowerCase();
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        if (direction > 0 && activeSceneIndex === scenes.length - 1) {
          navigateToEndSection();
        } else {
          const next = (activeSceneIndex + direction + scenes.length) % scenes.length;
          if (scenes[next]) navigateToScene(scenes[next].id);
        }
      } else if (/^[1-8]$/.test(event.key)) {
        const targetScene = scenes[Number(event.key) - 1];
        if (targetScene) { event.preventDefault(); navigateToScene(targetScene.id); }
      } else if (key === "q") {
        event.preventDefault();
        setQuoteMobileExpanded(true);
      } else if (key === "h") {
        event.preventDefault();
        setHelpOpen(true);
      } else if (key === "c") {
        event.preventDefault();
        const doors = categoryDestinations.find((item) => normalized(item.label) === "doors");
        const first = doors ?? categoryDestinations[0];
        if (first) openCategory(first.id);
      } else if (key === "l") {
        event.preventDefault();
        setVisualSettings((current) => ({ ...current, timeOfDay: current.timeOfDay > 50 ? 0 : 82 }));
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("showroom:scene-command", { detail: "zoom-in" }));
      } else if (event.key === "-") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("showroom:scene-command", { detail: "zoom-out" }));
      } else if (event.key === "0") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("showroom:scene-command", { detail: "reset-view" }));
      } else if (key === "f") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("showroom:scene-command", { detail: "fullscreen" }));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSceneIndex, scenes, navigateToScene, navigateToEndSection, categoryDestinations, openCategory]);

  const shell = (children: React.ReactNode) => (
    <PublicLayout immersive><div className="flex flex-1 items-center justify-center p-4">{children}</div></PublicLayout>
  );

  if (isPreview ? preview.loading : showroomQuery.isLoading) {
    return shell(<Skeleton className="h-64 w-full max-w-3xl" />);
  }
  if (isPreview ? !!preview.error : showroomQuery.isError) {
    return shell(
      <Alert variant="destructive" className="max-w-xl">
        <AlertTitle>Showroom unavailable</AlertTitle>
        <AlertDescription className="mt-2 flex flex-col items-start gap-3">
          <span>{isPreview ? preview.error : "We could not load the showroom. Please try again."}</span>
          {!isPreview && <Button variant="outline" onClick={() => void showroomQuery.refetch()}><RefreshCw aria-hidden="true" /> Retry</Button>}
        </AlertDescription>
      </Alert>,
    );
  }
  if (!scene) {
    return shell(
      <div className="max-w-md border border-border bg-card p-8 text-center">
        <h1 className="font-display text-2xl">The showroom is coming soon</h1>
        <p className="mt-2 text-sm text-muted-foreground">Explore the current catalog in the meantime.</p>
        <Button asChild className="mt-4"><Link href="/catalog">Explore the catalog</Link></Button>
      </div>,
    );
  }

  const catalogOpen = !!activeHotspot;
  const editing = detail ? selection.find((i) => i.productId === detail.id) : undefined;

  return (
    <PublicLayout immersive>
    <CatalogOpenMarker open={catalogOpen} />
    <div className="fixed inset-0 z-0 flex flex-col overflow-hidden bg-background">
      <div ref={journeyRef} tabIndex={0} aria-label="Showroom scenes and final links. Scroll, swipe, or use the arrow keys to explore." className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <div
          className="relative w-full"
          style={{
            height: journeyHeight > 0
              ? journeyHeight * Math.max(1, scenes.length + 1)
              : `${Math.max(1, scenes.length + 1) * 100}dvh`,
          }}
        >
          <div
            className="sticky top-0 w-full overflow-hidden"
            style={{ height: journeyHeight > 0 ? journeyHeight : "100%" }}
          >
            {sceneLayers.map(({ scene: layerScene, index, opacity, scale, transformOrigin }) => {
              const isInteractive = index === activeSceneIndex;
              return (
                <div
                  key={layerScene.id}
                  className="absolute inset-0"
                  style={{
                    opacity,
                    pointerEvents: isInteractive ? "auto" : "none",
                    transform: `scale(${scale})`,
                    transformOrigin,
                    willChange: reducedMotion ? undefined : "transform, opacity",
                  }}
                  aria-hidden={!isInteractive}
                >
                  <SceneViewer
                    scene={localizedScene(layerScene, spanish)}
                    activeCategory={hotspotId}
                    cameraFocusId={cameraFocusId}
                    onHotspot={openHotspot}
                    interactive={isInteractive}
                    controlsVisible={isInteractive && !catalogOpen}
                    doorProduct={layerScene.id === "lobby" ? previewDoor : null}
                    doorSlot={showroom?.doorSlot}
                    visualSettings={visualSettings}
                    motionEnabled={isInteractive && motionEnabled}
                    studioLabel={spanish ? "Abrir estudio visual" : "Open visual studio"}
                    onOpenStudio={() => setStudioOpen(true)}
                    onSwipeScene={(direction) => {
                      if (direction > 0 && index === scenes.length - 1) {
                        navigateToEndSection();
                      } else {
                        const nextIndex = (index + direction + scenes.length) % scenes.length;
                        if (scenes[nextIndex]) navigateToScene(scenes[nextIndex].id);
                      }
                    }}
                  />
                </div>
              );
            })}

            {isPreview && <div className="absolute left-3 top-24 z-20 bg-primary px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary-foreground">Draft preview</div>}

            {scenes.length > 1 && !catalogOpen && (
              <div className="absolute left-3 top-24 z-20 hidden flex-wrap items-center justify-start gap-2 sm:left-4 md:flex" data-showroom-no-scene-step>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 gap-2 border-border bg-background/90 px-3 shadow-lg backdrop-blur-md"
                  onClick={() => setScenePickerOpen(true)}
                  aria-label={spanish ? `Salas, sala ${activeSceneIndex + 1} de ${scenes.length}` : `Rooms, room ${activeSceneIndex + 1} of ${scenes.length}`}
                >
                  <LayoutGrid className="h-5 w-5 text-primary" aria-hidden="true" />
                  <span>{spanish ? "Salas" : "Rooms"}</span>
                  <span className="text-xs font-semibold text-muted-foreground">{String(activeSceneIndex + 1).padStart(2, "0")} / {String(scenes.length).padStart(2, "0")}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 gap-2 border-border bg-background/90 px-3 shadow-lg backdrop-blur-md"
                  aria-label={activeSceneIndex < scenes.length - 1
                    ? `${spanish ? "Ir a" : "Go to"} ${localizedSceneName(scenes[activeSceneIndex + 1], spanish)}`
                    : (spanish ? "Abrir enlaces y contacto" : "Open links and contact")}
                  onClick={() => {
                    if (activeSceneIndex < scenes.length - 1) navigateToScene(scenes[activeSceneIndex + 1].id);
                    else navigateToEndSection();
                  }}
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  <span className="max-w-36 truncate text-sm">{activeSceneIndex < scenes.length - 1 ? localizedSceneName(scenes[activeSceneIndex + 1], spanish) : (spanish ? "Enlaces y contacto" : "Links & contact")}</span>
                </Button>
                <Button type="button" variant="outline" size="icon" className="relative h-12 w-12 border-border bg-background/90 shadow-lg backdrop-blur-md" aria-label={spanish ? `Diseños guardados: ${favoriteProducts.length}` : `Saved designs: ${favoriteProducts.length}`} onClick={() => setFavoritesOpen(true)}>
                  <Heart className="h-5 w-5" aria-hidden="true" />
                  {favoriteProducts.length > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{favoriteProducts.length}</span>}
                </Button>
              </div>
            )}

            {scenes.length > 1 && !catalogOpen && (
              <nav
                className="absolute left-3 top-1/2 z-20 hidden max-h-[64dvh] -translate-y-1/2 flex-col items-center gap-0.5 overflow-y-auto rounded-full border border-border/80 bg-background/75 p-1 shadow-lg backdrop-blur-md sm:left-4 md:flex"
                aria-label={spanish ? "Elegir sala" : "Choose a room"}
                data-showroom-no-scene-step
              >
                {scenes.map((room, index) => (
                  <Button
                    key={room.id}
                    type="button"
                    size="sm"
                    variant={activeSceneIndex === index ? "default" : "ghost"}
                    className="h-9 w-11 shrink-0 rounded-full px-0 text-xs font-semibold tabular-nums"
                    aria-current={activeSceneIndex === index ? "page" : undefined}
                    aria-label={`${spanish ? "Ir a sala" : "Go to room"} ${String(index + 1).padStart(2, "0")}: ${localizedSceneName(room, spanish)}`}
                    title={localizedSceneName(room, spanish)}
                    onClick={() => navigateToScene(room.id)}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </Button>
                ))}
              </nav>
            )}

            <motion.nav
              style={catalogOpen ? { display: "none" } : undefined}
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.28, delay: reducedMotion ? 0 : 0.1 }}
              className="absolute bottom-[12rem] left-1/2 z-20 hidden w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2 items-center gap-1 rounded-full border border-border/80 bg-background/95 p-1.5 shadow-xl backdrop-blur-xl md:flex"
              aria-label={spanish ? "Explorar categorías" : "Explore categories"}
              data-showroom-no-scene-step
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-full"
                aria-label={spanish ? "Categoría anterior" : "Previous category"}
                onClick={() => cycleBrowseCategory(-1)}
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </Button>
              {browseDestination && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-12 min-w-0 flex-1 justify-center gap-2 rounded-full px-2 text-left"
                  onClick={() => openCategory(browseDestination.id)}
                  aria-label={spanish
                    ? `Explorar ${browseDestination.displayLabel}, ${browseProductCount} diseños`
                    : `Explore ${browseDestination.displayLabel}, ${browseProductCount} designs`}
                >
                  <browseDestination.icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 truncate text-sm font-semibold">
                    {spanish ? `Explorar ${browseDestination.displayLabel.toLowerCase()}` : `Explore ${browseDestination.displayLabel.toLowerCase()}`}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {productsReady
                      ? `${browseProductCount} ${spanish ? "diseños" : "designs"}`
                      : (spanish ? "Cargando…" : "Loading…")}
                  </span>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-full"
                aria-label={spanish ? "Categoría siguiente" : "Next category"}
                onClick={() => cycleBrowseCategory(1)}
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </Button>
            </motion.nav>

            <motion.aside
              style={catalogOpen ? { display: "none" } : undefined}
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute bottom-[12rem] left-4 z-20 hidden w-72 items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/90 px-4 py-3 shadow-lg backdrop-blur-lg lg:flex"
              aria-label={spanish ? "Bienvenida al salón" : "Welcome to the showroom"}
              data-showroom-no-scene-step
            >
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">{spanish ? "Bienvenido" : "Welcome"}</p>
                <h2 className="truncate text-base font-bold">{localizedSceneName(activeScene, spanish)}</h2>
                <p className="text-xs leading-4 text-muted-foreground">{spanish ? "Elige un producto. Hazlo tuyo." : "Choose a product. Make it yours."}</p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-11 w-11 shrink-0"
                aria-label={spanish ? "Abrir lista de salas" : "Open room list"}
                onClick={() => setScenePickerOpen(true)}
              >
                <LayoutGrid className="h-5 w-5" aria-hidden="true" />
              </Button>
            </motion.aside>

            <motion.aside
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.25 }}
              className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex justify-center sm:inset-x-4 lg:bottom-4"
              aria-label="Request a quote"
              data-testid="showroom-quote-widget"
            >
              <QuotePanelWithBusinessPhone
                onContactSaved={setQuoteContactSaved}
                contactRequested={!!pendingQuoteItem}
                pendingProductName={pendingQuoteItem ? allProducts.get(pendingQuoteItem.productId)?.name : undefined}
                items={validSelection}
                products={allProducts}
                categoryInterest={quoteCategory || activeCategory}
                locale={spanish ? "es" : "en"}
                mobileExpanded={quoteMobileExpanded}
                onMobileExpandedChange={setQuoteMobileExpanded}
                onHelp={() => setHelpOpen(true)}
                onEdit={(item) => { const p = allProducts.get(item.productId); if (p) setDetail(p); }}
                onQuantity={(id, q) => setSelection((cur) => cur.map((i) => i.productId === id ? { ...i, quantity: q } : i))}
                onRemove={(id) => setSelection((cur) => cur.filter((i) => i.productId !== id))}
                onClear={() => setSelection([])}
              />
            </motion.aside>

            <ShowroomEndSection
              opacity={finalSectionOpacity}
              active={finalSectionActive}
              onBack={() => {
                const lastScene = scenes[scenes.length - 1];
                if (lastScene) navigateToScene(lastScene.id);
              }}
            />
          </div>
        </div>
      </div>

      <Sheet open={!!activeHotspot} onOpenChange={(o) => { if (!o) setHotspotId(""); }}>
        <SheetContent side="right" overlayClassName="bg-foreground/30" className="flex w-full max-w-full flex-col gap-4 p-4 sm:max-w-sm" data-testid="panel-showroom-catalog">
          <Button variant="ghost" className="min-h-12 shrink-0 self-start px-2 text-base" onClick={() => setHotspotId("")}><ChevronLeft aria-hidden="true" />{spanish ? "Volver" : "Back"}</Button>
          <div className="shrink-0">
            <SheetTitle className="font-sans text-xl font-bold">{activeCategory}</SheetTitle>
            <SheetDescription className="text-base">{productsReady ? `${drawerProducts.length} ${spanish ? "diseños" : "designs"}` : (spanish ? "Cargando diseños" : "Loading designs")}</SheetDescription>
          </div>
          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`${spanish ? "Buscar" : "Search"} ${activeCategory.toLowerCase()}...`} aria-label={spanish ? "Buscar productos" : "Search products"} className="h-12 pl-10 text-base" />
          </div>
          {availableStyles.length > 0 && (
            <div className="flex shrink-0 flex-wrap gap-2" aria-label={spanish ? "Filtrar por estilo" : "Filter by style"}>
              <Button type="button" variant="outline" aria-pressed={!styleFilter} className={`min-h-11 ${!styleFilter ? "border-primary text-primary" : "text-muted-foreground"}`} onClick={() => setStyleFilter("")}>{spanish ? "Todos" : "All styles"}</Button>
              {availableStyles.map((style) => <Button key={style} type="button" variant="outline" aria-pressed={styleFilter === style} className={`min-h-11 ${styleFilter === style ? "border-primary text-primary" : "text-muted-foreground"}`} onClick={() => setStyleFilter(style)}>{style}</Button>)}
            </div>
          )}
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-4 pt-1">
            {productsFailed ? (
              <Alert variant="destructive">
                <AlertTitle>{spanish ? "No se pudieron cargar los productos" : "Products could not be loaded"}</AlertTitle>
                <AlertDescription className="mt-2">
                  <Button variant="outline" onClick={() => { void catalogQuery.refetch(); }}><RefreshCw aria-hidden="true" />{spanish ? "Reintentar" : "Retry"}</Button>
                </AlertDescription>
              </Alert>
            ) : !productsReady ? (
              <div className="grid grid-cols-2 gap-3"><Skeleton className="aspect-[3/4]" /><Skeleton className="aspect-[3/4]" /><Skeleton className="aspect-[3/4]" /><Skeleton className="aspect-[3/4]" /></div>
            ) : drawerProducts.length === 0 ? (
              <p className="border border-border bg-card p-4 text-sm text-muted-foreground">
                {categoryProducts.length === 0
                  ? activeSubcategory
                    ? (spanish ? `Todavía no hay diseños disponibles en ${activeSubcategory}.` : `No designs are available in ${activeSubcategory} yet.`)
                    : (spanish ? "Todavía no hay diseños activos en este catálogo." : "No active designs are available in this collection yet.")
                  : (spanish ? "Ningún diseño coincide con tu búsqueda o filtro." : "No designs match your search or filter.")}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {drawerProducts.map((p, index) => (
                  <motion.div key={p.id} initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.2, delay: reducedMotion ? 0 : Math.min(index * 0.025, 0.15) }} whileHover={reducedMotion ? undefined : { y: -3 }} className="flex min-w-0 flex-col rounded-md border border-border bg-background p-2">
                    <div className="relative">
                      <button type="button" className="aspect-[3/4] w-full overflow-hidden rounded-sm bg-card" onClick={() => setDetail(p)} aria-label={`${spanish ? "Ver" : "View"} ${p.name}`}>
                        <ProductPartsExplorer product={p} technicalDetails={showroom?.productTechnicalDetails?.find((entry) => entry.productId === p.id)} locale={spanish ? "es" : "en"} compact />
                      </button>
                      <Button type="button" size="icon" variant="outline" className="absolute right-2 top-2 h-11 w-11 bg-background/95" aria-label={favorites.includes(p.id) ? (spanish ? `Quitar ${p.name} de favoritos` : `Remove ${p.name} from saved designs`) : (spanish ? `Guardar ${p.name}` : `Save ${p.name}`)} aria-pressed={favorites.includes(p.id)} onClick={() => toggleFavorite(p.id)}>
                        <Heart className={`h-5 w-5 ${favorites.includes(p.id) ? "fill-primary text-primary" : ""}`} aria-hidden="true" />
                      </Button>
                    </div>
                    {(() => {
                      const match = p.name.match(/^([A-Z]{1,4}-?\d{1,4})\s*[·\-–:]\s*(.+)$/);
                      return match ? (
                        <div className="mt-2 text-center" data-testid={`text-product-name-${p.id}`}>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{match[1]}</p>
                          <p className="break-words text-sm font-semibold leading-snug">{match[2]}</p>
                        </div>
                      ) : (
                        <p className="mt-2 break-words text-center text-sm font-semibold leading-snug" data-testid={`text-product-name-${p.id}`}>{p.name}</p>
                      );
                    })()}
                    {p.style?.trim() && <p className="mt-1 text-center text-xs capitalize text-muted-foreground">{p.style}</p>}
                    <Button className="mt-2 min-h-11 text-sm" onClick={() => setDetail(p)}>{spanish ? "Ver detalles" : "View details"}</Button>
                    {p.category.toLowerCase().includes("door") && p.imageUrls?.some(Boolean) && (
                      <Button type="button" variant="outline" className="mt-2 min-h-11 whitespace-normal text-sm" onClick={() => previewDoorInShowroom(p)}>
                        <DoorOpen aria-hidden="true" />{spanish ? "Ver en el salón" : "Preview in showroom"}
                      </Button>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={scenePickerOpen} onOpenChange={setScenePickerOpen}>
        <SheetContent side="left" className="flex w-full max-w-full flex-col gap-4 p-5 sm:max-w-sm">
          <div className="space-y-1">
            <SheetTitle className="flex items-center gap-2 font-sans text-xl font-bold">
              <LayoutGrid className="h-5 w-5 text-primary" aria-hidden="true" />
              {spanish ? "Salas" : "Rooms"}
            </SheetTitle>
            <SheetDescription className="text-base">
              {spanish ? "Elige una sala para continuar explorando." : "Choose a room to keep exploring."}
            </SheetDescription>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">{spanish ? "Bienvenido" : "Welcome"}</p>
            <h2 className="mt-1 text-lg font-bold">{localizedSceneName(activeScene, spanish)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{spanish ? "Elige un producto. Hazlo tuyo." : "Choose a product. Make it yours."}</p>
          </div>
          <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto" aria-label={spanish ? "Lista de salas" : "Room list"}>
            {scenes.map((room, index) => (
              <Button
                key={room.id}
                type="button"
                variant={activeSceneIndex === index ? "default" : "outline"}
                className="min-h-14 w-full justify-start gap-3 whitespace-normal px-3 text-left"
                aria-current={activeSceneIndex === index ? "page" : undefined}
                onClick={() => {
                  setScenePickerOpen(false);
                  navigateToScene(room.id);
                }}
              >
                <span className="w-8 shrink-0 font-mono text-sm font-bold tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1 truncate">{localizedSceneName(room, spanish)}</span>
                {activeSceneIndex === index && <span className="text-xs">{spanish ? "Actual" : "Current"}</span>}
              </Button>
            ))}
          </nav>
        </SheetContent>
      </Sheet>

      <ProductDialog
        product={detail}
        existing={editing}
        locale={spanish ? "es" : "en"}
        pilot={showroom?.interactivePilot}
        animations={showroom?.familyAnimations}
        technicalDetails={detail ? showroom?.productTechnicalDetails?.find((entry) => entry.productId === detail.id) : undefined}
        onClose={() => setDetail(null)}
        onQuote={quoteItem}
        onPreviewInShowroom={previewDoorInShowroom}
        onVisualize={(product) => { setDetail(null); setPhotoProduct(product); }}
      />
      <VisualStudioDialog
        open={studioOpen}
        onOpenChange={setStudioOpen}
        settings={visualSettings}
        onChange={setVisualSettings}
        onEnableMotion={() => void enableDeviceMotion()}
        motionEnabled={motionEnabled}
        motionSupported={motionSupported}
        motionError={motionError}
        spanish={spanish}
      />
      <PhotoVisualizerDialog product={photoProduct} open={!!photoProduct} locale={spanish ? "es" : "en"} onOpenChange={(open) => { if (!open) setPhotoProduct(null); }} />

      <Dialog open={favoritesOpen} onOpenChange={setFavoritesOpen}>
        <DialogContent className="max-h-[88dvh] max-w-3xl overflow-y-auto">
          <DialogTitle className="flex items-center gap-2 font-sans text-xl font-semibold"><Heart className="h-5 w-5 text-primary" aria-hidden="true" />{spanish ? "Diseños guardados" : "Saved designs"}</DialogTitle>
          <DialogDescription>{spanish ? "Tus favoritos se guardan solo en este dispositivo." : "Your saved designs stay in this browser."}</DialogDescription>
          {favoriteProducts.length === 0 ? (
            <p className="border border-border bg-card p-4 text-base text-muted-foreground">{spanish ? "Aún no has guardado diseños. Pulsa el corazón de una ficha para guardarla." : "No saved designs yet. Use the heart on a product card to save one."}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {favoriteProducts.map((product) => (
                <div key={product.id} className="flex min-w-0 flex-col border border-border bg-background p-2">
                  <button type="button" className="aspect-[3/4] overflow-hidden bg-card p-2" onClick={() => { setFavoritesOpen(false); setDetail(product); }} aria-label={`${spanish ? "Ver" : "View"} ${product.name}`}>
                    {product.imageUrls?.[0] && <img src={product.imageUrls[0]} alt={product.name} className="h-full w-full object-contain" loading="lazy" />}
                  </button>
                  <p className="mt-2 truncate text-center text-sm font-semibold">{product.name}</p>
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    <Button type="button" className="min-h-11 px-2 text-xs" onClick={() => { setFavoritesOpen(false); setDetail(product); }}>{spanish ? "Detalles" : "Details"}</Button>
                    <Button type="button" variant="outline" className="min-h-11 px-2 text-xs" onClick={() => toggleFavorite(product.id)}>{spanish ? "Quitar" : "Remove"}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="flex items-center gap-2 font-sans text-lg font-semibold"><BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />{spanish ? "Guía del showroom" : "Showroom guide"}</DialogTitle>
              <DialogDescription className="mt-1">{spanish ? "Recorre las salas, abre los catálogos y solicita una cotización." : "Move between rooms, open a catalog, and request a quote."}</DialogDescription>
            </div>
          </div>
          <ol className="mt-2 space-y-4 text-base">
            {(spanish
              ? ["Desliza para cambiar de sala; cada transición conserva la foto completa.", "Toca un pin o una categoría para abrir el catálogo real.", "Busca por nombre y filtra por estilo cuando el catálogo lo tenga.", "Abre una ficha para ver imágenes, detalles y animaciones disponibles.", "Cotiza directamente; agrega medidas, notas o fotos si lo deseas."]
              : ["Scroll to move between rooms; transitions keep the full source photo visible.", "Tap a room pin or category to open its real catalog.", "Search by name and filter by style when the catalog provides it.", "Open a product for photos, specifications, and available animations.", "Request a quote directly; add measurements, notes, or photos if helpful."]).map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary font-mono text-sm font-bold text-primary-foreground">{index + 1}</span>
                <span className="pt-0.5 text-base leading-relaxed text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </div>
    </PublicLayout>
  );
}
