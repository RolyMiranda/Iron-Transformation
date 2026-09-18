import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Maximize2, Ruler, X } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type GateCatalogItem = {
  id: number;
  code: string;
  slug: string;
  name: string;
  nameEn?: string | null;
  nameEs?: string | null;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  detailsEn?: string | null;
  detailsEs?: string | null;
  material?: string | null;
  imageUrl: string;
  detailImageUrls: string[];
  developmentImageUrls: string[];
};

function imageUrl(path: string) {
  return path.startsWith("http") ? path : `${BASE}${path}`;
}

export default function GateCatalogDetail() {
  const { slug = "" } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [gate, setGate] = useState<GateCatalogItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setActiveImage(0);
    setPreviewOpen(false);
    fetch(`${BASE}/api/gate-catalog/${encodeURIComponent(slug)}`)
      .then((response) => {
        if (response.status === 404) {
          setNotFound(true);
          return null;
        }
        if (!response.ok) throw new Error("Gate catalog unavailable");
        return response.json() as Promise<GateCatalogItem>;
      })
      .then((payload) => {
        if (active && payload) {
          if (payload.slug !== slug) {
            setLocation(`/gates/catalog/${payload.slug}`);
            return;
          }
          setGate(payload);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const images = useMemo(() => gate ? [gate.imageUrl, ...gate.detailImageUrls] : [], [gate]);

  useEffect(() => {
    if (!previewOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewOpen(false);
      if (event.key === "ArrowLeft") {
        setActiveImage((current) => (current - 1 + images.length) % images.length);
      }
      if (event.key === "ArrowRight") {
        setActiveImage((current) => (current + 1) % images.length);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewOpen, images.length]);
  const gateName = gate
    ? (isSpanish ? gate.nameEs ?? gate.nameEn ?? gate.name : gate.nameEn ?? gate.nameEs ?? gate.name)
    : "";
  const title = gate
    ? `${gateName} | ${gate.code} | Iron Transformation`
    : (isSpanish ? "Diseño de portón | Iron Transformation" : "Gate design | Iron Transformation");

  useSEO({
    title,
    description: gate
      ? (isSpanish ? gate.descriptionEs ?? gate.descriptionEn ?? "" : gate.descriptionEn ?? gate.descriptionEs ?? "")
      : (isSpanish ? "Ficha de diseño de portón con imágenes, detalles ornamentales y cotización directa." : "Gate design sheet with images, ornamental details, and direct quoting."),
    canonical: `https://irontransformation.com/gates/catalog/${slug}`,
  });

  if (loading) {
    return <div className="min-h-[70vh] animate-pulse bg-[#f2eee6]" aria-label={isSpanish ? "Cargando ficha" : "Loading design sheet"} />;
  }

  if (notFound || !gate) {
    return (
      <main className="min-h-[70vh] bg-[#f2eee6] px-6 py-24 text-[#292a26] sm:px-10 lg:px-20">
        <div className="mx-auto max-w-4xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{isSpanish ? "Catálogo de portones" : "Gate catalog"}</p>
          <h1 className="mt-5 text-5xl tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{isSpanish ? "Diseño no encontrado." : "Design not found."}</h1>
          <Link href="/gates#gate-catalog" className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250]">
            <ArrowLeft className="h-4 w-4" /> {isSpanish ? "Volver al catálogo" : "Back to catalog"}
          </Link>
        </div>
      </main>
    );
  }

  const description = isSpanish ? gate.descriptionEs ?? gate.descriptionEn : gate.descriptionEn ?? gate.descriptionEs;
  const details = isSpanish ? gate.detailsEs ?? gate.detailsEn : gate.detailsEn ?? gate.detailsEs;
  const goToImage = (direction: number) => {
    setActiveImage((current) => (current + direction + images.length) % images.length);
  };
  const materialLabel = isSpanish ? "Aluminio" : "Aluminum";

  return (
    <main className="bg-[#f2eee6] text-[#292a26]">
      <section className="border-b border-[#d7d0c4] px-5 pb-16 pt-28 sm:px-8 lg:px-20 lg:pb-24">
        <div className="mx-auto max-w-[1480px]">
          <Link href="/gates#gate-catalog" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250] hover:text-[#c87c3e]">
            <ArrowLeft className="h-4 w-4" /> {isSpanish ? "Volver al catálogo" : "Back to catalog"}
          </Link>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-16">
            <div>
              <div className="relative overflow-hidden border border-[#d7d0c4] bg-white">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="group flex aspect-[4/3] w-full cursor-zoom-in items-center justify-center p-3 sm:p-8"
                  aria-label={isSpanish ? "Abrir vista previa de todas las imágenes" : "Open preview of all images"}
                >
                  <img src={imageUrl(images[activeImage])} alt={`${gate.name} — ${gate.code}`} className="h-full w-full object-contain" />
                  <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-2 bg-[#292a26]/85 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.13em] text-[#f2eee6] opacity-0 transition-opacity group-hover:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5" /> {isSpanish ? "Ver todas" : "View all"}
                  </span>
                </button>
                {images.length > 1 && (
                  <>
                    <button type="button" onClick={() => goToImage(-1)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-[#d7d0c4] bg-[#f2eee6]/90 hover:border-[#c87c3e]" aria-label={isSpanish ? "Imagen anterior" : "Previous image"}><ChevronLeft className="h-4 w-4" /></button>
                    <button type="button" onClick={() => goToImage(1)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-[#d7d0c4] bg-[#f2eee6]/90 hover:border-[#c87c3e]" aria-label={isSpanish ? "Imagen siguiente" : "Next image"}><ChevronRight className="h-4 w-4" /></button>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
                  {images.map((image, index) => (
                     <button type="button" key={image} onClick={() => { setActiveImage(index); setPreviewOpen(true); }} className={`aspect-[4/3] overflow-hidden border bg-white p-1 ${index === activeImage ? "border-[#c87c3e]" : "border-[#d7d0c4]"}`} aria-label={`${isSpanish ? "Abrir imagen" : "Open image"} ${index + 1}`}>
                      <img src={imageUrl(image)} alt="" className="h-full w-full object-contain" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-3 text-[10px] uppercase tracking-[0.15em] text-[#8c857b]">{activeImage + 1} / {images.length} · {isSpanish ? "Vista del diseño y detalles" : "Design and detail views"}</p>
            </div>

            <div>
              <div className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#c87c3e]">{gate.code}</div>
              <h1 className="mt-5 max-w-xl text-5xl leading-[0.92] tracking-[-0.06em] sm:text-7xl" style={{ fontFamily: "Georgia, serif" }}>{gateName}</h1>
              <div className="mt-7 h-px w-16 bg-[#c87c3e]" />
              <p className="mt-7 max-w-xl text-[16px] leading-7 text-[#68645d]">{description}</p>

              <div className="mt-9 grid gap-5 border-y border-[#d7d0c4] py-6 sm:grid-cols-2">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#a27250]">{isSpanish ? "Material" : "Material"}</div>
                  <div className="mt-2 text-sm font-semibold">{materialLabel}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#a27250]">{isSpanish ? "Referencia" : "Reference"}</div>
                  <div className="mt-2 flex items-center gap-2 text-sm font-semibold"><Ruler className="h-4 w-4 text-[#c87c3e]" /> {isSpanish ? "Medidas sobre tu propiedad" : "Measured for your property"}</div>
                </div>
              </div>

              <h2 className="mt-9 text-[11px] font-bold uppercase tracking-[0.18em] text-[#a27250]">{isSpanish ? "Detalles ornamentales" : "Ornamental details"}</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#68645d]">{details}</p>
              {gate.developmentImageUrls.length > 0 && (
                <section className="mt-8 border-y border-[#d7d0c4] py-6">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#a27250]">{isSpanish ? "Desarrollo y nuevos ornamentos" : "Development and new ornaments"}</h3>
                  <p className="mt-2 max-w-xl text-xs leading-5 text-[#68645d]">
                    {isSpanish ? "Avances, variantes y detalles adicionales de este diseño." : "Progress, variants, and additional details for this design."}
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {gate.developmentImageUrls.map((image, index) => (
                      <img key={`${image}-${index}`} src={imageUrl(image)} alt={`${gateName} — ${isSpanish ? "desarrollo" : "development"} ${index + 1}`} className="w-full border border-[#d7d0c4] bg-white object-contain" loading="lazy" />
                    ))}
                  </div>
                </section>
              )}
              <ul className="mt-5 space-y-3 text-sm text-[#292a26]">
                <li className="flex items-start gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#c87c3e]" />{isSpanish ? "Las proporciones se adaptan a la abertura sin perder el lenguaje de este diseño." : "The proportions can adapt to the opening without losing this design's character."}</li>
                <li className="flex items-start gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#c87c3e]" />{isSpanish ? "El acabado de aluminio y el sistema de apertura se definen para cada propiedad." : "The aluminum finish and opening system are specified for each property."}</li>
              </ul>

              <Link href={`/quote?service=gates&gate_code=${encodeURIComponent(gate.code)}&gate_name=${encodeURIComponent(gateName)}&page_source=gate-design-sheet`} className="mt-9 inline-flex min-h-14 items-center justify-center gap-3 bg-[#292a26] px-7 text-[10px] font-bold uppercase tracking-[0.17em] text-[#f2eee6] hover:bg-[#41423c]">
                {isSpanish ? "Cotizar este portón" : "Quote this gate"} <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      {previewOpen && images.length > 0 && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#171815]/95 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={isSpanish ? "Vista previa de imágenes" : "Image preview"}
          onClick={() => setPreviewOpen(false)}
        >
          <div className="flex max-h-full w-full max-w-6xl flex-col" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between gap-4 text-[#f2eee6]">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#e5a05e]">{gate.code}</p>
                <p className="mt-1 text-sm">{gateName}</p>
              </div>
              <button type="button" onClick={() => setPreviewOpen(false)} className="inline-flex h-10 w-10 items-center justify-center border border-[#6b6b62] hover:border-[#e5a05e]" aria-label={isSpanish ? "Cerrar vista previa" : "Close preview"}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center border border-[#4c4d46] bg-[#f2eee6] p-3 sm:p-8">
              <img src={imageUrl(images[activeImage])} alt={`${gateName} — ${activeImage + 1}`} className="max-h-[68vh] w-full object-contain" />
              {images.length > 1 && (
                <>
                  <button type="button" onClick={() => goToImage(-1)} className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#d7d0c4] bg-[#f2eee6]/90 text-[#292a26] hover:border-[#c87c3e]" aria-label={isSpanish ? "Imagen anterior" : "Previous image"}><ChevronLeft className="h-5 w-5" /></button>
                  <button type="button" onClick={() => goToImage(1)} className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#d7d0c4] bg-[#f2eee6]/90 text-[#292a26] hover:border-[#c87c3e]" aria-label={isSpanish ? "Imagen siguiente" : "Next image"}><ChevronRight className="h-5 w-5" /></button>
                </>
              )}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
              {images.map((image, index) => (
                <button type="button" key={`preview-${image}`} onClick={() => setActiveImage(index)} className={`aspect-[4/3] overflow-hidden border bg-[#f2eee6] p-1 ${index === activeImage ? "border-[#e5a05e]" : "border-[#4c4d46]"}`} aria-label={`${isSpanish ? "Ver imagen" : "View image"} ${index + 1}`}>
                  <img src={imageUrl(image)} alt="" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-[0.15em] text-[#a8a398]">{activeImage + 1} / {images.length} · {isSpanish ? "Todas las imágenes del diseño" : "All design images"}</p>
          </div>
        </div>
      )}
    </main>
  );
}