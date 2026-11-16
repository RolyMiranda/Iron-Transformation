import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  useGetSiteContentPageAdmin,
  useListPortfolio,
  useListSiteContentPages,
  useSaveSiteContentPage,
  type SiteContentPageContent,
  type SitePageProjectInput,
} from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { PublishedPageImages } from "@/components/admin/PublishedPageImages";
import { useToast } from "@/hooks/use-toast";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { FALLBACK_GALLERY } from "@/lib/homePageImages";
import { CITY_FALLBACK_IMAGES, CITY_SERVICE_IMAGE_FALLBACKS } from "@/lib/cityPageImages";

type Localized = { en: string; es: string };
type PageType = "home" | "service" | "city";
type ContentRecord = Record<string, unknown>;
type Assignment = SitePageProjectInput & { projectId: number };

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const EMPTY_LOCALIZED: Localized = { en: "", es: "" };
const SERVICE_SLUGS = new Set(["gates", "railings", "stairs", "iron-doors", "fencing"]);

function asLocalized(value: unknown): Localized {
  if (!value || typeof value !== "object") return { ...EMPTY_LOCALIZED };
  const record = value as Record<string, unknown>;
  return {
    en: typeof record.en === "string" ? record.en : "",
    es: typeof record.es === "string" ? record.es : "",
  };
}

function contentValue(content: ContentRecord, key: string): Localized {
  return asLocalized(content[key]);
}

function contentValueOr(
  content: ContentRecord,
  key: string,
  fallback: Localized,
): Localized {
  const value = contentValue(content, key);
  return {
    en: value.en.trim() ? value.en : fallback.en,
    es: value.es.trim() ? value.es : fallback.es,
  };
}

function updateContent(content: ContentRecord, key: string, value: Localized): ContentRecord {
  return { ...content, [key]: value };
}

function pagePath(type: PageType, slug: string) {
  return type === "home" ? "/" : type === "service" ? `/${slug}` : `/services/${slug}`;
}

function LocalizedField({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: Localized;
  onChange: (value: Localized) => void;
  multiline?: boolean;
}) {
  const Field = multiline ? "textarea" : "input";
  return (
    <div className="space-y-2">
      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="grid gap-2 md:grid-cols-2">
        <Field
          value={value.en}
          onChange={(event) => onChange({ ...value, en: event.target.value })}
          placeholder="English"
          rows={multiline ? 4 : undefined}
          className="min-h-10 w-full rounded-none border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          aria-label={`${label} English`}
        />
        <Field
          value={value.es}
          onChange={(event) => onChange({ ...value, es: event.target.value })}
          placeholder="Español"
          rows={multiline ? 4 : undefined}
          className="min-h-10 w-full rounded-none border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          aria-label={`${label} Español`}
        />
      </div>
    </div>
  );
}

function ImageField({
  label,
  value,
  onChange,
  id,
  publishedUrl,
  publishedMessage,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  id?: string;
  publishedUrl?: string;
  publishedMessage?: string;
}) {
  const previewUrl = value || publishedUrl || "";
  return (
    <div id={id} data-testid={id} className="space-y-2">
      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="flex flex-wrap items-center gap-3">
        {previewUrl ? (
          <div className="relative h-24 w-32 overflow-hidden border border-border bg-secondary">
            <img src={previewUrl} alt="" className="h-full w-full object-cover" />
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="absolute right-1 top-1 bg-background/90 px-1.5 py-1 text-xs hover:bg-destructive hover:text-white"
                aria-label="Quitar imagen"
              >
                ×
              </button>
            )}
            {publishedMessage && (
              <span className="absolute bottom-0 left-0 right-0 bg-background/90 px-1 py-1 text-[9px] font-semibold leading-3 text-foreground">
                {value ? "Override del formulario" : publishedMessage}
              </span>
            )}
          </div>
        ) : (
          <div className="flex h-24 w-32 items-center justify-center border border-dashed border-border bg-secondary/40 text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
          </div>
        )}
        <div className="flex min-w-[260px] flex-1 items-center gap-2">
          <Input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={publishedUrl ? "Vacío = conservar imagen actual" : "/api/storage/... o https://..."}
            className="h-10 rounded-none"
            aria-label={label}
          />
          <ImageUploadButton onUploaded={onChange} />
        </div>
      </div>
    </div>
  );
}

function ListTextEditor({
  label,
  items,
  onChange,
}: {
  label: string;
  items: Array<{ title: Localized; description: Localized }>;
  onChange: (items: Array<{ title: Localized; description: Localized }>) => void;
}) {
  const update = (index: number, key: "title" | "description", value: Localized) => {
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-none text-[10px] uppercase tracking-wider"
          onClick={() => onChange([...items, { title: { ...EMPTY_LOCALIZED }, description: { ...EMPTY_LOCALIZED } }])}
        >
          Agregar
        </Button>
      </div>
      {items.map((item, index) => (
        <div key={index} className="space-y-3 border border-border p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
              className="text-muted-foreground hover:text-destructive"
              aria-label={`Eliminar elemento ${index + 1}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <LocalizedField label="Título" value={item.title} onChange={(value) => update(index, "title", value)} />
          <LocalizedField label="Descripción" value={item.description} onChange={(value) => update(index, "description", value)} multiline />
        </div>
      ))}
    </div>
  );
}

function readList(content: ContentRecord, key: string) {
  const value = content[key];
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return { title: asLocalized(record.title), description: asLocalized(record.description) };
  });
}

const DESIGN_IMAGE_FIELDS = [
  ["modernMinimalist", "01 · Geometría / minimalismo moderno"],
  ["mediterranean", "02 · Forja curva / mediterránea"],
  ["industrial", "03 · Estructura industrial"],
  ["staircase", "04 · Referencia de escalera"],
  ["gateFence", "05 · Referencia de portón y cerca"],
] as const;

function DesignReferenceFields({
  content,
  setContent,
}: {
  content: ContentRecord;
  setContent: (content: ContentRecord) => void;
}) {
  return (
    <div className="space-y-5 border-t border-border pt-6">
      <div>
        <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Biblioteca visual de diseño</h3>
        <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
          Reemplaza estas referencias con imágenes de App Storage. La etiqueta pública distingue conceptos y referencias de los trabajos terminados.
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {DESIGN_IMAGE_FIELDS.map(([key, label]) => (
          <ImageField
            key={key}
            label={label}
            value={typeof content[`design:${key}`] === "string" ? content[`design:${key}`] as string : ""}
            onChange={(value) => setContent({ ...content, [`design:${key}`]: value })}
          />
        ))}
      </div>
    </div>
  );
}

function ContentFields({
  pageType,
  serviceSlug,
  content,
  setContent,
}: {
  pageType: PageType;
  serviceSlug?: string;
  content: ContentRecord;
  setContent: (content: ContentRecord) => void;
}) {
  const setLocalized = (key: string, value: Localized) => setContent(updateContent(content, key, value));
  const setString = (key: string, value: string) => setContent({ ...content, [key]: value });

  if (pageType === "home") {
    return (
      <div className="space-y-7">
        <div className="border-b border-border pb-3">
          <h2 className="font-display text-xl font-bold uppercase">Home editorial</h2>
          <p className="mt-1 text-sm text-muted-foreground">Edita los textos principales sin cambiar la composición visual del estudio.</p>
        </div>
        <LocalizedField label="Eyebrow del hero" value={contentValue(content, "heroEyebrow")} onChange={(value) => setLocalized("heroEyebrow", value)} />
        <LocalizedField label="Título principal — línea 1" value={contentValue(content, "heroTitle1")} onChange={(value) => setLocalized("heroTitle1", value)} />
        <LocalizedField label="Título principal — acento" value={contentValue(content, "heroTitleAccent")} onChange={(value) => setLocalized("heroTitleAccent", value)} />
        <LocalizedField label="Título principal — línea 2" value={contentValue(content, "heroTitle2")} onChange={(value) => setLocalized("heroTitle2", value)} />
        <LocalizedField label="Introducción del hero" value={contentValue(content, "heroSub")} onChange={(value) => setLocalized("heroSub", value)} multiline />
        <ImageField id="image-home-hero" label="Imagen alternativa del hero" value={typeof content.heroImageUrl === "string" ? content.heroImageUrl : ""} onChange={(value) => setString("heroImageUrl", value)} />
        <LocalizedField label="Alt de la imagen del hero" value={contentValue(content, "heroImageAlt")} onChange={(value) => setLocalized("heroImageAlt", value)} />
        <details open className="space-y-5 border border-primary/30 bg-primary/5 p-4 sm:p-5" data-testid="home-editorial-admin-fields">
          <summary className="cursor-pointer text-sm font-bold uppercase tracking-widest text-primary">Contenido de las secciones del Home</summary>
          <p className="text-xs leading-5 text-muted-foreground">Estos textos aparecen en la página principal en inglés o español. Los pines, proyectos, reseñas, mapa e imágenes siguen usando sus datos administrables actuales.</p>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Confianza y ubicación</h3>
            {[1, 2, 3].map((index) => (
              <LocalizedField key={index} label={`Mensaje de confianza ${index}`} value={contentValue(content, `trustItem${index}`)} onChange={(value) => setLocalized(`trustItem${index}`, value)} />
            ))}
            <LocalizedField label="Enlace a zonas de servicio" value={contentValue(content, "areasCta")} onChange={(value) => setLocalized("areasCta", value)} />
            <LocalizedField label="Enlace al portfolio desde el mapa" value={contentValue(content, "mapCta")} onChange={(value) => setLocalized("mapCta", value)} />
            <LocalizedField label="Enlace a todos los trabajos" value={contentValue(content, "completedCta")} onChange={(value) => setLocalized("completedCta", value)} />
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Cotización y tipo de cliente</h3>
            <LocalizedField label="Título del formulario" value={contentValue(content, "quoteTitle")} onChange={(value) => setLocalized("quoteTitle", value)} />
            <LocalizedField label="Texto introductorio" value={contentValue(content, "quoteIntro")} onChange={(value) => setLocalized("quoteIntro", value)} />
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={content.customerTypeEnabled !== false}
                onChange={(event) => setContent({ ...content, customerTypeEnabled: event.target.checked })}
              />
              Mostrar y pedir el tipo de cliente en el formulario de cotización
            </label>
            <LocalizedField label="Etiqueta del grupo" value={contentValueOr(content, "customerTypeLabel", { en: "I am a", es: "Soy" })} onChange={(value) => setLocalized("customerTypeLabel", value)} />
            <div className="grid gap-4 md:grid-cols-2">
              <LocalizedField label="Opción: propietario" value={contentValueOr(content, "homeownerOption", { en: "Homeowner", es: "Propietario" })} onChange={(value) => setLocalized("homeownerOption", value)} />
              <LocalizedField label="Opción: contratista / constructor" value={contentValueOr(content, "contractorOption", { en: "Contractor / builder", es: "Contratista / constructor" })} onChange={(value) => setLocalized("contractorOption", value)} />
              <LocalizedField label="Opción: diseñador / arquitecto" value={contentValueOr(content, "designerOption", { en: "Designer / architect", es: "Diseñador / arquitecto" })} onChange={(value) => setLocalized("designerOption", value)} />
              <LocalizedField label="Opción: empresa / HOA" value={contentValueOr(content, "businessOption", { en: "Business / HOA", es: "Empresa / HOA" })} onChange={(value) => setLocalized("businessOption", value)} />
            </div>
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Para profesionales</h3>
            <LocalizedField label="Etiqueta" value={contentValue(content, "tradeEyebrow")} onChange={(value) => setLocalized("tradeEyebrow", value)} />
            <LocalizedField label="Título" value={contentValue(content, "tradeTitle")} onChange={(value) => setLocalized("tradeTitle", value)} />
            <LocalizedField label="Introducción" value={contentValue(content, "tradeIntro")} onChange={(value) => setLocalized("tradeIntro", value)} multiline />
            {[1, 2, 3].map((index) => (
              <div key={index} className="grid gap-4 border border-border p-3">
                <LocalizedField label={`Tarjeta ${index}: título`} value={contentValue(content, `tradeCard${index}Title`)} onChange={(value) => setLocalized(`tradeCard${index}Title`, value)} />
                <LocalizedField label={`Tarjeta ${index}: texto`} value={contentValue(content, `tradeCard${index}Body`)} onChange={(value) => setLocalized(`tradeCard${index}Body`, value)} multiline />
              </div>
            ))}
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Colección en vivo del showroom</h3>
            <LocalizedField label="Etiqueta" value={contentValue(content, "showroomEyebrow")} onChange={(value) => setLocalized("showroomEyebrow", value)} />
            <LocalizedField label="Título" value={contentValue(content, "showroomTitle")} onChange={(value) => setLocalized("showroomTitle", value)} />
            <LocalizedField label="Texto introductorio" value={contentValue(content, "showroomIntro")} onChange={(value) => setLocalized("showroomIntro", value)} multiline />
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Proceso y cotización</h3>
            <LocalizedField label="Etiqueta del proceso" value={contentValue(content, "processEyebrow")} onChange={(value) => setLocalized("processEyebrow", value)} />
            <LocalizedField label="Título del proceso" value={contentValue(content, "processTitle")} onChange={(value) => setLocalized("processTitle", value)} />
            <LocalizedField label="Introducción del proceso" value={contentValue(content, "processIntro")} onChange={(value) => setLocalized("processIntro", value)} />
            <ImageField id="image-home-process" label="Fotografía del proceso" value={typeof content.processImageUrl === "string" ? content.processImageUrl : ""} onChange={(value) => setString("processImageUrl", value)} />
            <LocalizedField label="Alt de la fotografía del proceso" value={contentValue(content, "processImageAlt")} onChange={(value) => setLocalized("processImageAlt", value)} />
            {[1, 2, 3, 4].map((index) => (
              <div key={index} className="grid gap-4 border border-border p-3">
                <LocalizedField label={`Paso ${index}: título`} value={contentValue(content, `processStep${index}Title`)} onChange={(value) => setLocalized(`processStep${index}Title`, value)} />
                <LocalizedField label={`Paso ${index}: descripción`} value={contentValue(content, `processStep${index}Body`)} onChange={(value) => setLocalized(`processStep${index}Body`, value)} multiline />
              </div>
            ))}
            <LocalizedField label="Etiqueta de factores de cotización" value={contentValue(content, "estimateEyebrow")} onChange={(value) => setLocalized("estimateEyebrow", value)} />
            <LocalizedField label="Título de factores de cotización" value={contentValue(content, "estimateTitle")} onChange={(value) => setLocalized("estimateTitle", value)} />
            <LocalizedField label="Introducción de factores" value={contentValue(content, "estimateIntro")} onChange={(value) => setLocalized("estimateIntro", value)} multiline />
            {[1, 2, 3, 4].map((index) => (
              <LocalizedField key={index} label={`Factor ${index}`} value={contentValue(content, `estimateFactor${index}`)} onChange={(value) => setLocalized(`estimateFactor${index}`, value)} />
            ))}
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Servicios y tarjetas</h3>
            <LocalizedField label="Etiqueta de servicios" value={contentValue(content, "servicesEyebrow")} onChange={(value) => setLocalized("servicesEyebrow", value)} />
            <p className="text-xs leading-5 text-muted-foreground">Los títulos, detalles e imágenes de cada tarjeta se editan en “Tarjetas de servicios” más abajo.</p>
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Mapa, zonas e instalaciones</h3>
            <LocalizedField label="Etiqueta del mapa" value={contentValue(content, "mapEyebrow")} onChange={(value) => setLocalized("mapEyebrow", value)} />
            <LocalizedField label="Título del mapa" value={contentValue(content, "mapTitle")} onChange={(value) => setLocalized("mapTitle", value)} />
            <LocalizedField label="Introducción del mapa" value={contentValue(content, "mapIntro")} onChange={(value) => setLocalized("mapIntro", value)} />
            <LocalizedField label="Enlace del mapa" value={contentValue(content, "mapCta")} onChange={(value) => setLocalized("mapCta", value)} />
            <LocalizedField label="Etiqueta de zonas" value={contentValue(content, "areasEyebrow")} onChange={(value) => setLocalized("areasEyebrow", value)} />
            <LocalizedField label="Título de zonas" value={contentValue(content, "areasTitle")} onChange={(value) => setLocalized("areasTitle", value)} />
            <LocalizedField label="Texto de zonas" value={contentValue(content, "areasIntro")} onChange={(value) => setLocalized("areasIntro", value)} multiline />
            <ImageField id="image-home-areas" label="Fotografía de zonas" value={typeof content.areasImageUrl === "string" ? content.areasImageUrl : ""} onChange={(value) => setString("areasImageUrl", value)} />
            <LocalizedField label="Alt de la fotografía de zonas" value={contentValue(content, "areasImageAlt")} onChange={(value) => setLocalized("areasImageAlt", value)} />
            <LocalizedField label="Etiqueta de instalaciones" value={contentValue(content, "completedEyebrow")} onChange={(value) => setLocalized("completedEyebrow", value)} />
            <LocalizedField label="Título de instalaciones" value={contentValue(content, "completedTitle")} onChange={(value) => setLocalized("completedTitle", value)} />
            <LocalizedField label="Introducción de instalaciones" value={contentValue(content, "completedIntro")} onChange={(value) => setLocalized("completedIntro", value)} />
            <LocalizedField label="Enlace de todas las instalaciones" value={contentValue(content, "completedCta")} onChange={(value) => setLocalized("completedCta", value)} />
          </section>
          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-widest">Reseñas y llamada final</h3>
            <LocalizedField label="Etiqueta de reseñas" value={contentValue(content, "testimonialsEyebrow")} onChange={(value) => setLocalized("testimonialsEyebrow", value)} />
            <LocalizedField label="Título de reseñas" value={contentValue(content, "testimonialsTitle")} onChange={(value) => setLocalized("testimonialsTitle", value)} />
            <LocalizedField label="Título de llamada final" value={contentValue(content, "closingTitle")} onChange={(value) => setLocalized("closingTitle", value)} />
            <LocalizedField label="Texto de llamada final" value={contentValue(content, "closingIntro")} onChange={(value) => setLocalized("closingIntro", value)} multiline />
            <LocalizedField label="Botón de cotización" value={contentValue(content, "closingQuoteCta")} onChange={(value) => setLocalized("closingQuoteCta", value)} />
            <LocalizedField label="Enlace de llamada" value={contentValue(content, "closingPhoneCta")} onChange={(value) => setLocalized("closingPhoneCta", value)} />
          </section>
        </details>
        <DesignReferenceFields content={content} setContent={setContent} />
        <div className="space-y-5 border-t border-border pt-6">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Tarjetas de servicios</div>
          {[
            ["gates", "Portones"],
            ["railings", "Barandas"],
            ["iron-doors", "Puertas"],
            ["fencing", "Cercas"],
            ["stairs", "Escaleras"],
          ].map(([slug, label]) => (
            <div key={slug} className="space-y-4 border border-border p-4">
              <div className="text-sm font-semibold">{label}</div>
              <LocalizedField label="Título" value={contentValue(content, `serviceCard:${slug}:title`)} onChange={(value) => setLocalized(`serviceCard:${slug}:title`, value)} />
              <LocalizedField label="Detalle" value={contentValue(content, `serviceCard:${slug}:detail`)} onChange={(value) => setLocalized(`serviceCard:${slug}:detail`, value)} />
              <ImageField id={`image-home-service-${slug}`} label="Imagen" value={typeof content[`serviceCard:${slug}:imageUrl`] === "string" ? content[`serviceCard:${slug}:imageUrl`] as string : ""} onChange={(value) => setString(`serviceCard:${slug}:imageUrl`, value)} />
              <LocalizedField label="Texto alternativo" value={contentValue(content, `serviceCard:${slug}:alt`)} onChange={(value) => setLocalized(`serviceCard:${slug}:alt`, value)} />
            </div>
          ))}
        </div>
        <section className="space-y-5 border-t border-border pt-6">
          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Imágenes de respaldo de la galería de inicio</h3>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
              Se añaden detrás de las fotos administradas y solo aparecen si entran en el límite público de ocho imágenes. Deja el campo vacío para conservar la foto original.
            </p>
          </div>
          {FALLBACK_GALLERY.map((image, index) => (
            <ImageField
              key={image.id}
              id={`image-home-gallery-fallback-${index}`}
              label={`Imagen de respaldo ${index + 1}`}
              value={typeof content[`homeGalleryFallback:${index}`] === "string" ? content[`homeGalleryFallback:${index}`] as string : ""}
              onChange={(value) => setString(`homeGalleryFallback:${index}`, value)}
              publishedUrl={image.imageUrl}
              publishedMessage="Fallback actual"
            />
          ))}
        </section>
        <div className="border-t border-border pt-6">
          <LocalizedField label="Título de enfoque" value={contentValue(content, "approachTitle")} onChange={(value) => setLocalized("approachTitle", value)} />
          <div className="mt-4">
            <LocalizedField label="Texto de enfoque" value={contentValue(content, "approachBody")} onChange={(value) => setLocalized("approachBody", value)} multiline />
          </div>
        </div>
        <div className="border-t border-border pt-6">
          <LocalizedField label="Etiqueta de servicios" value={contentValue(content, "servicesEyebrow")} onChange={(value) => setLocalized("servicesEyebrow", value)} />
          <LocalizedField label="Título de servicios" value={contentValue(content, "servicesTitle")} onChange={(value) => setLocalized("servicesTitle", value)} />
          <div className="mt-4">
            <LocalizedField label="Subtítulo de servicios" value={contentValue(content, "servicesSub")} onChange={(value) => setLocalized("servicesSub", value)} multiline />
          </div>
        </div>
        <p className="border border-primary/20 bg-primary/5 p-4 text-xs leading-5 text-muted-foreground">
          El hero rotativo y la galería tienen sus administradores especializados en <strong>Diapositivas</strong> y <strong>Galería de inicio</strong>. Las asignaciones de Selected Work se gestionan abajo.
        </p>
      </div>
    );
  }

  if (pageType === "service") {
    const features = readList(content, "serviceFeatures");
    const process = readList(content, "process");
    const faqs = readList(content, "faqs");
    const isGatesPage = serviceSlug === "gates";
    return (
      <div className="space-y-7">
        <div className="border-b border-border pb-3">
          <h2 className="font-display text-xl font-bold uppercase">Landing de servicio</h2>
          <p className="mt-1 text-sm text-muted-foreground">Todos los campos aceptan una versión en inglés y otra en español.</p>
        </div>
        {isGatesPage && (
          <section className="border border-primary/30 bg-primary/5 p-4 sm:p-5" data-testid="gates-hero-admin-status">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Hero especial de Gates</div>
                <h3 className="mt-2 text-lg font-semibold">Fotografía y cotización en una sola composición</h3>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                  La página pública muestra una fotografía real a la derecha y la cotización funcional dentro de la columna izquierda. En escritorio ambas columnas comparten la altura completa del hero; en móvil se apilan sin dejar un espacio vacío entre ellas.
                </p>
              </div>
              <span className="shrink-0 border border-primary/40 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Publicado en /gates</span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="border border-border bg-background p-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Fallback real</div>
                <div className="mt-2 break-all font-mono text-[11px] leading-5">/images/gates-red-steel-driveway.jpg</div>
              </div>
              <div className="border border-border bg-background p-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Formulario</div>
                <div className="mt-2 text-sm font-semibold">Integrado en el hero</div>
              </div>
              <div className="border border-border bg-background p-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Envío</div>
                <div className="mt-2 text-sm font-semibold">Consulta real existente</div>
              </div>
            </div>
          </section>
        )}
        <LocalizedField label="Eyebrow" value={contentValue(content, "eyebrow")} onChange={(value) => setLocalized("eyebrow", value)} />
        <LocalizedField label="Título" value={contentValue(content, "title")} onChange={(value) => setLocalized("title", value)} />
        <LocalizedField label="Acento del título" value={contentValue(content, "titleAccent")} onChange={(value) => setLocalized("titleAccent", value)} />
        <LocalizedField label="Introducción" value={contentValue(content, "intro")} onChange={(value) => setLocalized("intro", value)} multiline />
        <LocalizedField label="Descripción / promesa" value={contentValue(content, "description")} onChange={(value) => setLocalized("description", value)} multiline />
        <ImageField id="image-service-hero" label="Imagen destacada" value={typeof content.heroImageUrl === "string" ? content.heroImageUrl : ""} onChange={(value) => setString("heroImageUrl", value)} />
        {isGatesPage && (
          <section className="space-y-4 border-t border-border pt-6" data-testid="gates-gallery-admin-fields">
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Bloque de trabajos de portones</h3>
              <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
                Reemplaza la imagen principal cuando quieras. El primer proyecto activo asignado abajo abre el portafolio relacionado; puedes cambiarlo reordenando las asignaciones.
              </p>
            </div>
            <ImageField
              id="image-gates-gallery"
              label="Imagen principal de la galería de Gates"
              value={typeof content.gateGalleryImageUrl === "string" ? content.gateGalleryImageUrl : ""}
              onChange={(value) => setString("gateGalleryImageUrl", value)}
            />
            <LocalizedField
              label="Texto alternativo de la imagen"
              value={contentValue(content, "gateGalleryImageAlt")}
              onChange={(value) => setLocalized("gateGalleryImageAlt", value)}
            />
            <label className="block space-y-2">
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Diseño de catálogo para “algo similar”</span>
              <Input
                value={typeof content.gateGalleryCatalogCode === "string" ? content.gateGalleryCatalogCode : "Gate 0012001"}
                onChange={(event) => setString("gateGalleryCatalogCode", event.target.value)}
                placeholder="Gate 0012001"
                className="rounded-none font-mono"
              />
              <span className="block text-xs leading-5 text-muted-foreground">
                Usa el código exacto de un diseño activo del catálogo. El botón abrirá ese diseño y su cotización, no el hero genérico de Gates.
              </span>
            </label>
          </section>
        )}
        <DesignReferenceFields content={content} setContent={setContent} />
        <ListTextEditor label="Beneficios del servicio" items={features} onChange={(items) => setContent({ ...content, serviceFeatures: items })} />
        <ListTextEditor label="Proceso" items={process} onChange={(items) => setContent({ ...content, process: items })} />
        <ListTextEditor label="Preguntas frecuentes" items={faqs} onChange={(items) => setContent({ ...content, faqs: items })} />
        <LocalizedField label="Zonas de servicio (separa con comas)" value={contentValue(content, "serviceAreas")} onChange={(value) => setLocalized("serviceAreas", value)} />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="border-b border-border pb-3">
        <h2 className="font-display text-xl font-bold uppercase">Landing local</h2>
        <p className="mt-1 text-sm text-muted-foreground">La ciudad y el condado se muestran en la variante visual elegida.</p>
      </div>
      <LocalizedField label="Introducción" value={contentValue(content, "intro")} onChange={(value) => setLocalized("intro", value)} multiline />
      <LocalizedField label="Titular editorial" value={contentValue(content, "headline")} onChange={(value) => setLocalized("headline", value)} />
      <LocalizedField label="Acento" value={contentValue(content, "accent")} onChange={(value) => setLocalized("accent", value)} />
      <LocalizedField label="Contexto de la ciudad" value={contentValue(content, "context")} onChange={(value) => setLocalized("context", value)} multiline />
      <LocalizedField label="Condado" value={contentValue(content, "county")} onChange={(value) => setLocalized("county", value)} />
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Variante visual</div>
        <select
          value={typeof content.variant === "string" ? content.variant : "modern"}
          onChange={(event) => setString("variant", event.target.value)}
          className="h-10 w-full rounded-none border border-border bg-background px-3 text-sm"
        >
          {["coastal", "urban", "estate", "heritage", "modern"].map((variant) => <option key={variant} value={variant}>{variant}</option>)}
        </select>
      </div>
      <ImageField id="image-city-hero" label="Imagen destacada de la ciudad" value={typeof content.heroImageUrl === "string" ? content.heroImageUrl : ""} onChange={(value) => setString("heroImageUrl", value)} />
      <LocalizedField label="Alt de la imagen destacada" value={contentValue(content, "heroImageAlt")} onChange={(value) => setLocalized("heroImageAlt", value)} />
      <section className="space-y-5 border-t border-border pt-6">
        <div>
          <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Imágenes de respaldo de la galería</h3>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
            Solo se usan cuando esta página no tiene proyectos seleccionados y no tiene una imagen hero alternativa.
          </p>
        </div>
        {CITY_FALLBACK_IMAGES.map((image, index) => (
          <ImageField
            key={image}
            id={`image-city-gallery-fallback-${index}`}
            label={`Fallback de ciudad ${index + 1}`}
            value={typeof content[`cityGalleryFallback:${index}`] === "string" ? content[`cityGalleryFallback:${index}`] as string : ""}
            onChange={(value) => setString(`cityGalleryFallback:${index}`, value)}
            publishedUrl={image}
            publishedMessage="Fallback actual"
          />
        ))}
      </section>
      <section className="space-y-5 border-t border-border pt-6">
        <div>
          <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Imágenes de tarjetas de servicios</h3>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
            Una imagen guardada aquí tiene prioridad sobre la foto automática del proyecto para esta landing.
          </p>
        </div>
        {CITY_SERVICE_IMAGE_FALLBACKS.map(({ slug, fallback }) => (
          <ImageField
            key={slug}
            id={`image-city-service-card-${slug}`}
            label={`Tarjeta · ${slug}`}
            value={typeof content[`serviceCard:${slug}:imageUrl`] === "string" ? content[`serviceCard:${slug}:imageUrl`] as string : ""}
            onChange={(value) => setString(`serviceCard:${slug}:imageUrl`, value)}
            publishedUrl={fallback}
            publishedMessage="Fallback si falta foto de proyecto"
          />
        ))}
      </section>
    </div>
  );
}

function ProjectsEditor({
  assignments,
  setAssignments,
}: {
  assignments: Assignment[];
  setAssignments: (assignments: Assignment[]) => void;
}) {
  const { data: portfolio = [], isLoading } = useListPortfolio();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedIds = useMemo(() => new Set(assignments.map((assignment) => assignment.projectId)), [assignments]);
  const availableProjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    return portfolio.filter((project) =>
      !selectedIds.has(project.id) &&
      (!term || [project.title, project.city, project.type].join(" ").toLowerCase().includes(term)),
    );
  }, [portfolio, search, selectedIds]);
  const addProject = (projectId: number) => {
    if (selectedIds.has(projectId)) return;
    setAssignments([
      ...assignments,
      {
        projectId,
        sortOrder: assignments.length,
        isFeatured: assignments.length === 0,
        isActive: true,
      },
    ]);
  };
  const removeProject = (projectId: number) => {
    const removed = assignments.find((assignment) => assignment.projectId === projectId);
    const remaining = assignments.filter((assignment) => assignment.projectId !== projectId);
    const replacementFeaturedId = removed?.isFeatured ? remaining[0]?.projectId : undefined;
    setAssignments(
      remaining.map((assignment, index) => ({
        ...assignment,
        sortOrder: index,
        isFeatured: replacementFeaturedId
          ? assignment.projectId === replacementFeaturedId
          : assignment.isFeatured,
      })),
    );
  };
  const move = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= assignments.length) return;
    const ordered = [...assignments];
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
    setAssignments(ordered.map((item, order) => ({ ...item, sortOrder: order })));
  };
  const setFeatured = (projectId: number) => setAssignments(assignments.map((item) => ({ ...item, isFeatured: item.projectId === projectId })));
  const setActive = (projectId: number) => setAssignments(assignments.map((item) => item.projectId === projectId ? { ...item, isActive: !item.isActive } : item));
  return (
    <section className="space-y-5 border-t border-border pt-7">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold uppercase">Proyectos de esta página</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Los proyectos actuales se conservan. Agrega trabajos ya creados desde el selector; quitar uno aquí no lo elimina del portafolio.
          </p>
        </div>
        <Button
          type="button"
          variant={pickerOpen ? "secondary" : "outline"}
          onClick={() => setPickerOpen((open) => !open)}
          className="h-10 shrink-0 rounded-none text-[10px] font-bold uppercase tracking-wider"
          data-testid="button-add-page-project"
        >
          {pickerOpen ? <X className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
          {pickerOpen ? "Cerrar selector" : "Agregar proyecto"}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3 border border-primary/30 bg-primary/5 px-3 py-3 text-xs">
        <span className="font-semibold text-primary">{assignments.length} proyecto{assignments.length === 1 ? "" : "s"} en esta página</span>
        <span className="text-right text-muted-foreground">Los cambios se aplican al guardar la página.</span>
      </div>

      {assignments.length > 0 && (
        <div className="space-y-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Selección actual · orden público</div>
          {assignments.map((assignment, index) => {
            const project = portfolio.find((item) => item.id === assignment.projectId);
            if (!project) {
              return (
                <div key={assignment.projectId} className="flex flex-wrap items-center gap-3 border border-destructive/30 bg-destructive/5 p-3 text-sm">
                  <span className="min-w-0 flex-1">Proyecto #{assignment.projectId} ya no está disponible en el portafolio.</span>
                  <button type="button" onClick={() => removeProject(assignment.projectId)} className="text-[10px] font-bold uppercase tracking-wider text-destructive">Quitar</button>
                </div>
              );
            }
            const image = portfolioCoverImage(project);
            return (
              <div key={assignment.projectId} className="flex flex-col gap-3 border border-border bg-card p-3 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="h-14 w-20 shrink-0 overflow-hidden border border-border bg-secondary">
                    {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="m-auto mt-4 h-5 w-5 text-muted-foreground" />}
                  </div>
                  <div className="min-w-0 sm:hidden">
                    <div className="truncate text-sm font-semibold">{project.title}</div>
                    <div className="mt-1 truncate text-xs text-muted-foreground">{project.city} · {project.type}</div>
                  </div>
                </div>
                <div className="hidden min-w-0 flex-1 sm:block">
                  <div className="truncate text-sm font-semibold">{project.title}</div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">{project.city} · {project.type}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <div className="flex flex-col">
                  <button type="button" disabled={index === 0} onClick={() => move(index, -1)} className="text-muted-foreground disabled:opacity-20" aria-label="Subir proyecto"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" disabled={index === assignments.length - 1} onClick={() => move(index, 1)} className="text-muted-foreground disabled:opacity-20" aria-label="Bajar proyecto"><ArrowDown className="h-3.5 w-3.5" /></button>
                  </div>
                  {assignment.isFeatured && <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary"><Star className="h-3.5 w-3.5" /> Principal</span>}
                  {!assignment.isFeatured && <button type="button" onClick={() => setFeatured(project.id)} className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-primary">Hacer principal</button>}
                  <button type="button" onClick={() => setActive(project.id)} className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${assignment.isActive !== false ? "text-primary" : "text-muted-foreground"}`} title={assignment.isActive !== false ? "Visible en la página" : "Oculto en la página"}>
                    {assignment.isActive !== false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {assignment.isActive !== false ? "Visible" : "Oculto"}
                  </button>
                  <button type="button" onClick={() => removeProject(project.id)} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive" aria-label={`Quitar ${project.title}`}>
                    <Trash2 className="h-4 w-4" /> Quitar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {assignments.length === 0 && !pickerOpen && (
        <div className="border border-dashed border-border p-6 text-center">
          <p className="text-sm font-semibold">Esta página todavía no tiene proyectos asignados.</p>
          <p className="mt-1 text-xs text-muted-foreground">Usa “Agregar proyecto” para elegir trabajos existentes sin crear copias.</p>
        </div>
      )}

      {pickerOpen && (
        <div className="space-y-3 border border-border bg-secondary/20 p-3 sm:p-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Agregar desde el portafolio</div>
            <p className="mt-1 text-xs text-muted-foreground">Solo aparecen proyectos que todavía no están en esta página.</p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, ciudad o tipo…" className="h-10 rounded-none bg-background pl-9" autoFocus />
          </div>
          <div className="max-h-[360px] overflow-y-auto border border-border bg-background">
            {isLoading ? (
              <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando proyectos…</div>
            ) : availableProjects.length === 0 ? (
              <div className="p-5 text-sm text-muted-foreground">{search.trim() ? "No hay proyectos que coincidan con la búsqueda." : "Todos los proyectos disponibles ya están en esta página."}</div>
            ) : availableProjects.map((project) => {
              const image = portfolioCoverImage(project);
              return (
                <button key={project.id} type="button" onClick={() => addProject(project.id)} className="flex w-full items-center gap-3 border-b border-border p-3 text-left last:border-0 hover:bg-secondary/50" data-testid={`button-add-existing-project-${project.id}`}>
                  <div className="h-12 w-16 shrink-0 overflow-hidden border border-border bg-secondary">
                    {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="m-auto mt-3.5 h-5 w-5 text-muted-foreground" />}
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{project.title}</span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{project.city} · {project.type}</span>
                  </span>
                  <Plus className="h-4 w-4 shrink-0 text-primary" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default function AdminSiteContent() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: pages = [], isLoading: pagesLoading, isError: pagesError, refetch: refetchPages } = useListSiteContentPages();
  const [selectedSlug, setSelectedSlug] = useState("home");
  const { data: pageData, isLoading: detailLoading, isError: detailError, refetch: refetchPageData } = useGetSiteContentPageAdmin(selectedSlug);
  const save = useSaveSiteContentPage();
  const [form, setForm] = useState<{
    pageType: PageType;
    nameEn: string;
    nameEs: string;
    canonicalPath: string;
    seoTitleEn: string;
    seoTitleEs: string;
    seoDescriptionEn: string;
    seoDescriptionEs: string;
    isActive: boolean;
    content: ContentRecord;
    projects: Assignment[];
  } | null>(null);

  useEffect(() => {
    if (!selectedSlug) return;
    const summary = pages.find((page) => page.slug === selectedSlug);
    const page = pageData?.page;
    setForm({
      pageType: (page?.pageType ?? summary?.pageType ?? (selectedSlug === "home" ? "home" : SERVICE_SLUGS.has(selectedSlug) ? "service" : "city")) as PageType,
      nameEn: page?.nameEn ?? summary?.nameEn ?? selectedSlug,
      nameEs: page?.nameEs ?? summary?.nameEs ?? selectedSlug,
      canonicalPath: page?.canonicalPath ?? summary?.canonicalPath ?? pagePath("city", selectedSlug),
      seoTitleEn: page?.seoTitleEn ?? "",
      seoTitleEs: page?.seoTitleEs ?? "",
      seoDescriptionEn: page?.seoDescriptionEn ?? "",
      seoDescriptionEs: page?.seoDescriptionEs ?? "",
      isActive: page?.isActive ?? true,
      content: (page?.content ?? {}) as SiteContentPageContent,
      projects: (pageData?.assignments ?? []).map((assignment) => ({ ...assignment })),
    });
  }, [pageData, pages, selectedSlug]);

  const selectedSummary = pages.find((page) => page.slug === selectedSlug);
  const savePage = () => {
    if (!form) return;
    save.mutate(
      {
        slug: selectedSlug,
        data: {
          pageType: form.pageType,
          nameEn: form.nameEn.trim(),
          nameEs: form.nameEs.trim(),
          canonicalPath: form.canonicalPath.trim() || pagePath(form.pageType, selectedSlug),
          seoTitleEn: form.seoTitleEn.trim() || null,
          seoTitleEs: form.seoTitleEs.trim() || null,
          seoDescriptionEn: form.seoDescriptionEn.trim() || null,
          seoDescriptionEs: form.seoDescriptionEs.trim() || null,
          content: form.content,
          isActive: selectedSlug === "home" ? false : form.isActive,
          projects: form.projects.map((assignment, index) => ({ ...assignment, sortOrder: index })),
        },
      },
      {
        onSuccess: async () => {
          await Promise.all([refetchPageData(), refetchPages()]);
          toast({
            title: "Página guardada",
            description: selectedSlug === "home"
              ? "El Home anterior quedó guardado como borrador. El showroom sigue siendo la página principal."
              : "Se actualizó la vista previa del contenido publicado.",
          });
        },
        onError: (error) => toast({ title: "No se pudo guardar la página", description: error.message, variant: "destructive" }),
      },
    );
  };

  const groupedPages = useMemo(() => ({
    home: pages.filter((page) => page.pageType === "home"),
    service: pages.filter((page) => page.pageType === "service"),
    city: pages.filter((page) => page.pageType === "city"),
  }), [pages]);

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-border pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="label-eyebrow text-primary">Contenido público</p>
          <h1 className="mt-2 font-display text-4xl font-bold uppercase tracking-tight">Páginas</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Edita Home, servicios y ciudades en dos idiomas. El Home anterior se conserva como borrador; el showroom ocupa la página principal.</p>
        </div>
        {form && (
          <a href={selectedSlug === "home" ? `${BASE}/` : `${BASE}${form.canonicalPath}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 border border-border px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground hover:border-primary hover:text-primary">
            {selectedSlug === "home" ? "Ver showroom público" : "Vista previa"} <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </header>

      {selectedSlug === "home" && (
        <div className="border border-primary/30 bg-primary/5 p-4 text-sm leading-6 text-foreground">
          El contenido y las imágenes del Home anterior siguen guardados aquí. Se conserva como borrador y no se muestra en la ruta principal; los cambios que guardes en esta ficha también permanecerán como borrador.
        </div>
      )}

      {pagesError && <div className="border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">No se pudo cargar el catálogo de páginas. Verifica tu sesión administrativa e inténtalo de nuevo.</div>}
      <div className="grid gap-8 xl:grid-cols-[300px_1fr]">
        <aside className="space-y-5">
          {pagesLoading ? <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando páginas…</div> : (
            (["home", "service", "city"] as const).map((type) => (
              <div key={type} className="space-y-2">
                <div className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{type === "home" ? "Inicio" : type === "service" ? "Servicios" : "Ciudades"}</div>
                {groupedPages[type].map((page) => (
                  <button
                    type="button"
                    key={page.slug}
                    onClick={() => setSelectedSlug(page.slug)}
                    className={`flex w-full items-center justify-between gap-3 border px-3 py-3 text-left transition-colors ${selectedSlug === page.slug ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40"}`}
                  >
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{page.nameEs}</span><span className="mt-1 block truncate font-mono text-[10px] text-muted-foreground">{page.canonicalPath}</span></span>
                    <span className={`h-2 w-2 shrink-0 rounded-full ${page.configured ? "bg-primary" : "bg-muted-foreground/30"}`} title={page.configured ? "Configurada" : "Usa fallback"} />
                  </button>
                ))}
              </div>
            ))
          )}
        </aside>

        <main className="min-w-0">
          {detailLoading || !form ? (
            <div className="flex min-h-[320px] items-center justify-center gap-2 border border-border bg-card text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Cargando editor…</div>
          ) : detailError ? (
            <div className="border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">No se pudo cargar esta página.</div>
          ) : (
            <div className="space-y-7 border border-border bg-card p-5 sm:p-7">
              <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    {form.pageType} · {selectedSummary?.configured ? "Configurada" : "Fallback activo"}
                    {selectedSlug === "home"
                      ? <EyeOff className="h-3.5 w-3.5" />
                      : form.isActive ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </div>
                  <h2 className="mt-2 text-2xl font-bold">{form.nameEs}</h2>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{selectedSlug}</p>
                </div>
                {selectedSlug === "home" ? (
                  <span className="border border-primary/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-primary">Borrador · no publicado</span>
                ) : (
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} className="h-4 w-4 accent-primary" />
                    Publicada
                  </label>
                )}
              </div>

              <section className="space-y-5">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Identidad y SEO</div>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="space-y-2"><span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Nombre inglés</span><Input value={form.nameEn} onChange={(event) => setForm({ ...form, nameEn: event.target.value })} className="rounded-none" /></label>
                  <label className="space-y-2"><span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Nombre español</span><Input value={form.nameEs} onChange={(event) => setForm({ ...form, nameEs: event.target.value })} className="rounded-none" /></label>
                </div>
                <label className="block space-y-2"><span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Ruta canónica</span><Input value={form.canonicalPath} onChange={(event) => setForm({ ...form, canonicalPath: event.target.value })} className="rounded-none font-mono" /></label>
                <LocalizedField label="Título SEO" value={{ en: form.seoTitleEn, es: form.seoTitleEs }} onChange={(value) => setForm({ ...form, seoTitleEn: value.en, seoTitleEs: value.es })} />
                <LocalizedField label="Descripción SEO" value={{ en: form.seoDescriptionEn, es: form.seoDescriptionEs }} onChange={(value) => setForm({ ...form, seoDescriptionEn: value.en, seoDescriptionEs: value.es })} multiline />
              </section>

               <ContentFields pageType={form.pageType} serviceSlug={selectedSlug} content={form.content} setContent={(content) => setForm({ ...form, content })} />
               <PublishedPageImages
                 pageType={form.pageType}
                 slug={selectedSlug}
                 pageName={selectedSummary?.nameEs ?? form.nameEs}
                 canonicalPath={selectedSummary?.canonicalPath ?? form.canonicalPath}
                 content={(pageData?.page?.content ?? {}) as ContentRecord}
                 assignments={(pageData?.assignments ?? []).map((assignment) => ({ ...assignment }))}
                 configured={selectedSummary?.configured ?? false}
               />
              <ProjectsEditor assignments={form.projects} setAssignments={(projects) => setForm({ ...form, projects })} />

              <div className="sticky bottom-4 flex flex-col gap-3 border-t border-border bg-card pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">{form.projects.length} proyecto(s) seleccionado(s) · Los cambios requieren guardar.</p>
                <Button type="button" onClick={savePage} disabled={save.isPending || !form.nameEn.trim() || !form.nameEs.trim()} className="rounded-none uppercase tracking-[0.16em]">
                  {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  {save.isPending ? "Guardando…" : "Guardar página"}
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}