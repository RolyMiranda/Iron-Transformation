import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Download, Mail, Phone, RefreshCw } from "lucide-react";
import type { QuoteReportResponse } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent } from "@workspace/iron-transformation-design-system/components/ui/card";
import { adminApiUrl } from "@/lib/admin-api";

type QuoteReportProps = {
  onSessionExpired: () => void;
};

function localDateInputValue(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("es-US", { dateStyle: "long" }).format(date);
}

function quoteStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    "chat-lead": "Lead de chat",
    pending: "Por revisar",
    reviewed: "Revisión registrada",
    accepted: "Aceptada",
    rejected: "Rechazada",
  };
  return labels[status] ?? status.replaceAll("-", " ");
}

function formatEstimate(min: number | null, max: number | null): string | null {
  if (min === null && max === null) return null;
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  if (min !== null && max !== null) return `${currency.format(min)}–${currency.format(max)}`;
  return currency.format(min ?? max ?? 0);
}

function ContactDetails({ phone, email }: { phone: string | null; email: string | null }) {
  if (!phone && !email) {
    return <span className="text-sm text-muted-foreground">No dejó teléfono ni correo</span>;
  }

  return (
    <div className="space-y-1.5">
      {phone && (
        <a className="flex items-center gap-2 text-sm font-semibold text-foreground underline decoration-border underline-offset-2" href={`tel:${phone}`}>
          <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{phone}</span>
        </a>
      )}
      {email && (
        <a className="flex items-center gap-2 break-all text-sm font-semibold text-foreground underline decoration-border underline-offset-2" href={`mailto:${email}`}>
          <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{email}</span>
        </a>
      )}
    </div>
  );
}

export default function QuoteReport({ onSessionExpired }: QuoteReportProps) {
  const today = useMemo(() => localDateInputValue(new Date()), []);
  const defaultFrom = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return localDateInputValue(date);
  }, []);
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<QuoteReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const submittedQuotes = useMemo(
    () => (report?.submittedQuotes ?? []).filter((quote) => Boolean(quote.customerPhone?.trim() || quote.customerEmail?.trim())),
    [report],
  );
  const abandonedDrafts = useMemo(
    () => (report?.abandonedDrafts ?? []).filter((draft) => Boolean(draft.customerPhone?.trim() || draft.customerEmail?.trim())),
    [report],
  );

  useEffect(() => {
    if (!from || !to || from > to) {
      setReport(null);
      setError(from && to ? "La fecha inicial debe ser anterior o igual a la fecha final." : "");
      return;
    }

    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const query = new URLSearchParams({ from, to });

    void fetch(adminApiUrl(`/quotes/report?${query.toString()}`), {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401) {
          onSessionExpired();
          throw new Error("Tu sesión venció. Inicia sesión otra vez.");
        }
        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "No se pudo generar el reporte.");
        }
        return response.json() as Promise<QuoteReportResponse>;
      })
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((reason: unknown) => {
        if (!active || (reason instanceof DOMException && reason.name === "AbortError")) return;
        setReport(null);
        setError(reason instanceof Error ? reason.message : "No se pudo generar el reporte.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [from, onSessionExpired, to]);

  const downloadPdf = () => window.print();

  return (
    <div className="space-y-5">
      <Card id="quote-report-print" className="rounded-none border-border bg-card shadow-none">
        <CardContent className="space-y-6 p-4 sm:p-6">
          <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Seguimiento comercial</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Reporte de cotizaciones</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Cotizaciones recibidas y borradores que llevan al menos 30 minutos sin actividad. Las fechas usan el horario del Este.
              </p>
            </div>
            {report && (
              <p className="text-xs text-muted-foreground sm:text-right">
                Generado {formatDateTime(report.generatedAt)}
              </p>
            )}
          </header>

          <div id="quote-report-controls" className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end">
            <label className="grid flex-1 gap-1.5 text-sm font-semibold text-foreground">
              Desde
              <input
                className="min-h-11 rounded-none border border-input bg-background px-3 text-base text-foreground"
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
            <label className="grid flex-1 gap-1.5 text-sm font-semibold text-foreground">
              Hasta
              <input
                className="min-h-11 rounded-none border border-input bg-background px-3 text-base text-foreground"
                type="date"
                value={to}
                min={from || undefined}
                max={today}
                onChange={(event) => setTo(event.target.value)}
              />
            </label>
            <Button type="button" variant="outline" onClick={() => {
              setFrom(defaultFrom);
              setTo(today);
            }} className="min-h-11 rounded-none">
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
              Últimos 30 días
            </Button>
            <Button type="button" onClick={downloadPdf} disabled={!report || loading} className="min-h-11 rounded-none">
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Guardar como PDF
            </Button>
          </div>

          {error && (
            <div role="alert" className="border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
              {error}
            </div>
          )}

          {loading && (
            <div role="status" className="flex items-center gap-3 py-8 text-sm text-muted-foreground">
              <CalendarDays className="h-4 w-4 animate-pulse text-primary" aria-hidden="true" />
              Preparando el reporte…
            </div>
          )}

          {!loading && report && (
            <>
              <section className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Resumen del reporte">
                <Card className="rounded-none border-border bg-background shadow-none">
                  <CardContent className="p-4">
                    <p className="text-sm font-semibold text-muted-foreground">Cotizaciones recibidas</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-foreground">{submittedQuotes.length}</p>
                  </CardContent>
                </Card>
                <Card className="rounded-none border-border bg-background shadow-none">
                  <CardContent className="p-4">
                    <p className="text-sm font-semibold text-muted-foreground">Borradores abandonados</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-foreground">{abandonedDrafts.length}</p>
                  </CardContent>
                </Card>
              </section>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                <span><strong className="text-foreground">Periodo:</strong> {formatDate(report.from)} – {formatDate(report.to)}</span>
                <span><strong className="text-foreground">Con teléfono:</strong> {submittedQuotes.filter((item) => item.customerPhone?.trim()).length}</span>
                <span><strong className="text-foreground">Con correo:</strong> {submittedQuotes.filter((item) => item.customerEmail?.trim()).length}</span>
              </div>

              <section className="space-y-3" aria-labelledby="quote-report-submitted-heading">
                <div className="flex items-end justify-between gap-3 border-b border-border pb-2">
                  <h3 id="quote-report-submitted-heading" className="text-lg font-bold text-foreground">Cotizaciones enviadas</h3>
                  <span className="font-mono text-sm text-muted-foreground">{submittedQuotes.length}</span>
                </div>
                {submittedQuotes.length === 0 ? (
                  <p className="border border-border p-4 text-sm text-muted-foreground">No hay cotizaciones enviadas con teléfono o correo en este periodo.</p>
                ) : (
                  <div className="overflow-x-auto border border-border">
                    <table className="quote-report-table w-full min-w-[760px] border-collapse text-left text-sm" data-testid="table-submitted-quotes">
                      <thead className="bg-muted/50 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th scope="col" className="border-b border-border p-3">Cotización</th>
                          <th scope="col" className="border-b border-border p-3">Cliente y contacto</th>
                          <th scope="col" className="border-b border-border p-3">Proyecto</th>
                          <th scope="col" className="border-b border-border p-3">Estado</th>
                          <th scope="col" className="border-b border-border p-3 text-right">Estimado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {submittedQuotes.map((quote) => (
                          <tr key={quote.id} className="border-b border-border last:border-b-0" data-testid={`row-submitted-quote-${quote.id}`}>
                            <td className="p-3 align-top">
                              <span className="block font-mono font-bold text-primary">#{quote.id}</span>
                              <span className="mt-1 block whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(quote.createdAt)}</span>
                            </td>
                            <td className="p-3 align-top">
                              <span className="mb-2 block font-semibold text-foreground">{quote.customerName}</span>
                              <ContactDetails phone={quote.customerPhone} email={quote.customerEmail} />
                            </td>
                            <td className="p-3 align-top">
                              <span className="block font-medium text-foreground">{quote.projectType}</span>
                              {quote.model && <span className="mt-1 block text-muted-foreground">{quote.model}</span>}
                              {quote.city && <span className="mt-1 block text-xs text-muted-foreground">{quote.city}</span>}
                            </td>
                            <td className="p-3 align-top text-foreground">{quoteStatusLabel(quote.status)}</td>
                            <td className="p-3 align-top text-right font-semibold text-foreground">
                              {formatEstimate(quote.estimatedMin, quote.estimatedMax) ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="space-y-3" aria-labelledby="quote-report-abandoned-heading">
                <div className="flex items-end justify-between gap-3 border-b border-border pb-2">
                  <h3 id="quote-report-abandoned-heading" className="text-lg font-bold text-foreground">Borradores abandonados</h3>
                  <span className="font-mono text-sm text-muted-foreground">{abandonedDrafts.length}</span>
                </div>
                {abandonedDrafts.length === 0 ? (
                  <p className="border border-border p-4 text-sm text-muted-foreground">No hay borradores abandonados con teléfono o correo en este periodo.</p>
                ) : (
                  <div className="overflow-x-auto border border-border">
                    <table className="quote-report-table w-full min-w-[680px] border-collapse text-left text-sm" data-testid="table-abandoned-drafts">
                      <thead className="bg-muted/50 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th scope="col" className="border-b border-border p-3">Borrador</th>
                          <th scope="col" className="border-b border-border p-3">Cliente y contacto</th>
                          <th scope="col" className="border-b border-border p-3">Proyecto</th>
                          <th scope="col" className="border-b border-border p-3">Avance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {abandonedDrafts.map((draft) => (
                          <tr key={draft.id} className="border-b border-border last:border-b-0" data-testid={`row-abandoned-draft-${draft.id}`}>
                            <td className="p-3 align-top">
                              <span className="block font-mono font-bold text-primary">#{draft.id}</span>
                              <span className="mt-1 block whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(draft.updatedAt)}</span>
                            </td>
                            <td className="p-3 align-top">
                              <span className="mb-2 block font-semibold text-foreground">{draft.customerName || "Nombre no proporcionado"}</span>
                              <ContactDetails phone={draft.customerPhone} email={draft.customerEmail} />
                            </td>
                            <td className="p-3 align-top">
                              <span className="block font-medium text-foreground">{draft.project}</span>
                              {draft.model && <span className="mt-1 block text-muted-foreground">{draft.model}</span>}
                              {draft.city && <span className="mt-1 block text-xs text-muted-foreground">{draft.city}</span>}
                            </td>
                            <td className="p-3 align-top text-foreground">Paso {draft.step} de 3</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <footer className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
                Los borradores se consideran abandonados después de 30 minutos sin cambios. Solo se muestran registros con teléfono o correo para permitir seguimiento.
              </footer>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
