import { englishImageAlt } from "@/lib/englishImageAlt";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useGetShowroom, useListShowroomProducts, getGetShowroomQueryKey, getListShowroomProductsQueryKey, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/iron-transformation-design-system/components/ui/popover";
import { ArrowRight, BookOpen, ChevronDown, Heart, LayoutGrid, Link2, MessageCircle, PanelRightClose, PanelRightOpen, RefreshCw, Search, X } from "lucide-react";

import { useSEO } from "@/hooks/useSEO";
import PublicLayout from "@/components/layout/PublicLayout";
import { requestMiaChatOpen } from "@/lib/publicAssistantEvents";
import { SceneViewer } from "./showroom/SceneViewer";
import { ProductDialog } from "./showroom/ProductDialog";
import { QuotePanel } from "./showroom/QuotePanel";
import { PhotoVisualizerDialog } from "./showroom/PhotoVisualizerDialog";
import { loadFavorites, loadSelection, productMatchesHotspot, saveFavorites, saveSelection, type SelectionItem, type ShowroomData, type ShowroomProduct, type ShowroomScene, type ShowroomVisualSettings } from "./showroom/model";
import { LivePinEditor } from "./showroom/LivePinEditor";
import { withShowroomFamilyPins } from "./showroom/membership";
import { VisualStudioDialog } from "./showroom/VisualStudioDialog";
import { ShowroomEndSection } from "./showroom/ShowroomEndSection";
import { referenceDoorSlot, withReferenceMainImage } from "./showroom/referenceScene";
import { PublicFooterContext } from "@/components/layout/PublicLayout";
import type { QuotePanelProps } from "./showroom/QuotePanel";
import "./showroom/showroom-reference.css";

const isPreview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "1";
const showroomCategories = [
  { label: "Railings", labelEs: "Barandas" },
  { label: "Doors", labelEs: "Puertas" },
  { label: "Gates", labelEs: "Portones" },
  { label: "Lighting", labelEs: "Iluminación" },
  { label: "Fencing", labelEs: "Cercas" },
] as const;
const MOBILE_QUERY = "(max-width: 900px)";
const SERVICE_PAGE_BY_CATEGORY: Record<string, string> = {
  gates: "/gates",
  doors: "/iron-doors",
  "entry doors": "/iron-doors",
  "iron doors": "/iron-doors",
  fencing: "/fencing",
  railings: "/railings",
  stairs: "/stairs",
  "stair railings": "/stairs",
};

function localizedScene(scene: ShowroomScene, spanish: boolean): ShowroomScene {
  const source = withReferenceMainImage(scene);
  return {
    ...source,
    title: (spanish ? source.titleI18n?.es : source.titleI18n?.en) || source.title,
    hotspots: source.hotspots.map((hotspot) => ({
      ...hotspot,
      label: normalized(hotspot.category) === "doors" && !hotspot.subcategory?.trim()
        && /^(explore |explorar )?(doors|puertas)$/.test(normalized((spanish ? hotspot.labelI18n?.es : hotspot.labelI18n?.en) || hotspot.label))
        ? (spanish ? "Puertas de entrada" : "Entrance Doors")
        : (spanish ? hotspot.labelI18n?.es : hotspot.labelI18n?.en) || hotspot.label,
      showroomPinId: `${source.id}:${hotspot.id}`,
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

/** Fixed showroom shell that starts right below the measured shared navbar. */
function ShowroomShell({ children }: { children: ReactNode }) {
  const footer = useContext(PublicFooterContext);
  const style = { "--srx-top": `${footer?.navbarHeight ?? 94}px` } as CSSProperties;
  return <div className="srx srx-shell" style={style}>{children}</div>;
}

function localizedSceneName(scene: ShowroomScene | undefined, spanish: boolean) {
  if (!scene) return "";
  return (spanish ? scene.nameI18n?.es : scene.nameI18n?.en) || localizedSceneTitle(scene, spanish);
}

function smoothStep(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function stripExplore(label: string) {
  const stripped = label.replace(/^\s*(explore|explorar)\s+/i, "").trim();
  return stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : label;
}

/** "DG-01 · Horizon" -> "DG-01 / Horizon", like the reference cards. */
function cardTitle(name: string) {
  const match = name.match(/^([A-Z]{1,4}-?\d{1,4})\s*[·\-–:/]\s*(.+)$/);
  return match ? `${match[1]} / ${match[2]}` : name;
}

function normalized(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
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
  const initialHashHandled = useRef(false);
  const defaultLocaleApplied = useRef(false);
  const catalogRef = useRef<HTMLElement>(null);
  // Scroll-driven room journey (restored from the pre-mirror showroom), now scoped to the scene column.
  const journeyRef = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef<number | null>(null);
  const [journeyHeight, setJourneyHeight] = useState(0);
  const [journeyProgress, setJourneyProgress] = useState(0);
  const [catalogClosed, setCatalogClosed] = useState(false);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);

  const [pinEditorConfig, setPinEditorConfig] = useState<ShowroomData | null>(null);
  const showroom = pinEditorConfig ?? (isPreview ? preview.data : (showroomQuery.data as unknown as ShowroomData | undefined));
  const scenes = showroom?.scenes ?? [];
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];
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
  const finalSectionStart = scenes.length > 0 ? (scenes.length - 1) / scenes.length : 1;
  const finalSectionOpacity = smoothStep(finalSectionStart, 1, journeyProgress);
  const finalSectionActive = finalSectionOpacity >= 0.55;
  const endOpen = finalSectionActive;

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
    if (!showroom?.defaultLocale || defaultLocaleApplied.current) return;
    defaultLocaleApplied.current = true;
    const savedLocale = typeof window !== "undefined" ? window.localStorage.getItem("i18nextLng") : null;
    if (!savedLocale) void i18n.changeLanguage(showroom.defaultLocale);
  }, [showroom?.defaultLocale, i18n]);
  const hotspots = scene?.hotspots
    .filter((h) => h.visible)
    .map((hotspot) => ({ ...hotspot, showroomPinId: `${scene.id}:${hotspot.id}` })) ?? [];
  const categoryDestinations = showroomCategories.map((category) => {
    const key = normalized(category.label);
    return {
      ...category,
      displayLabel: category.label === "Doors" ? (spanish ? "Puertas de entrada" : "Entrance Doors") : spanish ? category.labelEs : category.label,
      // Category browsing is a complete catalog view, not a pin assignment.
      // Pins remain available for narrower subcategory-specific browsing.
      id: `showroom-category-${key.replace(/\s+/g, "-")}`,
      category: category.label,
      productIds: [],
      x: 0,
      y: 0,
      visible: true,
    };
  });
  const activeHotspot = hotspots.find((item) => item.id === hotspotId) ?? categoryDestinations.find((item) => item.id === hotspotId);
  const selectedPoint = hotspots.find((item) => item.id === hotspotId);
  const activeCategory = categoryDestinations.find((item) => item.id === hotspotId)?.displayLabel
    ?? (selectedPoint ? ((spanish ? selectedPoint.labelI18n?.es : selectedPoint.labelI18n?.en) || selectedPoint.label) : activeCategoryLabel);
  const activeSubcategory = selectedPoint?.subcategory?.trim();

  useEffect(() => {
    document.body.dataset.showroomReference = "true";
    return () => { delete document.body.dataset.showroomReference; };
  }, []);

  useEffect(() => {
    setHotspotId("");
    setCameraFocusId("");
    setStyleFilter("");
    // Only an explicit door preview switches the main room to the Doors catalog.
    if (scene?.id === "lobby" && previewDoorId !== null) {
      setActiveCategoryLabel(spanish ? "Puertas" : "Doors");
      setQuoteCategory("Doors");
      return;
    }
    const primaryCategory = scene?.primaryCategory
      || (scene?.id === "lobby" ? "Gates" : scene?.hotspots.find((hotspot) => hotspot.visible)?.category)
      || "Gates";
    const translatedCategory = showroomCategories.find((category) => normalized(category.label) === normalized(primaryCategory));
    setActiveCategoryLabel(translatedCategory ? (spanish ? translatedCategory.labelEs : translatedCategory.label) : primaryCategory);
    setQuoteCategory(primaryCategory);
  }, [scene?.id, scene?.primaryCategory, spanish, previewDoorId]);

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
        imageAltEn: englishImageAlt({ ...product, descriptionEn: presentation?.descriptionI18n?.en || source.descriptionEn }),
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
        showroomManualPinIds: presentation?.pinIds,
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
  // The catalog is always docked: the active pin, else the quote category, else Gates.
  const catalogHotspot = activeHotspot
    ?? categoryDestinations.find((item) => normalized(item.category) === normalized(quoteCategory) || normalized(item.label) === normalized(quoteCategory))
    ?? hotspots.find((item) => normalized(item.category) === normalized(quoteCategory))
    ?? categoryDestinations.find((item) => item.label === "Gates");
  const catalogTitle = activeHotspot
    ? stripExplore(activeCategory)
    : categoryDestinations.find((item) => item.id === catalogHotspot?.id)?.displayLabel
      ?? (catalogHotspot && "labelI18n" in catalogHotspot ? stripExplore((spanish ? catalogHotspot.labelI18n?.es : catalogHotspot.labelI18n?.en) || catalogHotspot.label) : catalogHotspot?.label ?? activeCategoryLabel);
  const servicePageHref = SERVICE_PAGE_BY_CATEGORY[normalized(catalogHotspot?.category ?? "")];
  const categoryProducts = useMemo(() => {
    if (!catalogHotspot) return [];
    const destination = withShowroomFamilyPins(catalogHotspot, showroom?.scenes ?? []);
    return Array.from(allProducts.values()).filter((p) => productMatchesHotspot(p, destination));
  }, [catalogHotspot, allProducts, showroom?.scenes]);
  const drawerProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categoryProducts.filter((p) => (!q || `${p.name} ${p.showroomSubcategory ?? ""} ${p.style ?? ""} ${p.description ?? ""}`.toLowerCase().includes(q))
      && (!styleFilter || p.style?.trim().toLowerCase() === styleFilter.toLowerCase()));
  }, [categoryProducts, search, styleFilter]);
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
  const revealCatalog = () => {
    setCatalogClosed(false);
    if (window.matchMedia(MOBILE_QUERY).matches) {
      window.setTimeout(() => catalogRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" }), 60);
    }
  };
  const openHotspot = (id: string) => {
    setCameraFocusId("");
    setHotspotId(id);
    setSearch("");
    revealCatalog();
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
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
    revealCatalog();
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
      setActiveCategoryLabel(category.displayLabel);
      setQuoteCategory(category.category);
      setStyleFilter("");
    }
  };
  const navigateToScene = useCallback((id: string, historyMode: "push" | "none" = "push") => {
    const index = scenes.findIndex((item) => item.id === id);
    if (index < 0) return;
    setHotspotId("");
    setCameraFocusId("");
    setRoomMenuOpen(false);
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
    setRoomMenuOpen(false);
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
  const stepScene = useCallback((direction: -1 | 1) => {
    if (scenes.length === 0) return;
    if (direction > 0 && activeSceneIndex === scenes.length - 1) {
      navigateToEndSection();
      return;
    }
    const next = (activeSceneIndex + direction + scenes.length) % scenes.length;
    if (scenes[next]) navigateToScene(scenes[next].id);
  }, [activeSceneIndex, scenes, navigateToScene, navigateToEndSection]);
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
        stepScene(event.key === "ArrowRight" ? 1 : -1);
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
  }, [scenes, navigateToScene, stepScene, categoryDestinations, openCategory]);

  const shell = (children: ReactNode) => (
    <PublicLayout immersive><ShowroomShell><div className="flex items-center justify-center p-4">{children}</div></ShowroomShell></PublicLayout>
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
  const editing = detail ? selection.find((i) => i.productId === detail.id) : undefined;
  const sceneNumber = (index: number) => String(index + 1).padStart(2, "0");
  const catalogPinId = catalogClosed ? "" : (catalogHotspot && hotspots.some((item) => item.id === catalogHotspot.id) ? catalogHotspot.id : hotspotId);

  return (
    <PublicLayout immersive>
      <ShowroomShell>
        <div className="srx-layout" data-catalog={catalogClosed ? "closed" : "open"}>
          <section className="srx-scene" data-showroom-scene aria-label={localizedSceneName(scene, spanish)}>
            <div
              ref={journeyRef}
              tabIndex={0}
              className="srx-journey"
              aria-label={spanish ? "Salas del showroom. Desplázate, desliza o usa las flechas para recorrerlas." : "Showroom rooms. Scroll, swipe, or use the arrow keys to explore."}
              data-testid="showroom-journey"
            >
              <div
                className="relative w-full"
                style={{ height: journeyHeight > 0 ? journeyHeight * Math.max(1, scenes.length + 1) : `${Math.max(1, scenes.length + 1) * 100}%` }}
              >
                <div className="sticky top-0 w-full overflow-hidden" style={{ height: journeyHeight > 0 ? journeyHeight : "100%" }}>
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
                          activeCategory={isInteractive ? catalogPinId : ""}
                          cameraFocusId={isInteractive ? cameraFocusId : ""}
                          onHotspot={openHotspot}
                          interactive={isInteractive}
                          controlsVisible={isInteractive}
                          doorProduct={layerScene.id === "lobby" ? previewDoor : null}
                          doorSlot={referenceDoorSlot(layerScene, showroom?.doorSlot)}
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
                </div>
              </div>
            </div>

            <div className="srx-room-picker">
              <Popover open={roomMenuOpen} onOpenChange={setRoomMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="srx-room-trigger"
                    aria-label={spanish ? `Salas, sala ${activeSceneIndex + 1} de ${scenes.length}` : `Rooms, room ${activeSceneIndex + 1} of ${scenes.length}`}
                    data-testid="button-showroom-room-picker"
                  >
                    <LayoutGrid className="srx-grid-icon" aria-hidden="true" />
                    <span>{localizedSceneName(scene, spanish)}</span>
                    <span>{sceneNumber(activeSceneIndex)} / {String(scenes.length).padStart(2, "0")}</span>
                    <ChevronDown className="srx-room-chevron" aria-hidden="true" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={10} className="srx srx-room-menu">
                  <p className="srx-room-menu-title">{spanish ? "Elige una sala" : "Choose a room"}</p>
                  <nav aria-label={spanish ? "Lista de salas" : "Room list"}>
                    {scenes.map((room, index) => (
                      <button
                        key={room.id}
                        type="button"
                        className="srx-room-option"
                        aria-current={index === activeSceneIndex && !endOpen ? "true" : undefined}
                        data-testid={`button-showroom-room-${room.id}`}
                        onClick={() => navigateToScene(room.id)}
                      >
                        <img src={withReferenceMainImage(room).imageUrl} alt="" loading="lazy" decoding="async" />
                        <span className="min-w-0">
                          <strong className="truncate">{localizedSceneName(room, spanish)}</strong>
                          <small>{sceneNumber(index)}</small>
                        </span>
                      </button>
                    ))}
                    <button type="button" className="srx-room-option" aria-current={endOpen ? "true" : undefined} data-testid="button-showroom-room-links" onClick={() => navigateToEndSection()}>
                      <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-sm bg-muted"><Link2 className="h-5 w-5" aria-hidden="true" /></span>
                      <span>
                        <strong>{spanish ? "Enlaces y contacto" : "Links & contact"}</strong>
                        <small>{spanish ? "Final del recorrido" : "End of the tour"}</small>
                      </span>
                    </button>
                  </nav>
                </PopoverContent>
              </Popover>
            </div>

            {isPreview && <div className="srx-draft-badge">Draft preview</div>}

            <button
              type="button"
              className="srx-catalog-toggle"
              aria-expanded={!catalogClosed}
              aria-controls="showroom-catalog"
              data-testid="button-showroom-catalog-toggle"
              onClick={() => (catalogClosed ? revealCatalog() : setCatalogClosed(true))}
            >
              {catalogClosed ? <PanelRightOpen aria-hidden="true" /> : <PanelRightClose aria-hidden="true" />}
              <span>{catalogClosed ? (spanish ? "Mostrar catálogo" : "Show catalog") : (spanish ? "Ocultar catálogo" : "Hide catalog")}</span>
            </button>

            <button type="button" className="srx-chat-trigger" data-testid="button-showroom-mia" aria-label={spanish ? "Hablar con Mía" : "Chat with Mía"} onClick={() => requestMiaChatOpen()}>
              <MessageCircle aria-hidden="true" />Mía
            </button>
          </section>

          <aside ref={catalogRef} id="showroom-catalog" className="srx-catalog" aria-labelledby="showroom-catalog-title" data-testid="panel-showroom-catalog">
            <div className="srx-catalog-heading">
              <div className="min-w-0">
                <h1 id="showroom-catalog-title" className="srx-catalog-title">{catalogTitle}</h1>
                <p className="srx-catalog-subtitle">{spanish ? "Explora la colección" : "Explore the collection"}</p>
                {servicePageHref && (
                  <Link
                    href={servicePageHref}
                    className="mt-2 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                    data-testid="link-showroom-full-category"
                  >
                    {spanish ? "Ver catálogo completo fuera del showroom" : "Browse the full catalog outside the showroom"}
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
              <button type="button" className="srx-icon-btn srx-catalog-close" aria-label={spanish ? "Cerrar catálogo" : "Close catalog"} data-testid="button-showroom-catalog-close" onClick={() => setCatalogClosed(true)}>
                <X aria-hidden="true" />
              </button>
            </div>

            <label className="srx-search" htmlFor="showroom-catalog-search">
              <Search aria-hidden="true" />
              <span className="sr-only">{spanish ? "Buscar diseños" : "Search designs"}</span>
              <Input
                id="showroom-catalog-search"
                className="srx-search-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`${spanish ? "Buscar" : "Search"} ${catalogTitle.toLowerCase()}...`}
                autoComplete="off"
                data-testid="input-showroom-catalog-search"
              />
              {search && <button type="button" className="srx-search-clear" aria-label={spanish ? "Borrar búsqueda" : "Clear search"} onClick={() => setSearch("")}>×</button>}
            </label>

            <div className="srx-pills" role="group" aria-label={spanish ? "Filtrar por estilo" : "Filter by style"}>
              <Button type="button" variant="outline" className="srx-pill" aria-pressed={!styleFilter} onClick={() => setStyleFilter("")}>{spanish ? "Todos" : "All"}</Button>
              {availableStyles.map((style) => (
                <Button key={style} type="button" variant="outline" className="srx-pill" aria-pressed={styleFilter === style} onClick={() => setStyleFilter(style)}>{style}</Button>
              ))}
            </div>
            <p className="my-3 text-xs text-muted-foreground" aria-live="polite" data-testid="text-showroom-category-count">
              {!productsReady
                ? (spanish ? "Cargando diseños..." : "Loading designs...")
                : search || styleFilter
                  ? `${drawerProducts.length} / ${categoryProducts.length} ${spanish ? "diseños" : "designs"}`
                  : `${categoryProducts.length} ${spanish ? "diseños activos" : "active designs"}`}
            </p>

            {productsFailed ? (
              <Alert variant="destructive">
                <AlertTitle>{spanish ? "No se pudieron cargar los productos" : "Products could not be loaded"}</AlertTitle>
                <AlertDescription className="mt-2">
                  <Button variant="outline" onClick={() => { void catalogQuery.refetch(); }}><RefreshCw aria-hidden="true" />{spanish ? "Reintentar" : "Retry"}</Button>
                </AlertDescription>
              </Alert>
            ) : !productsReady ? (
              <div className="srx-grid" aria-hidden="true">
                {[0, 1, 2, 3].map((key) => (
                  <div key={key} className="srx-card">
                    <Skeleton className="srx-card-image" />
                    <div className="srx-card-copy flex flex-col gap-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
                  </div>
                ))}
              </div>
            ) : drawerProducts.length === 0 ? (
              <div className="srx-empty">
                <Search aria-hidden="true" />
                <h2>{categoryProducts.length === 0 ? (spanish ? "Pronto habrá diseños" : "Designs coming soon") : (spanish ? "Sin resultados" : "No designs found")}</h2>
                <p>
                  {categoryProducts.length === 0
                    ? activeSubcategory
                      ? (spanish ? `Todavía no hay diseños disponibles en ${activeSubcategory}.` : `No designs are available in ${activeSubcategory} yet.`)
                      : (spanish ? "Todavía no hay diseños activos en este catálogo." : "No active designs are available in this collection yet.")
                    : (spanish ? "Ningún diseño coincide con tu búsqueda o filtro." : "No designs match your search or filter.")}
                </p>
                {categoryProducts.length > 0 && <Button type="button" variant="outline" className="mt-4" onClick={() => { setSearch(""); setStyleFilter(""); }}>{spanish ? "Ver todos los diseños" : "Show all designs"}</Button>}
              </div>
            ) : (
              <div className="srx-grid">
                {drawerProducts.map((p) => {
                  const saved = favorites.includes(p.id);
                  const image = p.imageUrls?.find(Boolean);
                  return (
                    <article key={p.id} className="srx-card" data-testid={`card-showroom-product-${p.id}`}>
                      <button type="button" className="srx-card-image" onClick={() => setDetail(p)} aria-label={`${spanish ? "Ver" : "View"} ${p.name}`}>
                        {image && <img src={image} alt={englishImageAlt(p)} loading="lazy" decoding="async" />}
                      </button>
                      <div className="srx-card-copy">
                        <h3 className="srx-card-title" title={p.name} data-testid={`text-product-name-${p.id}`}>{cardTitle(p.name)}</h3>
                        <button
                          type="button"
                          className="srx-card-save"
                          aria-label={saved ? (spanish ? `Quitar ${p.name} de favoritos` : `Remove ${p.name} from saved designs`) : (spanish ? `Guardar ${p.name}` : `Save ${p.name}`)}
                          aria-pressed={saved}
                          onClick={() => toggleFavorite(p.id)}
                        >
                          <Heart aria-hidden="true" />
                        </button>
                        <div className="srx-card-links">
                          <button type="button" className="srx-card-link" onClick={() => setDetail(p)}>{spanish ? "Ver diseño" : "View design"}<ArrowRight aria-hidden="true" /></button>
                          {p.category.toLowerCase().includes("door") && image && (
                            <button type="button" className="srx-card-link srx-card-link--quiet" onClick={() => previewDoorInShowroom(p)}>{spanish ? "Ver en el salón" : "Preview in showroom"}</button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </aside>
        </div>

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
      </ShowroomShell>

      <div className="pointer-events-none fixed inset-0 z-[60]" style={{ visibility: finalSectionOpacity > 0.01 ? "visible" : "hidden" }}>
        <ShowroomEndSection
          opacity={finalSectionOpacity}
          active={finalSectionActive}
          onBack={() => {
            const lastScene = scenes[scenes.length - 1];
            if (lastScene) navigateToScene(lastScene.id);
          }}
        />
      </div>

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
                    {product.imageUrls?.[0] && <img src={product.imageUrls[0]} alt={englishImageAlt(product)} className="h-full w-full object-contain" loading="lazy" />}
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
              ? ["Desplázate sobre la foto, usa el menú de salas, las flechas o desliza para cambiar de sala.", "Toca un pin o una categoría para abrir el catálogo real.", "Busca por nombre y filtra por estilo cuando el catálogo lo tenga.", "Abre una ficha para ver imágenes, detalles y animaciones disponibles.", "Cotiza directamente; agrega medidas, notas o fotos si lo deseas."]
              : ["Scroll over the room photo, use the room menu, arrow keys, or swipe to move between rooms.", "Tap a room pin or category to open its real catalog.", "Search by name and filter by style when the catalog provides it.", "Open a product for photos, specifications, and available animations.", "Request a quote directly; add measurements, notes, or photos if helpful."]).map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary font-mono text-sm font-bold text-primary-foreground">{index + 1}</span>
                <span className="pt-0.5 text-base leading-relaxed text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
      {!isPreview && (
        <LivePinEditor
          spanish={spanish}
          currentSceneId={scene?.id ?? ""}
          products={catalogQuery.data ?? []}
          productsLoading={catalogQuery.isLoading}
          onSceneSelect={(id) => navigateToScene(id)}
          onConfigChange={setPinEditorConfig}
          onSaved={() => { void showroomQuery.refetch(); void catalogQuery.refetch(); }}
        />
      )}
    </PublicLayout>
  );
}
