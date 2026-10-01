import { useCallback, useEffect, useState } from "react";
import { ArrowRight, PhoneCall, RefreshCw } from "lucide-react";
import { Link } from "wouter";
import { syncLauraVoiceCalls } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const INITIAL_CALLS_VISIBLE = 8;

type VoiceCall = {
  id: number;
  quoteId: number | null;
  direction: string;
  phone: string;
  status: string;
  language: string;
  summary: string | null;
  outcome: string | null;
  transcript: string | null;
  proposedAppointment: {
    date: string;
    startTime: string | null;
    timezone: string | null;
  } | null;
  durationSeconds: number | null;
  attempts: number;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  appointment: {
    status: string;
    timezone: string;
    durationMinutes: number;
    appointmentStart: string | null;
    appointmentEnd: string | null;
    bookedAt: string | null;
    calendarEventUrl: string | null;
  } | null;
};

function formatDuration(seconds: number | null) {
  if (seconds === null) return "Duración pendiente";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0
    ? `${minutes} min ${String(remainder).padStart(2, "0")} s`
    : `${remainder} s`;
}

function formatDate(value: string | null, timeZone = "America/New_York") {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

function formatProposedDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    queued: "En cola",
    starting: "Iniciando",
    "in-progress": "En curso",
    in_progress: "En curso",
    ended: "Finalizada",
    failed: "Fallida",
    cancelled: "Cancelada",
    canceled: "Cancelada",
  };
  return labels[status] ?? status.replace(/[-_]/g, " ");
}

function appointmentStatusLabel(status: string) {
  const labels: Record<string, string> = {
    booked: "Confirmada",
    queued: "Pendiente de invitación",
    sending: "Enviando invitación",
    cancelled: "Cancelada",
    failed: "Falló",
  };
  return labels[status] ?? status;
}

async function fetchVoiceCalls(): Promise<VoiceCall[]> {
  const response = await fetch(`${BASE}/api/admin/voice/calls?limit=100`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudieron cargar las llamadas de Laura.");
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("La respuesta de llamadas no tiene el formato esperado.");
  return data as VoiceCall[];
}

function syncErrorMessage(error: unknown) {
  if (error instanceof Error) {
    const data = (error as Error & { data?: unknown }).data;
    if (data && typeof data === "object" && "error" in data) {
      const message = (data as { error?: unknown }).error;
      if (typeof message === "string" && message.trim()) return message;
    }
    if (error.message) return error.message;
  }
  return "No se pudieron sincronizar las llamadas desde Vapi.";
}

export default function LauraVoiceCallsPanel() {
  const [calls, setCalls] = useState<VoiceCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [syncMessage, setSyncMessage] = useState("");
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else {
      setLoading(true);
      setError("");
    }
    try {
      setCalls(await fetchVoiceCalls());
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las llamadas de Laura.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const syncFromVapi = useCallback(async () => {
    setSyncing(true);
    setSyncError("");
    setSyncMessage("");
    try {
      const result = await syncLauraVoiceCalls();
      setSyncMessage(
        result.syncedCount === 0
          ? "Vapi no devolvió llamadas finalizadas para este asistente y número."
          : `Se sincronizaron ${result.syncedCount} llamadas de Vapi.`,
      );
    } catch (syncFailure) {
      setSyncError(syncErrorMessage(syncFailure));
    } finally {
      await load(true);
      setSyncing(false);
    }
  }, [load]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(true), 30_000);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    if (window.location.hash !== "#dashboard-laura-calls") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("dashboard-laura-calls")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const visibleCalls = showAll ? calls : calls.slice(0, INITIAL_CALLS_VISIBLE);

  return (
    <section id="dashboard-laura-calls" className="scroll-mt-24 space-y-4" aria-labelledby="dashboard-laura-calls-title" data-testid="dashboard-laura-calls">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center border border-border bg-card text-primary">
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Actividad telefónica</p>
            <h2 id="dashboard-laura-calls-title" className="mt-1 text-xl font-medium tracking-tight md:text-2xl">Llamadas de Laura</h2>
            <p className="mt-1 text-xs text-muted-foreground">Transcripciones y citas vinculadas. No se guarda audio.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {calls.length > INITIAL_CALLS_VISIBLE && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAll((current) => !current)}
              className="rounded-none"
            >
              {showAll ? "Ver menos" : `Ver todas (${calls.length})`}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void syncFromVapi()}
            disabled={loading || syncing}
            className="rounded-none"
            aria-label="Sincronizar llamadas desde Vapi"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
            {syncing ? "Consultando Vapi…" : "Sincronizar con Vapi"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void load()}
            disabled={loading || refreshing}
            className="rounded-none"
            aria-label="Actualizar llamadas de Laura"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
        </div>
      </div>

      {syncError && (
        <div className="border border-destructive/30 bg-card p-3 text-sm text-destructive" role="alert">
          {syncError}
        </div>
      )}
      {syncMessage && !syncError && (
        <p className="text-xs text-muted-foreground" role="status">{syncMessage}</p>
      )}

      {loading ? (
        <div className="space-y-3" aria-label="Cargando llamadas" data-testid="state-dashboard-laura-calls-loading">
          {[0, 1].map((item) => <div key={item} className="h-24 animate-pulse border border-border bg-card/60" />)}
        </div>
      ) : error ? (
        <div className="border border-destructive/30 bg-card p-4 text-sm text-destructive" role="alert" data-testid="state-dashboard-laura-calls-error">
          {error}
        </div>
      ) : calls.length === 0 ? (
        <div className="border border-border bg-card/50 p-5 text-sm text-muted-foreground" data-testid="state-dashboard-laura-calls-empty">
          Todavía no hay llamadas registradas. Puedes recuperar llamadas finalizadas con “Sincronizar con Vapi”.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleCalls.map((call) => (
            <article key={call.id} className="border border-border bg-card/50 p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {call.direction === "outbound" ? "Saliente" : "Entrante"} · {call.phone}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {statusLabel(call.status)} · {formatDate(call.startedAt ?? call.createdAt) ?? "Fecha pendiente"}
                  </p>
                </div>
                <p className="text-right text-xs text-muted-foreground">
                  {formatDuration(call.durationSeconds)}
                </p>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Inicio: {formatDate(call.startedAt) ?? "pendiente"} · Fin: {formatDate(call.endedAt) ?? "pendiente"} ·
                {" "}Idioma: {call.language} · Intentos: {call.attempts}
              </p>
              {call.summary && <p className="mt-3 text-sm text-muted-foreground">{call.summary}</p>}
              {call.outcome && <p className="mt-2 text-xs text-muted-foreground">Resultado: {call.outcome}</p>}
              {call.proposedAppointment && call.appointment?.status !== "booked" && (
                <div className="mt-3 border border-border bg-background p-3 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">Horario propuesto (sin confirmar)</p>
                  <p className="mt-1">
                    {formatProposedDate(call.proposedAppointment.date)}
                    {call.proposedAppointment.startTime
                      ? ` · ${call.proposedAppointment.startTime}`
                      : " · hora por confirmar"}
                    {call.proposedAppointment.timezone ? ` · ${call.proposedAppointment.timezone}` : ""}
                  </p>
                </div>
              )}
              {call.quoteId && (
                <Link href="/admin/quotes" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                  Cotización #{call.quoteId} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              )}
              {call.appointment ? (
                <div className="mt-3 border border-border bg-background p-3 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">Cita: {appointmentStatusLabel(call.appointment.status)}</p>
                  <p className="mt-1">
                    {formatDate(call.appointment.appointmentStart, call.appointment.timezone) ?? "Horario pendiente"}
                    {` · ${call.appointment.durationMinutes} min · ${call.appointment.timezone}`}
                  </p>
                  {call.appointment.calendarEventUrl && (
                    <a
                      className="mt-2 inline-block text-primary underline"
                      href={call.appointment.calendarEventUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir evento de calendario
                    </a>
                  )}
                </div>
              ) : call.quoteId ? (
                <p className="mt-2 text-xs text-muted-foreground">Todavía no hay una cita registrada para esta cotización.</p>
              ) : null}
              {call.transcript ? (
                <details className="mt-3 border border-border">
                  <summary className="cursor-pointer px-3 py-2 text-xs font-semibold uppercase tracking-widest">
                    Ver transcripción
                  </summary>
                  <pre className="whitespace-pre-wrap break-words border-t border-border px-3 py-3 text-sm font-sans">
                    {call.transcript}
                  </pre>
                </details>
              ) : call.endedAt ? (
                <p className="mt-2 text-xs text-muted-foreground">Vapi no envió una transcripción para esta llamada.</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}