import { useMemo, useState } from "react";
import { ArrowLeft, AlertTriangle, Eye, Image as ImageIcon, Package, Search, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import {
  useGetWholesaleAdmin,
  useListOrnamentTechnicalSheets,
  type OrnamentTechnicalSheet,
  type WholesaleVariant,
} from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@workspace/iron-transformation-design-system/components/ui/empty";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { formatCents } from "@/lib/wholesale";

const DIMENSION_LABELS: Record<string, string> = {
  width: "Ancho",
  height: "Alto",
  depth: "Profundidad",
  diameter: "Diámetro",
  thickness: "Grosor",
};

function dimensionsFor(sheet: OrnamentTechnicalSheet): string {
  const values = Object.entries(sheet.dimensions ?? {})
    .filter(([, value]) => typeof value === "number" && value > 0)
    .map(([key, value]) => `${DIMENSION_LABELS[key] ?? key}: ${value}`);
  const extras = (sheet.additionalMeasurements ?? [])
    .filter((item) => item.label.trim() && item.value.trim())
    .map((item) => `${item.label}: ${item.value}`);
  const parts = [...values, ...extras];
  return parts.length ? `${parts.join(" · ")} ${sheet.units}` : "";
}

function productStatus(sheet: OrnamentTechnicalSheet, variant?: WholesaleVariant): string {
  if (!sheet.isActive) return "Ficha inactiva";
  if (!variant) return "Sin preparar para mayorista";
  if (variant.storage === "draft") return "Borrador mayorista";
  return variant.active ? "Mayorista activo" : "Mayorista pausado";
}

export default function AdminWholesalePreview() {
  const sheetsQuery = useListOrnamentTechnicalSheets();
  const wholesaleQuery = useGetWholesaleAdmin();
  const [search, setSearch] = useState("");

  const variantsBySheet = useMemo(() => {
    const variants = wholesaleQuery.data?.variants ?? [];
    return new Map<number, WholesaleVariant>(
      variants.flatMap((variant) => variant.technicalSheetId == null ? [] : [[variant.technicalSheetId, variant]]),
    );
  }, [wholesaleQuery.data?.variants]);

  const sheets = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return (sheetsQuery.data ?? []).filter((sheet) => {
      if (!normalized) return true;
      return [sheet.name, sheet.internalCode, sheet.pieceType, ...(sheet.materials ?? [])]
        .some((value) => value?.toLocaleLowerCase().includes(normalized));
    });
  }, [sheetsQuery.data, search]);

  const loading = sheetsQuery.isLoading || wholesaleQuery.isLoading;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 pb-16" data-testid="admin-wholesale-preview">
      <header className="flex flex-col gap-4 border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-eyebrow text-muted-foreground">Ornamentos al por mayor · Recogida local</span>
          <Badge variant="outline">Vista privada</Badge>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-4xl sm:text-5xl">Ornamentos de hierro, fabricados bajo pedido.</h1>
            <p className="mt-3 max-w-3xl text-muted-foreground">
              Así se verían tus ornamentos en el catálogo mayorista. Esta vista usa tus fichas existentes y no publica ni habilita pedidos.
            </p>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/admin/technical-sheets"><ArrowLeft /> Volver a ornamentos</Link>
          </Button>
        </div>
      </header>

      <Alert>
        <ShieldCheck />
        <AlertTitle>Solo visible para administración</AlertTitle>
        <AlertDescription>
          Se muestran las fichas guardadas, aunque aún no tengan modelo mayorista, precio o aprobación. Nada aquí se activa para clientes.
        </AlertDescription>
      </Alert>

      <div className="grid gap-8 lg:grid-cols-3">
        <section className="flex min-w-0 flex-col gap-5 lg:col-span-2" aria-label="Vista previa de ornamentos mayoristas">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl">Catálogo de ornamentos</h2>
              <p className="text-sm text-muted-foreground">
                {loading ? "Cargando fichas…" : `${sheets.length} ${sheets.length === 1 ? "ornamento" : "ornamentos"} de tus fichas técnicas`}
              </p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar ornamento o material"
                className="pl-9"
                aria-label="Buscar ornamento o material"
              />
            </div>
          </div>

          {sheetsQuery.isError && (
            <Alert variant="destructive" data-testid="wholesale-preview-error">
              <AlertTriangle />
              <AlertTitle>No se pudieron cargar los ornamentos</AlertTitle>
              <AlertDescription>Recarga esta vista después de iniciar sesión en administración.</AlertDescription>
            </Alert>
          )}
          {wholesaleQuery.isError && !sheetsQuery.isError && (
            <Alert data-testid="wholesale-preview-prices-unavailable">
              <AlertTriangle />
              <AlertTitle>No se pudieron consultar los precios mayoristas</AlertTitle>
              <AlertDescription>Las fichas se muestran igualmente; los precios aparecerán cuando el acceso al catálogo mayorista esté disponible.</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2" data-testid="wholesale-preview-loading">
              {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="aspect-[4/5] w-full" />)}
            </div>
          ) : sheets.length === 0 ? (
            <Empty className="border" data-testid="wholesale-preview-empty">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Package /></EmptyMedia>
                <EmptyTitle>{search ? "No hay coincidencias" : "No hay fichas de ornamentos"}</EmptyTitle>
                <EmptyDescription>
                  {search ? "Prueba con otro nombre, código o material." : "Guarda una ficha técnica para verla aquí antes de preparar el catálogo mayorista."}
                </EmptyDescription>
              </EmptyHeader>
              {!search && <Button asChild variant="outline"><Link href="/admin/technical-sheets">Abrir fichas técnicas</Link></Button>}
            </Empty>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2" data-testid="wholesale-preview-grid">
              {sheets.map((sheet) => {
                const variant = variantsBySheet.get(sheet.id);
                const firstPrice = variant?.prices?.[0];
                const dimensions = dimensionsFor(sheet);
                return (
                  <Card key={sheet.id} className="flex flex-col overflow-hidden" data-testid={`wholesale-preview-card-${sheet.id}`}>
                    <div className="relative aspect-square border-b bg-muted">
                      {sheet.imageUrls?.[0] ? (
                        <img src={sheet.imageUrls[0]} alt={sheet.name} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
                          <ImageIcon className="h-8 w-8" aria-hidden="true" />
                          <span className="text-xs">Imagen pendiente</span>
                        </div>
                      )}
                      <Badge variant="secondary" className="absolute left-3 top-3">
                        {variant?.active && variant.storage !== "draft" ? "Visible en catálogo" : "Vista previa privada"}
                      </Badge>
                    </div>
                    <CardHeader className="gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-muted-foreground">{sheet.internalCode}</span>
                        <Badge variant={sheet.isActive ? "outline" : "secondary"}>{productStatus(sheet, variant)}</Badge>
                      </div>
                      <CardTitle className="text-xl">{sheet.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">{sheet.pieceType || "Ornamento"}</p>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-4">
                      {(sheet.materials.length > 0 || sheet.finishes.length > 0) && (
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                          {sheet.materials.length > 0 && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Material</dt>
                              <dd>{sheet.materials.join(", ")}</dd>
                            </div>
                          )}
                          {sheet.finishes.length > 0 && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Acabado</dt>
                              <dd>{sheet.finishes.join(", ")}</dd>
                            </div>
                          )}
                        </dl>
                      )}
                      {dimensions && <p className="text-xs text-muted-foreground">{dimensions}</p>}
                      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
                        <div>
                          <p className="text-xs text-muted-foreground">Precio mayorista</p>
                          {firstPrice ? (
                            <p className="font-mono text-lg">{formatCents(firstPrice.amount, "es")} / {firstPrice.packUnits === 1 ? "unidad" : `pack de ${firstPrice.packUnits}`}</p>
                          ) : (
                            <p className="text-sm font-medium">Pendiente de definir</p>
                          )}
                        </div>
                        <Button disabled variant="outline">No disponible aún</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start" aria-label="Resumen de pedidos mayoristas">
          <Card data-testid="wholesale-preview-order-panel">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><Package className="size-5" /> Tu pedido</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Cuando configures y apruebes el catálogo, aquí aparecerán las opciones de compra por unidad o por pack.
              </p>
              <Button disabled>No se aceptan pedidos</Button>
              <p className="text-xs text-muted-foreground">Stripe y la publicación pública siguen desactivados.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Preparación del catálogo</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
              <p>Las fichas aportan nombres, imágenes, materiales y medidas.</p>
              <p>Los precios mayoristas se muestran solo si ya están guardados; no se inventan ni se copian de la tienda minorista.</p>
              <Button asChild variant="outline" className="mt-2">
                <Link href="/admin/wholesale"><Eye /> Revisar preparación mayorista</Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
