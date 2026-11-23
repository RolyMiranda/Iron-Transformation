import { useState } from "react";
import { Link } from "wouter";
import { Phone } from "lucide-react";
import {
  getListLauraVoiceCallsQueryKey,
  useCreateLauraVoiceCallQuote,
  useListLauraVoiceCalls,
  useUpdateLauraVoiceCallFollowUp,
  type LauraVoiceCallQuoteRequest,
} from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { useAdminAccess } from "@/context/AdminAccessContext";
import { formatShortDate, useInvalidateOperations, useRecordDrawer } from "@/lib/adminOperations";
import DrawerInboxActions from "./DrawerInboxActions";
import DrawerState from "./DrawerState";

function CallDetail({ id }: { id: number }) {
  const params = { limit: 100 };
  const calls = useListLauraVoiceCalls(params, { query: { queryKey: getListLauraVoiceCallsQueryKey(params) } });
  const followUp = useUpdateLauraVoiceCallFollowUp();
  const createQuote = useCreateLauraVoiceCallQuote();
  const invalidate = useInvalidateOperations();
  const drawer = useRecordDrawer();
  const [dueAt, setDueAt] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);

  if (calls.isLoading) return <DrawerState kind="loading" />;
  if (calls.isError) return <DrawerState kind="error" onRetry={() => void calls.refetch()} />;
  const call = calls.data?.find((candidate) => candidate.id === id);
  if (!call) return <DrawerState kind="missing" label="llamada" />;

  const saveFollowUp = async (value: string | null) => {
    setMessage(null);
    try {
      await followUp.mutateAsync({ callId: call.id, data: { dueAt: value } });
      invalidate();
      setMessage({ tone: "ok", text: value ? "Seguimiento programado." : "Seguimiento eliminado." });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "No se pudo guardar." });
    }
  };

  const toQuote = async () => {
    setMessage(null);
    const name = call.lead?.customerName?.trim();
    const phone = call.lead?.phone || call.phone;
    if (!name || name.length < 2) {
      setMessage({ tone: "error", text: "La llamada no tiene nombre de cliente. Créala desde Nueva cotización." });
      return;
    }
    try {
      const data: LauraVoiceCallQuoteRequest = {
        customerName: name,
        customerPhone: phone,
        projectType: call.lead?.projectType || "Por definir",
        notes: call.lead?.notes?.trim() || call.summaryEs?.trim() || call.summary?.trim() || null,
        siteAddress: call.lead?.siteAddress ?? null,
        city: call.lead?.city ?? null,
        siteState: call.lead?.siteState ?? null,
        zipCode: call.lead?.zipCode ?? null,
      };
      const result = await createQuote.mutateAsync({
        callId: call.id,
        data,
      });
      invalidate();
      const quoteId = (result as { quoteId?: number; id?: number }).quoteId ?? (result as { id?: number }).id;
      if (quoteId) drawer.open("quote", quoteId);
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "No se pudo crear la cotización." });
    }
  };

  return (
    <div className="space-y-5" data-testid={`drawer-call-${call.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={call.isImportant ? "default" : "outline"}>{call.isImportant ? "Importante" : call.status}</Badge>
        <span className="font-mono text-xs text-muted-foreground">{call.direction === "inbound" ? "Entrante" : "Saliente"} · {formatShortDate(call.startedAt ?? call.createdAt)}</span>
      </div>
      <DrawerInboxActions kind="call" id={call.id} />
      <section className="space-y-2 text-sm">
        <a className="flex items-center gap-2 text-primary underline-offset-4 hover:underline" href={`tel:${call.phone}`}><Phone className="h-4 w-4" aria-hidden="true" />{call.phone}</a>
        {call.lead?.projectType && <p className="font-semibold">{call.lead.projectType}</p>}
        <p className="whitespace-pre-wrap text-muted-foreground">{call.summaryEs || call.summary || "Sin resumen."}</p>
        {call.appointment?.appointmentStart && <p className="text-xs">Visita propuesta: {formatShortDate(call.appointment.appointmentStart)}</p>}
      </section>
      <div className="flex flex-wrap gap-2">
        {call.quoteId ? (
          <Button size="sm" variant="outline" onClick={() => drawer.open("quote", call.quoteId as number)} data-testid="button-drawer-call-open-quote">Abrir cotización vinculada</Button>
        ) : (
          <Button size="sm" onClick={() => void toQuote()} disabled={createQuote.isPending} data-testid="button-drawer-call-create-quote">
            {createQuote.isPending ? "Creando…" : "Crear cotización desde la llamada"}
          </Button>
        )}
      </div>
      <section className="space-y-2">
        <Label htmlFor="drawer-call-due">Volver a llamar</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="drawer-call-due" type="datetime-local" className="w-auto" value={dueAt} onChange={(e) => setDueAt(e.target.value)} data-testid="input-drawer-call-due" />
          <Button size="sm" variant="outline" disabled={!dueAt || followUp.isPending} onClick={() => void saveFollowUp(new Date(dueAt).toISOString())} data-testid="button-drawer-call-save-due">Programar</Button>
          {call.followUpDueAt && <Button size="sm" variant="ghost" disabled={followUp.isPending} onClick={() => void saveFollowUp(null)}>Quitar</Button>}
        </div>
        {call.followUpDueAt && <p className="text-xs text-muted-foreground">Programado: {formatShortDate(call.followUpDueAt)}</p>}
      </section>
      {message && <p className={`text-sm ${message.tone === "error" ? "text-destructive" : "text-muted-foreground"}`} role="status">{message.text}</p>}
      {call.transcript && (
        <section className="space-y-2">
          <Button size="sm" variant="ghost" onClick={() => setShowTranscript((value) => !value)} aria-expanded={showTranscript}>{showTranscript ? "Ocultar transcripción" : "Ver transcripción"}</Button>
          {showTranscript && <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap border border-border bg-card p-3 font-sans text-xs">{call.transcript}</pre>}
        </section>
      )}
      <Link href="/admin/laura-calls" className="block text-xs font-semibold text-primary underline-offset-4 hover:underline">Abrir bandeja completa de llamadas</Link>
    </div>
  );
}

export default function DrawerCallDetail({ id }: { id: number }) {
  const { isFullAdmin } = useAdminAccess();
  if (!isFullAdmin) return <DrawerState kind="missing" label="llamada" />;
  return <CallDetail id={id} />;
}
