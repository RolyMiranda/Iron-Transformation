import { useEffect, useMemo, useState } from "react";
import { BellRing, ChevronRight, X } from "lucide-react";
import { Link } from "wouter";
import {
  getGetQuoteFollowUpAlertsQueryKey,
  useGetAdminStats,
  useGetQuoteFollowUpAlerts,
} from "@workspace/api-client-react";

export default function PendingQuotesAlert({ embedded = false }: { embedded?: boolean }) {
  const statsQuery = useGetAdminStats({
    query: {
      queryKey: ["/api/admin/stats"],
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });
  const followUpAlertsQuery = useGetQuoteFollowUpAlerts({
    query: {
      queryKey: getGetQuoteFollowUpAlertsQueryKey(),
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });
  const alerts = useMemo(() => {
    type AlertLink = { href: string; label: string };
    type AlertItem = { key: string; message: string; detail?: string; links: AlertLink[] };
    const items: AlertItem[] = [];
    const pendingQuotes = statsQuery.data?.activePendingQuotes ?? 0;
    if (pendingQuotes > 0) {
      items.push({
        key: `pending:${pendingQuotes}`,
        message: `¡Oye! Tienes ${pendingQuotes} ${pendingQuotes === 1 ? "cotización pendiente" : "cotizaciones pendientes"}.`,
        links: [{ href: "/admin/quotes", label: "Revisar cotizaciones" }],
      });
    }

    const summary = followUpAlertsQuery.data;
    const awaitingPrice = summary?.awaitingFinalPrice ?? 0;
    if (awaitingPrice > 0) {
      items.push({
        key: `price:${awaitingPrice}`,
        message: `${awaitingPrice} ${awaitingPrice === 1 ? "cotización espera" : "cotizaciones esperan"} precio final.`,
        detail: "La cifra sigue jugando al escondite.",
        links: [{ href: "/admin/quotes", label: "Revisar precios pendientes" }],
      });
    }

    const calendarToday = summary?.calendarVisitsToday ?? 0;
    const manualToday = summary?.manualVisitsToday ?? 0;
    const todayVisits = calendarToday + manualToday;
    if (todayVisits > 0) {
      const links: AlertLink[] = [];
      if (calendarToday > 0) links.push({ href: "/admin/appointments", label: "Abrir agenda" });
      if (manualToday > 0) links.push({ href: "/admin/quotes", label: "Revisar visitas" });
      items.push({
        key: `today-visits:${calendarToday}:${manualToday}`,
        message: `Hoy el calendario se puso botas: ${todayVisits} ${todayVisits === 1 ? "visita por atender" : "visitas por atender"}.`,
        detail: `Fechas según ${summary?.timezone ?? "la zona horaria configurada"}.`,
        links,
      });
    }

    const calendarOverdue = summary?.calendarOverdueVisits ?? 0;
    const manualOverdue = summary?.manualOverdueVisits ?? 0;
    const overdueVisits = calendarOverdue + manualOverdue;
    if (overdueVisits > 0) {
      const links: AlertLink[] = [];
      if (calendarOverdue > 0) links.push({ href: "/admin/appointments", label: "Actualizar agenda" });
      if (manualOverdue > 0) links.push({ href: "/admin/quotes", label: "Revisar cotizaciones" });
      items.push({
        key: `overdue-visits:${calendarOverdue}:${manualOverdue}`,
        message: `${overdueVisits} ${overdueVisits === 1 ? "visita ya pasó" : "visitas ya pasaron"} de fecha.`,
        detail: "Actualiza la agenda antes de que viajen en el tiempo.",
        links,
      });
    }

    const hasError = statsQuery.isError || followUpAlertsQuery.isError;
    if (hasError) {
      items.push({
        key: `partial:${statsQuery.isError}:${followUpAlertsQuery.isError}`,
        message: "No pude revisar todos los avisos.",
        detail: "Abre el seguimiento para confirmar que no haya pendientes ocultos.",
        links: [{ href: "/admin/quotes", label: "Revisar seguimiento" }],
      });
    }
    return items;
  }, [
    statsQuery.data,
    statsQuery.isError,
    followUpAlertsQuery.data,
    followUpAlertsQuery.isError,
  ]);

  const [dismissed, setDismissed] = useState(false);
  const alertSignature = alerts.map((alert) => alert.key).join("|");

  useEffect(() => {
    if (alertSignature) {
      setDismissed(false);
    }
  }, [alertSignature]);

  const isLoading = statsQuery.isLoading && followUpAlertsQuery.isLoading;
  if ((isLoading && alerts.length === 0) || alerts.length === 0 || dismissed) {
    return null;
  }

  return (
    <aside
      className={`${embedded ? "w-full" : "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 w-[min(22rem,calc(100vw-2rem))] sm:bottom-5 sm:right-5"} border border-primary/40 bg-foreground text-background shadow-2xl`}
      role="alert"
      aria-live="polite"
      data-testid="pending-quotes-alert"
    >
      <div className="flex items-start gap-3 border-b border-background/15 px-4 py-3">
        <span className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-primary-foreground">
          <BellRing className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-foreground bg-red-500" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Seguimiento · Atención</p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="flex h-8 w-8 shrink-0 items-center justify-center border border-background/25 text-background/70 transition-colors hover:border-background hover:text-background"
          aria-label="Cerrar avisos de seguimiento"
          data-testid="button-dismiss-pending-quotes-alert"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[min(52vh,24rem)] divide-y divide-background/15 overflow-y-auto">
        {alerts.map((alert) => (
          <div key={alert.key} className="px-4 py-3">
            <p className="text-sm font-semibold leading-5">{alert.message}</p>
            {alert.detail && <p className="mt-1 text-xs leading-5 text-background/65">{alert.detail}</p>}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {alert.links.map((link) => (
                <Link
                  key={`${alert.key}:${link.href}`}
                  href={link.href}
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-background/75 transition-colors hover:text-background"
                  data-testid="link-pending-quotes-alert"
                >
                  {link.label}
                  <ChevronRight className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}