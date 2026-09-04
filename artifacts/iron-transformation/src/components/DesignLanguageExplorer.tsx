import { useState } from "react";
import { ArrowRight, Check, Compass, Ruler } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ImagePreview } from "@/components/ImagePreview";

export type DesignLanguageId =
  | "Modern Minimalist"
  | "Classic Ornamental"
  | "Mediterranean"
  | "Industrial";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const designAsset = (name: string) => `${BASE}/design-library/${name}`;

interface DesignLanguageOption {
  id: DesignLanguageId;
  assetKey: keyof DesignLanguageAssetUrls;
  image: string;
  en: { name: string; descriptor: string; detail: string };
  es: { name: string; descriptor: string; detail: string };
}

export interface DesignLanguageAssetUrls {
  modernMinimalist?: string;
  classicOrnamental?: string;
  mediterranean?: string;
  industrial?: string;
  staircase?: string;
  doubleGate?: string;
  gateFence?: string;
  pedestrianGate?: string;
}

const DESIGN_LANGUAGE_OPTIONS: DesignLanguageOption[] = [
  {
    id: "Modern Minimalist",
    assetKey: "modernMinimalist",
    image: designAsset("geometric-insert.jpg"),
    en: {
      name: "Quiet geometry",
      descriptor: "Modern Minimalist",
      detail: "Long lines, controlled proportions, and a single gesture instead of visual noise.",
    },
    es: {
      name: "Geometría serena",
      descriptor: "Minimalismo moderno",
      detail: "Líneas largas, proporciones controladas y un solo gesto en lugar de ruido visual.",
    },
  },
  {
    id: "Classic Ornamental",
    assetKey: "classicOrnamental",
    image: designAsset("ornamental-vertical.jpg"),
    en: {
      name: "Ornamental rhythm",
      descriptor: "Classic Ornamental",
      detail: "Relief, repetition, and a centered motif that gives an entrance its memory.",
    },
    es: {
      name: "Ritmo ornamental",
      descriptor: "Ornamental clásico",
      detail: "Relieve, repetición y un motivo central que le da memoria a la entrada.",
    },
  },
  {
    id: "Mediterranean",
    assetKey: "mediterranean",
    image: designAsset("scrollwork-s.jpg"),
    en: {
      name: "Forged movement",
      descriptor: "Mediterranean",
      detail: "Curves with a human trace—more garden, less ornament for ornament’s sake.",
    },
    es: {
      name: "Movimiento forjado",
      descriptor: "Mediterráneo",
      detail: "Curvas con una huella humana: más jardín, menos adorno por adorno.",
    },
  },
  {
    id: "Industrial",
    assetKey: "industrial",
    image: designAsset("twisted-window-grille.jpg"),
    en: {
      name: "Tactile structure",
      descriptor: "Industrial",
      detail: "Hammered texture and honest connections that let the making stay visible.",
    },
    es: {
      name: "Estructura táctil",
      descriptor: "Industrial",
      detail: "Textura martillada y uniones honestas que dejan visible la fabricación.",
    },
  },
];

const INSTALLATION_REFERENCES: Array<{
  assetKey: keyof DesignLanguageAssetUrls;
  image: string;
  en: string;
  es: string;
}> = [
  {
    assetKey: "staircase",
    image: designAsset("staircase-installation.jpg"),
    en: "Installed staircase",
    es: "Escalera instalada",
  },
  {
    assetKey: "doubleGate",
    image: designAsset("ornamental-double-gate.jpg"),
    en: "Double gate reference",
    es: "Referencia de portón doble",
  },
  {
    assetKey: "gateFence",
    image: designAsset("gate-and-fence-study.jpg"),
    en: "Gate and fence study",
    es: "Estudio de portón y cerca",
  },
  {
    assetKey: "pedestrianGate",
    image: designAsset("ornamental-pedestrian-gate.jpg"),
    en: "Pedestrian gate reference",
    es: "Referencia de portón peatonal",
  },
];

export interface DesignLanguageExplorerProps {
  selectedId?: DesignLanguageId | string;
  onSelect?: (id: DesignLanguageId) => void;
  serviceSlug?: string;
  compact?: boolean;
  showInstallations?: boolean;
  assetUrls?: DesignLanguageAssetUrls;
}

export default function DesignLanguageExplorer({
  selectedId,
  onSelect,
  serviceSlug,
  compact = false,
  showInstallations = false,
  assetUrls,
}: DesignLanguageExplorerProps) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [localSelected, setLocalSelected] = useState<DesignLanguageId | string>(selectedId ?? "");
  const activeId = selectedId ?? localSelected;
  const activeOption = DESIGN_LANGUAGE_OPTIONS.find((option) => option.id === activeId) ?? DESIGN_LANGUAGE_OPTIONS[0];
  const activeCopy = isSpanish ? activeOption.es : activeOption.en;
  const designLanguageOptions = DESIGN_LANGUAGE_OPTIONS.map((option) => ({
    ...option,
    image: assetUrls?.[option.assetKey] || option.image,
  }));
  const installationReferences = INSTALLATION_REFERENCES.map((reference) => ({
    ...reference,
    image: assetUrls?.[reference.assetKey] || reference.image,
  }));
  const copy = {
    eyebrow: isSpanish ? "Lenguaje de diseño" : "Design language",
    title: serviceSlug === "gates"
      ? (isSpanish ? "Elige el gesto de tu llegada." : "Choose the gesture of your arrival.")
      : (isSpanish ? "La forma empieza con una decisión." : "Form starts with a decision."),
    intro: serviceSlug === "gates"
      ? (isSpanish
        ? "No partimos de un catálogo. Componemos líneas, ritmo y detalle para que el portón pertenezca a la arquitectura."
        : "We do not start with a catalog. We compose line, rhythm, and detail so the gate belongs to the architecture.")
      : (isSpanish
        ? "Estas referencias ayudan a nombrar una dirección antes de hablar de medidas y acabado."
        : "These references help name a direction before we talk about measurements and finish."),
    selected: isSpanish ? "Dirección seleccionada" : "Selected direction",
    detail: isSpanish ? activeCopy.detail : activeCopy.detail,
    installEyebrow: isSpanish ? "Referencias en contexto" : "References in context",
    installTitle: isSpanish ? "La pieza cambia cuando encuentra su lugar." : "The piece changes when it finds its place.",
    installBody: isSpanish
      ? "Las imágenes de abajo son referencias visuales. No las presentamos como trabajos terminados de Iron Transformation."
      : "The images below are visual references. We are not presenting them as completed Iron Transformation projects.",
    cta: isSpanish ? "Llevar esta dirección a mi brief" : "Bring this direction to my brief",
  };

  const handleSelect = (id: DesignLanguageId) => {
    setLocalSelected(id);
    onSelect?.(id);
  };

  return (
    <section
      id={serviceSlug ? `design-language-${serviceSlug}` : "design-language"}
      className={compact ? "mt-8" : "border-t border-[#d7d0c4] bg-[#e8e1d7] px-5 py-16 sm:px-8 md:px-12 lg:px-20 lg:py-20"}
      data-testid={`section-design-language${serviceSlug ? `-${serviceSlug}` : ""}`}
    >
      <div className={compact ? "" : "mx-auto max-w-7xl"}>
        {!compact && (
          <div className="mb-9 flex flex-col justify-between gap-6 border-b border-[#cfc6b8] pb-8 md:flex-row md:items-end">
            <div>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.24em] text-[#a27250]">
                <span className="h-px w-8 bg-[#c87c3e]" />
                {copy.eyebrow}
              </div>
              <h2 className="mt-4 max-w-2xl text-4xl leading-[0.94] tracking-[-0.06em] text-[#292a26] sm:text-6xl" style={{ fontFamily: "Georgia, serif" }}>
                {copy.title}
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#68645d]">{copy.intro}</p>
          </div>
        )}

        {compact && (
          <div className="mb-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">
            <Compass className="h-4 w-4" />
            {copy.eyebrow}
          </div>
        )}

        <div className={compact ? "grid gap-5" : "grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-start"}>
          <div className={compact ? "grid gap-3 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2"}>
            {designLanguageOptions.map((option, index) => {
              const optionCopy = isSpanish ? option.es : option.en;
              const isSelected = activeId === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleSelect(option.id)}
                  className={`group relative overflow-hidden border text-left transition-transform duration-300 hover:-translate-y-1 ${isSelected ? "border-[#c87c3e] bg-[#f2eee6] shadow-[6px_6px_0_#dca56f]" : "border-[#d0c7b9] bg-[#f2eee6]"}`}
                  data-testid={`button-design-language-${index}`}
                  aria-pressed={isSelected}
                >
                  <div className="relative aspect-[5/8] overflow-hidden bg-[#c4bdb1]">
                    <img src={option.image} alt={`${optionCopy.name} ironwork reference`} width={1600} height={2688} loading="lazy" decoding="async" className={`h-full w-full object-contain transition-all duration-500 ${isSelected ? "" : "grayscale-[25%] opacity-85 group-hover:grayscale-0 group-hover:opacity-100"}`} />
                    <span className="absolute left-3 top-3 flex h-7 w-7 items-center justify-center bg-[#f2eee6] text-[10px] font-bold text-[#c87c3e]">0{index + 1}</span>
                    {isSelected && <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#c87c3e] text-[#292a26]"><Check className="h-4 w-4" /></span>}
                  </div>
                  <div className="p-4">
                    <div className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#a27250]">{optionCopy.descriptor}</div>
                    <div className="mt-2 text-xl font-semibold tracking-[-0.03em] text-[#292a26]" style={{ fontFamily: "Georgia, serif" }}>{optionCopy.name}</div>
                    {!compact && <p className="mt-2 text-[11px] leading-5 text-[#68645d]">{optionCopy.detail}</p>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border border-[#292a26] bg-[#292a26] p-6 text-[#f2eee6] sm:p-7">
            <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">
              <Ruler className="h-3.5 w-3.5" />
              {copy.selected}
            </div>
            <div className="mt-5 text-3xl leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{activeCopy.name}</div>
            <p className="mt-4 text-sm leading-6 text-[#c8c2b8]">{copy.detail}</p>
            {onSelect && (
              <div className="mt-6 border-t border-[#484a42] pt-5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#aaa69b]">
                {isSpanish ? "Se guardará en tu brief" : "This will be saved to your brief"}
              </div>
            )}
          </div>
        </div>

        {showInstallations && (
          <div className="mt-14 border-t border-[#cfc6b8] pt-10">
            <div className="grid gap-7 lg:grid-cols-[0.66fr_1.34fr] lg:items-end">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{copy.installEyebrow}</div>
                <h3 className="mt-4 max-w-md text-3xl leading-[0.96] tracking-[-0.05em] text-[#292a26] sm:text-4xl" style={{ fontFamily: "Georgia, serif" }}>{copy.installTitle}</h3>
                <p className="mt-4 max-w-sm text-sm leading-6 text-[#68645d]">{copy.installBody}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {installationReferences.map((reference, index) => (
                  <figure key={reference.image} className="border border-[#d0c7b9] bg-[#f2eee6] p-1.5" data-testid={`figure-design-reference-${index}`}>
                    <ImagePreview
                      src={reference.image}
                      alt={isSpanish ? reference.es : reference.en}
                      className="group block overflow-hidden"
                      imageClassName="aspect-[5/8] w-full bg-[#c4bdb1] object-contain"
                    />
                    <figcaption className="px-1.5 py-2 text-[9px] font-bold uppercase leading-4 tracking-[0.12em] text-[#68645d]">{isSpanish ? reference.es : reference.en}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
            {!compact && (
              <a href="#request-estimate" className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e] hover:text-[#a86530]" data-testid="link-design-language-brief">
                {copy.cta} <ArrowRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}