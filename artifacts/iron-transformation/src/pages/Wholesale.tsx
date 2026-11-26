import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { AlertTriangle, FileDown, Minus, Package, Plus, RefreshCw, ShoppingCart, Trash2 } from "lucide-react";
import {
  getGetWholesaleCatalogQueryKey,
  useCreateWholesaleCheckout,
  useEstimateWholesaleCart,
  useGetWholesaleCatalog,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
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
  unitTiers,
  writeCart,
  type WholesaleLanguage,
} from "@/lib/wholesale";

type ModelGroup = { modelKey: string; variants: WholesaleVariant[] };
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


function cartKey(items: WholesaleCartItem[]): string {
  return JSON.stringify(items.map((item) => [item.variantId, item.packUnits, item.quantity]));
}

export default function Wholesale() {
  const { i18n } = useTranslation();
  const lang: WholesaleLanguage = i18n.language?.startsWith("es") ? "es" : "en";
  const tr = (en: string, es: string) => (lang === "es" ? es : en);

  useSEO({
    title: tr("Wholesale Iron Ornaments, Made After Payment | Iron Transformation", "Ornamentos de hierro al por mayor, fabricados tras el pago | Iron Transformation"),
    description: tr(
      "Order iron ornaments by the unit or by the pack for local pickup. Every piece is fabricated after payment, with the pickup date shown before checkout.",
      "Pide ornamentos de hierro por unidad o por pack para recoger en el taller. Cada pieza se fabrica tras el pago, con la fecha de recogida visible antes de pagar.",
    ),
    canonical: "https://irontransformation.com/wholesale",
    language: lang,
  });

  const queryClient = useQueryClient();
  const catalog = useGetWholesaleCatalog();
  const estimateMutation = useEstimateWholesaleCart();
  const checkoutMutation = useCreateWholesaleCheckout();

  const [cart, setCart] = useState<WholesaleCartItem[]>(() => (typeof window === "undefined" ? [] : readCart()));
  const [selection, setSelection] = useState<Record<string, { variantId: string; packUnits: number; quantity: number }>>({});
  const [estimate, setEstimate] = useState<WholesaleEstimate | null>(null);
  const [estimatedFor, setEstimatedFor] = useState("");
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [repriced, setRepriced] = useState(false);
  const [buyer, setBuyer] = useState({ name: "", email: "", phone: "" });
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);

  useEffect(() => { writeCart(cart); }, [cart]);

  const variants = catalog.data?.variants ?? [];
  const variantById = useMemo(() => new Map(variants.map((variant) => [variant.id, variant])), [variants]);

  const models = useMemo<ModelGroup[]>(() => {
    const groups = new Map<string, WholesaleVariant[]>();
    for (const variant of variants) {
      if (!variant.active) continue;
      const list = groups.get(variant.modelKey) ?? [];
      list.push(variant);
      groups.set(variant.modelKey, list);
    }
    return Array.from(groups, ([modelKey, list]) => ({ modelKey, variants: list })).slice(0, 10);
  }, [variants]);

  // Drop cart lines that no longer exist in the live catalog.
  useEffect(() => {
    if (!catalog.data) return;
    setCart((current) => {
      const next = current.filter((item) => {
        const variant = variantById.get(item.variantId);
        return !!variant && variant.active && packOptions(variant).includes(item.packUnits);
      });
      return next.length === current.length ? current : next;
    });
  }, [catalog.data, variantById]);

  const currentKey = cartKey(cart);
  // Checkout attempt (reference + created session) survives reloads for the same cart only.
  const [attempt, setAttempt] = useState(() => attemptForCart(currentKey));
  useEffect(() => {
    setAttempt((current) => (current.cartKey === currentKey ? current : attemptForCart(currentKey)));
  }, [currentKey]);
  const existingSession = attempt.cartKey === currentKey && (attempt.url || attempt.token) ? attempt : null;
  const estimateFresh = !!estimate && estimatedFor === currentKey;
  const purchasable = !!catalog.data?.purchasable;

  const updateCart = (next: WholesaleCartItem[]) => {
    setCart(next);
    setAcceptedPolicy(false);
    setCheckoutError(null);
  };

  const addToCart = (group: ModelGroup) => {
    const chosen = selection[group.modelKey];
    const variant = variantById.get(chosen?.variantId ?? group.variants[0].id) ?? group.variants[0];
    const packUnits = chosen?.packUnits && packOptions(variant).includes(chosen.packUnits) ? chosen.packUnits : packOptions(variant)[0];
    const quantity = Math.max(1, Math.min(10000, chosen?.quantity ?? 1));
    if (!packUnits) return;
    const existing = cart.find((item) => item.variantId === variant.id && item.packUnits === packUnits);
    if (existing) {
      updateCart(cart.map((item) => (item === existing ? { ...item, quantity: Math.min(10000, item.quantity + quantity) } : item)));
    } else if (cart.length < 50) {
      updateCart([...cart, { variantId: variant.id, packUnits, quantity }]);
    }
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
    if (!estimate || !estimateFresh || !acceptedPolicy || existingSession) return;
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 pb-24 sm:px-6 lg:px-8" data-testid="page-wholesale">
      <header className="flex flex-col gap-4 border-b pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-eyebrow text-muted-foreground">{tr("Wholesale ornaments · Local pickup", "Ornamentos al por mayor · Recogida local")}</span>
          {catalog.data?.testMode && <Badge variant="outline" data-testid="badge-test-mode">{tr("Test mode: no real charges", "Modo de prueba: sin cobros reales")}</Badge>}
        </div>
        <h1 className="text-4xl sm:text-5xl">{tr("Iron ornaments, made after payment.", "Ornamentos de hierro, fabricados tras el pago.")}</h1>
        <p className="max-w-3xl text-muted-foreground">
          {tr(
            "For builders and fabricators. Order by the unit or by the pack. Fabrication starts only once the payment is confirmed, and the pickup date is calculated from real workshop capacity before you pay.",
            "Para constructores y herreros. Pide por unidad o por pack. La fabricación empieza solo cuando el pago está confirmado, y la fecha de recogida se calcula con la capacidad real del taller antes de pagar.",
          )}
        </p>
      </header>

      {catalog.isLoading && (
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

      {catalog.isError && (
        <Alert variant="destructive" data-testid="state-error">
          <AlertTriangle />
          <AlertTitle>{tr("The catalog could not be loaded.", "No se pudo cargar el catálogo.")}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{errorMessage(catalog.error, tr("Please try again.", "Inténtalo de nuevo."))}</span>
            <Button variant="outline" size="sm" onClick={() => void catalog.refetch()} data-testid="button-retry-catalog">
              <RefreshCw /> {tr("Retry", "Reintentar")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {catalog.data && !catalog.data.purchasable && (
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

      {catalog.data && (
        <div className="grid gap-10 lg:grid-cols-3">
          <section className="flex flex-col gap-6 lg:col-span-2" aria-label={tr("Catalog", "Catálogo")}>
            {models.length === 0 ? (
              <Empty className="border" data-testid="state-empty">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><Package /></EmptyMedia>
                  <EmptyTitle>{tr("No ornaments published yet", "Aún no hay ornamentos publicados")}</EmptyTitle>
                  <EmptyDescription>
                    {tr("The workshop is preparing its first models. For a custom ornament quote, use the bulk ornament request.", "El taller está preparando sus primeros modelos. Para una cotización personalizada, usa la solicitud de ornamentos por volumen.")}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {models.map((group) => {
                  const chosen = selection[group.modelKey];
                  const variant = variantById.get(chosen?.variantId ?? "") ?? group.variants[0];
                  const packs = packOptions(variant);
                  const packUnits = chosen?.packUnits && packs.includes(chosen.packUnits) ? chosen.packUnits : packs[0];
                  const price = packUnits ? basePrice(variant, packUnits) : undefined;
                  const tiers = unitTiers(variant);
                  const setChoice = (patch: Partial<{ variantId: string; packUnits: number; quantity: number }>) =>
                    setSelection((current) => ({
                      ...current,
                      [group.modelKey]: { variantId: variant.id, packUnits: packUnits ?? 1, quantity: chosen?.quantity ?? 1, ...patch },
                    }));
                  const name = lang === "es" ? variant.nameEs || variant.name : variant.name || variant.nameEs;
                  const description = lang === "es" ? variant.descriptionEs || variant.description : variant.description || variant.descriptionEs;
                  return (
                    <Card key={group.modelKey} className="flex flex-col" data-testid={`card-model-${group.modelKey}`}>
                      {variant.images[0] && (
                        <img src={variant.images[0]} alt={name} loading="lazy" className="aspect-square w-full border-b object-cover" />
                      )}
                      <CardHeader className="gap-1">
                        <span className="font-mono text-xs text-muted-foreground" data-testid={`text-sku-${variant.id}`}>{variant.sku}</span>
                        <CardTitle className="text-xl">{name}</CardTitle>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-4">
                        {description && <p className="text-sm text-muted-foreground">{description}</p>}
                        <dl className="grid grid-cols-3 gap-2 text-xs">
                          <div><dt className="text-muted-foreground">{tr("Material", "Material")}</dt><dd className="font-mono">{variant.material || "—"}</dd></div>
                          <div><dt className="text-muted-foreground">{tr("Size", "Medidas")}</dt><dd className="font-mono">{variant.dimensions || "—"}</dd></div>
                          <div><dt className="text-muted-foreground">{tr("Weight", "Peso")}</dt><dd className="font-mono">{variant.weightOz ? `${variant.weightOz} oz` : "—"}</dd></div>
                        </dl>

                        {group.variants.length > 1 && (
                          <div className="flex flex-col gap-1">
                            <Label>{tr("Variant", "Variante")}</Label>
                            <Select value={variant.id} onValueChange={(value) => setChoice({ variantId: value, packUnits: undefined })}>
                              <SelectTrigger data-testid={`select-variant-${group.modelKey}`}><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {group.variants.map((option) => (
                                  <SelectItem key={option.id} value={option.id}>
                                    {(lang === "es" ? option.nameEs || option.name : option.name) || option.sku} · {option.sku}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                          <div className="flex flex-col gap-1">
                            <Label>{tr("Sold as", "Se vende por")}</Label>
                            <Select value={String(packUnits ?? "")} onValueChange={(value) => setChoice({ packUnits: Number(value) })} disabled={!packs.length}>
                              <SelectTrigger data-testid={`select-pack-${group.modelKey}`}><SelectValue placeholder="—" /></SelectTrigger>
                              <SelectContent>
                                {packs.map((units) => (
                                  <SelectItem key={units} value={String(units)}>
                                    {units === 1 ? tr("Single unit", "Unidad") : tr(`Pack of ${units}`, `Pack de ${units}`)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex flex-col gap-1">
                            <Label htmlFor={`qty-${group.modelKey}`}>{tr("Quantity", "Cantidad")}</Label>
                            <Input
                              id={`qty-${group.modelKey}`}
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={10000}
                              value={chosen?.quantity ?? 1}
                              onChange={(event) => setChoice({ quantity: Math.max(1, Math.min(10000, Math.floor(Number(event.target.value) || 1))) })}
                              data-testid={`input-quantity-${group.modelKey}`}
                            />
                          </div>
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm text-muted-foreground">{tr("From", "Desde")}</span>
                          <span className="font-mono text-lg" data-testid={`text-price-${variant.id}`}>
                            {price ? `${formatCents(price.amount, lang)} / ${packUnits === 1 ? tr("unit", "unidad") : tr(`pack of ${packUnits}`, `pack de ${packUnits}`)}` : tr("Price pending", "Precio pendiente")}
                          </span>
                        </div>

                        {tiers.length > 1 && (
                          <div className="flex flex-col gap-1 border p-3 text-xs" data-testid={`tiers-${variant.id}`}>
                            <span className="font-semibold">{tr("Volume pricing, single units", "Precio por volumen, unidades sueltas")}</span>
                            {tiers.map((tier) => (
                              <div key={tier.id} className="flex justify-between font-mono">
                                <span>{tier.minimumUnits}+ {tr("units", "uds.")}</span>
                                <span>{formatCents(tier.amount, lang)}</span>
                              </div>
                            ))}
                            <span className="text-muted-foreground">{tr("Packs are priced as listed and never stack with volume tiers.", "Los packs tienen su precio fijo y nunca se combinan con los tramos.")}</span>
                          </div>
                        )}

                        {variant.publicDownloadUrl && (
                          <a href={variant.publicDownloadUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline" data-testid={`link-download-${variant.id}`}>
                            <FileDown className="size-4" /> {tr("Technical sheet", "Ficha técnica")}
                          </a>
                        )}

                        <Button className="mt-auto" onClick={() => addToCart(group)} disabled={!price} data-testid={`button-add-${group.modelKey}`}>
                          <Plus /> {tr("Add to order", "Añadir al pedido")}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            <Card>
              <CardHeader><CardTitle className="text-lg">{tr("Pickup and policy", "Recogida y política")}</CardTitle></CardHeader>
              <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">{tr("Pickup address", "Dirección de recogida")}</p>
                  <p data-testid="text-pickup-address">{catalog.data.pickupAddress || tr("Pending confirmation", "Pendiente de confirmar")}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{tr("Pickup hours", "Horario de recogida")}</p>
                  <p data-testid="text-pickup-hours">{catalog.data.pickupHours || tr("Pending confirmation", "Pendiente de confirmar")}</p>
                </div>
                {(lang === "es" ? catalog.data.policyEs : catalog.data.policyEn) && (
                  <p className="whitespace-pre-line text-muted-foreground sm:col-span-2">{lang === "es" ? catalog.data.policyEs : catalog.data.policyEn}</p>
                )}
              </CardContent>
            </Card>
          </section>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start" aria-label={tr("Your order", "Tu pedido")}>
            <Card data-testid="panel-cart">
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-lg"><ShoppingCart className="size-5" /> {tr("Your order", "Tu pedido")}</CardTitle>
                {cart.length > 0 && <Badge variant="secondary">{cart.length}</Badge>}
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {cart.length === 0 ? (
                  <p className="text-sm text-muted-foreground" data-testid="text-cart-empty">{tr("Add ornaments to see an authoritative estimate with taxes and pickup date.", "Añade ornamentos para ver el presupuesto oficial con impuestos y fecha de recogida.")}</p>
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

                {cart.length > 0 && (
                  <Button variant={estimateFresh ? "outline" : "default"} onClick={() => void runEstimate()} disabled={estimateMutation.isPending} data-testid="button-estimate">
                    <RefreshCw /> {estimateMutation.isPending ? tr("Calculating…", "Calculando…") : estimateFresh ? tr("Recalculate", "Recalcular") : tr("Get estimate", "Calcular presupuesto")}
                  </Button>
                )}

                {estimateError && (
                  <Alert variant="destructive" data-testid="alert-estimate-error">
                    <AlertTriangle />
                    <AlertDescription>{estimateError}</AlertDescription>
                  </Alert>
                )}

                {repriced && (
                  <Alert data-testid="alert-repriced">
                    <AlertTriangle />
                    <AlertTitle>{tr("Prices or dates changed", "Cambiaron precios o fechas")}</AlertTitle>
                    <AlertDescription>{tr("We recalculated your order. Review the new totals and accept the policy again before paying.", "Recalculamos tu pedido. Revisa los nuevos totales y acepta de nuevo la política antes de pagar.")}</AlertDescription>
                  </Alert>
                )}

                {estimateMutation.isPending && !estimate && (
                  <div className="flex flex-col gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-6 w-1/2" /></div>
                )}

                {estimate && cart.length > 0 && (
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

            {estimate && estimateFresh && cart.length > 0 && (
              <Card data-testid="panel-checkout">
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
    </div>
  );
}
