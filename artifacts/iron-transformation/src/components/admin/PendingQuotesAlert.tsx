import { useEffect, useState } from "react";
import { BellRing, ChevronRight, X } from "lucide-react";
import { Link } from "wouter";
import { useGetAdminStats } from "@workspace/api-client-react";

export default function PendingQuotesAlert({ embedded = false }: { embedded?: boolean }) {
  const { data: stats, isLoading, isError } = useGetAdminStats({
    query: {
      queryKey: ["/api/admin/stats"],
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });

  const pendingQuotes = stats?.pendingQuotes ?? 0;
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (pendingQuotes > 0) {
      setDismissed(false);
    }
  }, [pendingQuotes]);

  if (isLoading || isError || pendingQuotes < 1 || dismissed) {
    return null;
  }

  const noun = pendingQuotes === 1 ? "cotización pendiente" : "cotizaciones pendientes";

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
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Atención</p>
          <p className="mt-1 text-sm font-semibold leading-5">
            ¡Oye! Tienes {pendingQuotes} {noun}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="flex h-8 w-8 shrink-0 items-center justify-center border border-background/25 text-background/70 transition-colors hover:border-background hover:text-background"
          aria-label="Cerrar aviso de cotizaciones pendientes"
          data-testid="button-dismiss-pending-quotes-alert"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <Link
        href="/admin/quotes"
        className="flex items-center justify-between gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-background/75 transition-colors hover:bg-background/10 hover:text-background"
        data-testid="link-pending-quotes-alert"
      >
        Revisar cotizaciones
        <ChevronRight className="h-4 w-4 text-primary" aria-hidden="true" />
      </Link>
    </aside>
  );
}