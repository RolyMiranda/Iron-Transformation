import { useTranslation } from "react-i18next";
import { useParams } from "wouter";
import { AlertTriangle, FileText, RefreshCw } from "lucide-react";
import { getGetWholesaleTrackingQueryKey, useGetWholesaleTracking } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Separator } from "@workspace/iron-transformation-design-system/components/ui/separator";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { useSEO } from "@/hooks/useSEO";
import { errorStatus, formatCents, formatDate, formatDateTime, statusLabel, statusVariant, type WholesaleLanguage } from "@/lib/wholesale";

const STEPS = ["pending", "queued", "manufacturing", "ready", "collected"];

export default function WholesaleTracking() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? "";
  const { i18n } = useTranslation();
  const lang: WholesaleLanguage = i18n.language?.startsWith("es") ? "es" : "en";
  const tr = (en: string, es: string) => (lang === "es" ? es : en);

  useSEO({ title: tr("Wholesale order status | Iron Transformation", "Estado del pedido mayorista | Iron Transformation"),
    description: tr("Private order status.", "Estado privado del pedido."), noindex: true,
    seoSlug: "wholesale/order/:token",
    canonical: typeof window === "undefined" ? undefined : new URL("/wholesale", window.location.origin).href });

  const tracking = useGetWholesaleTracking(token, {
    query: { queryKey: getGetWholesaleTrackingQueryKey(token), enabled: !!token, refetchInterval: 10000 },
  });
  const order = tracking.data;
  const stepIndex = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-24 sm:px-6" data-testid="page-wholesale-tracking">
      <header className="flex flex-col gap-2">
        <span className="label-eyebrow text-muted-foreground">{tr("Private order link", "Enlace privado del pedido")}</span>
        <h1 className="text-4xl">{tr("Wholesale order status", "Estado del pedido mayorista")}</h1>
        <p className="text-sm text-muted-foreground">{tr("This page updates automatically. Do not share this link.", "Esta página se actualiza sola. No compartas este enlace.")}</p>
      </header>

      {tracking.isLoading && (
        <div className="flex flex-col gap-3" data-testid="state-loading">
          <Skeleton className="h-8 w-1/2" /><Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" />
        </div>
      )}

      {tracking.isError && (
        <Alert variant="destructive" data-testid="state-error">
          <AlertTriangle />
          <AlertTitle>{errorStatus(tracking.error) === 404 ? tr("Order not found", "Pedido no encontrado") : tr("Status unavailable", "Estado no disponible")}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{errorStatus(tracking.error) === 404 ? tr("Check that you opened the full link from your confirmation email.", "Verifica que abriste el enlace completo del correo de confirmación.") : tr("Please try again in a moment.", "Inténtalo de nuevo en un momento.")}</span>
            <Button variant="outline" size="sm" onClick={() => void tracking.refetch()} data-testid="button-retry-tracking"><RefreshCw /> {tr("Retry", "Reintentar")}</Button>
          </AlertDescription>
        </Alert>
      )}

      {order && (
        <>
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="font-mono text-lg" data-testid="text-order-number">{order.orderNumber}</CardTitle>
              <Badge variant={statusVariant(order.status)} data-testid="status-order">{statusLabel(order.status, lang)}</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {order.status === "pending" && (
                <p className="text-sm text-muted-foreground">{tr("Waiting for payment confirmation from the provider. Fabrication has not started.", "Esperando la confirmación del pago. La fabricación no ha empezado.")}</p>
              )}
              {stepIndex >= 0 && (
                <ol className="grid grid-cols-5 gap-1" aria-label={tr("Progress", "Progreso")}>
                  {STEPS.map((step, index) => (
                    <li key={step} className="flex flex-col gap-1">
                      <div className={index <= stepIndex ? "h-1 bg-primary" : "h-1 bg-muted"} />
                      <span className={index === stepIndex ? "text-xs font-semibold" : "text-xs text-muted-foreground"}>{statusLabel(step, lang)}</span>
                    </li>
                  ))}
                </ol>
              )}
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                <div><dt className="text-muted-foreground">{tr("Promised pickup date", "Fecha prometida de recogida")}</dt><dd className="font-semibold" data-testid="text-promised-date">{formatDate(order.promisedDate, lang)}</dd></div>
                <div><dt className="text-muted-foreground">{tr("Pickup", "Recogida")}</dt><dd>{order.pickupAddress}</dd><dd className="text-muted-foreground">{order.pickupHours}</dd></div>
                <div><dt className="text-muted-foreground">{tr("Total", "Total")}</dt><dd className="font-mono" data-testid="text-total">{formatCents(order.total, lang)}</dd></div>
              </dl>
              {order.invoiceUrl && (
                <Button asChild variant="outline" className="self-start">
                  <a href={order.invoiceUrl} target="_blank" rel="noopener noreferrer" data-testid="link-invoice"><FileText /> {tr("Invoice", "Factura")}</a>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">{tr("Items", "Artículos")}</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              {order.lines.map((line, index) => (
                <div key={`${line.priceId}-${index}`} className="flex justify-between gap-2" data-testid={`row-line-${index}`}>
                  <span>{line.quantity} × {line.name} <span className="font-mono text-xs text-muted-foreground">{line.sku}</span> · {line.units} {tr("pcs", "pzs")}</span>
                  <span className="font-mono">{formatCents(line.amount, lang)}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          {order.history.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">{tr("History", "Historial")}</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-2">
                {order.history.map((event, index) => (
                  <div key={`${event.at}-${index}`}>
                    {index > 0 && <Separator className="mb-2" />}
                    <div className="flex justify-between gap-2 text-sm">
                      <span>{statusLabel(event.status, lang)}</span>
                      <span className="font-mono text-xs text-muted-foreground">{formatDateTime(event.at, lang)}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
