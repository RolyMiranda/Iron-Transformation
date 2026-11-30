import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Link2,
  MapPin,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  useCreatePortfolioProject,
  useUpdatePortfolioProject,
  useListProducts,
  useListPortfolioCollections,
  useListSiteContentPages,
  useListAddressSuggestions,
  getListAddressSuggestionsQueryKey,
  type PortfolioInput,
  type PortfolioProject,
  type AddressSuggestion,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { ImageUploadButton } from "./ImageUploadButton";
import { ImagePreview } from "@/components/ImagePreview";
import { localizedText } from "@/lib/localizedText";

interface PortfolioFormProps {
  open: boolean;
  onClose: () => void;
  project?: PortfolioProject | null;
  mapMode?: boolean;
  initialValues?: Partial<PortfolioProject & { pageSlugs?: string[] }> | null;
  onSaved?: (project: PortfolioProject) => void;
  onPublishToGoogleBusiness?: (projectId: number) => void | Promise<void>;
}

const TYPES = [
  "Iron Doors",
  "Gates",
  "Doors",
  "Entrances",
  "Fences",
  "Railings",
  "Stairs",
  "Residential",
  "Commercial",
  "Industrial",
  "Public / Municipal",
  "Hospitality",
];
const STYLES = ["Modern", "Industrial", "Traditional", "Ornamental", "Rustic", "Minimalist"];
const MATERIALS = ["Wrought Iron", "Steel", "Aluminum", "Mixed Metal", "Cast Iron"];
const PORTFOLIO_OPTION_LABELS: Record<string, string> = {
  "Iron Doors": "Puertas de hierro",
  Gates: "Portones",
  Doors: "Puertas",
  Entrances: "Entradas",
  Fences: "Cercas",
  Railings: "Barandales",
  Stairs: "Escaleras",
  Residential: "Residencial",
  Commercial: "Comercial",
  Industrial: "Industrial",
  "Public / Municipal": "Público / municipal",
  Hospitality: "Hospitalidad",
  Modern: "Moderno",
  Traditional: "Tradicional",
  Ornamental: "Ornamental",
  Rustic: "Rústico",
  Minimalist: "Minimalista",
  "Wrought Iron": "Hierro forjado",
  Steel: "Acero",
  Aluminum: "Aluminio",
  "Mixed Metal": "Metal mixto",
  "Cast Iron": "Hierro fundido",
};

type MapPortfolioFields = {
  installationStatus?: "planned" | "in_progress" | "completed";
  completedAt?: string | null;
  mapPublished?: boolean;
  mapAddress?: string | null;
  mapNeighborhood?: string | null;
  mapPostalCodePartial?: string | null;
  mapLatitude?: number | null;
  mapLongitude?: number | null;
  mapTitle?: string | null;
  mapDescription?: string | null;
  mapImageUrl?: string | null;
  googleMapsUrl?: string | null;
  mapSeoTitle?: string | null;
  mapSeoDescription?: string | null;
};

type PortfolioFormState = PortfolioInput & MapPortfolioFields & {
  descriptionEn: string;
  descriptionEs: string;
  challengeEn: string;
  challengeEs: string;
};

const EMPTY: PortfolioFormState = {
  title: "",
  type: "",
  style: "",
  material: "",
  city: "",
  description: "",
  challenge: "",
  descriptionEn: "",
  descriptionEs: "",
  challengeEn: "",
  challengeEs: "",
  galleryImages: [""],
  beforeImages: [""],
  afterImages: [""],
  isAwarded: false,
  relatedProductId: null,
  collectionSlugs: [],
  pageSlugs: [],
  installationStatus: "planned",
  completedAt: null,
  mapPublished: false,
  mapAddress: null,
  mapNeighborhood: null,
  mapPostalCodePartial: null,
  mapLatitude: null,
  mapLongitude: null,
  mapTitle: null,
  mapDescription: null,
  mapImageUrl: null,
  googleMapsUrl: null,
  mapSeoTitle: null,
  mapSeoDescription: null,
};

function formStateFromProject(source?: Partial<PortfolioProject & { pageSlugs?: string[] }> | null): PortfolioFormState {
  return {
    ...EMPTY,
    ...source,
    title: source?.title ?? "",
    type: source?.type ?? "",
    style: source?.style ?? "",
    material: source?.material ?? "",
    city: source?.city ?? "",
    description: source?.description ?? "",
    challenge: source?.challenge ?? "",
    descriptionEn: localizedText(source?.description, "en"),
    descriptionEs: localizedText(source?.description, "es"),
    challengeEn: localizedText(source?.challenge, "en"),
    challengeEs: localizedText(source?.challenge, "es"),
    galleryImages: source?.galleryImages?.length ? [...source.galleryImages] : [""],
    beforeImages: source?.beforeImages?.length ? [...source.beforeImages] : [""],
    afterImages: source?.afterImages?.length ? [...source.afterImages] : [""],
    isAwarded: Boolean(source?.isAwarded),
    relatedProductId: source?.relatedProductId ?? null,
    collectionSlugs: source?.collectionSlugs ?? [],
    pageSlugs: source?.pageSlugs ?? [],
    installationStatus: (source?.installationStatus as PortfolioFormState["installationStatus"]) ?? "planned",
    completedAt: source?.completedAt ?? null,
    mapPublished: Boolean(source?.mapPublished),
    mapAddress: source?.mapAddress ?? null,
    mapNeighborhood: source?.mapNeighborhood ?? null,
    mapPostalCodePartial: source?.mapPostalCodePartial ?? null,
    mapLatitude: source?.mapLatitude ?? null,
    mapLongitude: source?.mapLongitude ?? null,
    mapTitle: source?.mapTitle ?? null,
    mapDescription: source?.mapDescription ?? null,
    mapImageUrl: source?.mapImageUrl ?? null,
    googleMapsUrl: source?.googleMapsUrl ?? null,
    mapSeoTitle: source?.mapSeoTitle ?? null,
    mapSeoDescription: source?.mapSeoDescription ?? null,
  };
}

function collectionLabel(slug: string) {
  return slug.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function imageList(values: string[] | undefined) {
  return (values ?? []).map((value) => value.trim()).filter(Boolean);
}

function SectionHeading({ eyebrow, title, hint }: { eyebrow: string; title: string; hint?: string }) {
  return (
    <div className="border-b border-border pb-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
      <h3 className="mt-1 font-display text-xl font-bold tracking-tight">{title}</h3>
      {hint && <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

function FieldError({ children }: { children?: string }) {
  return children ? <p className="text-xs font-medium text-destructive">{children}</p> : null;
}

function AddressSuggestionList({
  suggestions,
  isFetching,
  mode,
  onSelect,
}: {
  suggestions: AddressSuggestion[];
  isFetching: boolean;
  mode: "address" | "postal_code";
  onSelect: (suggestion: AddressSuggestion) => void;
}) {
  if (!isFetching && suggestions.length === 0) {
    return (
      <div className="absolute inset-x-0 top-full z-50 mt-1 border border-border bg-card p-3 text-xs text-muted-foreground shadow-xl">
        No encontramos sugerencias. Puedes continuar escribiendo manualmente.
      </div>
    );
  }

  return (
    <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden border border-border bg-card shadow-xl">
      {isFetching && (
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs text-muted-foreground">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          Buscando {mode === "postal_code" ? "códigos postales" : "direcciones"}…
        </div>
      )}
      {suggestions.map((suggestion, index) => (
        <button
          key={`${suggestion.displayName}-${index}`}
          type="button"
          data-testid={`address-suggestion-${mode}-${index}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onSelect(suggestion)}
          className="block w-full border-b border-border px-3 py-3 text-left text-xs transition-colors last:border-b-0 hover:bg-primary/10 focus:bg-primary/10 focus:outline-none"
        >
          <span className="block font-semibold text-foreground">
            {mode === "postal_code" && suggestion.postalCode ? `${suggestion.postalCode} · ` : ""}
            {suggestion.city ?? suggestion.area ?? suggestion.displayName}
          </span>
          <span className="mt-0.5 block leading-relaxed text-muted-foreground">
            {mode === "postal_code"
              ? [suggestion.area, suggestion.state].filter(Boolean).join(", ") || suggestion.displayName
              : suggestion.displayName}
          </span>
        </button>
      ))}
    </div>
  );
}

interface GalleryEditorProps {
  kind: "galleryImages" | "beforeImages" | "afterImages";
  label: string;
  description: string;
  values: string[];
  onChange: (index: number, value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
}

function GalleryEditor({
  kind,
  label,
  description,
  values,
  onChange,
  onAdd,
  onRemove,
  onMove,
}: GalleryEditorProps) {
  const isCoverGallery = kind === "galleryImages";
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em]">{label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        <button
          type="button"
          data-testid={`button-add-${kind}`}
          onClick={onAdd}
          className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary transition-colors hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" /> Agregar imagen
        </button>
      </div>
      <div className="space-y-3">
        {values.map((url, index) => {
          const hasImage = Boolean(url.trim());
          return (
            <div
              key={`${kind}-${index}`}
              data-testid={`image-row-${kind}-${index}`}
              className={`portfolio-image-tile grid gap-3 border bg-background p-3 sm:grid-cols-[112px_minmax(0,1fr)] ${
                isCoverGallery && index === 0 ? "border-primary/60 shadow-[inset_3px_0_0_hsl(var(--primary))]" : "border-border"
              }`}
            >
              <div className="relative aspect-[4/3] overflow-hidden border border-border bg-secondary">
                {hasImage ? (
                  <ImagePreview
                    src={url}
                    alt={`${label} image ${index + 1}`}
                    className="h-full w-full"
                    imageClassName="object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-muted-foreground">
                    <ImageIcon className="h-5 w-5 opacity-50" />
                    <span className="text-[9px] uppercase tracking-wider">Sin vista previa</span>
                  </div>
                )}
                {isCoverGallery && index === 0 && (
                  <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 bg-primary px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-primary-foreground">
                    <Check className="h-3 w-3" /> Portada
                  </span>
                )}
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                    Image {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid={`button-move-${kind}-${index}-up`}
                      onClick={() => onMove(index, -1)}
                      disabled={index === 0}
                      className="border border-border p-1.5 text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                      title="Mover imagen antes"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`button-move-${kind}-${index}-down`}
                      onClick={() => onMove(index, 1)}
                      disabled={index === values.length - 1}
                      className="border border-border p-1.5 text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                      title="Mover imagen después"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`button-remove-${kind}-${index}`}
                      onClick={() => onRemove(index)}
                      disabled={values.length === 1}
                      className="border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive hover:text-destructive disabled:cursor-not-allowed disabled:opacity-30"
                      title="Eliminar imagen"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    data-testid={`input-${kind}-url-${index}`}
                    value={url}
                    onChange={(event) => onChange(index, event.target.value)}
                    className="h-9 min-w-0 flex-1 rounded-none border-border bg-card text-xs"
                     placeholder="Pega la URL de una imagen"
                    aria-label={`${label} image ${index + 1} URL`}
                  />
                  <ImageUploadButton onUploaded={(uploaded) => onChange(index, uploaded)} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-[10px] text-muted-foreground">
                      {hasImage
                        ? isCoverGallery
                          ? "Vista previa lista. Reordena para cambiar la portada."
                          : "Vista previa lista."
                        : "Sube un archivo o pega una URL para ver la imagen."}
                  </span>
                  {hasImage && (
                    <a
                      data-testid={`link-open-${kind}-${index}`}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary hover:underline"
                    >
                       Abrir <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface LocalPreviewProps {
  form: PortfolioFormState;
  relatedProductName?: string;
  relatedProductSlug?: string;
  projectSlug?: string;
}

function LocalPreview({ form, relatedProductName, relatedProductSlug, projectSlug }: LocalPreviewProps) {
  const galleryImages = imageList(form.galleryImages);
  const afterImages = imageList(form.afterImages);
  const beforeImages = imageList(form.beforeImages);
  const hero = galleryImages[0];
  const collections = form.collectionSlugs ?? [];
  const description = form.descriptionEn.trim() || form.descriptionEs.trim();
  const challenge = form.challengeEn?.trim() || form.challengeEs?.trim();

  return (
    <div className="portfolio-preview-frame overflow-hidden border border-border shadow-sm">
      <div className="border-b border-border bg-background/75 px-5 py-4 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Vista previa pública del proyecto</p>
          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            <Eye className="h-3.5 w-3.5" /> Live draft
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Esta es una representación local del caso público. Los cambios todavía no se han guardado.</p>
      </div>
      <div className="bg-background px-5 py-6 sm:px-8 sm:py-8">
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          <span>{form.type || "Project type"}</span>
          <span className="h-1 w-1 rounded-full bg-primary/70" />
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {form.city || "Ciudad"}
          </span>
        </div>
        <h2 className="max-w-xl font-display text-3xl font-bold uppercase leading-[0.98] tracking-[-0.04em] sm:text-5xl">
          {form.title || "Untitled project"}
        </h2>
        {form.isAwarded && (
          <div className="mt-4 inline-flex items-center gap-2 border border-primary/40 bg-primary/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-primary">
            <Award className="h-3.5 w-3.5" /> Awarded / featured
          </div>
        )}
        {description && <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
        <div className="mt-7 overflow-hidden border border-border bg-card">
          {hero ? (
            <ImagePreview src={hero} alt={form.title || "Project cover"} className="aspect-[16/9] w-full" />
          ) : (
            <div className="flex aspect-[16/9] items-center justify-center text-center text-xs uppercase tracking-wider text-muted-foreground">
              Add a main gallery image to set the public cover
            </div>
          )}
        </div>
        {challenge && (
          <div className="mt-6 border-l-2 border-primary bg-primary/5 px-4 py-4">
            <p className="text-[9px] font-bold uppercase tracking-wider text-primary">El resumen</p>
            <p className="mt-2 text-sm leading-relaxed text-foreground/80">{challenge}</p>
          </div>
        )}
        <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 border-y border-border py-5">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Style</p>
            <p className="mt-1 text-sm font-semibold">{form.style || "Not set"}</p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Material</p>
            <p className="mt-1 text-sm font-semibold">{form.material || "Not set"}</p>
          </div>
          {relatedProductName && (
            <div className="col-span-2">
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Related product</p>
              {relatedProductSlug ? (
                <a href={`/catalog/${relatedProductSlug}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                  {relatedProductName} <Link2 className="h-3 w-3" />
                </a>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary">{relatedProductName} <Link2 className="h-3 w-3" /></p>
              )}
            </div>
          )}
        </div>
        {collections.length > 0 && (
          <div className="mt-6">
            <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Appears in collections</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {collections.map((slug) => (
                <span key={slug} className="border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-wider">
                  {collectionLabel(slug)}
                </span>
              ))}
            </div>
          </div>
        )}
        {(galleryImages.length + afterImages.length + beforeImages.length > 1) && (
          <div className="mt-7">
            <p className="mb-3 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Galería</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                ...galleryImages.map((src) => ({ src, label: "Galería principal" })),
                ...afterImages.map((src) => ({ src, label: "Después" })),
                ...beforeImages.map((src) => ({ src, label: "Antes" })),
              ]
                .slice(0, 6)
                .map(({ src, label }, index) => (
                  <div key={`${src}-${index}`} className="relative aspect-[4/3] overflow-hidden border border-border">
                    <ImagePreview src={src} alt={`${form.title || "Project"} ${label}`} className="h-full w-full" imageClassName="object-cover" />
                    <span className="absolute bottom-1.5 left-1.5 bg-background/90 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider">{label}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
        {projectSlug ? (
          <a
            data-testid="link-open-public-project"
            href={`/portfolio/${projectSlug}`}
            target="_blank"
            rel="noreferrer"
            className="mt-7 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary hover:underline"
          >
            Open public project <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <p className="mt-7 text-[10px] uppercase tracking-wider text-muted-foreground">A public link will be available after this project is created.</p>
        )}
      </div>
    </div>
  );
}

export default function PortfolioForm({
  open,
  onClose,
  project,
  mapMode = false,
  initialValues,
  onSaved,
  onPublishToGoogleBusiness,
}: PortfolioFormProps) {
  const { toast } = useToast();
  const createProject = useCreatePortfolioProject();
  const updateProject = useUpdatePortfolioProject();
  const { data: products } = useListProducts({ includeInactive: true });
  const { data: collections = [] } = useListPortfolioCollections(true);
  const { data: sitePages = [] } = useListSiteContentPages();
  const [form, setForm] = useState<PortfolioFormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof PortfolioInput | keyof MapPortfolioFields, string>>>({});
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [focusedSuggestionField, setFocusedSuggestionField] = useState<"address" | "postal_code" | null>(null);

  useEffect(() => {
    setForm(formStateFromProject(project ?? initialValues));
    setErrors({});
    setDirty(false);
    setMode("edit");
    setActiveStep(1);
    setFocusedSuggestionField(null);
  }, [project, initialValues, open]);

  const patch = <K extends keyof PortfolioFormState>(key: K, value: PortfolioFormState[K]) => {
    const locationChanged = key === "city"
      || key === "mapAddress"
      || key === "mapNeighborhood"
      || key === "mapPostalCodePartial";
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(locationChanged ? { mapLatitude: null, mapLongitude: null } : {}),
    }));
    setDirty(true);
    if (key in errors) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const nextErrors: Partial<Record<keyof PortfolioInput | keyof MapPortfolioFields, string>> = {};
    if (!form.title.trim()) nextErrors.title = "Agrega un título para el proyecto.";
    if (!form.type) nextErrors.type = "Elige un tipo de proyecto.";
    if (!form.style) nextErrors.style = "Elige un estilo.";
    if (!form.material) nextErrors.material = "Elige un material.";
    if (!form.city.trim()) nextErrors.city = "Agrega la ciudad de instalación.";
    if (mapMode && form.mapPublished) {
      if (form.installationStatus !== "completed") {
        nextErrors.installationStatus = "Marca el trabajo como completado antes de publicarlo en el mapa.";
      }
      if (!form.mapAddress?.trim() && !form.mapNeighborhood?.trim() && !form.mapPostalCodePartial?.trim()) {
        nextErrors.mapAddress = "Selecciona una dirección para ubicar automáticamente el trabajo.";
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateProjectBasics = () => {
    const nextErrors: Partial<Record<keyof PortfolioInput | keyof MapPortfolioFields, string>> = {};
    if (!form.title.trim()) nextErrors.title = "Agrega un título para el proyecto.";
    if (!form.type) nextErrors.type = "Elige un tipo de proyecto.";
    if (!form.style) nextErrors.style = "Elige un estilo.";
    if (!form.material) nextErrors.material = "Elige un material.";
    if (!form.city.trim()) nextErrors.city = "Agrega la ciudad de instalación.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const steps = [
    { id: 1 as const, label: "Proyecto", description: "Datos, historia e imágenes" },
    { id: 2 as const, label: "SEO", description: "Título y descripción pública" },
    ...(mapMode ? [{ id: 3 as const, label: "Mapa", description: "Ubicación y Google Business" }] : []),
  ];
  const lastStep = mapMode ? 3 : 2;

  const changeStep = (nextStep: 1 | 2 | 3) => {
    if (nextStep > activeStep && activeStep === 1 && !validateProjectBasics()) {
      toast({ title: "Completa los datos del proyecto", description: "Necesitas título, tipo, estilo, material y ciudad antes de continuar.", variant: "destructive" });
      return;
    }
    setActiveStep(nextStep);
  };

  const goToNextStep = () => {
    if (activeStep < lastStep) changeStep((activeStep + 1) as 1 | 2 | 3);
  };

  const goToPreviousStep = () => {
    if (activeStep > 1) setActiveStep((activeStep - 1) as 1 | 2 | 3);
  };

  const handleSave = (publishToGoogleBusiness = false) => {
    if (!validate()) {
      setMode("edit");
      if (!form.title.trim() || !form.type || !form.style || !form.material || !form.city.trim()) {
        setActiveStep(1);
      } else if (mapMode) {
        setActiveStep(3);
      }
      toast({ title: "Revisa los campos resaltados", description: "Todavía faltan algunos detalles del proyecto.", variant: "destructive" });
      return;
    }
    const localizedDescription = form.descriptionEn.trim() || form.descriptionEs.trim()
      ? JSON.stringify({ en: form.descriptionEn.trim(), es: form.descriptionEs.trim() })
      : null;
    const localizedChallenge = form.challengeEn?.trim() || form.challengeEs?.trim()
      ? JSON.stringify({ en: form.challengeEn?.trim() ?? "", es: form.challengeEs?.trim() ?? "" })
      : null;
    const payload: PortfolioInput = {
      title: form.title.trim(),
      type: form.type,
      style: form.style,
      material: form.material,
      city: form.city.trim(),
      description: localizedDescription,
      challenge: localizedChallenge,
      galleryImages: imageList(form.galleryImages),
      beforeImages: imageList(form.beforeImages),
      afterImages: imageList(form.afterImages),
      isAwarded: Boolean(form.isAwarded),
      relatedProductId: form.relatedProductId ?? null,
      collectionSlugs: form.collectionSlugs ?? [],
      pageSlugs: form.pageSlugs ?? [],
    };
    if (mapMode) {
      Object.assign(payload, {
        installationStatus: form.installationStatus ?? "planned",
        completedAt: form.completedAt ?? null,
        mapPublished: Boolean(form.mapPublished),
        mapAddress: form.mapAddress?.trim() || null,
        mapNeighborhood: form.mapNeighborhood?.trim() || null,
        mapPostalCodePartial: form.mapPostalCodePartial || null,
        mapLatitude: form.mapLatitude ?? null,
        mapLongitude: form.mapLongitude ?? null,
        mapTitle: form.mapTitle?.trim() || null,
        mapDescription: form.mapDescription?.trim() || null,
        mapImageUrl: form.mapImageUrl?.trim() || null,
        mapSeoTitle: form.mapSeoTitle?.trim() || null,
        mapSeoDescription: form.mapSeoDescription?.trim() || null,
      });
    }
    const onSuccess = (savedProject: PortfolioProject) => {
      setDirty(false);
      toast({ title: project ? "Proyecto actualizado" : "Proyecto creado", description: form.title });
      onSaved?.(savedProject);
      if (publishToGoogleBusiness) {
        void (onPublishToGoogleBusiness
          ? onPublishToGoogleBusiness(savedProject.id)
          : fetch(`/api/google-business-profile/projects/${savedProject.id}/publish`, {
              method: "POST",
              credentials: "include",
            }).then(async (response) => {
              const data = await response.json();
              if (!response.ok) throw new Error(data.error || "No se pudo publicar en Google Business Profile.");
              toast({ title: "Proyecto enviado a Google Business Profile", description: "La publicación se creó o se confirmó en la ubicación conectada." });
            }).catch((error) => {
              toast({ title: "No se pudo publicar en Google Business Profile", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
            }));
      }
      onClose();
    };
    const onError = (error: Error) => {
      toast({ title: "No se pudo guardar el proyecto", description: error.message, variant: "destructive" });
    };
    if (project) {
      updateProject.mutate({ id: project.id, data: payload }, { onSuccess, onError });
    } else {
      createProject.mutate(payload, { onSuccess, onError });
    }
  };

  const updateImage = (kind: "galleryImages" | "beforeImages" | "afterImages", index: number, value: string) => {
    const next = [...(form[kind] ?? [])];
    next[index] = value;
    patch(kind, next);
  };
  const addImage = (kind: "galleryImages" | "beforeImages" | "afterImages") => patch(kind, [...(form[kind] ?? []), ""]);
  const removeImage = (kind: "galleryImages" | "beforeImages" | "afterImages", index: number) => {
    const next = (form[kind] ?? []).filter((_, imageIndex) => imageIndex !== index);
    patch(kind, next.length ? next : [""]);
  };
  const moveImage = (kind: "galleryImages" | "beforeImages" | "afterImages", index: number, direction: -1 | 1) => {
    const next = [...(form[kind] ?? [])];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch(kind, next);
  };
  const handleClose = () => {
    if (dirty && !confirm("¿Descartar los cambios sin guardar del proyecto?")) return;
    onClose();
  };

  const isPending = createProject.isPending || updateProject.isPending;
  const relatedProduct = useMemo(
    () => products?.find((product) => product.id === form.relatedProductId),
    [products, form.relatedProductId],
  );
  const relatedProductName = relatedProduct?.name;
  const addressSearchValue = form.mapAddress?.trim() ?? "";
  const postalSearchValue = form.mapPostalCodePartial?.trim() ?? "";
  const addressSuggestionsQuery = useListAddressSuggestions(
    {
      q: addressSearchValue.length >= 3 ? addressSearchValue : "___",
      mode: "address",
    },
    {
      query: {
        queryKey: getListAddressSuggestionsQueryKey({
          q: addressSearchValue.length >= 3 ? addressSearchValue : "___",
          mode: "address",
        }),
        enabled: Boolean(
          mapMode &&
          open &&
          focusedSuggestionField === "address" &&
          addressSearchValue.length >= 3,
        ),
      },
    },
  );
  const postalSuggestionsQuery = useListAddressSuggestions(
    {
      q: postalSearchValue.length >= 3 ? postalSearchValue : "___",
      mode: "postal_code",
    },
    {
      query: {
        queryKey: getListAddressSuggestionsQueryKey({
          q: postalSearchValue.length >= 3 ? postalSearchValue : "___",
          mode: "postal_code",
        }),
        enabled: Boolean(
          mapMode &&
          open &&
          focusedSuggestionField === "postal_code" &&
          postalSearchValue.length >= 3,
        ),
      },
    },
  );

  const selectAddressSuggestion = (suggestion: AddressSuggestion) => {
    setFocusedSuggestionField(null);
    patch("mapAddress", suggestion.displayName);
    if (suggestion.city) patch("city", suggestion.city);
    if (suggestion.area) patch("mapNeighborhood", suggestion.area);
    if (suggestion.postalCode) patch("mapPostalCodePartial", suggestion.postalCode.split("-")[0].slice(0, 5));
    if (suggestion.latitude != null) patch("mapLatitude", suggestion.latitude);
    if (suggestion.longitude != null) patch("mapLongitude", suggestion.longitude);
  };

  const selectPostalSuggestion = (suggestion: AddressSuggestion) => {
    setFocusedSuggestionField(null);
    if (suggestion.postalCode) patch("mapPostalCodePartial", suggestion.postalCode.split("-")[0].slice(0, 5));
    if (suggestion.city) patch("city", suggestion.city);
    if (suggestion.area) patch("mapNeighborhood", suggestion.area);
    if (suggestion.latitude != null) patch("mapLatitude", suggestion.latitude);
    if (suggestion.longitude != null) patch("mapLongitude", suggestion.longitude);
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && handleClose()}>
      <DialogContent
        data-testid="portfolio-editor-dialog"
        className="flex h-[94dvh] max-h-[94dvh] w-[calc(100%-1rem)] max-w-[1440px] flex-col gap-0 overflow-hidden rounded-none border-border bg-background p-0 shadow-2xl sm:w-[calc(100%-2rem)]"
      >
        <DialogHeader className="shrink-0 border-b border-border bg-card px-5 py-4 sm:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                <DialogTitle className="truncate font-display text-2xl font-bold uppercase tracking-tight sm:text-3xl">
                   {project ? "Editar proyecto" : "Nuevo proyecto de portafolio"}
                </DialogTitle>
              </div>
                 <DialogDescription className="mt-1 pl-5 text-xs">
                 Crea el caso de estudio con la misma precisión que tus clientes esperan del hierro terminado.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 pl-5 lg:pl-0">
              <div className="flex border border-border bg-background p-1">
                <button
                  type="button"
                  data-testid="button-editor-mode"
                  onClick={() => setMode("edit")}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.15em] transition-colors ${mode === "edit" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
                >
                   <Save className="h-3.5 w-3.5" /> Editar
                </button>
                <button
                  type="button"
                  data-testid="button-preview-mode"
                  onClick={() => setMode("preview")}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.15em] transition-colors ${mode === "preview" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                   <Eye className="h-3.5 w-3.5" /> Vista previa
                </button>
              </div>
              <span className={`hidden items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider sm:inline-flex ${dirty ? "text-primary" : "text-muted-foreground"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${dirty ? "bg-primary" : "bg-muted-foreground/50"}`} />
                {dirty ? "Cambios sin guardar" : "Todos los cambios guardados"}
              </span>
            </div>
          </div>
        </DialogHeader>

        {mode === "edit" && (
          <nav aria-label="Pasos del proyecto" className="shrink-0 border-b border-border bg-card px-5 py-3 sm:px-8">
            <ol className="grid gap-2 sm:grid-cols-3">
              {steps.map((step, index) => {
                const isActive = activeStep === step.id;
                const isComplete = activeStep > step.id;
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      data-testid={`button-project-step-${step.id}`}
                      onClick={() => changeStep(step.id)}
                      aria-current={isActive ? "step" : undefined}
                      className={`group flex w-full items-center gap-3 border px-3 py-2 text-left transition-colors ${isActive ? "border-primary bg-primary/5" : "border-transparent hover:border-border hover:bg-background"}`}
                    >
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center border text-[10px] font-bold ${isActive ? "border-primary bg-primary text-primary-foreground" : isComplete ? "border-primary/60 text-primary" : "border-border text-muted-foreground"}`}>
                        {isComplete ? <Check className="h-3.5 w-3.5" /> : `0${step.id}`}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[10px] font-bold uppercase tracking-[0.16em] ${isActive ? "text-primary" : "text-foreground"}`}>{step.label}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{step.description}</span>
                      </span>
                      {index < steps.length - 1 && <ChevronRight className="ml-auto hidden h-4 w-4 text-muted-foreground/50 sm:block" />}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        <div className="portfolio-editor-scroll min-h-0 flex-1 overflow-y-auto">
          {mode === "preview" ? (
            <div className="mx-auto max-w-3xl px-5 py-6 sm:px-10 sm:py-10">
              <LocalPreview form={form} relatedProductName={relatedProductName} relatedProductSlug={relatedProduct?.slug} projectSlug={project?.slug} />
            </div>
          ) : (
            <div className="grid min-h-full lg:grid-cols-[minmax(0,1.08fr)_minmax(390px,.92fr)]">
              <div className="space-y-9 px-5 py-6 sm:px-8 sm:py-8 lg:border-r lg:border-border">
                {activeStep === 1 && (
                  <>
                <section className="space-y-5">
                   <SectionHeading eyebrow="01 / Identidad" title="Datos del proyecto" hint="Estos datos definen el título público, los metadatos y los filtros del portafolio." />
                  <div className="space-y-2">
                     <Label htmlFor="portfolio-title" className="text-[10px] font-bold uppercase tracking-[0.16em]">Título del proyecto <span className="text-primary">*</span></Label>
                     <Input id="portfolio-title" data-testid="input-project-title" value={form.title} onChange={(event) => patch("title", event.target.value)} className="h-11 rounded-none border-border bg-card" placeholder="Ej.: portones para una propiedad en Harbour Island" />
                    <FieldError>{errors.title}</FieldError>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                       <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Tipo de proyecto <span className="text-primary">*</span></Label>
                      <select data-testid="select-project-type" aria-label="Tipo de proyecto" value={form.type} onChange={(event) => patch("type", event.target.value)} className="h-11 w-full rounded-none border border-border bg-card px-3 text-sm">
                        <option value="">Selecciona el tipo</option>
                        {TYPES.map((value) => <option key={value} value={value}>{PORTFOLIO_OPTION_LABELS[value] ?? value}</option>)}
                      </select>
                      <FieldError>{errors.type}</FieldError>
                    </div>
                    <div className="space-y-2">
                       <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Estilo <span className="text-primary">*</span></Label>
                      <select data-testid="select-project-style" aria-label="Estilo" value={form.style} onChange={(event) => patch("style", event.target.value)} className="h-11 w-full rounded-none border border-border bg-card px-3 text-sm">
                        <option value="">Selecciona el estilo</option>
                        {STYLES.map((value) => <option key={value} value={value}>{PORTFOLIO_OPTION_LABELS[value] ?? value}</option>)}
                      </select>
                      <FieldError>{errors.style}</FieldError>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                       <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Material <span className="text-primary">*</span></Label>
                      <select data-testid="select-project-material" aria-label="Material" value={form.material} onChange={(event) => patch("material", event.target.value)} className="h-11 w-full rounded-none border border-border bg-card px-3 text-sm">
                        <option value="">Selecciona el material</option>
                        {MATERIALS.map((value) => <option key={value} value={value}>{PORTFOLIO_OPTION_LABELS[value] ?? value}</option>)}
                      </select>
                      <FieldError>{errors.material}</FieldError>
                    </div>
                    <div className="space-y-2">
                       <Label htmlFor="portfolio-city" className="text-[10px] font-bold uppercase tracking-[0.16em]">Ciudad <span className="text-primary">*</span></Label>
                       <Input id="portfolio-city" data-testid="input-project-city" value={form.city} onChange={(event) => patch("city", event.target.value)} className="h-11 rounded-none border-border bg-card" placeholder="Ej.: Tampa" />
                      <FieldError>{errors.city}</FieldError>
                    </div>
                  </div>
                </section>

                <section className="space-y-5 border-t border-border pt-8">
                   <SectionHeading eyebrow="02 / Historia" title="La transformación" hint="Mantén el texto específico para esta instalación. Inglés y español se guardan en el formato JSON localizado existente." />
                     <div className="grid gap-5 xl:grid-cols-2">
                    <div className="space-y-2">
                       <Label htmlFor="portfolio-description-en" className="text-[10px] font-bold uppercase tracking-[0.16em]">Descripción · Inglés</Label>
                       <Textarea id="portfolio-description-en" data-testid="textarea-project-description-en" value={form.descriptionEn} onChange={(event) => patch("descriptionEn", event.target.value)} className="min-h-[150px] resize-y rounded-none border-border bg-card" placeholder="Describe qué se construyó, materiales visibles y rasgos relevantes..." />
                    </div>
                    <div className="space-y-2">
                       <Label htmlFor="portfolio-description-es" className="text-[10px] font-bold uppercase tracking-[0.16em]">Descripción · Español</Label>
                       <Textarea id="portfolio-description-es" data-testid="textarea-project-description-es" value={form.descriptionEs} onChange={(event) => patch("descriptionEs", event.target.value)} className="min-h-[150px] resize-y rounded-none border-border bg-card" placeholder="Describe este proyecto específico en español..." />
                    </div>
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="portfolio-challenge-en" className="text-[10px] font-bold uppercase tracking-[0.16em]">Reto · Inglés <span className="font-normal normal-case tracking-normal text-muted-foreground">(opcional)</span></Label>
                      <Textarea id="portfolio-challenge-en" data-testid="textarea-project-challenge-en" value={form.challengeEn ?? ""} onChange={(event) => patch("challengeEn", event.target.value)} className="min-h-[100px] resize-y rounded-none border-border bg-card" placeholder="¿Qué hizo que esta instalación fuera especial desde lo técnico o arquitectónico?" />
                   </div>
                   <div className="space-y-2">
                      <Label htmlFor="portfolio-challenge-es" className="text-[10px] font-bold uppercase tracking-[0.16em]">Reto / contexto · Español <span className="font-normal normal-case tracking-normal text-muted-foreground">(opcional)</span></Label>
                      <Textarea id="portfolio-challenge-es" data-testid="textarea-project-challenge-es" value={form.challengeEs ?? ""} onChange={(event) => patch("challengeEs", event.target.value)} className="min-h-[100px] resize-y rounded-none border-border bg-card" placeholder="¿Qué hizo especial esta instalación desde el punto de vista técnico o arquitectónico?" />
                  </div>
                </section>

                <section className="space-y-6 border-t border-border pt-8">
                   <SectionHeading eyebrow="03 / Evidencia" title="Galerías del proyecto" hint="La primera imagen de la galería principal es la portada pública. Antes y Después son opcionales y nunca cambian la portada." />
                   <GalleryEditor kind="galleryImages" label="Galería principal / portada" description="Imágenes del trabajo terminado. La primera define la portada en todo el sitio." values={form.galleryImages ?? [""]} onChange={(index, value) => updateImage("galleryImages", index, value)} onAdd={() => addImage("galleryImages")} onRemove={(index) => removeImage("galleryImages", index)} onMove={(index, direction) => moveImage("galleryImages", index, direction)} />
                   <GalleryEditor kind="afterImages" label="Después / trabajo terminado" description="Muestra primero la instalación final." values={form.afterImages ?? [""]} onChange={(index, value) => updateImage("afterImages", index, value)} onAdd={() => addImage("afterImages")} onRemove={(index) => removeImage("afterImages", index)} onMove={(index, direction) => moveImage("afterImages", index, direction)} />
                   <GalleryEditor kind="beforeImages" label="Antes / condición original" description="Contexto opcional para contar la transformación." values={form.beforeImages ?? [""]} onChange={(index, value) => updateImage("beforeImages", index, value)} onAdd={() => addImage("beforeImages")} onRemove={(index) => removeImage("beforeImages", index)} onMove={(index, direction) => moveImage("beforeImages", index, direction)} />
                </section>

                <section className="space-y-5 border-t border-border pt-8">
                   <SectionHeading eyebrow="04 / Conexiones" title="Colecciones y producto" hint="Las pertenencias controlan dónde aparece el proyecto. No lo duplican ni lo eliminan." />
                  <div className="space-y-3">
                     <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Colecciones del portafolio</Label>
                    {collections.filter((collection) => collection.isActive).length === 0 ? (
                       <p className="border border-dashed border-border p-4 text-xs text-muted-foreground">Todavía no hay colecciones activas. Crea una abajo de la lista del portafolio primero.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {collections.filter((collection) => collection.isActive).map((collection) => (
                          <label key={collection.id} data-testid={`label-collection-${collection.slug}`} className="flex cursor-pointer items-start gap-3 border border-border bg-card p-3 transition-colors hover:border-primary/50">
                            <Checkbox data-testid={`checkbox-collection-${collection.slug}`} checked={form.collectionSlugs?.includes(collection.slug)} onCheckedChange={(checked) => patch("collectionSlugs", checked ? [...new Set([...(form.collectionSlugs ?? []), collection.slug])] : (form.collectionSlugs ?? []).filter((slug) => slug !== collection.slug))} />
                            <span className="text-sm"><span className="block font-semibold">{collection.nameEn}</span><span className="text-xs text-muted-foreground">{collection.nameEs}</span></span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div>
                      <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Páginas públicas</Label>
                      <p className="mt-1 text-xs text-muted-foreground">Elige desde aquí dónde se publica este trabajo. Las opciones existentes de cada página se conservan.</p>
                    </div>
                    {sitePages.filter((page) => page.isActive).length === 0 ? (
                      <p className="border border-dashed border-border p-4 text-xs text-muted-foreground">No hay páginas públicas activas disponibles.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {sitePages.filter((page) => page.isActive).map((page) => {
                          const selected = form.pageSlugs?.includes(page.slug);
                          const isHome = page.slug === "home";
                          return (
                            <label key={page.slug} data-testid={`label-page-${page.slug}`} className={`flex cursor-pointer items-start gap-3 border p-3 transition-colors hover:border-primary/50 ${selected ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
                              <Checkbox data-testid={`checkbox-page-${page.slug}`} checked={selected} onCheckedChange={(checked) => patch("pageSlugs", checked ? [...new Set([...(form.pageSlugs ?? []), page.slug])] : (form.pageSlugs ?? []).filter((slug) => slug !== page.slug))} />
                              <span className="text-sm">
                                <span className="block font-semibold">{isHome ? "Home / Últimos trabajos" : page.nameEn}</span>
                                <span className="text-xs text-muted-foreground">{isHome ? "Inicio / Trabajos recientes" : page.nameEs}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                     <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Producto relacionado <span className="font-normal normal-case tracking-normal text-muted-foreground">(opcional)</span></Label>
                    <Select value={form.relatedProductId != null ? String(form.relatedProductId) : "none"} onValueChange={(value) => patch("relatedProductId", value === "none" ? null : Number(value))}>
                       <SelectTrigger data-testid="select-related-product" className="h-11 rounded-none border-border bg-card"><SelectValue placeholder="Sin producto relacionado" /></SelectTrigger>
                       <SelectContent><SelectItem value="none">Sin producto relacionado</SelectItem>{products?.map((product) => <SelectItem key={product.id} value={String(product.id)}>{product.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <label data-testid="label-awarded-project" className="flex cursor-pointer items-start gap-3 border border-border bg-card p-4 transition-colors hover:border-primary/50">
                    <Checkbox data-testid="checkbox-awarded-project" checked={Boolean(form.isAwarded)} onCheckedChange={(checked) => patch("isAwarded", Boolean(checked))} />
                     <span><span className="flex items-center gap-2 text-sm font-semibold"><Award className="h-4 w-4 text-primary" /> Proyecto premiado / destacado</span><span className="mt-1 block text-xs text-muted-foreground">Agrega la marca de destacado al caso de estudio público.</span></span>
                  </label>
                </section>
                  </>
                )}

                {activeStep === 2 && (
                  <section className="space-y-6">
                    <SectionHeading
                      eyebrow="02 / SEO"
                      title="SEO del proyecto"
                      hint="Define cómo aparecerá este caso de estudio en buscadores y al compartirlo. Si dejas un campo vacío, el sitio usará el contenido del proyecto como respaldo."
                    />
                    <div className="space-y-2">
                      <Label htmlFor="portfolio-map-seo-title" className="text-[10px] font-bold uppercase tracking-[0.16em]">Título SEO del proyecto</Label>
                      <Input id="portfolio-map-seo-title" data-testid="input-map-seo-title" value={form.mapSeoTitle ?? ""} onChange={(event) => patch("mapSeoTitle", event.target.value || null)} className="h-11 rounded-none border-border bg-card" placeholder="Ej.: Instalación de portón de entrada en Tampa | Iron Transformation" />
                      <p className="text-[11px] leading-relaxed text-muted-foreground">Recomendado: describe el trabajo y la ciudad en una frase clara.</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="portfolio-map-seo-description" className="text-[10px] font-bold uppercase tracking-[0.16em]">Descripción SEO del proyecto</Label>
                      <Textarea id="portfolio-map-seo-description" data-testid="textarea-map-seo-description" value={form.mapSeoDescription ?? ""} onChange={(event) => patch("mapSeoDescription", event.target.value || null)} className="min-h-[140px] resize-y rounded-none border-border bg-card" placeholder="Describe el servicio, la ciudad y el resultado en 1–2 frases." />
                      <p className="text-[11px] leading-relaxed text-muted-foreground">Este texto se utiliza como descripción de la página pública y al compartir el proyecto.</p>
                    </div>
                    <div className="border border-primary/25 bg-primary/5 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Vista previa del resultado</p>
                      <p className="mt-2 text-sm font-semibold">{form.mapSeoTitle?.trim() || form.title || "Título del proyecto"}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{form.mapSeoDescription?.trim() || "La descripción del proyecto aparecerá aquí cuando la hayas escrito."}</p>
                    </div>
                  </section>
                )}

                 {activeStep === 3 && mapMode && (
                   <section className="space-y-5 border-t border-border pt-8">
                     <SectionHeading
                       eyebrow="05 / Mapa"
                       title="Ubicación pública del trabajo"
                       hint="El mapa usa un área aproximada. La dirección exacta queda guardada solo para administración y nunca se envía a visitantes."
                     />
                     <div className="space-y-2">
                       <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Estado de instalación</Label>
                       <select data-testid="select-map-installation-status" aria-label="Estado de instalación" value={form.installationStatus ?? "planned"} onChange={(event) => patch("installationStatus", event.target.value as PortfolioFormState["installationStatus"])} className="h-11 w-full rounded-none border border-border bg-card px-3 text-sm">
                         <option value="planned">Planeado</option>
                         <option value="in_progress">En progreso</option>
                         <option value="completed">Completado</option>
                       </select>
                       <FieldError>{errors.installationStatus}</FieldError>
                     </div>
                     <div className="grid gap-4 sm:grid-cols-2">
                       <div className="space-y-2">
                         <Label htmlFor="portfolio-completed-at" className="text-[10px] font-bold uppercase tracking-[0.16em]">Fecha de finalización</Label>
                         <Input id="portfolio-completed-at" data-testid="input-map-completed-at" type="date" value={form.completedAt ? form.completedAt.slice(0, 10) : ""} onChange={(event) => patch("completedAt", event.target.value ? `${event.target.value}T12:00:00.000Z` : null)} className="h-11 rounded-none border-border bg-card" />
                       </div>
                       <label data-testid="label-map-published" className="flex cursor-pointer items-center gap-3 border border-border bg-card p-3">
                         <Checkbox data-testid="checkbox-map-published" checked={Boolean(form.mapPublished)} onCheckedChange={(checked) => patch("mapPublished", Boolean(checked))} />
                         <span className="text-sm font-semibold">Publicar este trabajo en el mapa<span className="mt-1 block text-xs font-normal text-muted-foreground">Solo completados con un área localizable aparecen públicamente.</span></span>
                       </label>
                     </div>
                     <div className="border border-primary/25 bg-primary/5 p-4">
                       <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Área visible para visitantes</p>
                       <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Usa vecindario, ciudad y un ZIP parcial. No pegues aquí la dirección residencial completa.</p>
                       <div className="mt-4 grid gap-4 sm:grid-cols-2">
                         <div className="space-y-2">
                           <Label htmlFor="portfolio-map-neighborhood" className="text-[10px] font-bold uppercase tracking-[0.16em]">Vecindario / área pública</Label>
                           <Input id="portfolio-map-neighborhood" data-testid="input-map-neighborhood" value={form.mapNeighborhood ?? ""} onChange={(event) => patch("mapNeighborhood", event.target.value || null)} className="h-11 rounded-none border-border bg-card" placeholder="Clearwater Beach, Downtown Tampa…" />
                           <FieldError>{errors.mapNeighborhood}</FieldError>
                         </div>
                         <div className="space-y-2">
                           <Label htmlFor="portfolio-map-zip" className="text-[10px] font-bold uppercase tracking-[0.16em]">ZIP parcial</Label>
                            <div className="relative">
                              <Input
                                id="portfolio-map-zip"
                                data-testid="input-map-zip"
                                inputMode="numeric"
                                maxLength={10}
                                value={form.mapPostalCodePartial ?? ""}
                                onFocus={() => setFocusedSuggestionField("postal_code")}
                                onBlur={() => window.setTimeout(() => setFocusedSuggestionField((current) => current === "postal_code" ? null : current), 160)}
                                onChange={(event) => {
                                  setFocusedSuggestionField("postal_code");
                                  patch("mapPostalCodePartial", event.target.value.replace(/[^\d-]/g, "").slice(0, 10) || null);
                                }}
                                className="h-11 rounded-none border-border bg-card"
                                placeholder="337 o 3370"
                                aria-autocomplete="list"
                                aria-expanded={focusedSuggestionField === "postal_code" && postalSearchValue.length >= 3}
                              />
                              {focusedSuggestionField === "postal_code" && postalSearchValue.length >= 3 && (
                                <AddressSuggestionList
                                  suggestions={postalSuggestionsQuery.data ?? []}
                                  isFetching={postalSuggestionsQuery.isFetching}
                                  mode="postal_code"
                                  onSelect={selectPostalSuggestion}
                                />
                              )}
                            </div>
                         </div>
                       </div>
                     </div>
                     <div className="space-y-2">
                       <Label htmlFor="portfolio-map-address" className="text-[10px] font-bold uppercase tracking-[0.16em]">Dirección exacta · privada</Label>
                        <div className="relative">
                          <Input
                            id="portfolio-map-address"
                            data-testid="input-map-private-address"
                            value={form.mapAddress ?? ""}
                            onFocus={() => setFocusedSuggestionField("address")}
                            onBlur={() => window.setTimeout(() => setFocusedSuggestionField((current) => current === "address" ? null : current), 160)}
                            onChange={(event) => {
                              setFocusedSuggestionField("address");
                              patch("mapAddress", event.target.value || null);
                            }}
                            className="h-11 rounded-none border-border bg-card"
                            placeholder="Solo administración; nunca se muestra públicamente"
                            aria-autocomplete="list"
                            aria-expanded={focusedSuggestionField === "address" && addressSearchValue.length >= 3}
                          />
                          {focusedSuggestionField === "address" && addressSearchValue.length >= 3 && (
                            <AddressSuggestionList
                              suggestions={addressSuggestionsQuery.data ?? []}
                              isFetching={addressSuggestionsQuery.isFetching}
                              mode="address"
                              onSelect={selectAddressSuggestion}
                            />
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed text-muted-foreground">Escribe la dirección completa, selecciona una sugerencia y el sistema ubicará automáticamente el pin. La dirección exacta solo queda visible para administración.</p>
                     </div>
                     <div className="space-y-2">
                       <Label htmlFor="portfolio-map-title" className="text-[10px] font-bold uppercase tracking-[0.16em]">Título del pin</Label>
                       <Input id="portfolio-map-title" data-testid="input-map-title" value={form.mapTitle ?? ""} onChange={(event) => patch("mapTitle", event.target.value || null)} className="h-11 rounded-none border-border bg-card" placeholder="Portón de entrada personalizado" />
                     </div>
                     <div className="space-y-2">
                       <Label htmlFor="portfolio-map-description" className="text-[10px] font-bold uppercase tracking-[0.16em]">Descripción del pin</Label>
                       <Textarea id="portfolio-map-description" data-testid="textarea-map-description" value={form.mapDescription ?? ""} onChange={(event) => patch("mapDescription", event.target.value || null)} className="min-h-[100px] resize-y rounded-none border-border bg-card" placeholder="Una descripción breve del trabajo terminado." />
                     </div>
                     <div className="space-y-2">
                       <Label className="text-[10px] font-bold uppercase tracking-[0.16em]">Imagen del pin</Label>
                       <div className="flex flex-col gap-2 sm:flex-row">
                         <Input data-testid="input-map-image-url" value={form.mapImageUrl ?? ""} onChange={(event) => patch("mapImageUrl", event.target.value || null)} className="h-11 min-w-0 flex-1 rounded-none border-border bg-card" placeholder="Pega la URL o sube una imagen" />
                         <ImageUploadButton onUploaded={(url) => patch("mapImageUrl", url)} />
                       </div>
                     </div>
                    <div className="border border-border bg-card p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Google Business Profile</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        Guarda primero el proyecto con estado completado y el pin activo. Después podrás enviarlo a la ficha conectada de Google con la imagen, descripción y enlace público.
                      </p>
                      <Button
                        type="button"
                        data-testid="button-publish-google-business"
                        onClick={() => handleSave(true)}
                        disabled={isPending || !form.title.trim() || !form.city.trim() || form.installationStatus !== "completed" || !form.mapPublished}
                        className="mt-4 w-full gap-2 rounded-none text-[10px] font-bold uppercase tracking-[0.14em]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Guardar y publicar en Google Business
                      </Button>
                      {(form.installationStatus !== "completed" || !form.mapPublished) && (
                        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                          Requisitos: estado <strong>Completado</strong> y opción <strong>Publicar este trabajo en el mapa</strong> activada.
                        </p>
                      )}
                     </div>
                   </section>
                 )}
              </div>
              <aside className="hidden bg-secondary/30 p-5 lg:sticky lg:top-0 lg:block lg:h-fit lg:min-h-full xl:p-8">
                <LocalPreview form={form} relatedProductName={relatedProductName} relatedProductSlug={relatedProduct?.slug} projectSlug={project?.slug} />
              </aside>
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 flex-row items-center justify-between gap-3 border-t border-border bg-card px-5 py-3 sm:px-8">
          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
             {mode === "preview" ? <><Eye className="h-3.5 w-3.5 text-primary" /> La vista previa refleja el estado actual del formulario</> : <><Upload className="h-3.5 w-3.5 text-primary" /> Paso {activeStep} de {lastStep} · Las imágenes se pueden subir o enlazar</>}
          </div>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            <Button data-testid="button-cancel-portfolio" variant="outline" onClick={handleClose} className="rounded-none uppercase tracking-[0.14em] text-[10px]" disabled={isPending}>Cancelar</Button>
            {mode === "edit" && activeStep > 1 && (
              <Button type="button" data-testid="button-project-previous" variant="outline" onClick={goToPreviousStep} disabled={isPending} className="gap-2 rounded-none uppercase tracking-[0.14em] text-[10px]">
                <ChevronLeft className="h-3.5 w-3.5" /> Atrás
              </Button>
            )}
            {mode === "edit" && activeStep < lastStep && (
              <>
                <Button type="button" data-testid="button-save-portfolio-draft" variant="outline" onClick={() => handleSave()} disabled={isPending} className="gap-2 rounded-none uppercase tracking-[0.14em] text-[10px]">
                  <Save className="h-3.5 w-3.5" /> {isPending ? "Guardando…" : "Guardar borrador"}
                </Button>
                <Button type="button" data-testid="button-project-next" onClick={goToNextStep} disabled={isPending} className="gap-2 rounded-none uppercase tracking-[0.14em] text-[10px] font-bold">
                  Siguiente <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            {(mode === "preview" || (mode === "edit" && activeStep === lastStep)) && (
              <Button data-testid="button-save-portfolio" onClick={() => handleSave()} disabled={isPending} className="gap-2 rounded-none uppercase tracking-[0.14em] text-[10px] font-bold">
                <Save className="h-3.5 w-3.5" /> {isPending ? "Guardando…" : project ? "Guardar cambios" : "Crear proyecto"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}