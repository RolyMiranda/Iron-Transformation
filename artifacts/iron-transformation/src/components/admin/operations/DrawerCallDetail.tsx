import { useState, type FormEvent } from "react";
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
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { useAdminAccess } from "@/context/AdminAccessContext";
import { formatShortDate, useInvalidateOperations, useRecordDrawer } from "@/lib/adminOperations";
import DrawerInboxActions from "./DrawerInboxActions";
import DrawerState from "./DrawerState";

function mutationErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) {
    const data = (error as Error & { data?: unknown }).data;
    if (data && typeof data === "object" && "error" in data) {
      const message = (data as { error?: unknown }).error;
      if (typeof message === "string" && message.trim()) return message;
    }
    if (error.message) return error.message;
  }
  return fallback;
}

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
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState({
    customerName: "",
    customerPhone: "",
    projectType: "",
    notes: "",
  });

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

  const openQuoteForm = () => {
    setMessage(null);
    setQuoteDraft({
      customerName: call.lead?.customerName ?? "",
      customerPhone: call.phone !== "unknown" ? call.phone : call.lead?.phone ?? "",
      projectType: call.lead?.projectType ?? "",
      notes: call.lead?.notes?.trim() || call.summaryEs?.trim() || call.summary?.trim() || "",
    });
    setShowQuoteForm(true);
  };

  const toQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    const customerName = quoteDraft.customerName.trim();
    const customerPhone = quoteDraft.customerPhone.trim();
    const projectType = quoteDraft.projectType.trim();
    if (customerName.length < 2) {
      setMessage({ tone: "error", text: "Confirma el nombre real de la persona que llamó antes de crear la cotización." });
      return;
    }
    if (customerPhone.length < 7) {
      setMessage({ tone: "error", text: "Confirma un teléfono válido antes de crear la cotización." });
      return;
    }
    if (projectType.length < 2) {
      setMessage({ tone: "error", text: "Confirma el tipo de proyecto antes de crear la cotización." });
      return;
    }
    try {
      const data: LauraVoiceCallQuoteRequest = {
        customerName,
        customerPhone,
        projectType,
        notes: quoteDraft.notes.trim() || null,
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
      setShowQuoteForm(false);
      const quoteId = (result as { quoteId?: number; id?: number }).quoteId ?? (result as { id?: number }).id;
      if (quoteId) drawer.open("quote", quoteId);
    } catch (error) {
      setMessage({ tone: "error", text: mutationErrorMessage(error, "No se pudo crear la cotización.") });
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
          <Button size="sm" variant={showQuoteForm ? "outline" : "default"} onClick={() => showQuoteForm ? setShowQuoteForm(false) : openQuoteForm()} disabled={createQuote.isPending} data-testid="button-drawer-call-create-quote">
            {showQuoteForm ? "Cancelar" : "Revisar datos y crear cotización"}
          </Button>
        )}
      </div>
      {!call.quoteId && showQuoteForm && (
        <form className="space-y-3 border border-border bg-card p-4" onSubmit={(event) => void toQuote(event)} data-testid="form-drawer-call-quote">
          <p className="text-sm text-muted-foreground">Confirma los datos del cliente. El teléfono se toma primero del número registrado en esta llamada.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="drawer-quote-name">Nombre del cliente *</Label>
              <Input id="drawer-quote-name" autoComplete="name" value={quoteDraft.customerName} onChange={(event) => setQuoteDraft((current) => ({ ...current, customerName: event.target.value }))} required minLength={2} data-testid="input-drawer-quote-name" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="drawer-quote-phone">Teléfono *</Label>
              <Input id="drawer-quote-phone" type="tel" autoComplete="tel" value={quoteDraft.customerPhone} onChange={(event) => setQuoteDraft((current) => ({ ...current, customerPhone: event.target.value }))} required minLength={7} data-testid="input-drawer-quote-phone" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="drawer-quote-project">Tipo de proyecto *</Label>
              <Input id="drawer-quote-project" value={quoteDraft.projectType} onChange={(event) => setQuoteDraft((current) => ({ ...current, projectType: event.target.value }))} required minLength={2} data-testid="input-drawer-quote-project" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="drawer-quote-notes">Notas de la llamada</Label>
              <Textarea id="drawer-quote-notes" rows={4} value={quoteDraft.notes} onChange={(event) => setQuoteDraft((current) => ({ ...current, notes: event.target.value }))} data-testid="textarea-drawer-quote-notes" />
            </div>
          </div>
          <Button type="submit" size="sm" disabled={createQuote.isPending} data-testid="button-submit-drawer-call-quote">
            {createQuote.isPending ? "Creando…" : "Confirmar y crear cotización"}
          </Button>
        </form>
      )}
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
