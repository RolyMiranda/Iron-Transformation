import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";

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

  if (!loading && gates.length === 0) return null;
  const gateName = (gate: GateCatalogItem) => isSpanish ? gate.nameEs ?? gate.nameEn ?? gate.name : gate.nameEn ?? gate.nameEs ?? gate.name;
  const materialLabel = () => isSpanish ? "Aluminio" : "Aluminum";

  return (
    <>
      <section
        id="gate-catalog"
        className="border-t px-5 py-12 sm:px-8 md:px-12 lg:px-20 lg:py-16"
        style={{ borderColor: "#d7d0c4", background: "#292a26", color: "#f2eee6" }}
        data-testid="section-gate-catalog"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-5 border-b border-[#4c4d46] pb-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#e5a05e]">
                {isSpanish ? "Catálogo de diseños" : "Design catalog"}
              </div>
              <h2 className="mt-4 text-4xl leading-[0.94] tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                {isSpanish ? "Elige un diseño. Cotiza por código." : "Choose a design. Quote it by code."}
              </h2>
            </div>
            <div className="max-w-sm">
              <p className="text-sm leading-6 text-[#c8c2b8]">
              {isSpanish
                ? "Cada portón tiene un código único para que podamos hablar del mismo diseño, incluso cuando adaptemos medidas, acabado y automatización."
                : "Every gate has a unique code so we can discuss the same design while adapting dimensions, finish, and automation."}
              </p>
              <Link href="/gates/portfolio" className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e5a05e] hover:text-white">
                {isSpanish ? "Ver instalaciones reales" : "View real installations"} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => <div key={index} className="aspect-[4/5] animate-pulse bg-[#3c3d37]" />)}
            </div>
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {gates.map((gate) => (
                <article key={gate.id} className="group overflow-hidden border border-[#4c4d46] bg-[#34352f]" data-testid={`card-gate-catalog-${gate.code.replace(/\s+/g, "-")}`}>
                  <Link href={`/gates/catalog/${gate.slug}`} className="block text-left">
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#f2eee6] p-2">
                      <img src={imageUrl(gate.imageUrl)} alt={englishImageAlt(gate)} className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" decoding="async" />
                      <span className="absolute left-3 top-3 bg-[#f2eee6] px-2 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[#292a26]">{gate.code}</span>
                    </div>
                    <div className="p-4">
                      <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#e5a05e]">{materialLabel()}</div>
                      <h3 className="mt-2 min-h-12 text-xl leading-tight" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{gateName(gate)}</h3>
                      <p className="mt-3 line-clamp-3 text-xs leading-5 text-[#c8c2b8]">{isSpanish ? gate.descriptionEs ?? gate.descriptionEn : gate.descriptionEn ?? gate.descriptionEs}</p>
                      <div className="mt-4 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#e5a05e]">
                        {isSpanish ? "Ver ficha y detalles" : "View design sheet"} <ArrowUpRight className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  </Link>
                  <div className="border-t border-[#4c4d46] px-4 py-3">
                    <Link href={`/quote?service=gates&gate_code=${encodeURIComponent(gate.code)}&gate_name=${encodeURIComponent(gateName(gate))}&page_source=gate-catalog`} className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#e5a05e] hover:text-white">
                      {isSpanish ? "Cotizar este diseño" : "Quote this design"} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}