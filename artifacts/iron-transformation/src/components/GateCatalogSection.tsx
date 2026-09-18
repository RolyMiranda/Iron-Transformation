import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type GateCatalogItem = {
  id: number;
  code: string;
  name: string;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  material?: string | null;
  imageUrl: string;
  detailImageUrls: string[];
  isFeatured: boolean;
};

function imageUrl(path: string) {
  return path.startsWith("http") ? path : `${BASE}${path}`;
}

export default function GateCatalogSection() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [gates, setGates] = useState<GateCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GateCatalogItem | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`${BASE}/api/gate-catalog`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Catalog unavailable")))
      .then((payload: { gates?: GateCatalogItem[] }) => {
        if (active) setGates(payload.gates ?? []);
      })
      .catch(() => {
        if (active) setGates([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openGate = (gate: GateCatalogItem) => {
    setSelected(gate);
    setSelectedImage(0);
  };

  if (!loading && gates.length === 0) return null;

  return (
    <>
      <section
        id="gate-catalog"
        className="border-t px-5 py-20 sm:px-8 md:px-12 lg:px-20"
        style={{ borderColor: "#d7d0c4", background: "#292a26", color: "#f2eee6" }}
        data-testid="section-gate-catalog"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 border-b border-[#4c4d46] pb-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#e5a05e]">
                {isSpanish ? "Catálogo de diseños" : "Design catalog"}
              </div>
              <h2 className="mt-4 text-4xl leading-[0.94] tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                {isSpanish ? "Elige un diseño. Cotiza por código." : "Choose a design. Quote it by code."}
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#c8c2b8]">
              {isSpanish
                ? "Cada portón tiene un código único para que podamos hablar del mismo diseño, incluso cuando adaptemos medidas, acabado y automatización."
                : "Every gate has a unique code so we can discuss the same design while adapting dimensions, finish, and automation."}
            </p>
          </div>

          {loading ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => <div key={index} className="aspect-[4/5] animate-pulse bg-[#3c3d37]" />)}
            </div>
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {gates.map((gate) => (
                <article key={gate.id} className="group overflow-hidden border border-[#4c4d46] bg-[#34352f]" data-testid={`card-gate-catalog-${gate.code.replace(/\s+/g, "-")}`}>
                  <button type="button" onClick={() => openGate(gate)} className="block w-full text-left">
                    <div className="relative aspect-[4/5] overflow-hidden bg-[#e8e1d7]">
                      <img src={imageUrl(gate.imageUrl)} alt={gate.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" decoding="async" />
                      <span className="absolute left-3 top-3 bg-[#f2eee6] px-2 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[#292a26]">{gate.code}</span>
                    </div>
                    <div className="p-4">
                      <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#e5a05e]">{gate.material ?? (isSpanish ? "Diseño a medida" : "Custom design")}</div>
                      <h3 className="mt-2 min-h-12 text-xl leading-tight" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{gate.name}</h3>
                      <p className="mt-3 line-clamp-3 text-xs leading-5 text-[#c8c2b8]">{isSpanish ? gate.descriptionEs ?? gate.descriptionEn : gate.descriptionEn ?? gate.descriptionEs}</p>
                    </div>
                  </button>
                  <div className="border-t border-[#4c4d46] px-4 py-3">
                    <Link href={`/quote?service=gates&gate_code=${encodeURIComponent(gate.code)}&gate_name=${encodeURIComponent(gate.name)}&page_source=gate-catalog`} className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#e5a05e] hover:text-white">
                      {isSpanish ? "Cotizar este diseño" : "Quote this design"} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#171815]/95 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={selected.name} onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <button type="button" onClick={() => setSelected(null)} aria-label={isSpanish ? "Cerrar" : "Close"} className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center border border-[#77786e] text-[#f2eee6] hover:border-[#e5a05e] hover:text-[#e5a05e]"><X className="h-5 w-5" /></button>
          <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-6xl flex-col gap-4">
            <div className="min-h-0 flex-1 text-center">
              <img src={imageUrl([selected.imageUrl, ...selected.detailImageUrls][selectedImage])} alt={`${selected.name} ${selected.code}`} className="mx-auto block max-h-[calc(100dvh-10rem)] max-w-full object-contain" />
            </div>
            <div className="flex items-center justify-between gap-4 text-[#f2eee6]">
              <button type="button" onClick={() => setSelectedImage((current) => (current - 1 + 1 + selected.detailImageUrls.length) % (1 + selected.detailImageUrls.length))} className="flex h-10 w-10 items-center justify-center border border-[#77786e] hover:border-[#e5a05e]" aria-label={isSpanish ? "Imagen anterior" : "Previous image"}><ChevronLeft className="h-4 w-4" /></button>
              <div className="text-center">
                <div className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#e5a05e]">{selected.code}</div>
                <div className="mt-1 text-xs uppercase tracking-[0.12em]">{selectedImage + 1} / {1 + selected.detailImageUrls.length}</div>
              </div>
              <button type="button" onClick={() => setSelectedImage((current) => (current + 1) % (1 + selected.detailImageUrls.length))} className="flex h-10 w-10 items-center justify-center border border-[#77786e] hover:border-[#e5a05e]" aria-label={isSpanish ? "Imagen siguiente" : "Next image"}><ChevronRight className="h-4 w-4" /></button>
            </div>
            <Link href={`/quote?service=gates&gate_code=${encodeURIComponent(selected.code)}&gate_name=${encodeURIComponent(selected.name)}&page_source=gate-catalog`} className="mx-auto inline-flex min-h-12 items-center justify-center gap-2 bg-[#e5a05e] px-6 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26]">
              {isSpanish ? "Cotizar este diseño" : "Quote this design"} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </>
  );
}