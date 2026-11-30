import {
  getGetCatalogCrossReferencesQueryKey,
  useGetCatalogCrossReferences,
} from "@workspace/api-client-react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { ImagePreview } from "@/components/ImagePreview";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

type SourceType = "product" | "gate" | "fence" | "stair-railing" | "door-ornaments";

const CATEGORY_LABELS: Record<string, { en: string; es: string }> = {
  product: { en: "Catalog product", es: "Producto de catálogo" },
  gate: { en: "Gate", es: "Portón" },
  fence: { en: "Fence", es: "Cerca" },
  "stair-railing": { en: "Stair railing", es: "Barandal de escalera" },
};

const MATERIAL_LABELS: Record<string, { en: string; es: string }> = {
  iron: { en: "Iron", es: "Hierro" },
  aluminum: { en: "Aluminum", es: "Aluminio" },
  steel: { en: "Steel", es: "Acero" },
  bronze: { en: "Bronze", es: "Bronce" },
  brass: { en: "Brass", es: "Latón" },
  copper: { en: "Copper", es: "Cobre" },
  stainless: { en: "Stainless steel", es: "Acero inoxidable" },
  glass: { en: "Glass", es: "Vidrio" },
  wood: { en: "Wood", es: "Madera" },
};

export default function CatalogCrossReferences({
  sourceType,
  sourceSlug,
}: {
  sourceType: SourceType;
  sourceSlug?: string;
}) {
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const enabled = sourceType === "door-ornaments" || Boolean(sourceSlug);
  const params = { sourceType, ...(sourceSlug ? { sourceSlug } : {}) };
  const query = useGetCatalogCrossReferences(params, {
    query: {
      queryKey: getGetCatalogCrossReferencesQueryKey(params),
      enabled,
      staleTime: 60_000,
    },
  });
  const matches = query.data?.matches ?? [];

  if (query.isLoading || query.isError || !matches.length) return null;

  return (
    <section
      className="dark border-t border-border bg-secondary px-5 py-12 text-secondary-foreground sm:px-8 lg:px-20 lg:py-16"
      data-testid={`section-catalog-cross-references-${sourceType}`}
    >
      <div className="mx-auto max-w-7xl">
        <div className="border-b border-border pb-6">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
            {es ? "Coincidencias del catálogo" : "Catalog matches"}
          </div>
          <h2 className="mt-3 font-display text-3xl leading-tight tracking-[-0.04em] sm:text-4xl">
            {sourceType === "door-ornaments"
              ? es ? "Ornamentos disponibles para puertas" : "Ornaments available for doors"
              : es ? "Más diseños con un atributo compartido" : "More designs with a shared attribute"}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            {sourceType === "door-ornaments"
              ? es
                ? "Se muestran solo productos activos cuyo nombre coincide exactamente con una opción ornamental activa de puertas."
                : "Only active products whose names exactly match an active door ornament option appear here."
              : es
                ? "Referencias generadas desde los catálogos activos que comparten material. No se usan proyectos del portafolio."
                : "References are generated from active catalogs with a shared material. Portfolio projects are not used."}
          </p>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((item) => {
            const title = es
              ? item.titleEs ?? item.titleEn ?? item.title
              : item.titleEn ?? item.titleEs ?? item.title;
            const category = item.type === "product"
              ? item.category
              : CATEGORY_LABELS[item.type]?.[es ? "es" : "en"] ?? item.category;
            const matchLabel = item.matchAttribute === "option-name"
              ? `${es ? "Opción ornamental" : "Exact ornament option"}: ${item.matchValue}`
              : `${es ? "Material compartido" : "Shared material"}: ${
                  MATERIAL_LABELS[item.matchValue]?.[es ? "es" : "en"] ?? item.matchValue
                }`;

            return (
              <Link
                key={`${item.type}-${item.id}`}
                href={item.href}
                className="group overflow-hidden border border-border bg-card text-card-foreground transition-colors hover:border-primary"
                data-testid={`link-catalog-reference-${item.type}-${item.id}`}
              >
                {item.imageUrl ? (
                  <ImagePreview
                    src={asset(item.imageUrl)}
                    alt={title}
                    className="aspect-[4/3] w-full bg-background p-2"
                    imageClassName="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center bg-background text-xs text-muted-foreground">
                    {es ? "Imagen próximamente" : "Image coming soon"}
                  </div>
                )}
                <div className="p-4">
                  <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
                    {category}
                  </div>
                  <h3 className="mt-2 text-lg font-semibold leading-tight">{title}</h3>
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">{matchLabel}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                    {es ? "Ver referencia" : "View reference"}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}