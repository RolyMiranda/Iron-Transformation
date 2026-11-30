import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { AlertTriangle, Eye, Minus, Package, Plus, RefreshCw, ShoppingCart, Trash2 } from "lucide-react";
import {
  getGetWholesaleCatalogQueryKey,
  getGetWholesaleAdminQueryKey,
  getListOrnamentTechnicalSheetsQueryKey,
  useCreateWholesaleCheckout,
  useEstimateWholesaleCart,
  useGetWholesaleCatalog,
  useGetWholesaleAdmin,
  useListOrnamentTechnicalSheets,
  type OrnamentTechnicalSheet,
  type WholesaleCartItem,
  type WholesaleEstimate,
  type WholesaleVariant,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@workspace/iron-transformation-design-system/components/ui/empty";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Separator } from "@workspace/iron-transformation-design-system/components/ui/separator";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { useSEO } from "@/hooks/useSEO";
import {
  attemptForCart,
  basePrice,
  isStripeCheckoutUrl,
  rotateAttempt,
  saveAttempt,
  errorMessage,
  errorStatus,
  formatCents,
  formatDate,
  packOptions,
  readCart,
  writeCart,
  type WholesaleLanguage,
} from "@/lib/wholesale";
import WholesalePreviewProductDialog from "@/components/admin/WholesalePreviewProductDialog";

type ModelGroup = { modelKey: string; variants: WholesaleVariant[] };
type WholesaleProps = { previewMode?: boolean };
const READINESS_EN: Record<string, string> = {
  "Compras en línea desactivadas":"Online purchases are temporarily disabled",
  "Capacidad diaria": "Workshop daily capacity",
  "Días laborables": "Working days",
  "Dirección de recogida": "Pickup address",
  "Horario de recogida": "Pickup hours",
  "Tratamiento fiscal aprobado": "Approved tax treatment",
  "Políticas EN/ES aprobadas": "Approved English/Spanish policies",
  "Catálogo aprobado": "Approved catalog",
  "No hay modelos aprobados": "No approved models",
  "Stripe de prueba no disponible": "Stripe test payments unavailable",
};

function technicalDimensions(sheet: OrnamentTechnicalSheet): string {
  const labels: Record<string, string> = {
    width: "Ancho",
    height: "Alto",
    depth: "Profundidad",
    diameter: "Diámetro",
    thickness: "Grosor",
  };
  const values = Object.entries(sheet.dimensions ?? {})
    .filter(([, value]) => typeof value === "number" && value > 0)
    .map(([key, value]) => `${labels[key] ?? key}: ${value}`);
  const extras = (sheet.additionalMeasurements ?? [])
    .filter((item) => item.label.trim() && item.value.trim())
    .map((item) => `${item.label}: ${item.value}`);
  return [...values, ...extras].join(" · ") + (values.length ? ` ${sheet.units}` : "");
}

function cartKey(items: WholesaleCartItem[]): string {
  return JSON.stringify(items.map((item) => [item.variantId, item.packUnits, item.quantity]));
}

function priceForPreviewCartLine(variant: WholesaleVariant | undefined, packUnits: number, quantity: number) {
  return (variant?.prices ?? [])
    .filter((price) => price.packUnits === packUnits && price.minimumUnits <= quantity * packUnits)
    .sort((a, b) => b.minimumUnits - a.minimumUnits)[0];
}

export default function Wholesale({ previewMode = false }: WholesaleProps) {
  const { i18n } = useTranslation();
  const lang: WholesaleLanguage = previewMode ? "en" : i18n.language?.startsWith("es") ? "es" : "en";
  const tr = (en: string, es: string) => (lang === "es" ? es : en);

  useSEO({
    title: tr("Wholesale Iron Ornaments, Made After Payment | Iron Transformation", "Ornamentos de hierro al por mayor, fabricados tras el pago | Iron Transformation"),
    description: tr(
      "Order iron ornaments by the unit or by the pack for local pickup. Every piece is fabricated after payment, with the pickup date shown before checkout.",
      "Pide ornamentos de hierro por unidad o por pack para recoger en el taller. Cada pieza se fabrica tras el pago, con la fecha de recogida visible antes de pagar.",
    ),
    canonical: previewMode ? undefined : "https://irontransformation.com/wholesale",
    language: lang,
    noindex: previewMode,
  });

  const queryClient = useQueryClient();
  const catalog = useGetWholesaleCatalog({ query: { queryKey: getGetWholesaleCatalogQueryKey(), enabled: !previewMode } });
  const technicalSheets = useListOrnamentTechnicalSheets({ query: { queryKey: getListOrnamentTechnicalSheetsQueryKey(), enabled: previewMode } });
  const wholesaleAdmin = useGetWholesaleAdmin({ query: { queryKey: getGetWholesaleAdminQueryKey(), enabled: previewMode } });
  const estimateMutation = useEstimateWholesaleCart();
  const checkoutMutation = useCreateWholesaleCheckout();

  const [cart, setCart] = useState<WholesaleCartItem[]>(() => (typeof window === "undefined" || previewMode ? [] : readCart()));
  const [selectedDetailVariant, setSelectedDetailVariant] = useState<WholesaleVariant | null>(null);
  const [estimate, setEstimate] = useState<WholesaleEstimate | null>(null);
  const [estimatedFor, setEstimatedFor] = useState("");
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [repriced, setRepriced] = useState(false);
  const [buyer, setBuyer] = useState({ name: "", email: "", phone: "" });
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);

  useEffect(() => { if (!previewMode) writeCart(cart); }, [cart, previewMode]);

  const previewVariants = useMemo<WholesaleVariant[]>(() => {
    const savedVariants = wholesaleAdmin.data?.variants ?? [];
    return (technicalSheets.data ?? []).flatMap((sheet) => {
      const linkedVariants = savedVariants.filter((variant) => variant.technicalSheetId === sheet.id);
      const variantsForSheet = linkedVariants.length ? linkedVariants : [undefined];
      return variantsForSheet.map((saved) => ({
          ...saved,
          id: saved?.id ?? `preview-sheet-${sheet.id}`,
          modelKey: saved?.modelKey ?? `preview-sheet-${sheet.id}`,
          sku: saved?.sku ?? sheet.internalCode,
          name: saved?.name || sheet.name,
          nameEs: saved?.nameEs ?? sheet.name,
          description: saved?.description || sheet.technicalDescription || "",
          descriptionEs: saved?.descriptionEs ?? "",
          material: sheet.materials.join(", "),
          dimensions: technicalDimensions(sheet),
          weightOz: saved?.weightOz ?? (sheet.weight == null ? 0 : sheet.weight * 16),
          minutesPerUnit: saved?.minutesPerUnit ?? 0,
          images: (saved?.images?.length ? saved.images : sheet.imageUrls).slice(0, 3),
          active: true,
          technicalSheetId: sheet.id,
          publicDownloadUrl: saved?.publicDownloadUrl ?? "",
          prices: saved?.prices ?? [],
          storage: saved?.storage ?? "draft",
        }));
    });
  }, [technicalSheets.data, wholesaleAdmin.data?.variants]);
  const variants = previewMode ? previewVariants : catalog.data?.variants ?? [];
  const variantById = useMemo(() => new Map(variants.map((variant) => [variant.id, variant])), [variants]);
  const previewSheetById = useMemo(
    () => new Map((technicalSheets.data ?? []).map((sheet) => [sheet.id, sheet])),
    [technicalSheets.data],
  );

  const models = useMemo<ModelGroup[]>(() => {
    const groups = new Map<string, WholesaleVariant[]>();
    for (const variant of variants) {
      if (!variant.active) continue;
      const list = groups.get(variant.modelKey) ?? [];
      list.push(variant);
      groups.set(variant.modelKey, list);
    }
    const result = Array.from(groups, ([modelKey, list]) => ({ modelKey, variants: list }));
    return previewMode ? result : result.slice(0, 10);
  }, [previewMode, variants]);

  // Drop cart lines that no longer exist in the live catalog.
  useEffect(() => {
    if (previewMode || !catalog.data) return;
    setCart((current) => {
      const next = current.filter((item) => {
        const variant = variantById.get(item.variantId);
        return !!variant && variant.active && packOptions(variant).includes(item.packUnits);
      });
      return next.length === current.length ? current : next;
    });
  }, [catalog.data, previewMode, variantById]);

  const currentKey = cartKey(cart);
  // Checkout attempt (reference + created session) survives reloads for the same cart only.
  const [attempt, setAttempt] = useState(() => previewMode
    ? { cartKey: currentKey, reference: "private-preview" }
    : attemptForCart(currentKey));
  useEffect(() => {
    if (previewMode) {
      setAttempt({ cartKey: currentKey, reference: "private-preview" });
      return;
    }
    setAttempt((current) => (current.cartKey === currentKey ? current : attemptForCart(currentKey)));
  }, [currentKey, previewMode]);
  const existingSession = !previewMode && attempt.cartKey === currentKey && (attempt.url || attempt.token) ? attempt : null;
  const estimateFresh = !!estimate && estimatedFor === currentKey;
  const purchasable = !previewMode && !!catalog.data?.purchasable;
  const pageLoading = previewMode ? technicalSheets.isLoading : catalog.isLoading;
  const pageError = previewMode ? technicalSheets.isError : catalog.isError;
  const pageReady = previewMode ? technicalSheets.data !== undefined : catalog.data !== undefined;
  const previewSubtotal = previewMode && cart.length > 0 && cart.every((item) => priceForPreviewCartLine(variantById.get(item.variantId), item.packUnits, item.quantity))
    ? cart.reduce((sum, item) => sum + (priceForPreviewCartLine(variantById.get(item.variantId), item.packUnits, item.quantity)?.amount ?? 0) * item.quantity, 0)
    : null;
  const pickupAddress = previewMode ? wholesaleAdmin.data?.config.pickupAddress : catalog.data?.pickupAddress;
  const pickupHours = previewMode ? wholesaleAdmin.data?.config.pickupHours : catalog.data?.pickupHours;
  const pickupPolicy = previewMode
    ? wholesaleAdmin.data?.config.policyEn
    : (lang === "es" ? catalog.data?.policyEs : catalog.data?.policyEn);
  const pickupSetupIncomplete = !pickupAddress?.trim() || !pickupHours?.trim() || !pickupPolicy?.trim();

  const updateCart = (next: WholesaleCartItem[]) => {
    setCart(next);
    setAcceptedPolicy(false);
    setCheckoutError(null);
  };

  const addVariantToCart = (variant: WholesaleVariant, packUnits: number, quantity: number) => {
    if (!packOptions(variant).includes(packUnits) && !(previewMode && packUnits === 1)) return;
    setCart((current) => {
      const existing = current.find((item) => item.variantId === variant.id && item.packUnits === packUnits);
      if (existing) {
        return current.map((item) => item === existing
          ? { ...item, quantity: Math.min(10000, item.quantity + quantity) }
          : item);
      }
      return current.length < 50 ? [...current, { variantId: variant.id, packUnits, quantity }] : current;
    });
    setAcceptedPolicy(false);
    setCheckoutError(null);
    setSelectedDetailVariant(null);
  };

  const runEstimate = async (): Promise<WholesaleEstimate | null> => {
    if (!cart.length) return null;
    setEstimateError(null);
    try {
      const result = await estimateMutation.mutateAsync({ data: { items: cart } });
      setEstimate(result);
      setEstimatedFor(cartKey(cart));
      return result;
    } catch (error) {
      setEstimate(null);
      setEstimateError(errorMessage(error, tr("The estimate could not be calculated.", "No se pudo calcular el presupuesto.")));
      return null;
    }
  };

  const submitCheckout = async () => {
    if (previewMode || !estimate || !estimateFresh || !acceptedPolicy || existingSession) return;
    setCheckoutError(null);
    setRepriced(false);
    try {
      const result = await checkoutMutation.mutateAsync({
        data: {
          items: cart,
          name: buyer.name.trim(),
          email: buyer.email.trim(),
          phone: buyer.phone.trim(),
          reference: attempt.reference,
          estimateKey: estimate.estimateKey,
          acceptedPolicy: true,
        },
      });
      const safeUrl = isStripeCheckoutUrl(result?.url) ? result.url : undefined;
      const saved = { ...attempt, url: safeUrl, token: result?.token, orderNumber: result?.orderNumber };
      saveAttempt(saved);
      setAttempt(saved);
      if (safeUrl) {
        window.location.assign(safeUrl);
      } else {
        setCheckoutError(tr("Payment page unavailable. No charge was made.", "Página de pago no disponible. No se hizo ningún cargo."));
      }
    } catch (error) {
      if (errorStatus(error) === 409) {
        setAcceptedPolicy(false);
        setAttempt(rotateAttempt(currentKey));
        setRepriced(true);
        await runEstimate();
        void queryClient.invalidateQueries({ queryKey: getGetWholesaleCatalogQueryKey() });
        return;
      }
      setCheckoutError(errorMessage(error, tr("Checkout could not start. No charge was made.", "No se pudo iniciar el pago. No se hizo ningún cargo.")));
    }
  };

  const buyerValid = buyer.name.trim().length >= 2 && /.+@.+\..+/.test(buyer.email.trim()) && buyer.phone.replace(/\D/g, "").length >= 7;
  const policyText = estimate ? (lang === "es" ? estimate.policyEs : estimate.policyEn) : "";

  return (
    <div className="wholesale-theme w-full bg-wholesale-surface text-wholesale-foreground" data-testid="page-wholesale">
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 pb-24 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 border-b pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-eyebrow text-muted-foreground">{tr("Wholesale ornaments · Local pickup", "Ornamentos al por mayor · Recogida local")}</span>
          {previewMode
             ? <Badge variant="outline" data-testid="badge-private-preview">Private store preview</Badge>
            : catalog.data?.testMode && <Badge variant="outline" data-testid="badge-test-mode">{tr("Test mode: no real charges", "Modo de prueba: sin cobros reales")}</Badge>}
        </div>
        <h1 className="text-4xl sm:text-5xl">{tr("Iron ornaments, made after payment.", "Ornamentos de hierro, fabricados tras el pago.")}</h1>
        <p className="max-w-3xl text-muted-foreground">
          {tr(
            "For builders and fabricators. Order by the unit or by the pack. Fabrication starts only once the payment is confirmed, and the pickup date is calculated from real workshop capacity before you pay.",
            "Para constructores y herreros. Pide por unidad o por pack. La fabricación empieza solo cuando el pago está confirmado, y la fecha de recogida se calcula con la capacidad real del taller antes de pagar.",
          )}
        </p>
      </header>

      {pageLoading && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" data-testid="state-loading">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex flex-col gap-3">
              <Skeleton className="aspect-square w-full" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
      )}

      {pageError && (
        <Alert variant="destructive" data-testid="state-error">
          <AlertTriangle />
          <AlertTitle>{tr("The catalog could not be loaded.", "No se pudo cargar el catálogo.")}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{errorMessage(previewMode ? technicalSheets.error : catalog.error, tr("Please try again.", "Inténtalo de nuevo."))}</span>
            <Button variant="outline" size="sm" onClick={() => void (previewMode ? technicalSheets.refetch() : catalog.refetch())} data-testid="button-retry-catalog">
              <RefreshCw /> {tr("Retry", "Reintentar")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {previewMode && wholesaleAdmin.isError && (
        <Alert data-testid="preview-price-data-unavailable">
          <AlertTriangle />
          <AlertTitle>Wholesale pricing is unavailable</AlertTitle>
          <AlertDescription>Product sheets and the store preview are still available. Pending prices will appear after wholesale settings load.</AlertDescription>
        </Alert>
      )}

      {!previewMode && catalog.data && !catalog.data.purchasable && (
        <Alert data-testid="alert-not-purchasable">
          <AlertTriangle />
          <AlertTitle>{tr("Online ordering is not open yet", "La compra en línea aún no está abierta")}</AlertTitle>
          <AlertDescription>
            {catalog.data.blockers.length > 0 ? (
              <ul className="list-disc pl-4">
                {catalog.data.blockers.map((blocker) => <li key={blocker}>{lang === "en" ? READINESS_EN[blocker] || blocker : blocker}</li>)}
              </ul>
            ) : tr("Checkout is unavailable right now.", "El pago no está disponible ahora.")}
          </AlertDescription>
        </Alert>
      )}

      {pageReady && (
        <div className="grid gap-10 lg:grid-cols-3">
          <section className="flex flex-col gap-6 lg:col-span-2" aria-label={tr("Catalog", "Catálogo")}>
            {models.length === 0 ? (
              <Empty className="border bg-wholesale-surface text-wholesale-foreground" data-testid="state-empty">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><Package /></EmptyMedia>
                  <EmptyTitle>
                    {previewMode ? "No ornament sheets yet" : tr("No ornaments published yet", "Aún no hay ornamentos publicados")}
                  </EmptyTitle>
                  <EmptyDescription>
                    {previewMode
                      ? "Saved ornament sheets will appear here in the same layout customers see in the store."
                      : tr("The workshop is preparing its first models. For a custom ornament quote, use the bulk ornament request.", "El taller está preparando sus primeros modelos. Para una cotización personalizada, usa la solicitud de ornamentos por volumen.")}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {models.map((group) => {
                  const variant = group.variants[0];
                  const packs = packOptions(variant);
                  const packUnits = packs[0];
                  const price = packUnits ? basePrice(variant, packUnits) : undefined;
                  const name = previewMode
                    ? variant.name || "English product name pending"
                    : lang === "es" ? variant.nameEs || variant.name : variant.name || variant.nameEs;
                  const sheet = previewMode && variant.technicalSheetId != null
                    ? previewSheetById.get(variant.technicalSheetId)
                    : undefined;
                  return (
                    <Card key={group.modelKey} className="flex flex-col overflow-hidden bg-wholesale-surface text-wholesale-foreground" data-testid={`card-model-${group.modelKey}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedDetailVariant(variant)}
                        className="group relative flex aspect-square w-full items-center justify-center border-b bg-wholesale-surface p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={tr(`View ${name} details`, `Ver detalles de ${name}`)}
                      >
                        {variant.images[0] ? (
                          <img src={variant.images[0]} alt={name} loading="lazy" className="h-full w-full object-contain transition-transform group-hover:scale-[1.03]" />
                        ) : (
                          <span className="text-sm text-muted-foreground">{tr("Image pending", "Imagen pendiente")}</span>
                        )}
                        {previewMode && (
                          <Badge variant="secondary" className="absolute left-3 top-3">
                            {variant.storage === "draft" ? "Private preview" : "In catalog"}
                          </Badge>
                        )}
                      </button>
                      <CardHeader className="gap-2">
                        <span className="font-mono text-xs text-muted-foreground" data-testid={`text-sku-${variant.id}`}>{variant.sku}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedDetailVariant(variant)}
                          className="text-left text-xl font-semibold leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {name}
                        </button>
                        <p className="text-sm text-muted-foreground">{previewMode ? "Iron ornament" : sheet?.pieceType || tr("Iron ornament", "Ornamento de hierro")}</p>
                        {group.variants.length > 1 && (
                          <p className="text-xs text-muted-foreground">{group.variants.length} {tr("options", "opciones")}</p>
                        )}
                      </CardHeader>
                      <CardContent className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
                        <div>
                          <p className="text-xs text-muted-foreground">{tr("From", "Desde")}</p>
                          <p className="font-mono text-lg" data-testid={`text-price-${variant.id}`}>
                            {price ? `${formatCents(price.amount, lang)} / ${packUnits === 1 ? tr("unit", "unidad") : tr(`pack of ${packUnits}`, `pack de ${packUnits}`)}` : tr("Price pending", "Precio pendiente")}
                          </p>
                        </div>
                        <Button variant="outline" onClick={() => setSelectedDetailVariant(variant)} data-testid={`button-view-details-${variant.id}`}>
                          <Eye /> {tr("View details", "Ver detalles")}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            <Card className="bg-wholesale-surface text-wholesale-foreground">
              <CardHeader><CardTitle className="text-lg">{tr("Pickup and policy", "Recogida y política")}</CardTitle></CardHeader>
              <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">{tr("Pickup address", "Dirección de recogida")}</p>
                  <p data-testid="text-pickup-address">{pickupAddress || tr("Pending confirmation", "Pendiente de confirmar")}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{tr("Pickup hours", "Horario de recogida")}</p>
                  <p data-testid="text-pickup-hours">{pickupHours || tr("Pending confirmation", "Pendiente de confirmar")}</p>
                </div>
                {pickupPolicy ? (
                  <p className="whitespace-pre-line text-muted-foreground sm:col-span-2">{pickupPolicy}</p>
                ) : previewMode ? (
                  <p className="text-muted-foreground sm:col-span-2">Pickup policy is not configured yet.</p>
                ) : null}
                {previewMode && pickupSetupIncomplete && (
                  <div className="sm:col-span-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/admin/wholesale">Configure pickup and policy</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start" aria-label={tr("Your order", "Tu pedido")}>
            <Card className="bg-wholesale-surface text-wholesale-foreground" data-testid="panel-cart">
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-lg"><ShoppingCart className="size-5" /> {tr("Your order", "Tu pedido")}</CardTitle>
                {cart.length > 0 && <Badge variant="secondary">{cart.length}</Badge>}
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {cart.length === 0 ? (
                  <p className="text-sm text-muted-foreground" data-testid="text-cart-empty">
                    {previewMode
                       ? "Add ornaments to test the cart. No order will be created."
                      : tr("Add ornaments to see an authoritative estimate with taxes and pickup date.", "Añade ornamentos para ver el presupuesto oficial con impuestos y fecha de recogida.")}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {cart.map((item, index) => {
                      const variant = variantById.get(item.variantId);
                      return (
                        <li key={`${item.variantId}-${item.packUnits}`} className="flex flex-col gap-2 border-b pb-3" data-testid={`row-cart-${index}`}>
                          <div className="flex justify-between gap-2 text-sm">
                            <span>{variant ? (lang === "es" ? variant.nameEs || variant.name : variant.name) : item.variantId}</span>
                            <span className="font-mono text-xs text-muted-foreground">{variant?.sku}</span>
                          </div>
                          {previewMode && (
                            <p className="text-xs text-muted-foreground">
                              {(() => {
                                const price = priceForPreviewCartLine(variant, item.packUnits, item.quantity);
                                return price
                                   ? `Saved price: ${formatCents(price.amount, lang)} per ${item.packUnits === 1 ? "unit" : `pack of ${item.packUnits}`}`
                                   : "Price not set yet";
                              })()}
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">
                              {item.packUnits === 1 ? tr("Single unit", "Unidad") : tr(`Pack of ${item.packUnits}`, `Pack de ${item.packUnits}`)} · {item.quantity * item.packUnits} {tr("pcs", "pzs")}
                            </span>
                            <div className="flex items-center gap-1">
                              <Button variant="outline" size="icon" aria-label={tr("Decrease", "Restar")} disabled={item.quantity <= 1}
                                onClick={() => updateCart(cart.map((line, i) => (i === index ? { ...line, quantity: line.quantity - 1 } : line)))} data-testid={`button-decrease-${index}`}>
                                <Minus />
                              </Button>
                              <span className="w-10 text-center font-mono text-sm" data-testid={`text-cart-qty-${index}`}>{item.quantity}</span>
                              <Button variant="outline" size="icon" aria-label={tr("Increase", "Sumar")} disabled={item.quantity >= 10000}
                                onClick={() => updateCart(cart.map((line, i) => (i === index ? { ...line, quantity: line.quantity + 1 } : line)))} data-testid={`button-increase-${index}`}>
                                <Plus />
                              </Button>
                              <Button variant="ghost" size="icon" aria-label={tr("Remove", "Quitar")}
                                onClick={() => updateCart(cart.filter((_, i) => i !== index))} data-testid={`button-remove-${index}`}>
                                <Trash2 />
                              </Button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {previewMode && previewSubtotal != null && (
                  <div className="flex justify-between border-t pt-3 text-sm font-semibold" data-testid="text-preview-subtotal">
                    <span>Estimated subtotal (before tax)</span>
                    <span className="font-mono">{formatCents(previewSubtotal, lang)}</span>
                  </div>
                )}

                {cart.length > 0 && !previewMode && (
                  <Button variant={estimateFresh ? "outline" : "default"} onClick={() => void runEstimate()} disabled={estimateMutation.isPending} data-testid="button-estimate">
                    <RefreshCw /> {estimateMutation.isPending ? tr("Calculating…", "Calculando…") : estimateFresh ? tr("Recalculate", "Recalcular") : tr("Get estimate", "Calcular presupuesto")}
                  </Button>
                )}

                {!previewMode && estimateError && (
                  <Alert variant="destructive" data-testid="alert-estimate-error">
                    <AlertTriangle />
                    <AlertDescription>{estimateError}</AlertDescription>
                  </Alert>
                )}

                {!previewMode && repriced && (
                  <Alert data-testid="alert-repriced">
                    <AlertTriangle />
                    <AlertTitle>{tr("Prices or dates changed", "Cambiaron precios o fechas")}</AlertTitle>
                    <AlertDescription>{tr("We recalculated your order. Review the new totals and accept the policy again before paying.", "Recalculamos tu pedido. Revisa los nuevos totales y acepta de nuevo la política antes de pagar.")}</AlertDescription>
                  </Alert>
                )}

                {!previewMode && estimateMutation.isPending && !estimate && (
                  <div className="flex flex-col gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-6 w-1/2" /></div>
                )}

                {!previewMode && estimate && cart.length > 0 && (
                  <div className={estimateFresh ? "flex flex-col gap-3" : "flex flex-col gap-3 opacity-50"} data-testid="panel-estimate">
                    {!estimateFresh && <p className="text-xs text-destructive">{tr("Your order changed. Recalculate before paying.", "Tu pedido cambió. Recalcula antes de pagar.")}</p>}
                    <ul className="flex flex-col gap-1 text-xs">
                      {estimate.lines.map((line) => (
                        <li key={`${line.priceId}-${line.variantId}`} className="flex justify-between gap-2">
                          <span>{line.quantity} × {line.sku} {line.packUnits > 1 ? `(${line.packUnits})` : ""} · {formatCents(line.unitAmount, lang)}</span>
                          <span className="font-mono">{formatCents(line.amount, lang)}</span>
                        </li>
                      ))}
                    </ul>
                    <Separator />
                    <dl className="flex flex-col gap-1 text-sm">
                      <div className="flex justify-between"><dt>{tr("Subtotal", "Subtotal")}</dt><dd className="font-mono" data-testid="text-subtotal">{formatCents(estimate.subtotal, lang)}</dd></div>
                      <div className="flex justify-between"><dt>{tr("Sales tax", "Impuesto")}</dt><dd className="font-mono" data-testid="text-tax">{formatCents(estimate.tax, lang)}</dd></div>
                      <div className="flex justify-between text-base font-semibold"><dt>{tr("Total", "Total")}</dt><dd className="font-mono" data-testid="text-total">{formatCents(estimate.total, lang)}</dd></div>
                    </dl>
                    <Separator />
                    <dl className="flex flex-col gap-2 text-sm">
                      <div><dt className="text-muted-foreground">{tr("Estimated pickup date", "Fecha estimada de recogida")}</dt><dd className="font-semibold" data-testid="text-promised-date">{formatDate(estimate.promisedDate, lang)}</dd></div>
                      <div><dt className="text-muted-foreground">{tr("Pickup", "Recogida")}</dt><dd>{estimate.pickupAddress}</dd><dd className="text-muted-foreground">{estimate.pickupHours}</dd></div>
                    </dl>
                    {estimate.testMode && <Badge variant="outline" className="self-start">{tr("Test mode: no real charges", "Modo de prueba: sin cobros reales")}</Badge>}
                    {policyText && <p className="max-h-40 overflow-y-auto whitespace-pre-line border p-3 text-xs text-muted-foreground" data-testid="text-policy">{policyText}</p>}
                  </div>
                )}
              </CardContent>
            </Card>

            {!previewMode && estimate && estimateFresh && cart.length > 0 && (
              <Card className="bg-wholesale-surface text-wholesale-foreground" data-testid="panel-checkout">
                <CardHeader><CardTitle className="text-lg">{tr("Buyer details", "Datos del comprador")}</CardTitle></CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="wholesale-name">{tr("Full name or company", "Nombre o empresa")}</Label>
                    <Input id="wholesale-name" autoComplete="name" maxLength={150} value={buyer.name} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} data-testid="input-name" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="wholesale-email">{tr("Email", "Correo")}</Label>
                    <Input id="wholesale-email" type="email" autoComplete="email" maxLength={254} value={buyer.email} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} data-testid="input-email" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="wholesale-phone">{tr("Phone", "Teléfono")}</Label>
                    <Input id="wholesale-phone" type="tel" autoComplete="tel" maxLength={30} value={buyer.phone} onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })} data-testid="input-phone" />
                  </div>
                  <label className="flex items-start gap-2 text-sm" htmlFor="wholesale-policy">
                    <Checkbox id="wholesale-policy" checked={acceptedPolicy} onCheckedChange={(value) => setAcceptedPolicy(value === true)} data-testid="checkbox-policy" />
                    <span>{tr("I reviewed the total, taxes, pickup date, and order policy above. Pieces are fabricated after payment.", "Revisé el total, impuestos, fecha de recogida y la política del pedido. Las piezas se fabrican tras el pago.")}</span>
                  </label>
                  {checkoutError && (
                    <Alert variant="destructive" data-testid="alert-checkout-error">
                      <AlertTriangle />
                      <AlertDescription>{checkoutError}</AlertDescription>
                    </Alert>
                  )}
                  {existingSession && (
                    <Alert data-testid="alert-existing-checkout">
                      <AlertTitle>{tr(`Test checkout already started${existingSession.orderNumber ? ` · ${existingSession.orderNumber}` : ""}`, `Pago de prueba ya iniciado${existingSession.orderNumber ? ` · ${existingSession.orderNumber}` : ""}`)}</AlertTitle>
                      <AlertDescription className="flex flex-col items-start gap-2">
                        <span>{tr("This cart already has a checkout. Resume it or open tracking instead of creating another order. Change the cart to start a new one.", "Este carrito ya tiene un pago iniciado. Retómalo o abre el seguimiento en lugar de crear otro pedido. Cambia el carrito para empezar uno nuevo.")}</span>
                        <div className="flex flex-wrap gap-2">
                          {existingSession.url && (
                            <Button size="sm" onClick={() => window.location.assign(existingSession.url as string)} data-testid="button-resume-checkout">{tr("Resume existing test checkout", "Retomar pago de prueba")}</Button>
                          )}
                          {existingSession.token && (
                            <Button size="sm" variant="outline" asChild>
                              <Link href={`/wholesale/order/${encodeURIComponent(existingSession.token)}`} data-testid="link-open-tracking">{tr("Open tracking", "Abrir seguimiento")}</Link>
                            </Button>
                          )}
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}
                  <Button size="lg" onClick={() => void submitCheckout()} disabled={!!existingSession || !purchasable || !acceptedPolicy || !buyerValid || checkoutMutation.isPending || estimateMutation.isPending} data-testid="button-checkout">
                    {checkoutMutation.isPending ? tr("Opening secure payment…", "Abriendo pago seguro…") : tr(`Pay ${formatCents(estimate.total, lang)}`, `Pagar ${formatCents(estimate.total, lang)}`)}
                  </Button>
                  {!purchasable && <p className="text-xs text-muted-foreground">{tr("Checkout opens once the workshop completes its setup.", "El pago se abrirá cuando el taller complete su configuración.")}</p>}
                  <p className="text-xs text-muted-foreground">{tr("Your order is confirmed only after the payment provider confirms the charge.", "Tu pedido se confirma solo cuando el proveedor de pagos confirma el cargo.")}</p>
                </CardContent>
              </Card>
            )}
          </aside>
        </div>
      )}
      <WholesalePreviewProductDialog
        sheet={previewMode && selectedDetailVariant?.technicalSheetId != null
          ? previewSheetById.get(selectedDetailVariant.technicalSheetId) ?? null
          : null}
        variant={selectedDetailVariant}
        variants={selectedDetailVariant
          ? models.find((group) => group.modelKey === selectedDetailVariant.modelKey)?.variants ?? [selectedDetailVariant]
          : []}
        previewMode={previewMode}
        language={lang}
        onOpenChange={(open) => { if (!open) setSelectedDetailVariant(null); }}
        onAdd={addVariantToCart}
      />
    </div>
    </div>
  );
}
