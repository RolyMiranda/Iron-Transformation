import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { getHomeGateRotationSlot, selectHomeGateModels } from "@/lib/gateCatalogRotation";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type GateCatalogItem = {
  id: number;
  code: string;
  slug: string;
  name: string;
  nameEn?: string | null;
  nameEs?: string | null;
  imageUrl: string;
  material?: string | null;
};

function imageUrl(path: string) {
  return path.startsWith("http") ? path : `${BASE}${path}`;
}

export default function GateCatalogPromoSection() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [gates, setGates] = useState<GateCatalogItem[]>([]);
  const [activeRotationSlot, setActiveRotationSlot] = useState(() => getHomeGateRotationSlot());
  const visibleGates = useMemo(
    () => selectHomeGateModels(gates, activeRotationSlot),
    [activeRotationSlot, gates],
  );

  useEffect(() => {
    let active = true;
    fetch(`${BASE}/api/gate-catalog`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Catalog unavailable")))
      .then((payload: { gates?: GateCatalogItem[] }) => {
        if (active) setGates(payload.gates ?? []);
      })
      .catch(() => {
        if (active) setGates([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextSlot = getHomeGateRotationSlot();
      setActiveRotationSlot((currentSlot) => currentSlot === nextSlot ? currentSlot : nextSlot);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (visibleGates.length === 0) return null;
  const gateName = (gate: GateCatalogItem) => isSpanish ? gate.nameEs ?? gate.nameEn ?? gate.name : gate.nameEn ?? gate.nameEs ?? gate.name;

  return (
    <section
      id="gate-design-catalog"
      className="border-t border-[#4f5149] bg-[#34352f] px-5 py-16 text-[#f2eee6] sm:px-8 lg:px-12 lg:py-24"
      data-testid="section-home-gate-catalog"
    >
      <div className="mx-auto max-w-[1480px]">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">
              <span className="h-px w-8 bg-[#c87c3e]" />
              {isSpanish ? "02 / Diseños de portones" : "02 / Gate designs"}
            </div>
            <h2 className="mt-5 max-w-xl text-[42px] font-semibold leading-[0.93] tracking-[-0.06em] sm:text-[58px]" style={{ fontFamily: "Georgia, serif" }}>
              {isSpanish ? <>Empieza con un diseño. <em className="font-normal text-[#e5a05e]">Cotiza con claridad.</em></> : <>Start with a design. <em className="font-normal text-[#e5a05e]">Quote with clarity.</em></>}
            </h2>
            <p className="mt-6 max-w-md text-[13px] leading-6 text-[#c8c2b8]">
              {isSpanish
                  ? "Explora diseños de portones con códigos únicos. La selección destacada cambia cada dos horas; el catálogo completo sigue disponible."
                  : "Browse gate designs with unique catalog codes. The featured selection changes every two hours; the full catalog is always available."}
            </p>
              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-[#aaa69b]" data-testid="text-home-gate-rotation">
                {isSpanish
                  ? `${visibleGates.length} diseños destacados · rotación cada 2 horas`
                  : `${visibleGates.length} featured designs · rotates every 2 hours`}
              </p>
            <Link href="/gates#gate-catalog" className="mt-7 inline-flex items-center gap-2 border-b border-[#e5a05e] pb-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#e5a05e] hover:text-white">
                {isSpanish ? "Ver catálogo completo" : "Explore the full catalog"} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {visibleGates.map((gate) => (
              <article key={gate.id} className="group overflow-hidden border border-[#5a5b53] bg-[#292a26]" data-testid={`card-home-gate-catalog-${gate.id}`}>
                <Link href={`/gates/catalog/${gate.slug}`} className="block">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#f2eee6] p-2">
                    <img src={imageUrl(gate.imageUrl)} alt={englishImageAlt(gate)} className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.04]" loading="lazy" decoding="async" />
                    <span className="absolute left-3 top-3 bg-[#f2eee6] px-2 py-1 font-mono text-[9px] font-bold tracking-[0.12em] text-[#292a26]">{gate.code}</span>
                  </div>
                  <div className="p-4">
                    <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#e5a05e]">{gate.material ?? (isSpanish ? "Diseño a medida" : "Custom design")}</div>
                    <h3 className="mt-2 min-h-12 text-base leading-tight sm:text-lg" style={{ fontFamily: "Georgia, serif" }}>{gateName(gate)}</h3>
                    <div className="mt-4 inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-[#c8c2b8] group-hover:text-[#e5a05e]">
                      {isSpanish ? "Cotizar este diseño" : "Quote this design"} <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}