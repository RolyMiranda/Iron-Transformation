import { useLeadDraft } from "@/hooks/useLeadDraft";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useCreateQuote, useListProducts } from "@workspace/api-client-react";
import type { Product } from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import {
  DEFAULT_QUOTE_APPOINTMENT_SELECTION,
  isQuoteAppointmentSelectionReady,
  QuoteAppointmentChoice,
  quoteAppointmentPayload,
  type QuoteAppointmentSelection,
} from "@/components/QuoteAppointmentChoice";
import { QuoteSubmissionSummary } from "@/components/QuoteSubmissionSummary";
import {
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Ruler,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";
import { wasQuoteSubmissionFiltered } from "@/lib/quoteSubmission";
import { useQuery } from "@tanstack/react-query";
import PublicConsentFields from "@/components/PublicConsentFields";

type ContactPreference = "call" | "email";

interface UploadedPhoto {
  name: string;
  url: string;
  previewUrl?: string;
}

interface PublicTechnicalSheet {
  id: number;
  name: string;
  pieceType: string;
  units: string;
  dimensions: {
    diameter?: number | null;
    width?: number | null;
    height?: number | null;
    depth?: number | null;
    thickness?: number | null;
  };
  additionalMeasurements: Array<{ label: string; value: string }>;
  materials: string[];
  finishes: string[];
  imageUrls: string[];
  relatedProductId: number | null;
}

type OrnamentReference =
  | {
      key: string;
      source: "shop";
      name: string;
      imageUrl?: string;
      units: string;
      dimensionsSummary: string;
      material?: string | null;
      finish?: string | null;
      style?: string | null;
      productId: number;
    }
  | {
      key: string;
      source: "admin";
      name: string;
      imageUrl?: string;
      units: string;
      dimensionsSummary: string;
      material?: string | null;
      finish?: string | null;
      style?: string | null;
      sheetId: number;
    };

/** Prefijo del artefacto para que los recursos funcionen en preview y publicación. */
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
/** Imagen principal que sirve como referencia visual del pedido por cantidad. */
const REFERENCE_IMAGE = `${BASE}/images/quote/ornament-bulk-reference.png`;

function normalizeCatalogText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

const ENGLISH_CATALOG_LABELS: Record<string, string> = {
  "mild steel": "Mild steel",
  "aluminum": "Aluminum",
  "stainless steel": "Stainless steel",
  "solid iron": "Solid iron",
  "powder coated black": "Powder-coated black",
  "powder-coated black": "Powder-coated black",
  "bronze patina": "Bronze patina",
  "raw metal": "Raw metal",
  "custom finish": "Custom finish",
  "matte bronze": "Matte bronze",
  "raw / clear coat": "Raw / clear coat",
  "aluminio": "Aluminum",
  "aluminio extruido": "Extruded aluminum",
  "acero inoxidable": "Stainless steel",
  "acero al carbono": "Mild steel",
  "cepillado satinado": "Satin brushing",
  "cepillado satinado concentrico": "Concentric satin brushing",
  "cepillado mate": "Matte brushing",
  "esmerilado satinado direccional": "Directional satin grinding",
  "esmerilado fino": "Fine grinding",
  "laca protectora transparente": "Clear protective lacquer",
  "anodizado (si es aluminio)": "Anodized (if aluminum)",
  "anodizado satinado": "Satin anodized",
  "satinado cepillado unidireccional": "Unidirectional brushed satin",
  "pasivado / acabado mate": "Passivation / Matte finish",
  "acabado mate/satinado": "Matte/satin finish",
  "roseta circular embellecedora con acabado satinado": "Circular medallion rosette with satin finish",
  "voluta de remate para pasamanos perfilado": "End scroll for profiled handrail",
  "voluta doble c ornamental": "Double C ornamental scroll",
  "voluta ornamental doble en forma de s": "Double S-shaped ornamental scroll",
  "voluta ornamental en c de perfil plano": "Flat-profile C-shaped ornamental scroll",
  "voluta ornamental en forma de s": "S-shaped ornamental scroll",
  "ornamental floral medallion": "Ornamental Floral Medallion",
  "vinework ornament with rosette": "Vinework Ornament with Rosette",
};

const SPANISH_CATALOG_LABELS: Record<string, string> = {
  "mild steel": "Acero al carbono",
  "aluminum": "Aluminio",
  "stainless steel": "Acero inoxidable",
  "solid iron": "Hierro macizo",
  "powder coated black": "Pintura electrostática negra",
  "powder-coated black": "Pintura electrostática negra",
  "bronze patina": "Pátina bronce",
  "raw metal": "Metal natural",
  "custom finish": "Acabado personalizado",
  "matte bronze": "Bronce mate",
  "raw / clear coat": "Metal natural / laca transparente",
  "ornamental floral medallion": "Medallón floral ornamental",
  "vinework ornament with rosette": "Ornamento de vid con roseta",
};

function localizeCatalogText(value: string | null | undefined, isEs: boolean) {
  if (!value) return "";
  const normalized = normalizeCatalogText(value);
  return (isEs ? SPANISH_CATALOG_LABELS[normalized] : ENGLISH_CATALOG_LABELS[normalized]) ?? value;
}

function localizeDimensionText(value: string, isEs: boolean) {
  if (isEs) return value;
  return value
    .replace(/\bAncho\b/gi, "Width")
    .replace(/\bAlto\b/gi, "Height")
    .replace(/\bProfundidad\b/gi, "Depth")
    .replace(/\bEspesor\b/gi, "Thickness")
    .replace(/\bDi[aá]metro\b/gi, "Diameter")
    .replace(/\bLargo\b/gi, "Length")
    .replace(/\bpulg(?:ada|adas)?\.?/gi, "in")
    .replace(/\bpies?\b/gi, "ft");
}

function formatProductDimensions(product: Product, isEs: boolean) {
  return product.specs
    ? localizeDimensionText(product.specs.trim(), isEs)
    : isEs
      ? "Medidas disponibles en la ficha del producto"
      : "Measurements available on the product sheet";
}

function formatSheetDimensions(sheet: PublicTechnicalSheet, isEs: boolean) {
  const labels: Array<[keyof PublicTechnicalSheet["dimensions"], string, string]> = [
    ["diameter", "Ø", "Diameter"],
    ["width", "Ancho", "Width"],
    ["height", "Alto", "Height"],
    ["depth", "Profundidad", "Depth"],
    ["thickness", "Espesor", "Thickness"],
  ];
  const dimensions = labels
    .map(([key, spanishLabel, englishLabel]) => {
      const value = sheet.dimensions?.[key];
      return value != null ? `${isEs ? spanishLabel : englishLabel}: ${value} ${sheet.units}` : null;
    })
    .filter(Boolean);
  const additional = (sheet.additionalMeasurements ?? [])
    .filter((measurement) => measurement.label && measurement.value)
    .map((measurement) => `${localizeDimensionText(measurement.label, isEs)}: ${localizeDimensionText(measurement.value, isEs)}`);
  return [...dimensions, ...additional].join(" · ") || (isEs ? "Medidas por confirmar con el taller" : "Measurements to be confirmed by the studio");
}

export default function BulkOrnamentOrder() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith("es");
  const createQuote = useCreateQuote();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageBase = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/storage`;
  const { uploadFile, isUploading } = useUpload({ basePath: storageBase });
  const { data: shopProducts = [], isLoading: shopProductsLoading } = useListProducts({ channel: "shop" });
  const {
    data: technicalSheets = [],
    isLoading: technicalSheetsLoading,
  } = useQuery<PublicTechnicalSheet[]>({
    queryKey: [`${BASE}/api/ornament-technical-sheets/public`],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/ornament-technical-sheets/public`);
      if (!response.ok) throw new Error("No se pudieron cargar las referencias de ornamentos");
      return response.json() as Promise<PublicTechnicalSheet[]>;
    },
  });

  const tx = (key: string, en: string, es: string) =>
    t(key, { defaultValue: isEs ? es : en });

  useSEO({
    title: tx("bulk_ornament.seo_title", "Bulk iron ornament quote", "Cotización de ornamentos de hierro por cantidad"),
    description: tx(
      "bulk_ornament.seo_description",
      "Request a tailored quote for architectural iron ornaments fabricated by Iron Transformation.",
      "Solicita una cotización a la medida para ornamentos de hierro fabricados por Iron Transformation.",
    ),
    canonical: "https://irontransformation.com/ornament-bulk-order",
    image: REFERENCE_IMAGE,
    seoSlug: isEs ? "pedido-ornamentos" : "ornament-bulk-order",
    language: isEs ? "es" : "en",
  });

  const [referenceKey, setReferenceKey] = useState("");
  const [fenceLength, setFenceLength] = useState("");
  const [separation, setSeparation] = useState("24");
  const [manualQuantity, setManualQuantity] = useState("");
  const [material, setMaterial] = useState("mild steel");
  const [finish, setFinish] = useState("powder-coated black");
  const [useCase, setUseCase] = useState("");
  const [city, setCity] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [contactPreference, setContactPreference] = useState<ContactPreference>("call");
  const [notes, setNotes] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [touched, setTouched] = useState(false);
  const [appointmentSelection, setAppointmentSelection] = useState<QuoteAppointmentSelection>(DEFAULT_QUOTE_APPOINTMENT_SELECTION);
  const [automatedVoiceCallConsent, setAutomatedVoiceCallConsent] = useState(false);
  const [transactionalSmsConsent, setTransactionalSmsConsent] = useState(false);
  useLeadDraft({
    name: customerName, phone: customerPhone, email: customerEmail, city,
    project: "Bulk ornament order", source: "ornament-bulk-order", notes,
  }, submitted);

  const calculatedQuantity = useMemo(() => {
    const length = Number(fenceLength);
    const gap = Number(separation);
    if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(gap) || gap <= 0) return 0;
    return Math.max(1, Math.ceil((length * 12) / gap));
  }, [fenceLength, separation]);

  const quantity = Number(manualQuantity) > 0 ? Math.floor(Number(manualQuantity)) : calculatedQuantity;
  const referenceChoices = useMemo<OrnamentReference[]>(() => [
    ...shopProducts.map((product) => ({
      key: `shop-${product.id}`,
      source: "shop" as const,
      name: product.name,
      imageUrl: product.imageUrls?.[0],
      units: "in",
       dimensionsSummary: formatProductDimensions(product, isEs),
      material: product.material,
      finish: product.finish,
      style: product.style,
      productId: product.id,
    })),
    ...technicalSheets.map((sheet) => ({
      key: `admin-${sheet.id}`,
      source: "admin" as const,
      name: sheet.name,
      imageUrl: sheet.imageUrls?.[0],
      units: sheet.units,
       dimensionsSummary: formatSheetDimensions(sheet, isEs),
      material: sheet.materials?.[0],
      finish: sheet.finishes?.[0],
      style: sheet.pieceType,
      sheetId: sheet.id,
    })),
  ], [shopProducts, technicalSheets, isEs]);
  const selectedReference = referenceChoices.find((choice) => choice.key === referenceKey) ?? referenceChoices[0];
  const referenceLabel = selectedReference?.name ?? tx("bulk_ornament.reference_default", "Ornament reference", "Referencia de ornamento");
  const referenceDisplayLabel = selectedReference
    ? localizeCatalogText(selectedReference.name, isEs)
    : referenceLabel;
  const referenceImage = selectedReference?.imageUrl || REFERENCE_IMAGE;
  const referenceDimensions = selectedReference?.dimensionsSummary ?? tx("bulk_ornament.dimensions_pending", "Measurements will be confirmed with the studio.", "Las medidas se confirmarán con el taller.");
  const referencesLoading = shopProductsLoading || technicalSheetsLoading;

  useEffect(() => {
    if (!referenceKey && referenceChoices.length > 0) {
      setReferenceKey(referenceChoices[0].key);
    }
  }, [referenceChoices, referenceKey]);

  useEffect(() => {
    if (!selectedReference) return;
    if (selectedReference.material) setMaterial(selectedReference.material);
    if (selectedReference.finish) setFinish(selectedReference.finish);
  }, [selectedReference?.key]);

  const materialOptions = Array.from(new Set([
    "mild steel",
    "aluminum",
    "stainless steel",
    selectedReference?.material,
  ].filter(Boolean) as string[]));
  const finishOptions = Array.from(new Set([
    "powder-coated black",
    "bronze patina",
    "raw metal",
    "custom finish",
    selectedReference?.finish,
  ].filter(Boolean) as string[]));

  const contactReady =
    customerName.trim().length >= 2 &&
    customerPhone.trim().length >= 7 &&
    city.trim().length > 0 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim());

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    for (const file of Array.from(files).slice(0, 5 - uploadedPhotos.length)) {
      const response = await uploadFile(file);
      if (response) {
        setUploadedPhotos((current) => [
          ...current,
          { name: file.name, url: response.objectPath, previewUrl: URL.createObjectURL(file) },
        ]);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    setSubmitError("");
    if (!contactReady || quantity < 1) return;
    if (!isQuoteAppointmentSelectionReady(appointmentSelection)) {
      setSubmitError(tx("bulk_ornament.appointment_required", "Choose an available time or remove the proposal to submit without a preferred time.", "Elige un horario disponible o quita la propuesta para enviar sin horario."));
      return;
    }

    trackEvent("quote_step_completed", {
      step: 1,
      project_type: "bulk-ornament",
      quantity,
    });

    const measuredNotes = [
      `Bulk ornament reference: ${referenceLabel}`,
      `Reference source: ${selectedReference?.source === "shop" ? "Shop product" : "Admin technical sheet"}`,
      `Reference measurements: ${referenceDimensions}`,
      `Reference material: ${selectedReference?.material || material}`,
      `Reference finish: ${selectedReference?.finish || finish}`,
      `Quantity requested: ${quantity}`,
      fenceLength ? `Fence length: ${fenceLength} ft` : "Fence length: not provided",
      separation ? `Ornament separation: ${separation} in` : "Ornament separation: not provided",
      `Use: ${useCase || "Not specified"}`,
      notes.trim(),
    ].filter(Boolean).join("\n\n");

    createQuote.mutate(
      {
        data: {
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          city: city.trim(),
          zipCode: zipCode.trim() || undefined,
          projectType: "Bulk architectural iron ornaments",
          style: referenceLabel,
          material: selectedReference?.material || material,
          finish: selectedReference?.finish || finish,
          sections: quantity,
          contactPreference,
          automatedVoiceCallConsent,
          transactionalSmsConsent,
          pageSource: "ornament-bulk-order",
          ...quoteAppointmentPayload(appointmentSelection),
          imageUrls: uploadedPhotos.map((photo) => photo.url),
          notes: measuredNotes,
        },
      },
      {
        onSuccess: (response) => {
          if (!wasQuoteSubmissionFiltered(response)) {
            trackEvent("quote_submitted", {
              photos: uploadedPhotos.length,
              project_type: "bulk-ornament",
              quantity,
              page_source: "ornament-bulk-order",
            }, { email: customerEmail, phone: customerPhone, transactionId: "id" in response ? response.id : undefined });
          }
          setSubmitted(true);
        },
        onError: () =>
          setSubmitError(tx(
            "bulk_ornament.submit_error",
            "We could not send your request. Please try again, or call our studio directly.",
            "No pudimos enviar tu solicitud. Inténtalo de nuevo o llama directamente a nuestro estudio.",
          )),
      },
    );
  };

  if (submitted) {
    return (
      <main className="min-h-[100dvh] bg-[#eee9df] px-5 pb-20 pt-28 text-[#242220] sm:px-8">
        <div className="mx-auto max-w-3xl border border-[#d6ccbc] bg-[#f8f5ef] p-7 shadow-[8px_8px_0_#d8cfc1] sm:p-12">
          <div className="flex h-14 w-14 items-center justify-center bg-[#2c5146] text-[#f8f5ef]">
            <Check className="h-7 w-7" />
          </div>
          <p className="mt-10 text-[10px] font-bold uppercase tracking-[0.24em] text-[#9c7155]">
            {tx("bulk_ornament.success_eyebrow", "Request received", "Solicitud recibida")}
          </p>
          <h1 className="mt-4 max-w-xl font-display text-5xl font-bold leading-[0.92] tracking-[-0.06em] sm:text-7xl">
            {tx("bulk_ornament.success_title", "We will shape the next detail.", "Daremos forma al siguiente detalle.")}
          </h1>
          <p className="mt-7 max-w-xl text-sm leading-7 text-[#70695f]">
            {tx(
              "bulk_ornament.success_body",
              "Your ornament brief is with our studio. A fabricator will review the quantity, spacing and finish; the site-visit next step is shown below.",
              "Tu solicitud ya está con nuestro estudio. Un fabricador revisará la cantidad, separación y acabado; el siguiente paso para la visita aparece abajo.",
            )}
          </p>
          <QuoteSubmissionSummary
            className="mt-7"
            appointmentSelection={appointmentSelection}
            items={[
              { label: tx("bulk_ornament.summary_quantity", "Quantity", "Cantidad"), value: quantity },
              { label: tx("bulk_ornament.summary_reference", "Reference", "Referencia"), value: referenceDisplayLabel },
              {
                label: tx("bulk_ornament.reference_source", "Reference source", "Origen de la referencia"),
                value: selectedReference?.source === "shop"
                  ? tx("bulk_ornament.shop_source", "Shop product", "Producto de tienda")
                  : tx("bulk_ornament.admin_source", "Admin reference", "Referencia del panel"),
              },
              { label: tx("bulk_ornament.dimensions", "Reference dimensions", "Medidas de referencia"), value: referenceDimensions },
              { label: tx("bulk_ornament.material", "Material", "Material"), value: localizeCatalogText(selectedReference?.material || material, isEs) },
              { label: tx("bulk_ornament.finish", "Finish", "Acabado"), value: localizeCatalogText(selectedReference?.finish || finish, isEs) },
              { label: tx("bulk_ornament.fence_length", "Fence length", "Largo de la cerca"), value: fenceLength ? `${fenceLength} ft` : undefined },
              { label: tx("bulk_ornament.separation", "Ornament spacing", "Separación entre ornamentos"), value: separation ? `${separation} in` : undefined },
              { label: tx("bulk_ornament.use_case", "Use", "Uso"), value: useCase ? localizeCatalogText(useCase, isEs) : undefined },
              { label: isEs ? "Ciudad / ZIP" : "City / ZIP", value: [city, zipCode].filter(Boolean).join(", ") },
              { label: isEs ? "Nombre" : "Name", value: customerName },
              { label: isEs ? "Correo electrónico" : "Email", value: customerEmail },
              { label: isEs ? "Teléfono" : "Phone", value: customerPhone },
              {
                label: tx("bulk_ornament.summary_contact", "Preferred contact", "Contacto preferido"),
                value: contactPreference === "call" ? tx("product.contact_call", "Phone call", "Llamada telefónica") : tx("product.contact_email", "Email", "Correo electrónico"),
              },
              { label: isEs ? "Notas" : "Notes", value: notes.trim() },
            ]}
            images={[
              ...(selectedReference?.imageUrl
                ? [{ src: selectedReference.imageUrl, alt: `${isEs ? "Referencia" : "Reference"}: ${referenceDisplayLabel}` }]
                : []),
              ...uploadedPhotos.filter((photo) => photo.previewUrl).map((photo) => ({ src: photo.previewUrl!, alt: photo.name })),
            ]}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] overflow-hidden bg-[#eee9df] text-[#242220]">
      <div className="border-b border-[#d7cdbd] bg-[#f6f2eb] px-5 py-3 sm:px-8">
        <div className="mx-auto flex max-w-[1420px] items-center justify-between gap-4 text-[10px] font-bold uppercase tracking-[0.18em]">
          <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#2c5146]" /> Iron Transformation</span>
          <span className="hidden text-[#81786c] sm:block">{tx("bulk_ornament.bar_note", "A quote, not a checkout.", "Una cotización, no un checkout.")}</span>
          <span className="text-[#9c7155]">{isEs ? "EN / ES" : "EN / ES"}</span>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1420px] grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="border-b border-[#d7cdbd] bg-[#e7e0d4] px-6 py-9 sm:px-9 lg:min-h-[calc(100dvh-42px)] lg:border-b-0 lg:border-r lg:px-10 lg:py-14">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#9c7155]">
            {tx("bulk_ornament.eyebrow", "Architectural ornament", "Ornamento arquitectónico")}
          </p>
          <h1 className="mt-5 max-w-[240px] font-display text-5xl font-bold leading-[0.9] tracking-[-0.07em] sm:text-6xl">
            {tx("bulk_ornament.title", "Repeat the detail.", "Repite el detalle.")}
          </h1>
          <p className="mt-6 max-w-[220px] text-sm leading-6 text-[#756d62]">
            {tx(
              "bulk_ornament.intro",
              "Tell us how many pieces your fence, balcony or gate needs. We will turn the reference into a fabrication conversation.",
              "Indícanos cuántas piezas necesita tu cerca, balcón o portón. Convertiremos la referencia en una conversación de fabricación.",
            )}
          </p>
          <div className="mt-10 hidden border-t border-[#d0c5b5] pt-6 lg:block">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2c5146]" />
              <p className="text-xs leading-5 text-[#756d62]">
                {tx("bulk_ornament.quality_note", "Every request is reviewed by our fabrication team. No payment is taken here.", "Cada solicitud es revisada por nuestro equipo de fabricación. Aquí no se realiza ningún pago.")}
              </p>
            </div>
          </div>
          <div className="mt-8 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#242220] text-[#eee9df]">IT</span>
            Clearwater · Florida
          </div>
        </aside>

        <form onSubmit={handleSubmit} noValidate className="min-w-0 px-5 py-9 sm:px-9 sm:py-12 lg:px-16 lg:py-16">
          <div className="mx-auto max-w-4xl">
            <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_245px]">
              <section>
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9c7155]">
                  <ImagePlus className="h-4 w-4" /> 01 / {tx("bulk_ornament.reference_label", "Reference design", "Diseño de referencia")}
                </div>
                <h2 className="mt-4 font-display text-4xl font-bold leading-[0.94] tracking-[-0.06em] sm:text-5xl">
                  {tx("bulk_ornament.reference_title", "Start with a silhouette.", "Comienza con una silueta.")}
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-6 text-[#756d62]">
                  {tx("bulk_ornament.reference_body", "Use this piece as the visual starting point. The final drawing is confirmed with your quote.", "Usa esta pieza como punto de partida visual. El dibujo final se confirma con tu cotización.")}
                </p>

                <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {referencesLoading ? (
                    Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-28 animate-pulse border border-[#d3c9ba] bg-[#e7e0d4]" />)
                  ) : referenceChoices.length > 0 ? (
                    referenceChoices.map((choice, index) => (
                      <button
                        key={choice.key}
                        type="button"
                        onClick={() => setReferenceKey(choice.key)}
                        className={`flex min-h-28 items-center gap-3 border p-3 text-left transition-transform hover:-translate-y-0.5 ${selectedReference?.key === choice.key ? "border-[#9c7155] bg-[#f8f5ef] shadow-[4px_4px_0_#d6c6b3]" : "border-[#d3c9ba] bg-[#e7e0d4]"}`}
                      >
                        <span className="h-20 w-16 shrink-0 overflow-hidden border border-[#d3c9ba] bg-[#f8f5ef]">
                          <img src={choice.imageUrl || REFERENCE_IMAGE} alt="" className="h-full w-full object-cover" loading="lazy" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[9px] font-bold uppercase tracking-[0.13em] text-[#9c7155]">{choice.source === "shop" ? tx("bulk_ornament.shop_source", "Shop product", "Producto de tienda") : tx("bulk_ornament.admin_source", "Admin reference", "Referencia del panel")}</span>
                          <span className="mt-2 block font-display text-base font-bold leading-tight">{localizeCatalogText(choice.name, isEs)}</span>
                          <span className="mt-2 block truncate text-[10px] leading-4 text-[#81786c]">{choice.dimensionsSummary}</span>
                        </span>
                        <span className="sr-only">{index + 1}</span>
                      </button>
                    ))
                  ) : (
                    <div className="border border-[#d3c9ba] bg-[#f8f5ef] p-4 text-sm text-[#756d62]">
                      {tx("bulk_ornament.no_references", "References will be available shortly.", "Las referencias estarán disponibles pronto.")}
                    </div>
                  )}
                </div>
              </section>

              <figure className="order-first self-start border border-[#d3c9ba] bg-[#f8f5ef] p-2 lg:order-none">
                <img src={referenceImage} alt={referenceDisplayLabel} className="h-[280px] w-full object-cover object-center sm:h-[350px] lg:h-[330px]" />
                <figcaption className="px-2 pb-2 pt-3 text-[10px] font-bold uppercase leading-4 tracking-[0.13em] text-[#81786c]">
                  {referenceDisplayLabel} · {selectedReference?.source === "shop" ? tx("bulk_ornament.shop_source", "Shop product", "Producto de tienda") : tx("bulk_ornament.admin_source", "Admin reference", "Referencia del panel")}
                </figcaption>
              </figure>
            </div>

            <section className="mt-14 border-t border-[#d7cdbd] pt-10">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9c7155]"><Ruler className="h-4 w-4" /> 02 / {tx("bulk_ornament.quantity_label", "Quantity calculator", "Calculadora de cantidad")}</div>
              <h2 className="mt-4 font-display text-4xl font-bold leading-[0.94] tracking-[-0.06em] sm:text-5xl">{tx("bulk_ornament.quantity_title", "Let the fence set the rhythm.", "Deja que la cerca marque el ritmo.")}</h2>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-[#756d62]">{tx("bulk_ornament.quantity_body", "Add the overall run and the space between ornaments. We will suggest a starting quantity; adjust it when your drawing calls for another cadence.", "Añade el largo total y el espacio entre ornamentos. Sugeriremos una cantidad inicial; ajústala cuando tu dibujo requiera otro ritmo.")}</p>

              <div className="mt-8 grid gap-5 md:grid-cols-[1fr_1fr_1.15fr]">
                <label className="block"><span className="field-label">{tx("bulk_ornament.fence_length", "Fence length (ft)", "Largo de cerca (pies)")}</span><Input type="number" min="0" step="0.1" value={fenceLength} onChange={(e) => setFenceLength(e.target.value)} placeholder="e.g. 48" className="editorial-input" /></label>
                <label className="block"><span className="field-label">{tx("bulk_ornament.separation", "Separation (in)", "Separación (pulg.)")}</span><Input type="number" min="1" step="0.5" value={separation} onChange={(e) => setSeparation(e.target.value)} placeholder="24" className="editorial-input" /></label>
                <div className="border border-[#c9b6a1] bg-[#f5ede3] p-4">
                  <div className="flex items-center justify-between gap-3"><span className="field-label mb-0">{tx("bulk_ornament.suggested", "Suggested quantity", "Cantidad sugerida")}</span><span className="font-mono text-2xl font-bold text-[#9c7155]">{calculatedQuantity || "—"}</span></div>
                  <div className="mt-3 flex items-center gap-2 text-[11px] text-[#756d62]"><span>{tx("bulk_ornament.manual", "Manual adjustment", "Ajuste manual")}</span><Input type="number" min="1" value={manualQuantity} onChange={(e) => setManualQuantity(e.target.value)} placeholder={calculatedQuantity ? String(calculatedQuantity) : "—"} className="h-8 w-20 rounded-none border-[#c9b6a1] bg-[#f8f5ef] text-center font-mono" /></div>
                </div>
              </div>
              <div className="mt-7 border border-[#d3c9ba] bg-[#f8f5ef] p-5">
                <span className="field-label">{tx("bulk_ornament.reference_measurements", "Reference measurements", "Medidas de la referencia")}</span>
                <p className="text-sm font-semibold leading-6 text-[#242220]">{referenceDimensions}</p>
                <p className="mt-2 text-xs leading-5 text-[#81786c]">
                  {tx("bulk_ornament.measurements_note", "These measurements come from the selected product or technical sheet. You do not need to enter them again.", "Estas medidas vienen del producto o de la ficha técnica seleccionada. No tienes que introducirlas otra vez.")}
                </p>
              </div>
              {quantity > 0 && <p className="mt-5 text-xs font-semibold text-[#2c5146]">{tx("bulk_ornament.quantity_result", "Your request will be prepared for", "Tu solicitud se preparará para")} <strong>{quantity}</strong> {tx("bulk_ornament.pieces", "pieces.", "piezas.")}</p>}
            </section>

            <section className="mt-14 border-t border-[#d7cdbd] pt-10">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9c7155]">03 / {tx("bulk_ornament.specs_label", "Specification", "Especificación")}</div>
              <div className="mt-7 grid gap-5 md:grid-cols-2">
                <label className="block"><span className="field-label">{tx("bulk_ornament.material", "Material", "Material")}</span><select value={material} onChange={(e) => setMaterial(e.target.value)} className="editorial-input w-full">{materialOptions.map((option) => <option key={option} value={option}>{localizeCatalogText(option, isEs)}</option>)}</select></label>
                <label className="block"><span className="field-label">{tx("bulk_ornament.finish", "Finish", "Acabado")}</span><select value={finish} onChange={(e) => setFinish(e.target.value)} className="editorial-input w-full">{finishOptions.map((option) => <option key={option} value={option}>{localizeCatalogText(option, isEs)}</option>)}</select></label>
              </div>
              <label className="mt-5 block"><span className="field-label">{tx("bulk_ornament.use", "Where will the ornament be used?", "¿Dónde se usará el ornamento?")}</span><select value={useCase} onChange={(e) => setUseCase(e.target.value)} className="editorial-input w-full"><option value="">{tx("bulk_ornament.select_one", "Select one", "Selecciona una opción")}</option><option value="fence">{tx("bulk_ornament.use_fence", "Fence / perimeter", "Cerca / perímetro")}</option><option value="gate">{tx("bulk_ornament.use_gate", "Gate / entry", "Portón / entrada")}</option><option value="balcony">{tx("bulk_ornament.use_balcony", "Balcony / railing", "Balcón / baranda")}</option><option value="interior">{tx("bulk_ornament.use_interior", "Interior architectural detail", "Detalle arquitectónico interior")}</option><option value="other">{tx("bulk_ornament.use_other", "Other", "Otro")}</option></select></label>
              <label className="mt-5 block"><span className="field-label">{tx("bulk_ornament.notes", "Notes for the fabricator", "Notas para el fabricador")}</span><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={tx("bulk_ornament.notes_placeholder", "Tell us about the installation, matching details or timeline.", "Cuéntanos sobre la instalación, detalles a igualar o tiempos.")} className="min-h-[105px] rounded-none border-[#d3c9ba] bg-[#f8f5ef]" /></label>

              <div className="mt-7 border border-dashed border-[#c9b6a1] bg-[#f5ede3] p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div><span className="field-label mb-1">{tx("bulk_ornament.photos", "Photos (optional)", "Fotos (opcional)")}</span><p className="text-xs text-[#81786c]">{tx("bulk_ornament.photos_note", "Up to five installation or reference photos.", "Hasta cinco fotos de instalación o referencia.")}</p></div>
                  <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading || uploadedPhotos.length >= 5} className="inline-flex h-10 items-center justify-center border border-[#bca993] px-4 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors hover:border-[#9c7155] disabled:opacity-50"><Upload className="mr-2 h-3.5 w-3.5" /> {isUploading ? tx("bulk_ornament.uploading", "Uploading", "Subiendo") : tx("bulk_ornament.add_photos", "Add photos", "Añadir fotos")}</button>
                </div>
                {uploadedPhotos.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{uploadedPhotos.map((photo) => <span key={photo.url} className="flex items-center gap-2 border border-[#d3c9ba] bg-[#f8f5ef] px-2 py-1 text-[11px]"><Check className="h-3 w-3 text-[#2c5146]" /> {photo.name}<button type="button" onClick={() => { if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl); setUploadedPhotos((current) => current.filter((item) => item.url !== photo.url)); }} aria-label={tx("bulk_ornament.remove_photo", "Remove photo", "Eliminar foto")}><X className="h-3 w-3 text-[#81786c]" /></button></span>)}</div>}
              </div>
            </section>

            <section className="mt-14 border-t border-[#d7cdbd] pt-10">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9c7155]">04 / {tx("bulk_ornament.contact_label", "Contact", "Contacto")}</div>
              <h2 className="mt-4 font-display text-4xl font-bold leading-[0.94] tracking-[-0.06em] sm:text-5xl">{tx("bulk_ornament.contact_title", "Bring it into the real world.", "Llévalo al mundo real.")}</h2>
              <div className="mt-7 grid gap-5 sm:grid-cols-2">
                <label className="block"><span className="field-label">{tx("bulk_ornament.name", "Name", "Nombre")} *</span><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={`editorial-input ${touched && customerName.trim().length < 2 ? "border-red-700" : ""}`} /></label>
                <label className="block"><span className="field-label">{tx("bulk_ornament.phone", "Phone", "Teléfono")} *</span><Input type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className={`editorial-input ${touched && customerPhone.trim().length < 7 ? "border-red-700" : ""}`} placeholder="(813) 000-0000" /></label>
                <label className="block"><span className="field-label">{tx("bulk_ornament.email", "Email", "Correo electrónico")} *</span><Input required type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className={`editorial-input ${touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim()) ? "border-red-700" : ""}`} /></label>
                <label className="block"><span className="field-label">{tx("bulk_ornament.city", "City", "Ciudad")} *</span><Input value={city} onChange={(e) => setCity(e.target.value)} className={`editorial-input ${touched && !city.trim() ? "border-red-700" : ""}`} /></label>
                <label className="block"><span className="field-label">{tx("bulk_ornament.zip", "ZIP code", "Código postal")}</span><Input value={zipCode} onChange={(e) => setZipCode(e.target.value)} className="editorial-input" /></label>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3"><span className="field-label mb-0 mr-2">{tx("bulk_ornament.preferred", "Preferred reply", "Respuesta preferida")}</span><button type="button" onClick={() => setContactPreference("call")} className={`border px-4 py-2 text-[10px] font-bold uppercase tracking-[0.12em] ${contactPreference === "call" ? "border-[#2c5146] bg-[#e1ebe4] text-[#2c5146]" : "border-[#d3c9ba]"}`}>{tx("bulk_ornament.phone_reply", "Phone call", "Llamada")}</button><button type="button" onClick={() => setContactPreference("email")} className={`border px-4 py-2 text-[10px] font-bold uppercase tracking-[0.12em] ${contactPreference === "email" ? "border-[#2c5146] bg-[#e1ebe4] text-[#2c5146]" : "border-[#d3c9ba]"}`}>{tx("bulk_ornament.email_reply", "Email", "Correo")}</button></div>
               <QuoteAppointmentChoice
                 compact
                 selection={appointmentSelection}
                 onChange={setAppointmentSelection}
               />
               <PublicConsentFields
                 idPrefix="bulk-ornament"
                  showOptionalNotice={false}
                  showTransactionalSmsConsent={false}
                 automatedVoiceCallConsent={automatedVoiceCallConsent}
                 transactionalSmsConsent={transactionalSmsConsent}
                 onAutomatedVoiceCallConsentChange={setAutomatedVoiceCallConsent}
                 onTransactionalSmsConsentChange={setTransactionalSmsConsent}
               />
               {touched && !contactReady && <p className="mt-4 text-xs font-semibold text-red-800">{tx("bulk_ornament.required", "Please complete the required contact fields before sending.", "Completa los campos de contacto obligatorios antes de enviar.")}</p>}
              {submitError && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{submitError}</p>}
              <div className="mt-9 flex flex-col items-start justify-between gap-5 border-t border-[#d7cdbd] pt-7 sm:flex-row sm:items-center">
                <p className="max-w-sm text-xs leading-5 text-[#81786c]">{tx("bulk_ornament.privacy", "Your details are used only to prepare this quote and follow up with you.", "Tus datos se usan únicamente para preparar esta cotización y contactarte.")}</p>
                 <button type="submit" disabled={createQuote.isPending || isUploading || !isQuoteAppointmentSelectionReady(appointmentSelection)} className="inline-flex h-14 w-full items-center justify-center bg-[#242220] px-7 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f8f5ef] transition-colors hover:bg-[#2c5146] disabled:cursor-wait disabled:opacity-60 sm:w-auto">{createQuote.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {tx("bulk_ornament.sending", "Sending request", "Enviando solicitud")}</> : <>{tx("bulk_ornament.submit", "Request a quote", "Solicitar cotización")} <ArrowRight className="ml-3 h-4 w-4" /></>}</button>
              </div>
            </section>
          </div>
        </form>
      </div>
      <style>{`
        .field-label { display: block; margin-bottom: .55rem; color: #81786c; font-size: 10px; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; }
        .editorial-input { height: 3rem; border-radius: 0; border-color: #d3c9ba; background: #f8f5ef; color: #242220; }
        .editorial-input:focus { border-color: #9c7155; box-shadow: none; outline: none; }
      `}</style>
    </main>
  );
}