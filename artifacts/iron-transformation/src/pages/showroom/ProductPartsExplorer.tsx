import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { Image as ImageIcon, RotateCcw, ScanLine } from "lucide-react";
import type { Product } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import type { ProductTechnicalDetails } from "./model";
import { formatMeasure, productParts, technicalFacts } from "./product-parts";
import "./product-parts.css";

type ProductWithDetailImages = Product & { detailImageUrls?: string[]; sourceType?: string };

const captions = {
  en: {
    title: "Interactive parts view",
    hint: "Hover or focus to explore",
    touch: "Tap Explore parts to view",
    explore: "Explore parts",
    assemble: "Reassemble",
    replay: "Replay",
    measurements: "Technical details",
    dimensions: "Dimension status",
    pending: "To confirm",
    reference: "Design reference",
    confirmed: "Confirmed product dimensions",
    note: "Illustrative breakdown only. It does not indicate that welded parts are removable or replace approved fabrication drawings.",
    pattern: "Pattern reference",
    patternNote: "Pattern dimensions are separate from the finished product dimensions.",
    missing: "No catalog photo is available for this design yet.",
  },
  es: {
    title: "Despiece interactivo",
    hint: "Pasa el cursor o enfoca para explorar",
    touch: "Toca Explorar piezas para ver",
    explore: "Explorar piezas",
    assemble: "Reensamblar",
    replay: "Repetir",
    measurements: "Datos técnicos",
    dimensions: "Estado de las medidas",
    pending: "A confirmar",
    reference: "Referencia de diseño",
    confirmed: "Medidas del producto confirmadas",
    note: "Despiece ilustrativo. No indica que las piezas soldadas sean desmontables ni sustituye los planos aprobados de fabricación.",
    pattern: "Referencia del patrón",
    patternNote: "Las medidas del patrón son independientes de las dimensiones del producto terminado.",
    missing: "Este diseño todavía no tiene una foto disponible en el catálogo.",
  },
} as const;

const calloutPositions = [
  { x: 108, y: 118, tx: 142, anchor: "start" as const },
  { x: 692, y: 174, tx: 660, anchor: "end" as const },
  { x: 692, y: 358, tx: 660, anchor: "end" as const },
  { x: 108, y: 438, tx: 142, anchor: "start" as const },
];

export function ProductPartsExplorer({
  product,
  technicalDetails,
  locale = "en",
  compact = false,
}: {
  product: Product;
  technicalDetails?: ProductTechnicalDetails;
  locale?: "en" | "es";
  compact?: boolean;
}) {
  const copy = captions[locale];
  const productWithImages = product as ProductWithDetailImages;
  const image = product.imageUrls?.filter(Boolean)[0] || productWithImages.detailImageUrls?.filter(Boolean)[0] || "";
  const parts = useMemo(() => productParts(product.category), [product.category]);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const boardRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [selected, setSelected] = useState(0);
  const [unit, setUnit] = useState<"in" | "mm">("in");
  const prefersReducedMotion = reduceMotion ?? false;

  useEffect(() => {
    setActive(false);
    setPinned(false);
    setSelected(0);
    setUnit("in");
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    return () => {
      timers.current.forEach(window.clearTimeout);
      timers.current = [];
    };
  }, [product.id]);

  const clearSequence = () => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  };
  const startSequence = (keepOpen: boolean) => {
    clearSequence();
    setActive(true);
    setPinned(keepOpen);
    setSelected(0);
    if (prefersReducedMotion) return;
    parts.forEach((_, index) => {
      if (index === 0) return;
      timers.current.push(window.setTimeout(() => setSelected(index), 650 + index * 620));
    });
  };
  const reassemble = () => {
    clearSequence();
    setPinned(false);
    setActive(false);
    setSelected(0);
  };
  const choosePart = (index: number) => {
    clearSequence();
    setPinned(true);
    setActive(true);
    setSelected(index);
  };
  const handlePointerEnter = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && !pinned && image) startSequence(false);
  };
  const handlePointerLeave = () => {
    if (!pinned && !boardRef.current?.contains(document.activeElement)) reassemble();
  };
  const facts = technicalFacts(product, technicalDetails, locale, unit);
  const status = technicalDetails?.dimensions.status ?? "pending";
  const statusLabel = status === "confirmed" ? copy.confirmed : status === "reference" ? copy.reference : copy.pending;

  if (compact) {
    return (
      <div
        className={`parts-compact ${active ? "is-exploded" : ""}`}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocus={() => { if (!pinned && image) startSequence(false); }}
        aria-hidden="true"
      >
        {image ? (
          <>
            <img src={image} alt="" className="parts-original" loading="lazy" />
            <PartsSvg product={product} image={image} parts={parts} uid={uid} active={active} selected={selected} locale={locale} />
            <span className="parts-compact-label">{locale === "es" ? "Despiece" : "Parts view"}</span>
          </>
        ) : <ImageIcon className="m-auto size-8 text-muted-foreground" aria-hidden="true" />}
      </div>
    );
  }

  return (
    <section className="space-y-4" aria-labelledby={`parts-title-${uid}`} data-testid="product-parts-explorer">
      <div>
        <h3 id={`parts-title-${uid}`} className="text-base font-semibold">{copy.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {prefersReducedMotion ? copy.touch : copy.hint}
        </p>
      </div>
      <div
        ref={boardRef}
        className={`parts-visual ${active ? "is-exploded" : ""}`}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocus={() => { if (!pinned && image) startSequence(false); }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && !pinned) reassemble();
        }}
        tabIndex={-1}
      >
        {image ? (
          <>
            <img src={image} alt={englishImageAlt(product)} aria-hidden={active} className="parts-original" loading="lazy" />
            <PartsSvg product={product} image={image} parts={parts} uid={uid} active={active} selected={selected} locale={locale} />
            <div className="parts-badge"><span aria-hidden="true" />{locale === "es" ? "Vista explicativa" : "Illustrative view"}</div>
            <div className="parts-overlay-controls">
              <Button type="button" variant={pinned ? "default" : "secondary"} size="sm" onClick={() => pinned ? reassemble() : startSequence(true)}>
                {pinned ? <RotateCcw aria-hidden="true" /> : <ScanLine aria-hidden="true" />}
                {pinned ? copy.assemble : copy.explore}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted-foreground">
            <ImageIcon aria-hidden="true" className="size-8" />
            <p className="text-sm">{copy.missing}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {parts.map((part, index) => (
          <Button
            type="button"
            key={part.id}
            variant={active && selected === index ? "secondary" : "outline"}
            className="min-h-11 justify-start whitespace-normal text-left text-xs"
            aria-pressed={active && selected === index}
            onClick={() => choosePart(index)}
          >
            <span className="font-mono text-primary">{String(index + 1).padStart(2, "0")}</span>
            {part.title[locale]}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div aria-live="polite" className="min-w-0 flex-1 border-l-2 border-primary bg-primary/5 px-3 py-2">
          <p className="text-sm font-semibold">{parts[selected]?.title[locale]}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{parts[selected]?.description[locale]}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => startSequence(true)}>
          <RotateCcw aria-hidden="true" />{copy.replay}
        </Button>
      </div>

      <div className="border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/50 px-4 py-3">
          <div>
            <h4 className="text-sm font-semibold">{copy.measurements}</h4>
            <p className="mt-1 text-xs text-muted-foreground">{copy.dimensions}: {statusLabel}</p>
          </div>
          <div className="flex gap-1 rounded-md border border-border bg-background p-1" role="group" aria-label={locale === "es" ? "Unidades de medida" : "Measurement units"}>
            {(["in", "mm"] as const).map((measureUnit) => (
              <Button key={measureUnit} type="button" size="sm" variant={unit === measureUnit ? "secondary" : "ghost"} className="min-h-9 px-3" aria-pressed={unit === measureUnit} onClick={() => setUnit(measureUnit)}>
                {measureUnit}
              </Button>
            ))}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 px-4 py-2 text-sm sm:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label} className="border-b border-border py-3">
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="mt-1 break-words font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {technicalDetails?.patternReference && (
          <div className="border-t border-border bg-primary/5 px-4 py-3 text-sm">
            <p className="font-semibold">{copy.pattern}</p>
            <p className="mt-1">{formatMeasure(technicalDetails.patternReference.width, technicalDetails.patternReference.unit, technicalDetails.patternReference.unit, locale)} × {formatMeasure(technicalDetails.patternReference.height, technicalDetails.patternReference.unit, technicalDetails.patternReference.unit, locale)}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{copy.patternNote}</p>
          </div>
        )}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{copy.note}</p>
    </section>
  );
}

function PartsSvg({
  product,
  image,
  parts,
  uid,
  active,
  selected,
  locale,
}: {
  product: Product;
  image: string;
  parts: ReturnType<typeof productParts>;
  uid: string;
  active: boolean;
  selected: number;
  locale: "en" | "es";
}) {
  const category = product.category.toLowerCase();
  const family = category.includes("railing") || category.includes("barand")
    ? "rail"
    : category.includes("fenc") || category.includes("cerc")
      ? "fence"
      : category.includes("lighting") || category.includes("luminaire")
        ? "light"
        : category.includes("stair") || category.includes("escalera")
          ? "stairs"
          : "door";
  const maskShape = (mask: string) => {
    if (family === "door") {
      if (mask === "frame") return <><rect x="0" y="0" width="0.12" height="1" /><rect x="0.88" y="0" width="0.12" height="1" /><rect x="0.12" y="0" width="0.76" height="0.08" /><rect x="0.12" y="0.92" width="0.76" height="0.08" /></>;
      if (mask === "panel") return <rect x="0.12" y="0.08" width="0.76" height="0.84" />;
      if (mask === "hardware") return <rect x="0.73" y="0.35" width="0.12" height="0.25" />;
      return <><rect x="0.025" y="0.12" width="0.08" height="0.08" /><rect x="0.025" y="0.82" width="0.08" height="0.08" /><rect x="0.895" y="0.12" width="0.08" height="0.08" /><rect x="0.895" y="0.82" width="0.08" height="0.08" /></>;
    }
    if (family === "rail" || family === "fence") {
      if (mask === "posts") return <><rect x="0.02" y="0.08" width="0.1" height="0.82" /><rect x="0.88" y="0.08" width="0.1" height="0.82" /></>;
      if (mask === "rails") return <><rect x="0.08" y="0.03" width="0.84" height="0.12" /><rect x="0.08" y="0.84" width="0.84" height="0.12" /></>;
      if (mask === "infill") return <rect x="0.12" y="0.16" width="0.76" height="0.66" />;
      return <><rect x="0.03" y="0.9" width="0.16" height="0.08" /><rect x="0.81" y="0.9" width="0.16" height="0.08" /></>;
    }
    if (family === "light") {
      if (mask === "mount") return <rect x="0.12" y="0.04" width="0.76" height="0.15" />;
      if (mask === "light") return <rect x="0.35" y="0.25" width="0.3" height="0.5" />;
      if (mask === "housing") return <rect x="0.2" y="0.18" width="0.6" height="0.7" />;
      return <><rect x="0.12" y="0.84" width="0.76" height="0.12" /><rect x="0.12" y="0.04" width="0.76" height="0.08" /></>;
    }
    if (mask === "posts") return <rect x="0.03" y="0.05" width="0.94" height="0.9" />;
    if (mask === "rails") return <rect x="0.05" y="0.15" width="0.9" height="0.18" />;
    if (mask === "infill") return <rect x="0.08" y="0.34" width="0.84" height="0.48" />;
    return <rect x="0.02" y="0.84" width="0.96" height="0.14" />;
  };

  return (
    <svg
      className="parts-svg"
      viewBox="0 0 800 560"
      role="img"
      aria-hidden={!active}
      aria-label={`${product.name} — ${product.category} ${active ? (locale === "es" ? "despiece" : "exploded view") : ""}`}
    >
      <defs>
        {parts.map((part) => (
          <mask key={part.id} id={`${uid}-${part.mask}`} maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1">
            <rect width="1" height="1" fill="black" />
            <g fill="white">{maskShape(part.mask)}</g>
          </mask>
        ))}
      </defs>
      <ellipse cx="400" cy="500" rx="205" ry="10" className="parts-ground-shadow" />
      {parts.map((part, index) => (
        <g
          key={part.id}
          className={`parts-piece ${selected === index ? "part-selected" : ""}`}
          style={{ transform: `translate(${active ? part.dx : 0}px, ${active ? part.dy : 0}px)`, transitionDelay: active ? `${index * 130}ms` : "0ms" }}
        >
          <image href={image} x="235" y="30" width="330" height="462" preserveAspectRatio="xMidYMid meet" mask={`url(#${uid}-${part.mask})`} />
        </g>
      ))}
      <g className="parts-annotations">
        {parts.map((part, index) => {
          const point = calloutPositions[index] ?? calloutPositions[0];
          return (
            <g key={`callout-${part.id}`} className={selected === index ? "part-selected" : ""}>
              <circle cx={point.x} cy={point.y} r="16" className="part-number-disc" />
              <text x={point.x} y={point.y + 5} textAnchor="middle" className="part-number">{index + 1}</text>
              <text x={point.tx} y={point.y - 22} textAnchor={point.anchor} className="part-label">{part.title[locale]}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
