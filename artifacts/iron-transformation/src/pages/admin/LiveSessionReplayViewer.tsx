import { fetchReplaySessionEvents, useListReplaySessions, type ReplayEventRow, type ReplaySession } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { useAdminAccess } from "@/context/AdminAccessContext";
import { AlertTriangle, CircleDot, Eye, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const POLL_MS = 2_000;

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("es-US", { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date);
}

function SessionRow({ session, selected, onSelect }: { session: ReplaySession; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full border-b border-border p-4 text-left transition-colors hover:bg-secondary/60 ${selected ? "bg-primary/10" : "bg-card"}`}
      aria-pressed={selected}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 truncate font-mono text-xs text-foreground">{session.currentPath}</span>
        <Badge variant={session.active ? "default" : "secondary"}>{session.active ? "En vivo" : "Finalizada"}</Badge>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 font-mono text-[10px] text-muted-foreground">
        <span>{formatTime(session.lastSeenAt)}</span>
        <span>{session.eventCount.toLocaleString()} eventos</span>
      </div>
    </button>
  );
}

function ReplaySurface({ session }: { session: ReplaySession | null }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const replayerRef = useRef<import("rrweb").Replayer | null>(null);
  const lastSequenceRef = useRef(-1);
  const sessionId = session?.sessionId ?? null;
  const [eventCount, setEventCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const replayer = replayerRef.current;
    replayer?.destroy();
    replayerRef.current = null;
    lastSequenceRef.current = -1;
    setEventCount(0);
    setError(false);

    if (!sessionId || !rootRef.current) return;
    const root = rootRef.current;

    const poll = async (initial: boolean) => {
      if (cancelled) return;
      setIsLoading(initial);
      try {
        const response = await fetchReplaySessionEvents(sessionId, {
          afterSequence: initial ? -1 : lastSequenceRef.current,
        });
        if (cancelled) return;
        const rows = response.events
          .filter((row: ReplayEventRow) => row.sequence > lastSequenceRef.current)
          .sort((a: ReplayEventRow, b: ReplayEventRow) => a.sequence - b.sequence);

        if (rows.length > 0) {
          if (!replayerRef.current) {
            const { Replayer } = await import("rrweb");
            if (cancelled) return;
            const firstEvents = rows.map((row) => row.event);
            replayerRef.current = new Replayer(firstEvents as never[], { root, liveMode: true });
            replayerRef.current.startLive();
          } else {
            rows.forEach((row) => replayerRef.current?.addEvent(row.event as never));
          }
          lastSequenceRef.current = rows[rows.length - 1].sequence;
          setEventCount((current) => current + rows.length);
        }
        setError(false);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          window.setTimeout(() => void poll(false), POLL_MS);
        }
      }
    };

    void poll(true);
    return () => {
      cancelled = true;
      replayerRef.current?.destroy();
      replayerRef.current = null;
    };
  }, [sessionId]);

  return (
    <div className="flex min-h-96 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/30 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Eye className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate font-mono text-xs">{session?.currentPath ?? "Selecciona una sesión"}</span>
        </div>
        {session && <span className="font-mono text-[10px] text-muted-foreground">{eventCount} eventos recibidos</span>}
      </div>
      <div ref={rootRef} className="relative min-h-80 flex-1 overflow-hidden bg-muted/30">
        {!session && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">Selecciona una sesión para iniciar la reproducción.</p>}
        {session && isLoading && <Skeleton className="absolute inset-4 rounded-none" />}
        {session && error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card/95 p-6 text-center">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <p className="text-sm text-destructive">No se pudieron cargar los eventos de esta sesión.</p>
          </div>
        )}
        {session && !isLoading && !error && eventCount === 0 && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">Esperando el primer lote de eventos…</p>
        )}
      </div>
    </div>
  );
}

export default function LiveSessionReplayViewer() {
  const { isMasterAdmin } = useAdminAccess();
  const sessionsQuery = useListReplaySessions({
    query: {
      queryKey: ["analytics-replay-sessions"],
      enabled: isMasterAdmin,
      refetchInterval: 5_000,
      staleTime: 0,
    },
  });
  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedSession = sessions.find((session) => session.sessionId === selectedId) ?? null;

  useEffect(() => {
    if (selectedId && !sessions.some((session) => session.sessionId === selectedId)) setSelectedId(null);
  }, [selectedId, sessions]);

  if (!isMasterAdmin) return null;

  return (
    <Card className="rounded-none border-primary/40">
      <CardHeader className="border-b border-border">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest">
              <CircleDot className="h-4 w-4 text-primary" /> Replay de sesiones en vivo
            </CardTitle>
            <CardDescription className="mt-2">Buffer efímero y anónimo. Solo campos seguros para privacidad.</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void sessionsQuery.refetch()} disabled={sessionsQuery.isFetching}>
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${sessionsQuery.isFetching ? "animate-spin" : ""}`} /> Actualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {sessionsQuery.isError ? (
          <div className="flex items-center gap-3 p-6 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" /> No se pudieron cargar las sesiones activas.
          </div>
        ) : (
          <div className="grid lg:grid-cols-[18rem_1fr]">
            <div className="border-b border-border lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Sesiones</span>
                <span className="font-mono text-xs text-primary">{sessions.length}</span>
              </div>
              {sessionsQuery.isLoading ? (
                <div className="space-y-2 p-4"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>
              ) : sessions.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">No hay sesiones activas.</p>
              ) : (
                sessions.map((session) => <SessionRow key={session.sessionId} session={session} selected={session.sessionId === selectedId} onSelect={() => setSelectedId(session.sessionId)} />)
              )}
            </div>
            <ReplaySurface session={selectedSession} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}