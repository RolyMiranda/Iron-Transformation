import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useSearch } from "wouter";
import {
  getGetQuoteColorPaletteQueryKey,
  getGetPublicQuoteAppointmentAvailabilityQueryKey,
  useCreateQuote,
  useGetQuoteColorPalette,
  getGetFenceCatalogDesignQueryKey,
  useGetFenceCatalogDesign,
  getGetStairRailingCatalogDesignQueryKey,
  useGetStairRailingCatalogDesign,
  getListStairRailingCatalogQueryKey,
  useListStairRailingCatalog,
  useGetPublicQuoteAppointmentAvailability,
  useCreateQuoteCallbackRequest,
} from "@workspace/api-client-react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Compass,
  Hammer,
  ImagePlus,
  LocateFixed,
  Loader2,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Ruler,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@workspace/iron-transformation-design-system/components/ui/accordion";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import PublicConsentFields from "@/components/PublicConsentFields";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { useUpload } from "@workspace/object-storage-web";
import { createAnalyticsFlowId, trackEvent, type AnalyticsEventName } from "@/lib/analytics";
import { hasAnalyticsConsent } from "@/lib/cookieConsent";
import { requestMiaChatOpen, type MiaQuoteHelpProject, type MiaQuoteHelpStep } from "@/lib/publicAssistantEvents";
import { wasQuoteSubmissionFiltered } from "@/lib/quoteSubmission";
import { clearQuoteDraft, QUOTE_DRAFT_STORAGE_KEY, readQuoteDraft, type QuoteDraft } from "@/components/QuoteRecoveryPrompt";
import DesignLanguageExplorer, { type DesignLanguageId } from "@/components/DesignLanguageExplorer";
import { QuoteSubmissionSummary } from "@/components/QuoteSubmissionSummary";
import { StairRailingQuoteSuggestions, type StairRailingQuoteDesign } from "@/components/StairRailingQuoteSuggestions";

const quoteProjectImages = {
  gate: "/images/gate-hero-verified.jpg",
  railing: "/images/quote/quote-railing.jpg",
  door: "/images/door-hero-verified.jpg",
  fence: "/images/fence-hero-verified.jpeg",
  balcony: "/images/railing-detail-01.jpg",
  ornament: "/images/railing-ornamental-01.jpg",
};

type DoorCatalogSelection = {
  door: {
    id: number;
    name: string;
    doorType: string;
    imageUrls: string[];
  };
  glassOption: {
    id: number;
    name: string;
    thickness?: string | null;
  };
  ornaments: Array<{
    id: number;
    name: string;
    priceAdjustment?: number | null;
  }>;
};

type GateCatalogSelection = {
  id: number;
  code: string;
  name: string;
  material?: string | null;
  imageUrl: string;
  detailImageUrls: string[];
  developmentImageUrls?: string[];
  descriptionEn?: string | null;
  descriptionEs?: string | null;
};

type ContactPreference = "call" | "email";
type BriefContext = "home" | "builder" | "commercial";

type DesignRecommendation = {
  id: DesignLanguageId;
  name: string;
  descriptor: string;
  reason: string;
};

type GateModelRecommendation = {
  id: number;
  code: string;
  name: string;
  material?: string | null;
  imageUrl: string;
  description?: string | null;
};

type QuoteServiceArea = {
  serviceZone: "local" | "extended";
  straightLineMiles: number | null;
  travelMiles: number | null;
  travelMinutes: number | null;
  plannedVisits: number;
  travelCharge: number | null;
  routeSource: string;
};

type AddressSuggestion = {
  id: string;
  displayName: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
};

function quoteDateFromKey(value: string) {
  return new Date(`${value}T12:00:00`);
}

function quoteDateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function quoteDateLabel(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    .format(quoteDateFromKey(value));
}

function quoteTimeLabel(value: string, timezone: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: timezone })
    .format(new Date(value));
}

const QUOTE_CONTACT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidQuoteContactEmail(value: string) {
  const email = value.trim();
  return email.length <= 254 && QUOTE_CONTACT_EMAIL_PATTERN.test(email);
}

function isValidQuoteContactPhone(value: string) {
  const phone = value.trim();
  const digits = phone.replace(/\D/g, "");
  return /^[+\d().\-\s]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
}

function quoteImageSource(value: string) {
  if (/^(?:https?:|data:|blob:)/i.test(value)) return value;
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
  const path = value.startsWith("/") ? value : `/${value}`;
  if (base && (path === base || path.startsWith(`${base}/`))) return path;
  return `${base}${path}`;
}

interface ProjectOption {
  id: string;
  number: string;
  title: string;
  note: string;
  image: string;
}

export default function QuoteConfigurator() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith("es");
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const shouldRecover = params.get("recover") === "1";
  const pageSource = params.get("page_source") || undefined;
  const referenceId = params.get("reference") || undefined;
  const referencedProject = params.get("project") || undefined;
  const quoteService = params.get("service") || "";
  const directDoorId = Number(params.get("door_id"));
  const directGlassOptionId = Number(params.get("glass_option_id"));
  const directOrnamentOptionIdsKey = params.getAll("ornament_option_id").join(",");
  const directOrnamentOptionIds = params.getAll("ornament_option_id")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);
  const directGateCode = params.get("gate_code") || "";
  const directGateName = params.get("gate_name") || "";
  const directFenceSlug = params.get("fence_slug") || "";
  const directStairRailingSlug = params.get("stair_railing_slug") || "";
  const isIronDoorsQuote = quoteService === "iron-doors";
  const isDirectDoorQuote = isIronDoorsQuote && Number.isInteger(directDoorId) && directDoorId > 0 && Number.isInteger(directGlassOptionId) && directGlassOptionId > 0;
  const isIronGatesQuote = quoteService === "gates";
  const isDirectGateQuote = isIronGatesQuote && /^Gate\s+\d{7}$/i.test(directGateCode);
  const isFenceQuote = quoteService === "fencing";
  const isDirectFenceQuote = isFenceQuote && Boolean(directFenceSlug);
  const isStairsQuote = quoteService === "stairs";
  const isDirectStairRailingQuote = quoteService === "stairs" && Boolean(directStairRailingSlug);
  const initialProjectId =
    isIronDoorsQuote
      ? "door"
      : isIronGatesQuote
        ? "gate"
        : quoteService === "fencing"
          ? "fence"
        : isStairsQuote
            ? "balcony"
            : quoteService === "railings"
              ? "rail"
              : quoteService === "ornamental-metalwork"
                ? "ornament"
                : "gate";

  useSEO({
    title: `${t("quote.title")} – Florida Service Area`,
    description: t("quote.brief_sub"),
    canonical: "https://irontransformation.com/quote",
    seoSlug: i18n.language.startsWith("es") ? "cotizacion" : "quote",
  });

  const initialProjectType =
    isStairsQuote
      ? t("quote.type_stair_railing")
      : initialProjectId === "door"
      ? t("quote.type_door")
      : initialProjectId === "fence"
        ? t("quote.type_fence")
        : initialProjectId === "balcony"
          ? t("quote.type_balcony")
          : initialProjectId === "rail"
            ? t("quote.type_railing")
            : initialProjectId === "ornament"
              ? t("quote.type_ornament")
              : t("quote.type_gate");

  const [step, setStep] = useState(isDirectDoorQuote || isDirectGateQuote || isDirectFenceQuote || isDirectStairRailingQuote ? 2 : 1);
  const [isQuickRequest, setIsQuickRequest] = useState(false);
  const [quickProjectType, setQuickProjectType] = useState("");
  const [appointmentBookingPath, setAppointmentBookingPath] = useState("");
  const [, setLocation] = useLocation();
  const createQuote = useCreateQuote();
  const createQuoteCallbackRequest = useCreateQuoteCallbackRequest();
  const quoteColorPaletteQuery = useGetQuoteColorPalette({
    query: {
      queryKey: getGetQuoteColorPaletteQueryKey(),
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  });
  const availableFinishColors = useMemo(
    () => quoteColorPaletteQuery.data?.colors ?? [],
    [quoteColorPaletteQuery.data?.colors],
  );
  const [visitPlan, setVisitPlan] = useState<"book" | "coordinate">("coordinate");
  const appointmentAvailability = useGetPublicQuoteAppointmentAvailability({
    query: {
      queryKey: getGetPublicQuoteAppointmentAvailabilityQueryKey(),
      enabled: step === 3 && visitPlan === "book",
      refetchOnWindowFocus: true,
      staleTime: 0,
    },
  });
  const [visitDate, setVisitDate] = useState("");
  const [visitStartTime, setVisitStartTime] = useState("");
  const [visitError, setVisitError] = useState("");
  const [requestedVisit, setRequestedVisit] = useState<{ date: string; start: string; timezone: string } | null>(null);
  const availableVisitDays = useMemo(() => appointmentAvailability.data?.days ?? [], [appointmentAvailability.data?.days]);
  const selectedVisitDay = useMemo(
    () => availableVisitDays.find((day) => day.date === visitDate) ?? null,
    [availableVisitDays, visitDate],
  );
  const selectedVisitSlot = useMemo(
    () => selectedVisitDay?.slots.find((slot) => slot.startTime === visitStartTime) ?? null,
    [selectedVisitDay, visitStartTime],
  );
  useEffect(() => {
    if (!availableVisitDays.length) {
      setVisitDate("");
      setVisitStartTime("");
      return;
    }
    if (!visitDate || !availableVisitDays.some((day) => day.date === visitDate)) {
      setVisitDate(availableVisitDays[0].date);
      setVisitStartTime("");
      return;
    }
    if (visitStartTime && !selectedVisitDay?.slots.some((slot) => slot.startTime === visitStartTime)) {
      setVisitStartTime("");
    }
  }, [availableVisitDays, selectedVisitDay, visitDate, visitStartTime]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageBase = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/storage`;
  const { uploadFile, isUploading } = useUpload({ basePath: storageBase });

  const [projectId, setProjectId] = useState(initialProjectId);
  const [contextId, setContextId] = useState<BriefContext>("home");
  const [formData, setFormData] = useState({
    projectType: initialProjectType,
    gateCatalogCode: "",
    gateCatalogName: "",
    fenceCatalogCode: "",
    fenceCatalogName: "",
    stairRailingCatalogCode: "",
    stairRailingCatalogName: "",
    style: "",
    material: t("quote.mat_iron"),
    finish: t("quote.fin_black"),
    finishColorId: "black",
    width: "",
    height: "",
    sections: "1",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    siteAddress: "",
    city: "",
    siteState: "",
    zipCode: "",
    fulfillmentOption: "installation" as "installation" | "fabrication_delivery" | "fabrication_pickup",
    notes: "",
    contactPreference: "call" as ContactPreference,
    automatedVoiceCallConsent: false,
    transactionalSmsConsent: false,
    quickRequestMode: false,
    quickProjectType: "",
  });
  const [callbackConsent, setCallbackConsent] = useState(false);
  const [callbackRequestSent, setCallbackRequestSent] = useState(false);
  const [callbackRequestError, setCallbackRequestError] = useState("");
  useEffect(() => {
    if (!availableFinishColors.length) return;
    setFormData((previous) => {
      const selected = availableFinishColors.find((color) => color.id === previous.finishColorId) ?? availableFinishColors[0];
      const localizedName = i18n.language.startsWith("es") ? selected.nameEs : selected.nameEn;
      if (previous.finishColorId === selected.id && previous.finish === localizedName) return previous;
      return { ...previous, finishColorId: selected.id, finish: localizedName };
    });
  }, [availableFinishColors, i18n.language]);
  const selectedFinishColor = availableFinishColors.find((color) => color.id === formData.finishColorId) ?? null;
  const openQuoteHelp = () => {
    const projects: MiaQuoteHelpProject[] = ["gate", "rail", "door", "fence", "balcony", "ornament", "custom"];
    const project = projects.find((item) => item === projectId) ?? "custom";
    const helpStep: MiaQuoteHelpStep = step === 1 ? "project" : step === 2 ? "contact" : "optional";
    requestMiaChatOpen({ project, step: helpStep });
  };
  const [uploadedPhotos, setUploadedPhotos] = useState<{
    name: string;
    url: string;
    previewUrl?: string;
    isPdf?: boolean;
  }[]>([]);
  const [showOptional, setShowOptional] = useState(false);
  const [measurementsUnknown, setMeasurementsUnknown] = useState(false);
  const [contactValidation, setContactValidation] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [draftSyncState, setDraftSyncState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submitError, setSubmitError] = useState("");
  const [doorSelection, setDoorSelection] = useState<DoorCatalogSelection | null>(null);
  const [doorSelectionLoading, setDoorSelectionLoading] = useState(isDirectDoorQuote);
  const [gateSelection, setGateSelection] = useState<GateCatalogSelection | null>(null);
  const [gateSelectionLoading, setGateSelectionLoading] = useState(isDirectGateQuote);
  const fenceSelection = useGetFenceCatalogDesign(directFenceSlug, { query: { enabled: isDirectFenceQuote, queryKey: getGetFenceCatalogDesignQueryKey(directFenceSlug) } });
  const selectedFence = fenceSelection.data;
  const selectedFenceName = selectedFence
    ? isEs
      ? selectedFence.nameEs ?? selectedFence.nameEn ?? selectedFence.name
      : selectedFence.nameEn ?? selectedFence.nameEs ?? selectedFence.name
    : "";
  const selectedFenceDescription = selectedFence
    ? isEs
      ? selectedFence.descriptionEs ?? selectedFence.descriptionEn ?? ""
      : selectedFence.descriptionEn ?? selectedFence.descriptionEs ?? ""
    : "";
  const selectedFenceDetails = selectedFence
    ? isEs
      ? selectedFence.detailsEs ?? selectedFence.detailsEn ?? ""
      : selectedFence.detailsEn ?? selectedFence.detailsEs ?? ""
    : "";
  const selectedFenceImages = selectedFence
    ? [selectedFence.imageUrl, ...selectedFence.detailImageUrls].filter(Boolean)
    : [];
  const stairRailingSelection = useGetStairRailingCatalogDesign(directStairRailingSlug, {
    query: {
      enabled: isDirectStairRailingQuote,
      queryKey: getGetStairRailingCatalogDesignQueryKey(directStairRailingSlug),
    },
  });
  const stairRailingCatalogQuery = useListStairRailingCatalog({
    query: {
      queryKey: getListStairRailingCatalogQueryKey(),
      enabled: isStairsQuote && !isDirectStairRailingQuote && projectId === "balcony",
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  });
  const stairRailingCatalogDesigns = stairRailingCatalogQuery.data?.designs ?? [];
  const selectedStairRailing = stairRailingSelection.data;
  const selectedRecommendedStairRailing = isStairsQuote && formData.stairRailingCatalogCode
    ? stairRailingCatalogDesigns.find((design) => design.code === formData.stairRailingCatalogCode)
    : undefined;
  const selectedQuotedStairRailing = isDirectStairRailingQuote ? selectedStairRailing : selectedRecommendedStairRailing;
  const selectedQuotedStairRailingName = selectedQuotedStairRailing
    ? isEs
      ? selectedQuotedStairRailing.nameEs ?? selectedQuotedStairRailing.nameEn ?? selectedQuotedStairRailing.name
      : selectedQuotedStairRailing.nameEn ?? selectedQuotedStairRailing.nameEs ?? selectedQuotedStairRailing.name
    : formData.stairRailingCatalogName;
  const selectedQuotedStairRailingDescription = selectedQuotedStairRailing
    ? isEs
      ? selectedQuotedStairRailing.descriptionEs ?? selectedQuotedStairRailing.descriptionEn ?? ""
      : selectedQuotedStairRailing.descriptionEn ?? selectedQuotedStairRailing.descriptionEs ?? ""
    : "";
  const selectedQuotedStairRailingDetails = selectedQuotedStairRailing
    ? isEs
      ? selectedQuotedStairRailing.detailsEs ?? selectedQuotedStairRailing.detailsEn ?? ""
      : selectedQuotedStairRailing.detailsEn ?? selectedQuotedStairRailing.detailsEs ?? ""
    : "";
  const selectedQuotedStairRailingImages = selectedQuotedStairRailing
    ? [selectedQuotedStairRailing.imageUrl, ...selectedQuotedStairRailing.detailImageUrls].filter(Boolean)
    : [];
  const [recommendations, setRecommendations] = useState<DesignRecommendation[]>([]);
  const [gateModelRecommendations, setGateModelRecommendations] = useState<GateModelRecommendation[]>([]);
  const [selectedGateModel, setSelectedGateModel] = useState<GateModelRecommendation | null>(null);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [serviceArea, setServiceArea] = useState<QuoteServiceArea | null>(null);
  const [serviceAreaLoading, setServiceAreaLoading] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([]);
  const [addressSearchLoading, setAddressSearchLoading] = useState(false);
  const [showAddressSuggestions, setShowAddressSuggestions] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    const zipCode = formData.zipCode.trim();
    if (!/^\d{5}(?:-\d{4})?$/.test(zipCode)) {
      setServiceArea(null);
      setServiceAreaLoading(false);
      return;
    }
    let active = true;
    setServiceAreaLoading(true);
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
    fetch(`${base}/api/quotes/service-area?zipCode=${encodeURIComponent(zipCode)}&fulfillmentOption=${formData.fulfillmentOption}`)
      .then((response) => response.ok ? response.json() as Promise<QuoteServiceArea> : Promise.reject(new Error("service area unavailable")))
      .then((result) => { if (active) setServiceArea(result); })
      .catch(() => { if (active) setServiceArea(null); })
      .finally(() => { if (active) setServiceAreaLoading(false); });
    return () => { active = false; };
  }, [formData.zipCode, formData.fulfillmentOption]);

  useEffect(() => {
    const query = formData.siteAddress.trim();
    if (query.length < 4) {
      setAddressSuggestions([]);
      setAddressSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setAddressSearchLoading(true);
      const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
      fetch(`${base}/api/quotes/address-search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
        headers: { "Accept-Language": i18n.language },
      })
        .then((response) => response.ok ? response.json() as Promise<{ suggestions?: AddressSuggestion[] }> : Promise.reject(new Error("address search unavailable")))
        .then((payload) => {
          if (!controller.signal.aborted) setAddressSuggestions(payload.suggestions ?? []);
        })
        .catch(() => {
          if (!controller.signal.aborted) setAddressSuggestions([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setAddressSearchLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [formData.siteAddress, i18n.language]);

  const serviceAreaNotice = serviceArea?.serviceZone === "extended"
    ? formData.fulfillmentOption === "installation"
      ? (isEs
        ? "Parece que esta dirección está fuera del área de cotización gratuita en sitio. Con gusto revisamos el proyecto; el desplazamiento de la medición e instalación se contempla en la propuesta final."
        : "This address appears to be outside our free on-site quote area. We would be glad to review the project; travel for measurement and installation will be included in the final proposal.")
      : formData.fulfillmentOption === "fabrication_delivery"
        ? (isEs
          ? "Parece que esta dirección está fuera del área de cotización gratuita para entrega. Podemos preparar la fabricación y contemplar el desplazamiento de entrega en la propuesta final."
          : "This address appears to be outside our free delivery quote area. We can prepare the fabrication and include delivery travel in the final proposal.")
        : (isEs
          ? "Parece que esta dirección está fuera del área de cotización gratuita en sitio. También puedes elegir fabricación y recoger tu proyecto en nuestro taller."
          : "This address appears to be outside our free on-site quote area. You can also choose fabrication and collect your project from our workshop.")
    : serviceArea?.serviceZone === "local"
      ? formData.fulfillmentOption === "installation"
        ? (isEs ? "Estás dentro del área local. La visita de medición y el montaje no llevan cargo por desplazamiento." : "You are inside the local area. The measurement visit and installation have no travel charge.")
        : formData.fulfillmentOption === "fabrication_delivery"
          ? (isEs ? "Estás dentro del área local. La entrega no lleva cargo por desplazamiento." : "You are inside the local area. Delivery has no travel charge.")
          : (isEs ? "También puedes elegir fabricación y recogida en nuestro taller." : "You can also choose fabrication and workshop pickup.")
      : null;

  const serviceAreaDetails = serviceArea?.serviceZone === "extended"
    ? formData.fulfillmentOption === "fabrication_pickup"
      ? (isEs
        ? "Sin visita a la propiedad ni entrega: fabricamos en el taller y coordinamos la recogida."
        : "No property visit or delivery: we fabricate at the workshop and coordinate pickup.")
      : [
        serviceArea.travelMiles != null
          ? `${isEs ? "Recorrido estimado" : "Estimated road trip"}: ${serviceArea.travelMiles} mi`
          : "",
        serviceArea.travelMinutes != null
          ? `${isEs ? "Tiempo estimado" : "Estimated time"}: ${serviceArea.travelMinutes} min`
          : "",
        `${isEs ? "Visitas previstas" : "Planned visits"}: ${serviceArea.plannedVisits}`,
        isEs ? "El desplazamiento se incluirá en el precio final." : "Travel will be included in the final price.",
      ].filter(Boolean).join(" · ")
    : "";

  useEffect(() => {
    if (!isDirectDoorQuote) {
      setDoorSelectionLoading(false);
      return;
    }
    let active = true;
    setDoorSelectionLoading(true);
    fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/door-catalog`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Door catalog unavailable")))
      .then((catalog: {
        doors: DoorCatalogSelection["door"][];
        glassOptions: DoorCatalogSelection["glassOption"][];
        ornaments: DoorCatalogSelection["ornaments"];
      }) => {
        if (!active) return;
        const door = catalog.doors.find((item) => item.id === directDoorId);
        const glassOption = catalog.glassOptions.find((item) => item.id === directGlassOptionId);
        const ornaments = (catalog.ornaments ?? []).filter((item) => directOrnamentOptionIds.includes(item.id));
        if (door && glassOption) {
          setDoorSelection({ door, glassOption, ornaments });
          setFormData((previous) => ({ ...previous, projectType: initialProjectType, style: door.name }));
        }
      })
      .catch(() => {
        if (active) setDoorSelection(null);
      })
      .finally(() => {
        if (active) setDoorSelectionLoading(false);
      });
    return () => {
      active = false;
    };
  }, [directDoorId, directGlassOptionId, directOrnamentOptionIdsKey, initialProjectType, isDirectDoorQuote]);

  useEffect(() => {
    if (!isDirectGateQuote) {
      setGateSelectionLoading(false);
      return;
    }
    let active = true;
    setGateSelectionLoading(true);
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
    fetch(`${base}/api/gate-catalog/${encodeURIComponent(directGateCode)}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Gate catalog unavailable")))
      .then((gate: GateCatalogSelection) => {
        if (!active) return;
        setGateSelection(gate);
        setFormData((previous) => ({
          ...previous,
          projectType: initialProjectType,
          material: gate.material?.trim() || previous.material,
          gateCatalogCode: gate.code,
          gateCatalogName: gate.name,
          style: gate.name,
        }));
      })
      .catch(() => {
        if (active) setGateSelection(null);
      })
      .finally(() => {
        if (active) setGateSelectionLoading(false);
      });
    return () => {
      active = false;
    };
  }, [directGateCode, initialProjectType, isDirectGateQuote]);

  useEffect(() => {
    const fence = fenceSelection.data;
    if (!isDirectFenceQuote || !fence) return;
    const localizedName = isEs ? fence.nameEs ?? fence.nameEn ?? fence.name : fence.nameEn ?? fence.nameEs ?? fence.name;
    setFormData((previous) => ({
      ...previous,
      projectType: initialProjectType,
      fenceCatalogCode: fence.code,
      fenceCatalogName: localizedName,
      style: localizedName,
      material: fence.material || previous.material,
    }));
  }, [fenceSelection.data, initialProjectType, isDirectFenceQuote, isEs]);

  useEffect(() => {
    const design = stairRailingSelection.data;
    if (!isDirectStairRailingQuote || !design) return;
    const localizedName = isEs
      ? design.nameEs ?? design.nameEn ?? design.name
      : design.nameEn ?? design.nameEs ?? design.name;
    setFormData((previous) => ({
      ...previous,
      projectType: initialProjectType,
      stairRailingCatalogCode: design.code,
      stairRailingCatalogName: localizedName,
      style: localizedName,
      material: design.material || previous.material,
    }));
  }, [initialProjectType, isDirectStairRailingQuote, isEs, stairRailingSelection.data]);

  useEffect(() => {
    if (isDirectDoorQuote || isDirectGateQuote || isDirectFenceQuote || isDirectStairRailingQuote || (isStairsQuote && projectId === "balcony") || !projectId) {
      setRecommendations([]);
      setGateModelRecommendations([]);
      setRecommendationsLoading(false);
      return;
    }
    const controller = new AbortController();
    setRecommendationsLoading(true);
    fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/quotes/recommendations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept-Language": i18n.language },
      signal: controller.signal,
      body: JSON.stringify({
        projectId,
        contextId,
        material: formData.material,
        finish: formData.finish,
      }),
    })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Recommendations unavailable")))
      .then((payload: { recommendations?: DesignRecommendation[]; gateModels?: GateModelRecommendation[] }) => {
        if (!controller.signal.aborted) {
          setRecommendations(payload.recommendations ?? []);
          setGateModelRecommendations(payload.gateModels ?? []);
          const savedGateCode = formData.gateCatalogCode;
          const savedGateModel = (payload.gateModels ?? []).find((model) => model.code === savedGateCode);
          setSelectedGateModel(savedGateModel ?? null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRecommendations([]);
          setGateModelRecommendations([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecommendationsLoading(false);
      });
    return () => controller.abort();
  }, [contextId, formData.finish, formData.gateCatalogCode, formData.material, i18n.language, isDirectDoorQuote, isDirectFenceQuote, isDirectGateQuote, isDirectStairRailingQuote, isStairsQuote, projectId]);

  useEffect(() => {
    const draft = shouldRecover ? readQuoteDraft() : null;
    if (draft) {
      setStep(draft.step);
      setProjectId(draft.projectId);
      setContextId(draft.contextId);
      setIsQuickRequest(draft.formData.quickRequestMode === true);
      setQuickProjectType(typeof draft.formData.quickProjectType === "string" ? draft.formData.quickProjectType : "");
      setFormData((previous) => ({
        ...previous,
        ...Object.fromEntries(Object.entries(draft.formData).filter(([key]) => key in previous)),
      }));
      setUploadedPhotos(draft.uploadedPhotos);
    }
    setDraftReady(true);
  }, [shouldRecover]);

  useEffect(() => {
    if (!draftReady || step === 4) return;
    const hasProgress =
      step > 1 ||
      projectId !== initialProjectId ||
      Boolean(formData.style || formData.width || formData.height || formData.customerName || formData.customerEmail || formData.customerPhone || formData.city || formData.zipCode || formData.notes || uploadedPhotos.length);
    if (!hasProgress) return;
    const draft: QuoteDraft = {
      version: 1,
      flowId: quoteFlowId,
      savedAt: Date.now(),
      step,
      projectId,
      contextId,
      formData,
      uploadedPhotos: uploadedPhotos.map(({ name, url }) => ({ name, url })),
    };
    try {
      window.localStorage.setItem(QUOTE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // The quote remains usable when browser storage is unavailable.
    }
  }, [draftReady, step, projectId, contextId, formData, uploadedPhotos, initialProjectId]);

  const quoteFlowId = useMemo(() => readQuoteDraft()?.flowId || createAnalyticsFlowId(), []);
  const serverDraftUrl = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/quotes/drafts`;
  useEffect(() => {
    const hasProgress =
      step > 1 ||
      projectId !== initialProjectId ||
      Boolean(formData.style || formData.width || formData.height || formData.customerName || formData.customerEmail || formData.customerPhone || formData.city || formData.zipCode || formData.notes || uploadedPhotos.length);
    if (!draftReady || step === 4 || !hasProgress) return;

    const timer = window.setTimeout(() => {
      setDraftSyncState("saving");
      void fetch(serverDraftUrl, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flowId: quoteFlowId,
          projectId,
          contextId,
          step,
          formData: Object.fromEntries(
            Object.entries(formData).filter(([key]) =>
              key !== "automatedVoiceCallConsent" && key !== "transactionalSmsConsent",
            ),
          ),
          uploadedPhotos: uploadedPhotos.map(({ name, url }) => ({ name, url })),
        }),
      })
        .then((response) => {
          if (!response.ok) throw new Error("Draft save failed");
          setDraftSyncState("saved");
        })
        .catch(() => setDraftSyncState("error"));
    }, 800);

    return () => window.clearTimeout(timer);
  }, [contextId, draftReady, formData, initialProjectId, projectId, quoteFlowId, serverDraftUrl, step, uploadedPhotos]);

  const removeServerQuoteDraft = () => {
    void fetch(`${serverDraftUrl}/${encodeURIComponent(quoteFlowId)}`, {
      method: "DELETE",
      credentials: "include",
    }).catch(() => undefined);
  };
  const lastQuoteActivityAt = useRef(0);
  const quoteStartedTracked = useRef(false);

  const PROJECTS: ProjectOption[] = [
    {
      id: "gate",
      number: "01",
      title: t("quote.type_gate"),
      note: t("quote.project_gate_note"),
      image: quoteProjectImages.gate,
    },
    {
      id: "rail",
      number: "02",
      title: t("quote.type_railing"),
      note: t("quote.project_rail_note"),
      image: quoteProjectImages.railing,
    },
    {
      id: "door",
      number: "03",
      title: t("quote.type_door"),
      note: t("quote.project_door_note"),
      image: quoteProjectImages.door,
    },
    {
      id: "fence",
      number: "04",
      title: t("quote.type_fence"),
      note: t("quote.project_fence_note"),
      image: quoteProjectImages.fence,
    },
    {
      id: "balcony",
      number: "05",
      title: isStairsQuote ? t("quote.type_stair_railing") : t("quote.type_balcony"),
      note: t("quote.project_stairs_note"),
      image: quoteProjectImages.balcony,
    },
    {
      id: "ornament",
      number: "06",
      title: t("quote.type_ornament"),
      note: t("quote.project_ornament_note"),
      image: quoteProjectImages.ornament,
    },
  ];

  const MATERIALS = [
    { id: t("quote.mat_iron"), descKey: "quote.mat_iron_desc" },
    { id: t("quote.mat_aluminum"), descKey: "quote.mat_aluminum_desc" },
    { id: t("quote.mat_steel"), descKey: "quote.mat_steel_desc" },
    { id: t("quote.material_not_sure"), descKey: "quote.material_not_sure_desc" },
  ];

  const CONTEXTS: { id: BriefContext; icon: string; title: string; caption: string }[] = [
    { id: "home", icon: "⌂", title: t("quote.context_home"), caption: t("quote.context_home_desc") },
    { id: "builder", icon: "▦", title: t("quote.context_builder"), caption: t("quote.context_builder_desc") },
    { id: "commercial", icon: "▤", title: t("quote.context_commercial"), caption: t("quote.context_commercial_desc") },
  ];

  const selectedContext = CONTEXTS.find((item) => item.id === contextId) ?? CONTEXTS[0];
  const isDirectQuote = isDirectDoorQuote || isDirectGateQuote || isDirectFenceQuote || isDirectStairRailingQuote;
  const quoteFlowType = isQuickRequest ? "quick_quote" : isDirectQuote ? "direct" : "standard";
  const firstResponseTracked = useRef(false);
  const trackQuoteEvent = useMemo(
    () => (eventName: AnalyticsEventName, metadata: Record<string, string | number | boolean> = {}) => {
      const eventMetadata = {
        quote_flow_id: quoteFlowId,
        flow_type: quoteFlowType,
        ...metadata,
      };
      if (eventName === "quote_started") {
        if (hasAnalyticsConsent()) quoteStartedTracked.current = true;
      } else if (!quoteStartedTracked.current && hasAnalyticsConsent()) {
        quoteStartedTracked.current = true;
        trackEvent("quote_started", {
          ...eventMetadata,
          stage: typeof metadata.stage === "string" ? metadata.stage : "unknown",
        });
      }
      trackEvent(eventName, eventMetadata);
    },
    [quoteFlowId, quoteFlowType],
  );
  const quoteStageForStep = (currentStep: number) => {
    if (currentStep <= 1) return "project";
    if (currentStep === 2) return "contact";
    if (currentStep === 3) return "visit";
    return "submission";
  };
  const handleInteraction = () => {
    const now = Date.now();
    if (now - lastQuoteActivityAt.current < 30_000) return;
    lastQuoteActivityAt.current = now;
    trackQuoteEvent("quote_activity", {
      stage: quoteStageForStep(step),
      step,
      project_type: projectId,
    });
  };
  const handleFirstResponse = () => {
    if (!firstResponseTracked.current) {
      firstResponseTracked.current = true;
      trackQuoteEvent("quote_first_response", {
        stage: quoteStageForStep(step),
        step,
        project_type: projectId,
      });
    }
    handleInteraction();
  };
  const initialQuoteStep = useRef(step).current;
  useEffect(() => {
    trackQuoteEvent("quote_form_loaded", {
      stage: quoteStageForStep(initialQuoteStep),
      step: initialQuoteStep,
    });
    trackQuoteEvent("quote_started", {
      stage: quoteStageForStep(initialQuoteStep),
      step: initialQuoteStep,
    });
  }, [initialQuoteStep, trackQuoteEvent]);
  useEffect(() => {
    if (step === 4) return;
    trackQuoteEvent("quote_step_viewed", {
      stage: quoteStageForStep(step),
      step,
      project_type: projectId,
    });
  }, [projectId, step, trackQuoteEvent]);
  const isFreeStairRailingQuote = isStairsQuote && projectId === "balcony" && !isDirectStairRailingQuote;
  const progress = isDirectQuote
    ? "01 / 01"
    : (step === 1 ? "01 / 02" : "02 / 02");
  const showProjectStep = !isDirectQuote && step === 1;
  const showContactStep = step === 2;
  const showAppointmentStep = step === 3;
  const quoteStepLabels = isDirectQuote
    ? [{ step: 2, label: t("quote.step_contact_final") }]
    : [
        { step: 1, label: t("quote.step_project") },
        { step: 2, label: t("quote.step_contact_final") },
      ];
  const quoteBackLabel = step === 3
    ? (isEs ? "Volver a contacto" : "Back to contact")
    : isDirectDoorQuote
      ? (isEs ? "Cambiar puerta" : "Change door")
      : isDirectGateQuote
        ? (isEs ? "Cambiar portón" : "Change gate")
        : isDirectStairRailingQuote
          ? (isEs ? "Cambiar barandal" : "Change railing")
          : t("quote.btn_back");
  const handleQuoteBack = () => {
    if (step === 3) {
      setStep(2);
      document.getElementById("quote-contact-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (isDirectDoorQuote) {
      setLocation("/iron-doors#door-configurator");
    } else if (isDirectGateQuote) {
      setLocation("/gates#gate-catalog");
    } else if (isDirectFenceQuote) {
      setLocation("/fencing#fence-catalog");
    } else if (isDirectStairRailingQuote) {
      setLocation("/stairs#stair-railing-catalog");
    } else {
      setStep((current) => Math.max(1, current - 1));
    }
  };

  const contactReady =
    formData.customerName.trim().length >= 2 &&
    isValidQuoteContactPhone(formData.customerPhone) &&
    (isQuickRequest
      ? (!formData.customerEmail.trim() || isValidQuoteContactEmail(formData.customerEmail))
      : formData.contactPreference === "email"
      ? isValidQuoteContactEmail(formData.customerEmail)
      : !formData.customerEmail.trim() || isValidQuoteContactEmail(formData.customerEmail)) &&
    (isQuickRequest
      ? /^\d{5}(?:-\d{4})?$/.test(formData.zipCode.trim())
      : Boolean(formData.city.trim())) &&
    (isQuickRequest ? quickProjectType.trim().length >= 2 : formData.projectType.trim().length >= 2) &&
    (!formData.siteAddress.trim() || formData.siteAddress.trim().length >= 3) &&
    (!formData.siteState.trim() || formData.siteState.trim().length >= 2) &&
    (!formData.zipCode.trim() || /^\d{5}(?:-\d{4})?$/.test(formData.zipCode.trim()));
  const handleQuoteCallbackRequest = () => {
    setCallbackRequestError("");
    const name = formData.customerName.trim();
    const phone = formData.customerPhone.trim();
    const phoneDigits = phone.replace(/\D/g, "");
    if (
      name.length < 2 ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15 ||
      !/^[+\d\s().-]+$/.test(phone) ||
      !callbackConsent
    ) {
      setCallbackRequestError(t("quote.callback_validation"));
      return;
    }

    createQuoteCallbackRequest.mutate(
      {
        data: {
          name,
          phone,
          ...(isValidQuoteContactEmail(formData.customerEmail) ? { email: formData.customerEmail.trim() } : {}),
          ...(formData.city.trim() ? { city: formData.city.trim() } : {}),
          ...(formData.siteAddress.trim() ? { address: formData.siteAddress.trim() } : {}),
          ...(formData.siteState.trim() ? { state: formData.siteState.trim() } : {}),
          ...(formData.zipCode.trim() ? { zip: formData.zipCode.trim() } : {}),
          projectType: formData.projectType.trim() || undefined,
          draftDetails: [
            `Servicio: ${projectId}`,
            `Proyecto: ${formData.projectType.trim()}`,
            formData.gateCatalogName ? `Modelo de portón: ${formData.gateCatalogName}` : "",
            formData.fenceCatalogName ? `Diseño de cerca: ${formData.fenceCatalogName}` : "",
            formData.stairRailingCatalogName ? `Diseño de barandal: ${formData.stairRailingCatalogName}` : "",
            formData.style.trim() ? `Estilo: ${formData.style.trim()}` : "",
            formData.material.trim() ? `Material: ${formData.material.trim()}` : "",
            formData.finish.trim() ? `Acabado: ${formData.finish.trim()}` : "",
            formData.width.trim() || formData.height.trim()
              ? `Medidas: ${formData.width.trim() || "—"} × ${formData.height.trim() || "—"}`
              : "",
            formData.sections.trim() ? `Secciones: ${formData.sections.trim()}` : "",
            `Preferencia de contacto: ${formData.contactPreference === "email" ? "email" : "llamada"}`,
            formData.customerEmail.trim() && !isValidQuoteContactEmail(formData.customerEmail)
              ? `Correo escrito (revisar): ${formData.customerEmail.trim()}`
              : "",
            `Entrega: ${formData.fulfillmentOption}`,
            formData.notes.trim() ? `Notas del cliente: ${formData.notes.trim()}` : "",
          ].filter(Boolean).join("\n").slice(0, 6000),
          callbackConsent: true,
          consentLanguage: isEs ? "es" : "en",
        },
      },
      {
        onSuccess: () => {
          removeServerQuoteDraft();
          clearQuoteDraft();
          setCallbackRequestSent(true);
          setCallbackRequestError("");
        },
        onError: () => setCallbackRequestError(t("quote.callback_error")),
      },
    );
  };

  const updateForm = <K extends keyof typeof formData>(field: K, value: (typeof formData)[K]) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
  };
  const selectStyle = (value: string) => {
    setFormData((previous) => ({
      ...previous,
      style: value,
      ...(isFreeStairRailingQuote
        ? { stairRailingCatalogCode: "", stairRailingCatalogName: "" }
        : {}),
    }));
  };
  const selectStairRailingRecommendation = (design: StairRailingQuoteDesign) => {
    const name = isEs
      ? design.nameEs ?? design.nameEn ?? design.name
      : design.nameEn ?? design.nameEs ?? design.name;
    setFormData((previous) => ({
      ...previous,
      stairRailingCatalogCode: design.code,
      stairRailingCatalogName: name,
      style: name,
      material: design.material || previous.material,
    }));
    trackQuoteEvent("quote_step_completed", {
      step: "stair_railing_recommendation",
      stage: "project",
      project_type: projectId,
    });
  };
  const clearStairRailingRecommendation = () => {
    setFormData((previous) => ({
      ...previous,
      stairRailingCatalogCode: "",
      stairRailingCatalogName: "",
      style: previous.style === previous.stairRailingCatalogName ? "" : previous.style,
    }));
  };

  const applyAddressSuggestion = (suggestion: AddressSuggestion) => {
    setFormData((previous) => ({
      ...previous,
      siteAddress: suggestion.streetAddress || suggestion.displayName.split(",")[0]?.trim() || previous.siteAddress,
      city: suggestion.city || previous.city,
      siteState: suggestion.state || previous.siteState,
      zipCode: suggestion.zipCode || previous.zipCode,
    }));
    setShowAddressSuggestions(false);
    setAddressSuggestions([]);
    setLocationMessage("");
    setLocationError("");
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocationError(isEs ? "Tu navegador no permite obtener la ubicación." : "Your browser does not support location access.");
      return;
    }
    setLocationLoading(true);
    setLocationMessage("");
    setLocationError("");
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        fetch(`${base}/api/quotes/address-reverse?lat=${encodeURIComponent(coords.latitude)}&lon=${encodeURIComponent(coords.longitude)}`)
          .then((response) => response.ok ? response.json() as Promise<{ suggestion?: AddressSuggestion }> : Promise.reject(new Error("location lookup unavailable")))
          .then((payload) => {
            if (!payload.suggestion) throw new Error("address not found");
            applyAddressSuggestion(payload.suggestion);
            setLocationMessage(isEs ? "Ubicación aceptada y dirección completada." : "Location accepted and address completed.");
          })
          .catch(() => {
            setLocationError(isEs ? "No pudimos convertir tu ubicación en una dirección. Puedes escribirla manualmente." : "We could not turn your location into an address. You can enter it manually.");
          })
          .finally(() => setLocationLoading(false));
      },
      () => {
        setLocationLoading(false);
        setLocationError(isEs ? "No se aceptó la ubicación. Puedes escribir la dirección manualmente." : "Location access was not accepted. You can enter the address manually.");
      },
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 10_000 },
    );
  };

  const chooseProject = (project: ProjectOption) => {
    handleInteraction();
    setProjectId(project.id);
    if (project.id !== "gate") {
      setSelectedGateModel(null);
    }
    setFormData((previous) => {
      const keepStairRailingSelection = isStairsQuote && project.id === "balcony";
      return {
        ...previous,
        projectType: project.title,
        ...(project.id !== "gate" ? { gateCatalogCode: "", gateCatalogName: "" } : {}),
        ...(!keepStairRailingSelection
          ? {
              stairRailingCatalogCode: "",
              stairRailingCatalogName: "",
              style: previous.style === previous.stairRailingCatalogName ? "" : previous.style,
            }
          : {}),
      };
    });
  };

  const scrollToContact = () => {
    handleInteraction();
    trackQuoteEvent("quote_step_completed", {
      step: 1,
      stage: "project",
      project_type: projectId,
    });
    setStep(2);
    requestAnimationFrame(() => {
      document.getElementById("quote-contact-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    for (const file of Array.from(files).slice(0, 6 - uploadedPhotos.length)) {
      const response = await uploadFile(file);
      if (response) {
        setUploadedPhotos((previous) => [
          ...previous,
          {
            name: file.name,
            url: response.objectPath,
            previewUrl: URL.createObjectURL(file),
            isPdf: file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
          },
        ]);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step !== 2) return;
    if (!isQuickRequest && (quoteColorPaletteQuery.isError || !selectedFinishColor)) {
      trackQuoteEvent("quote_validation_failed", { stage: "project", step: 1, project_type: projectId });
      setSubmitError(isEs
        ? "No pudimos confirmar el acabado. Vuelve al paso de materiales y carga la paleta antes de enviar."
        : "We could not confirm the finish. Return to materials and load the palette before submitting.");
      setStep(2);
      return;
    }
    if (isDirectFenceQuote && !selectedFence) {
      trackQuoteEvent("quote_validation_failed", { stage: "project", step: 1, project_type: projectId });
      setSubmitError(isEs
        ? "No pudimos cargar el diseño seleccionado. Vuelve al catálogo y elige el diseño otra vez."
        : "We could not load the selected design. Return to the catalog and select it again.");
      setStep(2);
      return;
    }
    if (isDirectStairRailingQuote && !selectedStairRailing) {
      trackQuoteEvent("quote_validation_failed", { stage: "project", step: 1, project_type: projectId });
      setSubmitError(isEs
        ? "No pudimos cargar el barandal seleccionado. Vuelve al catálogo y elige el diseño otra vez."
        : "We could not load the selected railing. Return to the catalog and select the design again.");
      setStep(2);
      return;
    }
    setContactValidation(true);
    if (!contactReady) {
      trackQuoteEvent("quote_validation_failed", { stage: "contact", step: 2, project_type: projectId });
      setStep(2);
      return;
    }
    const shouldBookVisit = false;
    const contactLabel =
      formData.contactPreference === "call" ? t("quote.contact_call") : t("quote.contact_email_opt");
    const contextLabel = selectedContext.title;

    const finalStyle = isQuickRequest ? t("quote.style_not_sure") : formData.style || t("quote.style_not_sure");

    trackQuoteEvent("quote_submit_attempted", { stage: "submission", step, project_type: projectId });
    createQuote.mutate(
      {
        data: {
          projectType: isQuickRequest ? quickProjectType : formData.projectType,
          gateCatalogCode: gateSelection?.code ?? selectedGateModel?.code ?? (formData.gateCatalogCode || undefined),
          gateCatalogName: gateSelection?.name ?? selectedGateModel?.name ?? (formData.gateCatalogName || undefined),
          fenceCatalogCode: isDirectFenceQuote ? (fenceSelection.data?.code ?? (formData.fenceCatalogCode || undefined)) : undefined,
          fenceCatalogName: isDirectFenceQuote ? (fenceSelection.data ? (isEs ? fenceSelection.data.nameEs ?? fenceSelection.data.nameEn ?? fenceSelection.data.name : fenceSelection.data.nameEn ?? fenceSelection.data.nameEs ?? fenceSelection.data.name) : formData.fenceCatalogName || undefined) : undefined,
          stairRailingCatalogCode: isStairsQuote
            ? (selectedQuotedStairRailing?.code ?? formData.stairRailingCatalogCode) || undefined
            : undefined,
          stairRailingCatalogName: isStairsQuote
            ? (selectedQuotedStairRailingName || formData.stairRailingCatalogName || undefined)
            : undefined,
          style: finalStyle,
          material: formData.material,
          finish: formData.finish,
          finishColorId: formData.finishColorId,
          width: Number(formData.width) || undefined,
          height: Number(formData.height) || undefined,
          sections: Number(formData.sections) || 1,
          customerName: formData.customerName,
          customerEmail: isQuickRequest || formData.contactPreference === "email" ? formData.customerEmail.trim() || undefined : undefined,
          customerPhone: formData.customerPhone,
          siteAddress: formData.siteAddress.trim() || undefined,
          imageUrls: uploadedPhotos.map((photo) => photo.url),
          pageSource: isQuickRequest ? "quote-quick" : pageSource ?? "quote-configurator",
          city: isQuickRequest ? undefined : formData.city.trim() || undefined,
          siteState: formData.siteState.trim() || undefined,
          zipCode: formData.zipCode.trim() || undefined,
          fulfillmentOption: formData.fulfillmentOption,
          contactPreference: formData.contactPreference,
          automatedVoiceCallConsent: formData.automatedVoiceCallConsent,
          transactionalSmsConsent: formData.transactionalSmsConsent,
          appointmentDate: shouldBookVisit ? visitDate : undefined,
          appointmentStartTime: shouldBookVisit ? visitStartTime : undefined,
          appointmentPreference: formData.fulfillmentOption === "fabrication_pickup" ? "not_required" : "coordinate",
          notes: [
            formData.notes,
            measurementsUnknown ? "Measurements need to be confirmed with the customer." : "",
            selectedFence && isDirectFenceQuote
              ? [
                  `Selected fence design: ${selectedFenceName}`,
                  `Catalog code: ${selectedFence.code}`,
                  `Material: ${selectedFence.material || (isEs ? "Metal" : "Metalwork")}`,
                  selectedFenceDescription ? `Description: ${selectedFenceDescription}` : "",
                  selectedFenceDetails ? `Design details: ${selectedFenceDetails}` : "",
                  selectedFenceImages.length
                    ? `Catalog image references: ${selectedFenceImages.join(", ")}`
                    : "",
                ].filter(Boolean).join("\n")
              : "",
            selectedQuotedStairRailing && isStairsQuote
              ? [
                  `Selected staircase railing design: ${selectedQuotedStairRailingName || selectedQuotedStairRailing.name}`,
                  `Catalog code: ${selectedQuotedStairRailing.code}`,
                  `Material: ${selectedQuotedStairRailing.material || (isEs ? "Metal" : "Metalwork")}`,
                  selectedQuotedStairRailingDescription ? `Description: ${selectedQuotedStairRailingDescription}` : "",
                  selectedQuotedStairRailingDetails ? `Design details: ${selectedQuotedStairRailingDetails}` : "",
                  selectedQuotedStairRailingImages.length
                    ? `Catalog image references: ${selectedQuotedStairRailingImages.join(", ")}`
                    : "",
                ].filter(Boolean).join("\n")
              : "",
            doorSelection
              ? [
                  `Selected door: ${doorSelection.door.name}`,
                  `Glass: ${doorSelection.glassOption.name}`,
                  doorSelection.ornaments.length
                    ? `Ornamental details: ${doorSelection.ornaments.map((option) => option.name).join(", ")}`
                    : "",
                ].filter(Boolean).join("\n")
              : "",
            gateSelection
              ? `Selected gate design: ${gateSelection.name}\nCatalog code: ${gateSelection.code}`
              : "",
            selectedGateModel
              ? `Suggested gate model selected: ${selectedGateModel.name}\nCatalog code: ${selectedGateModel.code}`
              : formData.gateCatalogName
                ? `Suggested gate model selected: ${formData.gateCatalogName}\nCatalog code: ${formData.gateCatalogCode}`
              : "",
            `Project context: ${contextLabel}`,
            `Preferred contact: ${contactLabel}`,
            referencedProject ? `Inspired by: ${referencedProject}` : "",
            referenceId ? `Portfolio project reference: ${referenceId}` : "",
            uploadedPhotos.length ? `[${uploadedPhotos.length} photo(s) attached]` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      },
      {
        onSuccess: (response) => {
          removeServerQuoteDraft();
          clearQuoteDraft();
          const wasFiltered = wasQuoteSubmissionFiltered(response);
          if (wasFiltered) {
            trackQuoteEvent("quote_submission_filtered", {
              stage: "submission",
              step,
              project_type: projectId,
            });
          } else {
            const bookingToken = (response as typeof response & { appointmentBookingToken?: string | null }).appointmentBookingToken;
            setAppointmentBookingPath(
              typeof bookingToken === "string" && bookingToken
                ? `${import.meta.env.BASE_URL || "/"}book?token=${encodeURIComponent(bookingToken)}`
                : "",
            );
            trackQuoteEvent("quote_submitted", {
              stage: "submission",
              step,
              project_type: projectId,
              appointment_booked: shouldBookVisit && Boolean(selectedVisitSlot),
            });
            setRequestedVisit(
              shouldBookVisit && selectedVisitSlot && appointmentAvailability.data
                ? {
                    date: selectedVisitSlot.date,
                    start: selectedVisitSlot.start,
                    timezone: appointmentAvailability.data.timezone,
                  }
                : null,
            );
          }
          setStep(4);
        },
        onError: (error) => {
          trackQuoteEvent("quote_submit_failed", { stage: "submit_error", step, project_type: projectId });
          if ((error as { status?: number }).status === 409 && shouldBookVisit) {
            setVisitStartTime("");
            setVisitError(isEs ? "Alguien acaba de reservar esa hora. Actualizamos los horarios; elige otra." : "Someone just booked that time. We refreshed the schedule; choose another.");
            void appointmentAvailability.refetch();
            setStep(3);
            return;
          }
          setSubmitError(isEs ? "Error al enviar. Intenta de nuevo." : "Failed to submit. Please try again.");
        },
      },
    );
  };

  if (step === 4) {
    const isCall = formData.contactPreference === "call";
    const contactLabel = isCall ? t("quote.contact_call") : t("quote.contact_email_opt");
    const contactDetail = isCall
      ? t("quote.contact_reach_call", { phone: formData.customerPhone || "the number you provided" })
      : t("quote.contact_reach_email", { email: formData.customerEmail });
    const projectLocation = [formData.siteAddress, formData.city, formData.siteState, formData.zipCode].filter(Boolean).join(", ");
    const catalogSelection = doorSelection
      ? `${doorSelection.door.name} · ${isEs ? "vidrio" : "glass"}: ${doorSelection.glassOption.name}${doorSelection.ornaments.length ? ` · ${isEs ? "ornamentos" : "ornaments"}: ${doorSelection.ornaments.map((item) => item.name).join(", ")}` : ""}`
      : gateSelection
        ? `${gateSelection.name} (${gateSelection.code})`
        : selectedFence && isDirectFenceQuote
          ? `${selectedFenceName} (${selectedFence.code})`
          : selectedQuotedStairRailing && isStairsQuote
            ? `${selectedQuotedStairRailingName || selectedQuotedStairRailing.name} (${selectedQuotedStairRailing.code})`
        : selectedGateModel
          ? `${selectedGateModel.name} (${selectedGateModel.code})`
          : formData.style;
    const fulfillmentLabel = formData.fulfillmentOption === "installation"
      ? (isEs ? "Medición e instalación" : "Measurement and installation")
      : formData.fulfillmentOption === "fabrication_delivery"
        ? (isEs ? "Fabricación y entrega" : "Fabrication and delivery")
        : (isEs ? "Fabricación y recogida en el taller" : "Fabrication and workshop pickup");
    const quoteReceiptItems = [
      { label: t("quote.summary_type"), value: formData.projectType },
      { label: isEs ? "Diseño o modelo" : "Design or model", value: catalogSelection },
      ...(selectedFence && isDirectFenceQuote
        ? [{
            label: isEs ? "Detalles del diseño seleccionado" : "Selected design details",
            value: [selectedFenceDescription, selectedFenceDetails].filter(Boolean).join("\n"),
          }]
        : []),
      ...(selectedQuotedStairRailing && isStairsQuote
        ? [{
            label: isEs ? "Detalles del barandal seleccionado" : "Selected railing details",
            value: [selectedQuotedStairRailingDescription, selectedQuotedStairRailingDetails].filter(Boolean).join("\n"),
          }]
        : []),
      { label: t("quote.summary_style"), value: formData.style || t("quote.style_not_sure") },
      { label: t("quote.summary_material"), value: formData.material },
      { label: t("quote.summary_finish"), value: selectedFinishColor?.hex ? `${formData.finish} (${selectedFinishColor.hex.toUpperCase()})` : formData.finish },
      { label: t("quote.summary_dimensions"), value: formData.width ? `${formData.width} ft × ${formData.height} ft` : t("quote.summary_to_confirm") },
      { label: t("quote.summary_sections"), value: formData.sections },
      ...(projectLocation
        ? [{ label: t("quote.summary_location"), value: projectLocation }]
        : []),
      { label: isEs ? "Cómo continuar" : "Fulfillment", value: fulfillmentLabel },
      { label: isEs ? "Nombre" : "Name", value: formData.customerName },
      { label: isEs ? "Correo electrónico" : "Email", value: formData.customerEmail },
      { label: isEs ? "Teléfono" : "Phone", value: formData.customerPhone },
      { label: isEs ? "Contacto preferido" : "Preferred contact", value: `${contactLabel} · ${contactDetail}` },
      { label: isEs ? "Notas" : "Notes", value: formData.notes },
      { label: isEs ? "Aviso de zona de servicio" : "Service-area note", value: serviceAreaNotice },
      { label: isEs ? "Detalles del desplazamiento" : "Travel details", value: serviceAreaDetails },
      ...(formData.fulfillmentOption === "fabrication_pickup"
        ? [{ label: isEs ? "Visita al lugar" : "Site visit", value: isEs ? "No se necesita visita; coordinaremos el proyecto y la recogida en el taller." : "No site visit is needed; we will coordinate the project and workshop pickup." }]
        : []),
    ].filter(({ value }) => value !== "" && value !== null && value !== undefined);
    const quoteReceiptImages = [
      ...(selectedFence && isDirectFenceQuote
        ? selectedFenceImages.map((src) => ({ src: quoteImageSource(src), alt: `${selectedFenceName} · ${selectedFence.code}` }))
        : []),
      ...(selectedQuotedStairRailing && isStairsQuote
        ? selectedQuotedStairRailingImages.map((src) => ({ src: quoteImageSource(src), alt: `${selectedQuotedStairRailingName || selectedQuotedStairRailing.name} · ${selectedQuotedStairRailing.code}` }))
        : []),
      ...(doorSelection
        ? doorSelection.door.imageUrls.map((src) => ({ src: quoteImageSource(src), alt: doorSelection.door.name }))
        : []),
      ...(gateSelection
        ? [gateSelection.imageUrl, ...gateSelection.detailImageUrls, ...(gateSelection.developmentImageUrls ?? [])]
            .filter(Boolean)
            .map((src) => ({ src: quoteImageSource(src), alt: gateSelection.name }))
        : []),
      ...(selectedGateModel ? [{ src: selectedGateModel.imageUrl, alt: selectedGateModel.name }] : []),
      ...uploadedPhotos.filter((photo) => photo.previewUrl).map((photo) => ({ src: photo.previewUrl!, alt: photo.name })),
    ];

    return (
      <div className="min-h-screen bg-background px-6 pb-20 pt-32">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-10 text-center">
            <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center border border-primary/30 bg-primary/20 text-primary">
              <Check className="h-12 w-12" />
            </div>
            <h1 className="mb-4 font-display text-5xl font-bold uppercase tracking-tight">{t("quote.success_title")}</h1>
            <p className="text-lg font-light text-muted-foreground">{t("quote.success_sub", { name: formData.customerName })}</p>
          </div>
          <div className="mb-8 border border-border bg-card p-8">
            <div className="mb-6 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t("quote.success_next_label")}</div>
            <div className="space-y-5">
              <div className="flex items-start gap-4 border border-primary/30 bg-primary/10 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/40 bg-primary/20 text-primary">
                  {isCall ? <Phone className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                </div>
                <div>
                  <div className="mb-1 text-xs font-bold uppercase tracking-widest text-primary">{t("quote.by_contact_method", { method: contactLabel })}</div>
                  <div className="text-sm text-foreground">{contactDetail}</div>
                </div>
              </div>
              {[
                { labelKey: "quote.success_step1_label", textKey: "quote.success_step1_text" },
                { labelKey: "quote.success_step2_label", textKey: "quote.success_step2_text" },
                { labelKey: "quote.success_step3_label", textKey: "quote.success_step3_text" },
              ].map((item) => (
                <div key={item.labelKey} className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-border bg-background text-muted-foreground"><Check className="h-4 w-4" /></div>
                  <div>
                    <div className="mb-0.5 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t(item.labelKey)}</div>
                    <div className="text-sm text-foreground">{t(item.textKey)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mb-8 border border-border bg-card p-6" role="status" aria-live="polite">
            {requestedVisit ? (
              <>
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-primary/40 bg-primary/10 text-primary">
                    <CalendarCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-primary">{isEs ? "Solicitud de visita recibida" : "Visit request received"}</div>
                    <div className="mt-2 text-base font-semibold text-foreground">
                      {quoteDateLabel(requestedVisit.date, isEs ? "es-US" : "en-US")} · {quoteTimeLabel(requestedVisit.start, requestedVisit.timezone, isEs ? "es-US" : "en-US")}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {isEs
                        ? "Apartamos este horario para ti. La visita seguirá pendiente hasta que nuestro equipo la confirme."
                        : "We’ve held this time for you. The visit will remain pending until our team confirms it."}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      {formData.fulfillmentOption === "fabrication_pickup"
                        ? (isEs ? "Recogida en el taller" : "Workshop pickup")
                        : (isEs ? "Visita opcional" : "Optional site visit")}
                </div>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  {formData.fulfillmentOption === "fabrication_pickup"
                    ? (isEs ? "No solicitaste una visita al lugar. Nos comunicaremos contigo sobre el proyecto y la recogida." : "No site visit was requested. We will follow up about the project and workshop pickup.")
                    : (isEs
                      ? "Si necesitas compartir fotos, medidas o coordinar una visita, puedes hacerlo como paso opcional después de recibir esta confirmación."
                      : "If you would like to share photos, measurements, or coordinate a visit, those are optional next steps after this confirmation.")}
                </p>
                {appointmentBookingPath && formData.fulfillmentOption !== "fabrication_pickup" && (
                  <a href={appointmentBookingPath} className="mt-4 inline-flex min-h-11 items-center gap-2 border border-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/10" data-testid="link-schedule-after-quote">
                    <CalendarCheck className="h-4 w-4" />{t("quote.schedule_after_submit")}<ArrowRight className="h-4 w-4" />
                  </a>
                )}
              </>
            )}
          </div>
          <QuoteSubmissionSummary
            className="mb-8"
            items={quoteReceiptItems}
            images={quoteReceiptImages}
          />
          <div className="flex flex-col gap-4 sm:flex-row">
            <button onClick={() => setLocation("/")} className="inline-flex h-12 flex-1 items-center justify-center bg-primary px-8 text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90">{t("quote.btn_return_home")}</button>
            <button onClick={() => setLocation(isIronDoorsQuote ? "/iron-doors#projects" : isIronGatesQuote ? "/gates#projects" : "/portfolio")} className="inline-flex h-12 flex-1 items-center justify-center border border-border px-8 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary">{t("quote.btn_view_work")}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#eee9df] pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-24 text-foreground xl:pb-0 xl:pt-28">
      <div className="border-y border-[#d8d0c2] bg-[#f5f1e9] px-6 py-3 sm:px-10 lg:px-14">
        <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-4 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          <span className="flex items-center gap-2 text-foreground"><span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> {t("quote.concierge_label")}</span>
          <div className="hidden items-center gap-6 md:flex">
            <span className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-primary" /> {t("quote.reply_time")}</span>
            <button type="button" onClick={openQuoteHelp} className="flex items-center gap-2 transition-colors hover:text-primary"><CircleHelp className="h-3.5 w-3.5" /> {isEs ? "¿Necesitas ayuda?" : "Need help?"}</button>
          </div>
          <button type="button" onClick={openQuoteHelp} className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground md:hidden" aria-label={t("assistant.open")}><CircleHelp className="h-4 w-4" /></button>
        </div>
      </div>

      <form id="quote-configurator-form" onSubmit={handleSubmit} onFocusCapture={handleInteraction} onChangeCapture={handleFirstResponse} noValidate className="mx-auto grid min-h-[calc(100vh-9rem)] max-w-[1640px] grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)_330px]">
        <aside className="hidden border-r border-[#d8d0c2] bg-[#e9e3d8] px-8 py-12 xl:block">
          <div className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#a07c5c]">{t("quote.brief_label")}</div>
          <h1 className="mt-5 max-w-[150px] font-display text-4xl font-bold leading-[0.92] tracking-[-0.06em]">{t("quote.brief_title")}</h1>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">{t("quote.brief_sub")}</p>
          <div className="mt-14 space-y-7">
            {quoteStepLabels.map(({ step: stepNumber, label }, index) => (
              <button key={stepNumber} type="button" onClick={() => {
                setStep(stepNumber);
                if (stepNumber === 2) {
                  document.getElementById("quote-contact-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
                } else {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }} className={`group flex w-full items-start gap-3 text-left ${step === stepNumber ? "text-foreground" : "text-[#9c9588]"}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center border text-[10px] font-bold ${step === stepNumber ? "border-primary bg-primary text-primary-foreground" : "border-[#cfc5b6]"}`}>{String(index + 1).padStart(2, "0")}</span>
                <span className="pt-1 text-[10px] font-bold uppercase tracking-[0.15em]">{label}</span>
              </button>
            ))}
          </div>
          <div className="mt-16 border-t border-[#d2c8b9] pt-5">
            <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#a07c5c]">{t("quote.studio_note_label")}</div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{t("quote.studio_note")}</p>
            <div className="mt-4 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-primary">IT</span> Iron Transformation</div>
          </div>
        </aside>

        <section className="min-w-0 px-5 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a07c5c]">{t("quote.quieter_way")}</div>
            <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-muted-foreground">{progress}</div>
          </div>
          <div className="mt-3 h-[3px] w-full bg-[#d8d0c2]"><div className={`h-full bg-primary transition-all duration-500 ${step === 1 ? "w-1/2" : "w-full"}`} /></div>
          <div className={`mt-3 grid gap-2 xl:hidden ${quoteStepLabels.length === 1 ? "grid-cols-1" : "grid-cols-2"}`} aria-label={isEs ? "Pasos de cotización" : "Quote steps"}>
            {quoteStepLabels.map(({ step: stepNumber, label }, index) => {
              const active = step === stepNumber;
              const completed = step > stepNumber;
              return (
                <div key={stepNumber} aria-current={active ? "step" : undefined} className={`flex min-w-0 items-center gap-2 text-[9px] font-bold uppercase tracking-[0.08em] ${active ? "text-foreground" : completed ? "text-primary" : "text-muted-foreground"}`}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center border text-[9px] ${active ? "border-primary bg-primary text-primary-foreground" : completed ? "border-primary text-primary" : "border-border"}`}>{index + 1}</span>
                  <span className="min-w-0 leading-tight">{label}</span>
                </div>
              );
            })}
          </div>

          {isDirectDoorQuote && (
            <div className="mt-10 border border-[#d8d0c2] bg-[#e7e1d6] p-4 sm:p-5">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">
                {doorSelectionLoading ? "Loading selected door…" : isEs ? "Puerta seleccionada" : "Selected door"}
              </div>
              {doorSelection ? (
                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <img src={`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}${doorSelection.door.imageUrls[0]}`} alt={doorSelection.door.name} className="h-24 w-20 object-cover" />
                  <div>
                    <div className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">{doorSelection.door.name}</div>
                    <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                      {doorSelection.door.doorType === "single" ? (isEs ? "Puerta individual" : "Single door") : (isEs ? "Puerta doble" : "Double door")}
                      <span className="mx-2 text-primary">/</span>
                      {doorSelection.glassOption.name}
                      {doorSelection.ornaments.length > 0 && (
                        <>
                          <span className="mx-2 text-primary">/</span>
                          {doorSelection.ornaments.map((option) => option.name).join(", ")}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : !doorSelectionLoading ? (
                <p className="mt-3 text-sm text-destructive">{isEs ? "No pudimos cargar esta selección. Regresa al catálogo y vuelve a intentarlo." : "We could not load this selection. Return to the catalog and try again."}</p>
              ) : (
                <div className="mt-4 h-24 animate-pulse bg-[#d8d0c2]" />
              )}
            </div>
          )}

          {(isDirectStairRailingQuote || (showContactStep && isFreeStairRailingQuote && Boolean(formData.stairRailingCatalogCode))) && (
            <div className="mt-10 border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                {(isDirectStairRailingQuote ? stairRailingSelection.isLoading : stairRailingCatalogQuery.isLoading)
                  ? (isEs ? "Cargando barandal seleccionado…" : "Loading selected railing…")
                  : (isEs ? "Barandal de escalera seleccionado" : "Selected staircase railing")}
              </div>
              {selectedQuotedStairRailing ? (
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(240px,.75fr)]">
                  <div>
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                      {isEs ? "Imágenes del diseño que estás cotizando" : "Images of the design you are quoting"}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedQuotedStairRailingImages.map((image, index) => (
                        <img
                          key={`${image}-${index}`}
                          src={quoteImageSource(image)}
                          alt={`${selectedQuotedStairRailingName || selectedQuotedStairRailing.name} — ${isEs ? "imagen" : "image"} ${index + 1}`}
                          className={index === 0
                            ? "col-span-2 h-52 w-full border border-border bg-background object-contain p-1 sm:h-64"
                            : "col-span-2 h-auto max-h-[720px] w-full border border-border bg-background object-contain p-1"}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="self-center">
                    <div className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">{selectedQuotedStairRailingName || selectedQuotedStairRailing.name}</div>
                    <div className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-primary">{selectedQuotedStairRailing.code}</div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                      {selectedQuotedStairRailing.material || (isEs ? "Metal" : "Metalwork")}
                    </div>
                    {selectedQuotedStairRailingDescription && <p className="mt-4 text-xs leading-5 text-muted-foreground">{selectedQuotedStairRailingDescription}</p>}
                    {selectedQuotedStairRailingDetails && (
                      <div className="mt-4 border-t border-border pt-4">
                        <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                          {isEs ? "Detalles del diseño" : "Design details"}
                        </div>
                        <p className="mt-2 text-xs leading-5 text-muted-foreground">{selectedQuotedStairRailingDetails}</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (isDirectStairRailingQuote ? stairRailingSelection.isLoading : stairRailingCatalogQuery.isLoading) ? (
                <div className="mt-4 h-40 animate-pulse bg-muted" role="status" />
              ) : (
                <p className="mt-3 text-sm text-destructive">
                  {isEs
                    ? "No encontramos este barandal. Vuelve al catálogo para seleccionarlo otra vez."
                    : "We could not find this railing. Return to the catalog to select it again."}
                </p>
              )}
            </div>
          )}

          {isDirectGateQuote && (
            <div className="mt-10 border border-[#d8d0c2] bg-[#e7e1d6] p-4 sm:p-5">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">
                {gateSelectionLoading ? "Loading selected gate…" : isEs ? "Portón seleccionado" : "Selected gate"}
              </div>
              {gateSelection ? (
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(240px,.75fr)]">
                  <div>
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f765f]">
                      {isEs ? "Imágenes del portón que estás cotizando" : "Images of the gate you are quoting"}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[gateSelection.imageUrl, ...gateSelection.detailImageUrls, ...(gateSelection.developmentImageUrls ?? [])].filter(Boolean).map((image, index) => (
                      <img
                        key={`${image}-${index}`}
                        src={`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}${image}`}
                        alt={`${gateSelection.name} — ${isEs ? "imagen" : "image"} ${index + 1}`}
                        className={index === 0
                          ? "col-span-2 h-52 w-full border border-[#d0c5b5] bg-[#f5f1e9] object-contain p-1 sm:col-span-3 sm:h-64"
                          : "col-span-2 h-auto max-h-[720px] w-full border border-[#d0c5b5] bg-[#f5f1e9] object-contain p-1 sm:col-span-3"}
                      />
                    ))}
                    </div>
                  </div>
                  <div className="self-center">
                    <div className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">{gateSelection.name}</div>
                    <div className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-primary">{gateSelection.code}</div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{gateSelection.material || (isEs ? "Diseño a medida" : "Custom design")}</div>
                    <p className="mt-4 text-xs leading-5 text-muted-foreground">
                      {isEs ? "Estas son las imágenes del portón seleccionado para esta cotización." : "These are the images for the gate selected for this quote."}
                    </p>
                  </div>
                </div>
              ) : !gateSelectionLoading ? (
                <p className="mt-3 text-sm text-destructive">{isEs ? "No encontramos este diseño. Vuelve al catálogo para elegir otro." : "We could not find this design. Return to the catalog to choose another."}</p>
              ) : null}
            </div>
          )}

          {isDirectFenceQuote && (
            <div className="mt-10 border border-[#d8d0c2] bg-[#e7e1d6] p-4 sm:p-5">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">
                {fenceSelection.isLoading
                  ? (isEs ? "Cargando diseño seleccionado…" : "Loading selected design…")
                  : (isEs ? "Diseño de cerca seleccionado" : "Selected fence design")}
              </div>
              {selectedFence ? (
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(240px,.75fr)]">
                  <div>
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f765f]">
                      {isEs ? "Imágenes del diseño que estás cotizando" : "Images of the design you are quoting"}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedFenceImages.map((image, index) => (
                        <img
                          key={`${image}-${index}`}
                          src={quoteImageSource(image)}
                          alt={`${selectedFenceName} — ${isEs ? "imagen" : "image"} ${index + 1}`}
                          className={index === 0
                            ? "col-span-2 h-52 w-full border border-[#d0c5b5] bg-[#f5f1e9] object-contain p-1 sm:h-64"
                            : "col-span-2 h-auto max-h-[720px] w-full border border-[#d0c5b5] bg-[#f5f1e9] object-contain p-1"}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="self-center">
                    <div className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">{selectedFenceName}</div>
                    <div className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-primary">{selectedFence.code}</div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                      {selectedFence.material || (isEs ? "Metal" : "Metalwork")}
                    </div>
                    {selectedFenceDescription && <p className="mt-4 text-xs leading-5 text-muted-foreground">{selectedFenceDescription}</p>}
                    {selectedFenceDetails && (
                      <div className="mt-4 border-t border-[#d0c7b9] pt-4">
                        <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8f765f]">
                          {isEs ? "Detalles del diseño" : "Design details"}
                        </div>
                        <p className="mt-2 text-xs leading-5 text-muted-foreground">{selectedFenceDetails}</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : fenceSelection.isLoading ? (
                <div className="mt-4 h-40 animate-pulse bg-[#d8d0c2]" role="status" />
              ) : (
                <p className="mt-3 text-sm text-destructive">
                  {isEs
                    ? "No encontramos este diseño. Vuelve al catálogo para elegirlo otra vez."
                    : "We could not find this design. Return to the catalog to select it again."}
                </p>
              )}
            </div>
          )}

          {showProjectStep && (
            <div className="mt-12 animate-[fadein_.35s_ease-out]">
              <div className="max-w-xl">
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Compass className="h-4 w-4" /> {t("quote.project_eyebrow")}</div>
                <h2 className="mt-4 max-w-2xl font-display text-5xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-6xl">{t("quote.project_title_1")}<br /><em className="font-normal text-primary">{t("quote.project_title_2")}</em></h2>
                <p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground">{t("quote.project_sub")}</p>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-3">
                {PROJECTS.map((project) => (
                  <button key={project.id} type="button" onClick={() => { handleFirstResponse(); chooseProject(project); }} className={`group relative overflow-hidden border text-left transition-all duration-300 hover:-translate-y-1 ${projectId === project.id ? "border-primary bg-[#f5f1e9] shadow-[6px_6px_0_#dca56f]" : "border-[#d5ccbe] bg-[#e7e1d6]"}`}>
                    <div className="relative h-32 overflow-hidden bg-secondary sm:h-36">
                      <img src={project.image} alt={project.title} width={900} height={700} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-all duration-500 ${projectId === project.id ? "scale-105 saturate-[.9]" : "grayscale-[35%] opacity-80 group-hover:grayscale-0 group-hover:opacity-100"}`} />
                      <div className="absolute left-2.5 top-2.5 flex h-6 w-6 items-center justify-center bg-[#f5f1e9] text-[9px] font-bold text-primary">{project.number}</div>
                      {projectId === project.id && <div className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-3.5 w-3.5" /></div>}
                    </div>
                    <div className="p-3.5">
                      <div className="font-display text-lg font-bold leading-none tracking-[-0.03em]">{project.title}</div>
                      <div className="mt-2 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{project.note}</div>
                    </div>
                  </button>
                ))}
              </div>
              <div className="mt-6 border border-border bg-card p-5">
                <div className="text-xs font-bold uppercase tracking-widest text-primary">{t("quote.quick_request_title")}</div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("quote.quick_request_sub")}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 min-h-11 rounded-none"
                  onClick={() => {
                    setIsQuickRequest(true);
                    updateForm("quickRequestMode", true);
                    setQuickProjectType("");
                    updateForm("quickProjectType", "");
                    updateForm("projectType", "");
                    setStep(2);
                    setContactValidation(false);
                    window.setTimeout(() => document.getElementById("quote-contact-section")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
                  }}
                  data-testid="button-quick-quote"
                >
                  {t("quote.quick_request_button")} <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>

              <div className="mt-5 hidden items-center justify-between gap-4 border-t border-[#d8d0c2] pt-5 xl:flex">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                  <Clock3 className="h-4 w-4 text-primary" />
                  {t("quote.time_note")}
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    size="lg"
                    className="h-14 rounded-none px-8 text-[11px] font-bold uppercase tracking-[0.12em]"
                    onClick={scrollToContact}
                    disabled={!formData.projectType}
                  >
                    {t("quote.continue_btn")} <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    className="h-14 rounded-none text-[11px] font-bold uppercase tracking-[0.12em]"
                    onClick={openQuoteHelp}
                  >
                    <CircleHelp className="mr-2 h-4 w-4 text-primary" />
                    {isEs ? "Pregúntale a Mía" : "Ask Mía"}
                  </Button>
                </div>
              </div>

              <Accordion type="single" collapsible className="mt-5 border border-border bg-card px-4 sm:px-5">
                <AccordionItem value="optional-project-details" className="border-0">
                  <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline">
                    {isEs ? "Agregar detalles opcionales del proyecto" : "Add optional project details"}
                  </AccordionTrigger>
                  <AccordionContent className="pb-5">
                    <p className="mb-4 text-sm leading-6 text-muted-foreground">
                      {isEs
                        ? "Ayudan a personalizar la cotización, pero puedes continuar sin completarlos."
                        : "These help tailor your quote, but you can continue without them."}
                    </p>
              <div className="border border-[#d8d0c2] bg-[#e7e1d6] p-4 sm:p-5">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a07c5c]">
                  {isEs ? "¿Para qué tipo de proyecto es?" : "What kind of project is this for?"}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {CONTEXTS.map((context) => (
                    <button
                      key={context.id}
                      type="button"
                      onClick={() => setContextId(context.id)}
                      className={`border px-3 py-3 text-left transition-colors ${contextId === context.id ? "border-primary bg-[#f5f1e9] text-primary" : "border-[#d5ccbe] bg-[#f5f1e9]/60 hover:border-primary"}`}
                    >
                      <span className="font-display text-lg">{context.icon}</span>
                      <span className="mt-1 block text-xs font-bold">{context.title}</span>
                      <span className="mt-1 block text-[10px] leading-4 text-muted-foreground">{context.caption}</span>
                    </button>
                  ))}
                </div>
              </div>

              {isFreeStairRailingQuote && (
                <StairRailingQuoteSuggestions
                  designs={stairRailingCatalogDesigns}
                  selectedCode={formData.stairRailingCatalogCode}
                  isLoading={stairRailingCatalogQuery.isLoading}
                  isError={stairRailingCatalogQuery.isError}
                  onRetry={() => void stairRailingCatalogQuery.refetch()}
                  onSelect={selectStairRailingRecommendation}
                  onClear={clearStairRailingRecommendation}
                  onBrowseCatalog={() => setLocation("/stairs#stair-railing-catalog")}
                  imageSource={quoteImageSource}
                  isSpanish={isEs}
                />
              )}

              <div className={`mt-8 border border-[#292a26] bg-[#292a26] p-5 text-[#f5f1e9] sm:p-6 ${isFreeStairRailingQuote ? "hidden" : ""}`} aria-live="polite">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">
                  <Sparkles className="h-3.5 w-3.5" />
                    {projectId === "gate" && gateModelRecommendations.length > 0
                      ? (isEs ? "Modelos del catálogo" : "Catalog models")
                      : t("quote.recommendation_eyebrow")}
                </div>
                <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h3 className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">
                      {projectId === "gate" && gateModelRecommendations.length > 0
                        ? (isEs ? "Elige un modelo para cotizarlo" : "Choose a model to quote")
                        : t("quote.recommendation_title")}
                    </h3>
                    <p className="mt-2 max-w-xl text-xs leading-5 text-[#c8c2b8]">
                      {projectId === "gate" && gateModelRecommendations.length > 0
                        ? (isEs ? "Puedes seleccionar uno ahora o dejar el diseño abierto para revisarlo contigo." : "Select one now or leave the design open to review together.")
                        : t("quote.recommendation_sub")}
                    </p>
                  </div>
                  {recommendationsLoading && <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#aaa69b]">{t("quote.recommendation_loading")}</span>}
                </div>
                {!recommendationsLoading && projectId === "gate" && gateModelRecommendations.length > 0 && (
                  <div className="mt-5 grid gap-3 md:grid-cols-3">
                    {gateModelRecommendations.map((model) => {
                      const isSelected = selectedGateModel?.code === model.code;
                      return (
                        <button
                          key={model.code}
                          type="button"
                          onClick={() => {
                            setSelectedGateModel(model);
                            setFormData((previous) => ({
                              ...previous,
                              style: model.name,
                              gateCatalogCode: model.code,
                              gateCatalogName: model.name,
                            }));
                            trackQuoteEvent("quote_step_completed", { step: "gate_model_recommendation", stage: "project", project_type: projectId });
                          }}
                          className={`overflow-hidden border text-left transition-colors ${isSelected ? "border-[#e5a05e] bg-[#484a42]" : "border-[#484a42] hover:border-[#e5a05e]"}`}
                        >
                          <div className="relative h-32 bg-[#1f211e]">
                            <img src={model.imageUrl} alt={model.name} loading="lazy" decoding="async" className="h-full w-full object-cover opacity-90" />
                            {isSelected && <div className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#e5a05e] text-[#292a26]"><Check className="h-4 w-4" /></div>}
                          </div>
                          <div className="p-4">
                            <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#e5a05e]">{model.code}</div>
                            <div className="mt-2 font-display text-lg font-bold leading-tight">{model.name}</div>
                            <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#aaa69b]">{model.material || (isEs ? "Material por confirmar" : "Material to confirm")}</div>
                            {model.description && <p className="mt-2 text-xs leading-5 text-[#c8c2b8]">{model.description}</p>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
                {!recommendationsLoading && projectId !== "gate" && recommendations.length > 0 && (
                  <div className="mt-5 grid gap-3 md:grid-cols-2">
                    {recommendations.map((recommendation) => (
                      <button
                        key={recommendation.id}
                        type="button"
                        onClick={() => {
                          selectStyle(recommendation.id);
                          trackQuoteEvent("quote_step_completed", { step: "design_recommendation", stage: "project", project_type: projectId });
                        }}
                        className={`border p-4 text-left transition-colors ${formData.style === recommendation.id ? "border-[#e5a05e] bg-[#484a42]" : "border-[#484a42] hover:border-[#e5a05e]"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#e5a05e]">{recommendation.descriptor}</div>
                            <div className="mt-2 font-display text-xl font-bold">{recommendation.name}</div>
                          </div>
                          {formData.style === recommendation.id && <Check className="mt-1 h-4 w-4 shrink-0 text-[#e5a05e]" />}
                        </div>
                        <p className="mt-2 text-xs leading-5 text-[#c8c2b8]">{recommendation.reason}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          )}

            {showContactStep && (
             <div id="quote-contact-section" className="mt-12 scroll-mt-24 animate-[fadein_.35s_ease-out]">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Mail className="h-4 w-4" /> {t("quote.contact_eyebrow")}</div>
               <h2 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-5xl lg:text-6xl">{isQuickRequest ? t("quote.quick_request_title") : <>{t("quote.contact_title_1")}<br /><em className="font-normal text-primary">{t("quote.contact_title_2")}</em></>}</h2>
               <p className="mt-5 max-w-lg text-sm leading-6 text-muted-foreground">{isQuickRequest ? t("quote.quick_request_sub") : t("quote.contact_sub")}</p>
              <div className="mt-5 border border-border bg-card px-4 py-3 text-xs leading-5 text-muted-foreground" role="note">
                {t("quote.draft_saved_notice")}
                {draftSyncState !== "idle" && (
                  <span className="mt-1 block" role="status">
                    {t(`quote.draft_sync_${draftSyncState}`)}
                  </span>
                )}
              </div>

              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {isQuickRequest && (
                  <label className="block">
                    <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.quick_request_work_type")} *</span>
                    <select
                      value={PROJECTS.find((project) => project.title === quickProjectType)?.id ?? ""}
                      onChange={(event) => {
                        const selected = PROJECTS.find((project) => project.id === event.target.value);
                        if (selected) {
                          setQuickProjectType(selected.title);
                          updateForm("quickProjectType", selected.title);
                          chooseProject(selected);
                        }
                      }}
                      className="h-12 w-full border border-input bg-background px-3 text-sm text-foreground"
                      data-testid="select-quick-quote-type"
                    >
                      <option value="">{t("quote.quick_request_work_type")}…</option>
                      {PROJECTS.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
                    </select>
                  </label>
                )}
                <label className="block">
                  <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_req_name")} *</span>
                  <Input required minLength={2} maxLength={160} aria-invalid={contactValidation && formData.customerName.trim().length < 2} value={formData.customerName} onChange={(event) => updateForm("customerName", event.target.value)} placeholder={t("quote.contact_name")} className="h-12 rounded-none" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_req_phone")} *</span>
                  <Input required type="tel" maxLength={40} aria-invalid={contactValidation && !isValidQuoteContactPhone(formData.customerPhone)} value={formData.customerPhone} onChange={(event) => updateForm("customerPhone", event.target.value)} placeholder="(813) 000-0000" className="h-12 rounded-none" />
                </label>
                {!isQuickRequest && <section className="order-last border border-border bg-card p-3 sm:col-span-2 lg:col-span-3" aria-labelledby="quote-callback-title">
                  <h3 id="quote-callback-title" className="text-xs font-bold text-foreground">{t("quote.callback_title")}</h3>
                  <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{t("quote.callback_description")}</p>
                  <div className="mt-2 flex items-start gap-3">
                    <Checkbox
                      id="quote-callback-consent"
                      checked={callbackConsent}
                      onCheckedChange={(checked) => {
                        setCallbackConsent(checked === true);
                        setCallbackRequestError("");
                      }}
                      aria-invalid={Boolean(callbackRequestError) && !callbackConsent}
                    />
                    <Label htmlFor="quote-callback-consent" className="cursor-pointer text-sm leading-6 text-foreground">
                      {t("quote.callback_consent")}
                    </Label>
                  </div>
                  <Button
                    type="button"
                    className="mt-2 min-h-9 rounded-none"
                    disabled={createQuoteCallbackRequest.isPending || callbackRequestSent}
                    onClick={handleQuoteCallbackRequest}
                  >
                    {createQuoteCallbackRequest.isPending
                      ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      : <Phone className="mr-2 h-4 w-4" />}
                    {callbackRequestSent ? t("quote.callback_sent_button") : t("quote.callback_button")}
                  </Button>
                  {callbackRequestError && <p className="mt-3 text-sm text-destructive" role="alert">{callbackRequestError}</p>}
                  {callbackRequestSent && <p className="mt-3 text-sm text-primary" role="status">{t("quote.callback_success")}</p>}
                </section>}
                {!isQuickRequest && <label className="block">
                  <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_city_label")} *</span>
                  <Input required minLength={1} maxLength={120} aria-invalid={contactValidation && !formData.city.trim()} value={formData.city} onChange={(event) => updateForm("city", event.target.value)} placeholder={t("quote.contact_city_ph")} autoComplete="address-level2" className="h-12 rounded-none" />
                </label>}
                {isQuickRequest && <label className="block">
                  <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.quick_request_zip")} *</span>
                  <Input required maxLength={10} inputMode="numeric" aria-invalid={contactValidation && !/^\d{5}(?:-\d{4})?$/.test(formData.zipCode.trim())} value={formData.zipCode} onChange={(event) => updateForm("zipCode", event.target.value)} placeholder="33755" autoComplete="postal-code" className="h-12 rounded-none" data-testid="input-quick-quote-zip" />
                </label>}
              </div>

               {!isQuickRequest && <Accordion type="single" collapsible className="mt-5">
                 <AccordionItem value="optional-project-location" className="border-border">
                   <AccordionTrigger className="text-xs font-bold uppercase tracking-[0.15em] text-foreground hover:text-primary">
                     {t("quote.optional_location_toggle")}
                   </AccordionTrigger>
                   <AccordionContent className="space-y-5">
                     <p className="text-sm leading-6 text-muted-foreground">{t("quote.optional_location_sub")}</p>
                     <div className="relative">
                       <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                         <label htmlFor="quote-project-address" className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_address")}</label>
                         <button
                           type="button"
                           onClick={handleUseLocation}
                           disabled={locationLoading}
                           className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline disabled:cursor-wait disabled:opacity-60"
                         >
                           {locationLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
                           {locationLoading ? t("quote.location_searching") : t("quote.location_use_current")}
                         </button>
                       </div>
                       <Input
                         id="quote-project-address"
                         maxLength={240}
                         aria-invalid={contactValidation && Boolean(formData.siteAddress.trim()) && formData.siteAddress.trim().length < 3}
                         value={formData.siteAddress}
                         onChange={(event) => {
                           updateForm("siteAddress", event.target.value);
                           setShowAddressSuggestions(true);
                           setLocationMessage("");
                           setLocationError("");
                         }}
                         onFocus={() => setShowAddressSuggestions(true)}
                         onBlur={() => window.setTimeout(() => setShowAddressSuggestions(false), 150)}
                         placeholder={t("quote.location_address_placeholder")}
                         autoComplete="street-address"
                         role="combobox"
                         aria-autocomplete="list"
                         aria-expanded={showAddressSuggestions && addressSuggestions.length > 0}
                         className="h-12 rounded-none"
                       />
                       {showAddressSuggestions && (addressSearchLoading || addressSuggestions.length > 0) && (
                         <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden border border-border bg-popover text-popover-foreground shadow-lg" role="listbox" aria-label={t("quote.location_suggestions")}>
                           {addressSearchLoading && (
                             <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground">
                               <Loader2 className="h-3.5 w-3.5 animate-spin" />
                               {t("quote.location_searching")}
                             </div>
                           )}
                           {!addressSearchLoading && addressSuggestions.map((suggestion) => (
                             <button
                               key={suggestion.id}
                               type="button"
                               role="option"
                               onMouseDown={(event) => event.preventDefault()}
                               onClick={() => applyAddressSuggestion(suggestion)}
                               className="block w-full border-b border-border px-4 py-3 text-left text-xs leading-5 text-foreground transition-colors last:border-b-0 hover:bg-muted"
                             >
                               {suggestion.displayName}
                             </button>
                           ))}
                         </div>
                       )}
                       <p className="mt-2 text-xs leading-5 text-muted-foreground">{t("quote.location_suggestion_help")}</p>
                       {locationMessage && <p className="mt-2 text-xs leading-5 text-primary" role="status">{locationMessage}</p>}
                       {locationError && <p className="mt-2 text-xs leading-5 text-destructive" role="alert">{locationError}</p>}
                     </div>
                     <div className="grid gap-5 sm:grid-cols-2">
                       <label className="block">
                         <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_state")}</span>
                         <Input maxLength={40} aria-invalid={contactValidation && Boolean(formData.siteState.trim()) && formData.siteState.trim().length < 2} value={formData.siteState} onChange={(event) => updateForm("siteState", event.target.value)} placeholder="FL" autoComplete="address-level1" className="h-12 rounded-none" />
                       </label>
                       <label className="block">
                         <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_zip")}</span>
                         <Input maxLength={10} inputMode="numeric" aria-invalid={contactValidation && Boolean(formData.zipCode.trim()) && !/^\d{5}(?:-\d{4})?$/.test(formData.zipCode.trim())} value={formData.zipCode} onChange={(event) => updateForm("zipCode", event.target.value)} placeholder="33755" autoComplete="postal-code" className="h-12 rounded-none" />
                       </label>
                     </div>
                   </AccordionContent>
                 </AccordionItem>
               </Accordion>}

                {!isQuickRequest && <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
                 <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.s5_pref")}</span>
                 <div className="flex items-center gap-4">
                   <button type="button" aria-pressed={formData.contactPreference === "call"} onClick={() => { updateForm("contactPreference", "call"); updateForm("customerEmail", ""); }} className={`flex items-center gap-2 border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${formData.contactPreference === "call" ? "border-primary bg-secondary text-primary" : "border-border text-muted-foreground hover:border-primary"}`}><Phone className="h-3.5 w-3.5" /> {t("quote.contact_call")}</button>
                   <button type="button" aria-pressed={formData.contactPreference === "email"} onClick={() => updateForm("contactPreference", "email")} className={`flex items-center gap-2 border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${formData.contactPreference === "email" ? "border-primary bg-secondary text-primary" : "border-border text-muted-foreground hover:border-primary"}`}><Mail className="h-3.5 w-3.5" /> {t("quote.contact_email_opt")}</button>
                 </div>
                </div>}
                {isQuickRequest ? (
                  <label className="mt-4 block max-w-xl">
                    <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.quick_request_email_optional")}</span>
                    <Input type="email" maxLength={254} aria-invalid={contactValidation && Boolean(formData.customerEmail.trim()) && !isValidQuoteContactEmail(formData.customerEmail)} value={formData.customerEmail} onChange={(event) => updateForm("customerEmail", event.target.value)} placeholder={t("quote.contact_email")} autoComplete="email" className="h-12 rounded-none" data-testid="input-quick-quote-email" />
                  </label>
                ) : formData.contactPreference === "email" ? (
                 <label className="mt-4 block max-w-xl">
                   <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_req_email")} *</span>
                   <Input id="quote-customer-email" required type="email" maxLength={254} aria-invalid={contactValidation && !isValidQuoteContactEmail(formData.customerEmail)} value={formData.customerEmail} onChange={(event) => updateForm("customerEmail", event.target.value)} placeholder={t("quote.contact_email")} autoComplete="email" className="h-12 rounded-none" />
                 </label>
               ) : (
                 <p className="mt-2 text-xs leading-5 text-muted-foreground">{t("quote.contact_call_desc")}</p>
               )}

               <div className="mt-6 border border-[#d8d0c2] bg-[#f5f1e9] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{isEs ? "¿Cómo quieres continuar?" : "How would you like to continue?"}</p>
                 <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                   {[
                     ["installation", isEs ? "Sí, medición e instalación" : "Yes, measurement and installation"],
                     ["fabrication_delivery", isEs ? "Solo fabricación y entrega" : "Fabrication and delivery only"],
                      ["fabrication_pickup", isEs ? "Fabricación y recogida en el taller" : "Fabrication and workshop pickup"],
                   ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          updateForm("fulfillmentOption", value as typeof formData.fulfillmentOption);
                          setVisitPlan("coordinate");
                          setVisitDate("");
                          setVisitStartTime("");
                        }}
                        className={`border px-4 py-3 text-left text-xs font-bold uppercase tracking-wider transition-colors ${formData.fulfillmentOption === value ? "border-primary bg-[#e7e1d6] text-primary" : "border-[#d8d0c2] text-muted-foreground hover:border-primary"}`}
                      >
                        {label}
                      </button>
                   ))}
                 </div>
                  {serviceArea?.serviceZone === "extended" ? (
                    <div className="mt-4 border border-amber-500/40 bg-amber-500/10 p-4" role="status" aria-live="polite">
                      <div className="flex items-start gap-3">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <div>
                          <p className="text-xs font-bold leading-5 text-foreground">{serviceAreaNotice}</p>
                          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">{serviceAreaDetails}</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                   {serviceAreaLoading
                     ? (isEs ? "Calculando el área de servicio…" : "Checking the service area…")
                      : serviceAreaNotice
                        ?? (formData.zipCode.trim()
                          ? t("quote.location_zip_notice")
                          : t("quote.location_short_notice"))
                   }
                 </p>
                  )}
               </div>

              {contactValidation && !contactReady && <p className="mt-4 text-xs font-semibold text-destructive">{t(isQuickRequest ? "quote.quick_contact_required" : "quote.contact_required")}</p>}
              <div className="mt-5 border border-border bg-card p-4 text-xs leading-5 text-muted-foreground" role="note" data-testid="quote-next-steps">
                {t("quote.next_steps_explainer")}
              </div>
              <PublicConsentFields
                idPrefix="quote-configurator"
                className="mt-5 border-b border-border pb-5"
                automatedVoiceCallConsent={formData.automatedVoiceCallConsent}
                transactionalSmsConsent={formData.transactionalSmsConsent}
                onAutomatedVoiceCallConsentChange={(checked) => updateForm("automatedVoiceCallConsent", checked)}
                onTransactionalSmsConsentChange={(checked) => updateForm("transactionalSmsConsent", checked)}
              />

              <div className="mt-12 border-t border-[#d8d0c2] pt-8">
                <button
                  type="button"
                  onClick={() => setShowOptional(!showOptional)}
                  className="group flex w-full items-center justify-between border border-[#d8d0c2] bg-[#f5f1e9] p-5 text-left transition-colors hover:border-primary"
                >
                   <span className="text-xs font-bold uppercase tracking-[0.15em] text-foreground">{t("quote.optional_details_toggle")}</span>
                  <div className="flex h-8 w-8 items-center justify-center border border-[#d8d0c2] bg-[#e7e1d6] text-muted-foreground transition-colors group-hover:border-primary group-hover:text-primary">
                    {showOptional ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </div>
                </button>

                {showOptional && (
                  <div className="mt-4 animate-[fadein_.3s_ease-out] space-y-12 border border-[#d8d0c2] bg-[#f5f1e9] p-6 sm:p-8">

                    <div className="flex items-center justify-between gap-4 border border-[#d8d0c2] bg-[#e7e1d6] p-5">
                      <div><div className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.openings_label")}</div><div className="mt-1 text-[11px] text-muted-foreground">{t("quote.openings_sub")}</div></div>
                      <div className="flex items-center gap-3"><button type="button" onClick={() => updateForm("sections", String(Math.max(1, Number(formData.sections) - 1)))} className="flex h-11 w-11 items-center justify-center border border-[#c8bfb0] bg-[#f5f1e9] active:scale-95" aria-label={t("quote.decrease")}><Minus className="h-3.5 w-3.5" /></button><span className="w-5 text-center font-mono text-sm font-bold">{formData.sections}</span><button type="button" onClick={() => updateForm("sections", String(Number(formData.sections) + 1))} className="flex h-11 w-11 items-center justify-center border border-[#c8bfb0] bg-[#f5f1e9] active:scale-95" aria-label={t("quote.increase")}><Plus className="h-3.5 w-3.5" /></button></div>
                    </div>

                    <div>
                      <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Hammer className="inline-block h-3.5 w-3.5 mr-1" /> {t("quote.step_material_finish")}</div>

                      <div className="grid gap-3 md:grid-cols-3">
                        {MATERIALS.map((material) => (
                          <button key={material.id} type="button" onClick={() => updateForm("material", material.id)} className={`border p-4 text-left transition-colors ${formData.material === material.id ? "border-primary bg-[#e7e1d6]" : "border-[#d8d0c2] bg-[#f5f1e9] hover:border-primary"}`}>
                            <div className="font-display text-lg font-bold">{material.id}</div>
                            <div className="mt-1 text-[11px] leading-4 text-muted-foreground">{t(material.descKey)}</div>
                          </button>
                        ))}
                      </div>

                      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                        {quoteColorPaletteQuery.isLoading && (
                          <p className="col-span-full text-sm text-muted-foreground" role="status" data-testid="status-quote-finishes-loading">
                            {isEs ? "Cargando acabados…" : "Loading finishes…"}
                          </p>
                        )}
                        {quoteColorPaletteQuery.isError && (
                          <div className="col-span-full flex flex-wrap items-center gap-3 border border-destructive/40 bg-destructive/5 p-3 text-sm">
                            <p className="text-destructive" role="alert" data-testid="status-quote-finishes-error">
                              {isEs ? "No se pudo cargar la paleta de acabados." : "The finish palette could not be loaded."}
                            </p>
                            <button type="button" onClick={() => void quoteColorPaletteQuery.refetch()} className="border border-border px-3 py-2 font-semibold hover:border-primary" data-testid="button-retry-quote-finishes">
                              {isEs ? "Reintentar" : "Retry"}
                            </button>
                          </div>
                        )}
                        {!quoteColorPaletteQuery.isLoading && !quoteColorPaletteQuery.isError && availableFinishColors.map((finish) => {
                          const finishName = isEs ? finish.nameEs : finish.nameEn;
                          const selected = formData.finishColorId === finish.id;
                          return (
                            <button
                              key={finish.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                updateForm("finishColorId", finish.id);
                                updateForm("finish", finishName);
                              }}
                              className={`border p-4 text-left transition-colors ${selected ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary"}`}
                              data-testid={`button-quote-finish-${finish.id}`}
                            >
                              <span
                                className={`mb-3 block h-8 w-8 border-2 border-background ring-1 ring-border ${finish.hex ? "" : "bg-muted"}`}
                                style={finish.hex ? { backgroundColor: finish.hex } : undefined}
                                aria-hidden="true"
                              />
                              <span className="block text-[10px] font-bold uppercase leading-tight tracking-[0.12em]">{finishName}</span>
                              {finish.hex && <span className="mt-1 block font-mono text-[10px] text-muted-foreground">{finish.hex.toUpperCase()}</span>}
                            </button>
                          );
                        })}
                        {!quoteColorPaletteQuery.isLoading && !quoteColorPaletteQuery.isError && availableFinishColors.length === 0 && (
                          <p className="col-span-full text-sm text-muted-foreground" role="status" data-testid="status-quote-finishes-empty">
                            {isEs ? "No hay acabados activos. Contacta al equipo para continuar." : "There are no active finishes. Contact the team to continue."}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Compass className="inline-block h-3.5 w-3.5 mr-1" /> {t("quote.summary_style")}</div>
                      <DesignLanguageExplorer
                        compact
                        selectedId={formData.style === t("quote.style_not_sure") ? "" : formData.style}
                        onSelect={(id: DesignLanguageId) => selectStyle(id)}
                      />
                      <button type="button" className="mt-3 border border-border px-3 py-2 text-xs text-muted-foreground hover:border-primary hover:text-primary" aria-pressed={formData.style === t("quote.style_not_sure")} onClick={() => updateForm("style", t("quote.style_not_sure"))} data-testid="button-design-unknown">
                        {t("quote.style_not_sure")}
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.s4_width")}</span><Input type="number" min="0" value={formData.width} onChange={(event) => { setMeasurementsUnknown(false); updateForm("width", event.target.value); }} placeholder="20" className="h-12 rounded-none border-[#d8d0c2] bg-[#e7e1d6]" /></label>
                      <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.s4_height")}</span><Input type="number" min="0" value={formData.height} onChange={(event) => { setMeasurementsUnknown(false); updateForm("height", event.target.value); }} placeholder="4" className="h-12 rounded-none border-[#d8d0c2] bg-[#e7e1d6]" /></label>
                      <button type="button" className={`mt-3 border px-3 py-2 text-xs ${measurementsUnknown ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`} aria-pressed={measurementsUnknown} onClick={() => { setMeasurementsUnknown(true); updateForm("width", ""); updateForm("height", ""); }} data-testid="button-measurements-unknown">
                        {t("quote.measurements_not_sure")}
                      </button>
                    </div>

                    <div>
                      <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><ImagePlus className="inline-block h-3.5 w-3.5 mr-1" /> {t("quote.s5_photos_label")}</div>

                      <div className="grid gap-5 lg:grid-cols-2">
                        <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.notes_label")}</span><textarea value={formData.notes} onChange={(event) => updateForm("notes", event.target.value)} rows={5} placeholder={t("quote.notes_placeholder")} className="w-full resize-none border border-[#d8d0c2] bg-[#e7e1d6] px-4 py-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary" /></label>

                        <div>
                          <div onClick={() => !isUploading && fileInputRef.current?.click()} className="flex h-[130px] cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-[#c8bfb0] bg-[#e7e1d6] text-center transition-colors hover:border-primary">
                            {isUploading ? <Upload className="h-7 w-7 animate-pulse text-primary" /> : <ImagePlus className="h-7 w-7 text-muted-foreground" />}
                            <span className="text-xs text-muted-foreground"><strong className="text-foreground">{isUploading ? "Uploading…" : t("quote.photos_upload")}</strong> {t("quote.photos_drop")}</span>
                          </div>
                          <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf" className="hidden" onChange={handlePhotoUpload} />
                          {uploadedPhotos.length > 0 && <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">{uploadedPhotos.map((photo, index) => <div key={`${photo.name}-${index}`} className="group relative aspect-square overflow-hidden border border-border bg-secondary">{photo.isPdf ? <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-muted-foreground">PDF</div> : photo.previewUrl ? <img src={photo.previewUrl} alt={photo.name} width={320} height={320} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-muted-foreground">Image saved</div>}<button type="button" onClick={() => { if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl); setUploadedPhotos((previous) => previous.filter((_, photoIndex) => photoIndex !== index)); }} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center border border-border bg-background/95 text-foreground transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label={`Remove ${photo.name}`}><X className="h-4 w-4" /></button></div>)}</div>}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

                <div className="mt-12 border-t border-[#d8d0c2] pt-8">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {t("quote.privacy_note")}
                  </div>
                    <button
                    type="submit"
                    disabled={createQuote.isPending || isUploading || (isDirectFenceQuote && (fenceSelection.isLoading || !selectedFence)) || (isDirectStairRailingQuote && (stairRailingSelection.isLoading || !selectedStairRailing))}
                    className="hidden h-14 w-full items-center justify-center bg-primary px-10 text-[11px] font-bold uppercase tracking-[0.15em] text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-50 xl:inline-flex xl:w-auto"
                  >
                    {createQuote.isPending ? t("quote.submitting") : t("quote.submit_btn")}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </button>
                </div>
                {submitError && <div className="mt-4 text-xs font-bold text-destructive">{submitError}</div>}
              </div>
            </div>
          )}

            {showAppointmentStep && (
              <section id="quote-appointment-section" className="mt-12 scroll-mt-24 animate-[fadein_.35s_ease-out]">
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">
                  <CalendarDays className="h-4 w-4" /> {isEs ? "PASO 03 / 03 · OPCIONAL" : "STEP 03 / 03 · OPTIONAL"}
                </div>
                <h2 className="mt-4 max-w-2xl font-display text-5xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-6xl">
                  {isEs ? <>Detalles opcionales para <em className="font-normal text-primary">tu presupuesto.</em></> : <>Optional details for <em className="font-normal text-primary">your estimate.</em></>}
                </h2>
                <p className="mt-5 max-w-xl text-sm leading-6 text-muted-foreground">
                  {isEs
                    ? "Ya puedes solicitar tu presupuesto sin medidas, fotos ni visita. Si quieres, agrega detalles o propón un horario; cualquier visita seguirá pendiente hasta que nuestro equipo la confirme."
                    : "You can request your estimate without measurements, photos, or a visit. Add details or propose a time only if you wish; any visit remains pending until our team confirms it."}
                </p>

                {formData.fulfillmentOption === "fabrication_pickup" ? (
                  <div className="mt-8 border border-[#d8d0c2] bg-[#f5f1e9] p-5">
                    <p className="text-sm leading-6 text-foreground">
                      {isEs ? "Elegiste recoger en el taller, así que no hace falta una visita al lugar. Puedes enviar la cotización ahora." : "You chose workshop pickup, so an on-site visit is not needed. You can submit the quote now."}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mt-8">
                      <button
                        type="button"
                        aria-pressed={visitPlan === "book"}
                        aria-expanded={visitPlan === "book"}
                        aria-controls="quote-visit-time-picker"
                        onClick={() => {
                          if (visitPlan === "book") {
                            setVisitPlan("coordinate");
                            setVisitDate("");
                            setVisitStartTime("");
                          } else {
                            setVisitPlan("book");
                          }
                          setVisitError("");
                        }}
                        className="flex min-h-12 w-full items-center justify-between gap-4 border border-[#d8d0c2] bg-[#f5f1e9] p-4 text-left transition-colors hover:border-primary sm:p-5"
                      >
                        <span>
                          <span className="block text-xs font-bold uppercase tracking-[0.15em] text-foreground">
                            {visitPlan === "book"
                              ? (isEs ? "Quitar el horario propuesto" : "Remove proposed time")
                              : (isEs ? "Proponer un horario de visita (opcional)" : "Propose a site-visit time (optional)")}
                          </span>
                          <span className="mt-2 block text-xs leading-5 text-muted-foreground">
                            {visitPlan === "book"
                              ? (isEs ? "Puedes enviar la cotización sin proponer una hora; nuestro equipo te llamará para coordinar." : "You can submit without proposing a time; our team will call to coordinate.")
                              : (isEs ? "Elige una hora disponible; el equipo te llamará para confirmarla." : "Choose an available time; the team will call to confirm it.")}
                          </span>
                        </span>
                      </button>
                    </div>

                    {visitPlan === "book" && (
                      <div id="quote-visit-time-picker" className="mt-6 border border-[#d8d0c2] bg-[#f5f1e9] p-5 sm:p-7">
                        {appointmentAvailability.isLoading && (
                          <div className="flex items-center gap-3 py-8 text-sm text-muted-foreground" role="status">
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            {isEs ? "Consultando horarios disponibles…" : "Checking available times…"}
                          </div>
                        )}
                        {appointmentAvailability.isError && (
                          <p className="py-4 text-sm leading-6 text-muted-foreground" role="status">
                            {isEs ? "No pudimos cargar el calendario. Quita la propuesta para enviar sin horario; el equipo te llamará para coordinar." : "We could not load the calendar. Remove the proposal to submit without a preferred time; our team will call to coordinate."}
                          </p>
                        )}
                        {!appointmentAvailability.isLoading && !appointmentAvailability.isError && availableVisitDays.length === 0 && (
                          <p className="py-4 text-sm leading-6 text-muted-foreground" role="status">
                            {isEs ? "No hay horarios abiertos. Quita la propuesta para enviar sin horario; nuestro equipo te llamará para coordinar." : "There are no open times. Remove the proposal to submit without a preferred time; our team will call to coordinate."}
                          </p>
                        )}
                        {!appointmentAvailability.isLoading && availableVisitDays.length > 0 && (
                          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                            <div>
                              <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{isEs ? "1. Selecciona un día" : "1. Choose a day"}</div>
                              <div className="flex flex-wrap gap-2">
                                {availableVisitDays.map((day) => (
                                  <button
                                    key={day.date}
                                    type="button"
                                    aria-pressed={visitDate === day.date}
                                    onClick={() => { setVisitDate(day.date); setVisitStartTime(""); setVisitError(""); }}
                                    className={`min-h-12 border px-3 py-2 text-left text-xs font-semibold capitalize transition-colors ${visitDate === day.date ? "border-primary bg-primary text-primary-foreground" : "border-[#d8d0c2] bg-background text-foreground hover:border-primary"}`}
                                  >
                                    {new Intl.DateTimeFormat(isEs ? "es-US" : "en-US", { weekday: "short", month: "short", day: "numeric" }).format(quoteDateFromKey(day.date))}
                                  </button>
                                ))}
                              </div>
                              {selectedVisitDay && (
                                <p className="mt-4 text-xs font-semibold capitalize text-muted-foreground">{quoteDateLabel(selectedVisitDay.date, isEs ? "es-US" : "en-US")}</p>
                              )}
                            </div>
                            <div>
                              <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{isEs ? "2. Selecciona una hora" : "2. Choose a time"}</div>
                              {selectedVisitDay?.slots.length ? (
                                <div className="grid grid-cols-2 gap-2">
                                  {selectedVisitDay.slots.map((slot) => (
                                    <button
                                      key={`${slot.date}-${slot.startTime}`}
                                      type="button"
                                      aria-pressed={visitStartTime === slot.startTime}
                                      onClick={() => { setVisitStartTime(slot.startTime); setVisitError(""); }}
                                      className={`min-h-12 border px-3 py-3 text-sm font-semibold transition-colors ${visitStartTime === slot.startTime ? "border-primary bg-primary text-primary-foreground" : "border-[#d8d0c2] bg-background text-foreground hover:border-primary"}`}
                                    >
                                      {quoteTimeLabel(slot.start, appointmentAvailability.data?.timezone ?? "America/New_York", isEs ? "es-US" : "en-US")}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-sm leading-6 text-muted-foreground">{isEs ? "Selecciona un día para ver las horas." : "Choose a day to see available times."}</p>
                              )}
                            </div>
                          </div>
                        )}
                        {selectedVisitSlot && appointmentAvailability.data && (
                          <div className="mt-6 flex items-start gap-3 border border-primary/40 bg-primary/5 p-4 text-sm" role="status">
                            <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <div>
                              <div className="font-semibold">{isEs ? "Horario propuesto" : "Proposed visit time"}</div>
                              <div className="mt-1 text-muted-foreground">
                                {quoteDateLabel(selectedVisitSlot.date, isEs ? "es-US" : "en-US")} · {quoteTimeLabel(selectedVisitSlot.start, appointmentAvailability.data.timezone, isEs ? "es-US" : "en-US")}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {visitError && <p className="mt-4 text-xs font-bold text-destructive" role="alert">{visitError}</p>}
                {submitError && <p className="mt-4 text-xs font-bold text-destructive" role="alert">{submitError}</p>}

                <div className="mt-10 flex flex-col gap-4 border-t border-[#d8d0c2] pt-8 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {t("quote.privacy_note")}
                  </p>
                  <button
                    type="submit"
                    disabled={createQuote.isPending || isUploading || (isDirectFenceQuote && (fenceSelection.isLoading || !selectedFence)) || (isDirectStairRailingQuote && (stairRailingSelection.isLoading || !selectedStairRailing)) || (visitPlan === "book" && formData.fulfillmentOption !== "fabrication_pickup" && appointmentAvailability.isLoading)}
                    className="hidden h-14 w-full items-center justify-center bg-primary px-10 text-[11px] font-bold uppercase tracking-[0.15em] text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-50 xl:inline-flex xl:w-auto"
                  >
                    {createQuote.isPending ? t("quote.submitting") : t("quote.submit_btn")}
                    {!createQuote.isPending && <ArrowRight className="ml-2 h-4 w-4" />}
                  </button>
                </div>
              </section>
            )}

          <div className="mt-14 hidden items-center justify-between border-t border-[#d8d0c2] pt-6 xl:flex">
            <button
              type="button"
              onClick={handleQuoteBack}
              disabled={!isDirectDoorQuote && !isDirectGateQuote && !isDirectFenceQuote && !isDirectStairRailingQuote && step === 1}
              className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] ${!isDirectDoorQuote && !isDirectGateQuote && !isDirectFenceQuote && !isDirectStairRailingQuote && step === 1 ? "invisible" : "text-muted-foreground hover:text-foreground"}`}
            >
              <ArrowLeft className="h-4 w-4" />
              {step === 3
                ? (isEs ? "Volver a contacto" : "Back to contact")
                : isDirectDoorQuote
                  ? (isEs ? "Cambiar puerta" : "Change door")
                  : isDirectGateQuote
                    ? (isEs ? "Cambiar portón" : "Change gate")
                    : isDirectStairRailingQuote
                      ? (isEs ? "Cambiar barandal" : "Change railing")
                      : t("quote.btn_back")}
            </button>
          </div>
        </section>

         <aside className="hidden border-l border-[#d8d0c2] bg-[#e7e1d6] px-7 py-10 xl:block">
           <div className="sticky top-28">
             <div className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#a07c5c]">
               {isEs ? "Tu resumen" : "Your brief"}
             </div>
             <div className="mt-4 overflow-hidden border border-[#d0c7b9] bg-[#f5f1e9]">
               <div className="relative aspect-[4/3] overflow-hidden bg-[#d8d0c2]">
                  {(isDirectFenceQuote && !selectedFence)
                    || (isDirectStairRailingQuote && !selectedStairRailing)
                    || (isFreeStairRailingQuote && Boolean(formData.stairRailingCatalogCode) && !selectedQuotedStairRailing) ? (
                   <div className="absolute inset-0 flex items-center justify-center text-[9px] font-bold uppercase tracking-[0.18em] text-[#68645d]">
                      {fenceSelection.isLoading || (isDirectStairRailingQuote ? stairRailingSelection.isLoading : stairRailingCatalogQuery.isLoading)
                       ? (isEs ? "Cargando diseño" : "Loading design")
                       : (isEs ? "Diseño no disponible" : "Design unavailable")}
                   </div>
                 ) : (
                   <img
                      src={isDirectFenceQuote && selectedFence
                        ? quoteImageSource(selectedFence.imageUrl)
                        : selectedQuotedStairRailing
                          ? quoteImageSource(selectedQuotedStairRailing.imageUrl)
                          : quoteProjectImages[projectId as keyof typeof quoteProjectImages] ?? quoteProjectImages.gate}
                      alt={isDirectFenceQuote ? selectedFenceName : selectedQuotedStairRailingName ?? ""}
                     className="h-full w-full object-cover transition-transform duration-500"
                   />
                 )}
                 <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/45 to-transparent" />
                 <span className="absolute bottom-3 left-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#f5f1e9]">
                    {isDirectFenceQuote || isDirectStairRailingQuote || Boolean(selectedQuotedStairRailing)
                     ? (isEs ? "Diseño seleccionado" : "Selected design")
                     : (isEs ? "Dirección inicial" : "Starting direction")}
                 </span>
               </div>
               <div className="p-4">
                 <div className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">
                    {isDirectFenceQuote && selectedFence
                      ? selectedFenceName
                      : selectedQuotedStairRailing
                        ? (selectedQuotedStairRailingName || selectedQuotedStairRailing.name)
                        : formData.projectType}
                 </div>
                 <div className="mt-4 space-y-3 border-t border-[#d8d0c2] pt-4">
                   {[
                     [t("quote.summary_style"), formData.style || t("quote.style_not_sure")],
                     [t("quote.summary_material"), formData.material],
                     [t("quote.summary_finish"), selectedFinishColor?.hex ? `${formData.finish} (${selectedFinishColor.hex.toUpperCase()})` : formData.finish],
                   ].map(([label, value]) => (
                     <div key={label}>
                       <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8f765f]">{label}</div>
                       <div className="mt-1 text-xs font-semibold text-foreground">{value}</div>
                     </div>
                   ))}
                 </div>
               </div>
             </div>
             <div className="mt-5 border-t border-[#d0c7b9] pt-5">
               <div className="flex items-start gap-3">
                 <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                 <div>
                   <div className="text-[10px] font-bold uppercase tracking-[0.15em]">{isEs ? "Después de enviar" : "After you send"}</div>
                   <p className="mt-2 text-xs leading-5 text-muted-foreground">
                     {isEs ? "Revisamos los detalles y respondemos en 24 horas para confirmar el siguiente paso." : "We review the details and reply within 24 hours to confirm the next step."}
                   </p>
                 </div>
               </div>
             </div>
             <div className="mt-6 border-t border-[#d0c7b9] pt-5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
               <div className="flex items-center gap-2">
                 <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                 {isEs ? "Sin compromiso" : "No commitment"}
               </div>
               <div className="mt-3 flex items-center gap-2">
                 <Phone className="h-4 w-4 text-primary" />
                 {isEs ? "También puedes llamarnos" : "You can also call us"}
               </div>
             </div>
           </div>
          </aside>
          {createPortal(
            <nav
              className="fixed inset-x-0 bottom-0 z-[70] border-t border-border bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-md xl:hidden"
              aria-label={isEs ? "Acciones de cotización" : "Quote actions"}
              data-testid="quote-mobile-actions"
            >
              <div className="mx-auto flex max-w-[1640px] items-center gap-3">
                {showProjectStep ? (
                  <button
                    type="button"
                    onClick={openQuoteHelp}
                    aria-label={isEs ? "Abrir el chat con Mía" : "Open chat with Mía"}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 border border-border px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    <CircleHelp className="h-4 w-4 text-primary" />
                    <span>Mía</span>
                  </button>
                ) : (
                  <button type="button" onClick={handleQuoteBack} className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-2 border border-border px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground" aria-label={quoteBackLabel}>
                    <ArrowLeft className="h-4 w-4" />
                    <span className="hidden sm:inline">{quoteBackLabel}</span>
                  </button>
                )}
                {showProjectStep && (
                  <button type="button" onClick={scrollToContact} disabled={!formData.projectType} className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 bg-primary px-3 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-primary-foreground disabled:opacity-50">
                    <span>{t("quote.continue_btn")}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                )}
                {showContactStep && (
                  <button type="submit" form="quote-configurator-form" disabled={createQuote.isPending || isUploading || (isDirectFenceQuote && (fenceSelection.isLoading || !selectedFence)) || (isDirectStairRailingQuote && (stairRailingSelection.isLoading || !selectedStairRailing))} className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 bg-primary px-3 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-primary-foreground disabled:opacity-50">
                    <span>{createQuote.isPending ? t("quote.submitting") : t("quote.submit_btn")}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                )}
                {showAppointmentStep && (
                  <button
                    type="submit"
                    form="quote-configurator-form"
                    disabled={createQuote.isPending || isUploading || (isDirectFenceQuote && (fenceSelection.isLoading || !selectedFence)) || (isDirectStairRailingQuote && (stairRailingSelection.isLoading || !selectedStairRailing)) || (visitPlan === "book" && formData.fulfillmentOption !== "fabrication_pickup" && appointmentAvailability.isLoading)}
                    className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 bg-primary px-3 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-primary-foreground disabled:opacity-50"
                  >
                    <span>{createQuote.isPending ? t("quote.submitting") : t("quote.submit_btn")}</span>
                    {!createQuote.isPending && <ArrowRight className="h-4 w-4 shrink-0" />}
                  </button>
                )}
              </div>
            </nav>,
            document.body,
          )}
      </form>
    </div>
  );
}
