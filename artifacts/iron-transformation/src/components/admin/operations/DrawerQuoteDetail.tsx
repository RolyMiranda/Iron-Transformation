import { useEffect, useState } from "react";
import { Link } from "wouter";
import { CalendarPlus, FolderKanban, Mail, Phone } from "lucide-react";
import {
  useCreateProjectDossierFromQuote,
  useGetQuoteAppointmentConfig,
  useListQuotes,
  type Quote,
} from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import QuoteCommercialStageControl from "@/components/admin/QuoteCommercialStageControl";
import QuoteFollowUpPanel from "@/components/admin/QuoteFollowUpPanel";
import { QuoteImageGallery } from "@/components/admin/QuoteImageGallery";
import { QUOTE_FOLLOW_UP_STATUSES } from "@/lib/quoteFollowUp";
import { useInvalidateOperations, useRecordDrawer } from "@/lib/adminOperations";
import { clearDraft, notifyFailed, readDraft, useDelayedFlag, useDraftPersistence } from "@/lib/adminFeedback";
import { useQuotePatch } from "@/lib/useQuotePatch";
import { quoteDisplayNotes, quoteReferenceImages } from "@/lib/quoteReferenceImages";
import DrawerInboxActions from "./DrawerInboxActions";
import DrawerState from "./DrawerState";
import RejectQuoteDialog from "./RejectQuoteDialog";
import ScheduleVisitDialog from "./ScheduleVisitDialog";
import { QuoteWorkflowHistory } from "@/components/admin/quote-workflow/QuoteWorkflowHistory";

type FollowUp = (typeof QUOTE_FOLLOW_UP_STATUSES)[number];

const STATUS_LABELS: Record<string, string> = {
  pending: "Nueva", reviewed: "Revisada", accepted: "Aceptada", rejected: "Rechazada",
};

export default function DrawerQuoteDetail({ id }: { id: number }) {
  const quotes = useListQuotes();
  const config = useGetQuoteAppointmentConfig();
  const timezone = config.data?.timezone || "America/New_York";
  const updateQuote = useQuotePatch();
  const createDossier = useCreateProjectDossierFromQuote();
  const invalidate = useInvalidateOperations();
  const drawer = useRecordDrawer();
  const [rejecting, setRejecting] = useState<Quote | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [notesReady,setNotesReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [contact, setContact] = useState({ customerName: "", customerPhone: "", customerEmail: "", projectType: "", city: "" });
  const [contactError, setContactError] = useState("");
  const showSkeleton = useDelayedFlag(quotes.isLoading);

  const quote = quotes.data?.find((candidate) => candidate.id === id);
  const savedNotes = (quote as (Quote & { adminNotes?: string | null }) | undefined)?.adminNotes ?? "";
  const notesDraftKey = `quote-notes-${id}`;
  useDraftPersistence(`quote-contact-${id}`,contact,editing);
  // Initialise notes once per record; restore an unsaved draft left by an expired session.
  useEffect(() => {
    if (!quote) return;
    const draft = readDraft<{text?:string;baseline?:string} | string>(notesDraftKey);
    const pendingText = typeof draft === "object" && draft !== null && draft.baseline === savedNotes
      ? draft.text : typeof draft === "string" && draft.trim() ? draft : undefined;
    setAdminNotes(pendingText ?? savedNotes);
    setNotesReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, Boolean(quote)]);
  useDraftPersistence(notesDraftKey, {text:adminNotes,baseline:savedNotes}, notesReady && Boolean(quote) && adminNotes !== savedNotes);

  if (quotes.isLoading) return showSkeleton ? <DrawerState kind="loading" /> : null;
  if (quotes.isError) return <DrawerState kind="error" onRetry={() => void quotes.refetch()} />;
  if (!quote) return <DrawerState kind="missing" label="cotización" />;

  const followUp = (QUOTE_FOLLOW_UP_STATUSES as readonly string[]).includes(quote.followUpStatus ?? "")
    ? (quote.followUpStatus as FollowUp) : "needs_review";
  const isWorkflowManaged = quote.workflowStage != null;

  const accept = () => {
    updateQuote.mutate({ id: quote.id, data: { status: "accepted" }, previous: { status: quote.status }, label: "Cotización aceptada. Ya puede entrar al Taller." });
  };

  const saveNotes = () => {
    updateQuote.mutate({ id: quote.id, data: { adminNotes }, previous: { adminNotes: savedNotes }, label: "Nota guardada." },{onSuccess:() => clearDraft(notesDraftKey)});
  };

  const startEdit = () => {
    setContact(readDraft<typeof contact>(`quote-contact-${id}`) ?? {
      customerName: quote.customerName,
      customerPhone: quote.customerPhone ?? "",
      customerEmail: quote.customerEmail ?? "",
      projectType: quote.projectType,
      city: quote.city ?? "",
    });
    setContactError("");
    setEditing(true);
  };

  const saveContact = async () => {
    if (contact.customerName.trim().length < 2) return setContactError("Escribe el nombre del cliente.");
    if (!contact.customerPhone.trim() && !contact.customerEmail.trim()) return setContactError("Deja al menos un teléfono o un correo.");
    if (contact.customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.customerEmail.trim())) return setContactError("El correo no es válido.");
    if (!contact.projectType.trim()) return setContactError("Indica el tipo de trabajo.");
    setContactError("");
    const previous = {
      customerName: quote.customerName, customerPhone: quote.customerPhone ?? null, customerEmail: quote.customerEmail ?? null,
      projectType: quote.projectType, city: quote.city ?? null,
    };
    try {
      await updateQuote.mutateAsync({
        id: quote.id,
        data: {
          customerName: contact.customerName.trim(),
          customerPhone: contact.customerPhone.trim() || null,
          customerEmail: contact.customerEmail.trim() || null,
          projectType: contact.projectType.trim(),
          city: contact.city.trim() || null,
        },
        previous,
        label: "Datos del cliente guardados.",
      });
      setEditing(false);
    } catch (error) {
      // Rollback + toast already handled; keep the form open with the typed values.
      setContactError(error instanceof Error ? error.message.replace(/^HTTP \d+[^:]*:\s*/, "") : "No se pudo guardar.");
    }
  };

  const sendToWorkshop = async () => {
    try {
      const dossier = await createDossier.mutateAsync({ quoteId: quote.id });
      invalidate();
      drawer.open("project", dossier.id);
    } catch (error) {
      notifyFailed(error, () => void sendToWorkshop());
    }
  };

  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const images = (quote.imageUrls ?? []).map((url, index) => ({
    src: url.includes("/objects/") ? `${base}/api/quotes/${quote.id}/attachments/${index}` : url,
    label: `Foto del cliente ${index + 1}`,
    pdf: /\.pdf($|\?)/i.test(url),
  }));
  const references = quoteReferenceImages(quote.notes).map((src,index) => ({src,label:`Referencia del catálogo ${index+1}`}));
  const displayNotes = quoteDisplayNotes(quote.notes,quote.imageUrls ?? []);

  return (
    <div className="space-y-5" data-testid={`drawer-quote-${quote.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={quote.status === "rejected" ? "destructive" : quote.status === "accepted" ? "default" : "outline"} data-testid="status-drawer-quote">
          {STATUS_LABELS[quote.status] ?? quote.status}
        </Badge>
        <span className="font-mono text-xs text-muted-foreground">COT-{quote.id}</span>
        {quote.pageSource && <span className="text-xs text-muted-foreground">Origen: {quote.pageSource}</span>}
      </div>

      <DrawerInboxActions kind="quote" id={quote.id} />

      {isWorkflowManaged && (
        <section className="space-y-3 border border-primary/40 bg-primary/5 p-4" data-testid={`drawer-workflow-managed-${quote.id}`}>
          <div>
            <h3 className="text-sm font-semibold">El seguimiento se administra en un solo lugar</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Esta cotización usa las diez etapas. Guarda el avance allí; la reserva de fecha y hora del calendario queda disponible abajo.
            </p>
          </div>
          <Button asChild data-testid={`link-drawer-open-workflow-${quote.id}`}>
            <Link href={`/admin/quotes?quoteId=${quote.id}`}>Abrir seguimiento de cotización</Link>
          </Button>
        </section>
      )}

      {editing ? (
        <section className="space-y-3 border border-border p-3" data-testid="form-drawer-contact">
          <div className="space-y-1"><Label htmlFor="dq-name">Nombre</Label><Input id="dq-name" value={contact.customerName} onChange={(e) => setContact({ ...contact, customerName: e.target.value })} data-testid="input-drawer-customer-name" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="dq-phone">Teléfono</Label><Input id="dq-phone" type="tel" value={contact.customerPhone} onChange={(e) => setContact({ ...contact, customerPhone: e.target.value })} data-testid="input-drawer-customer-phone" /></div>
            <div className="space-y-1"><Label htmlFor="dq-email">Correo</Label><Input id="dq-email" type="email" value={contact.customerEmail} onChange={(e) => setContact({ ...contact, customerEmail: e.target.value })} data-testid="input-drawer-customer-email" /></div>
            <div className="space-y-1"><Label htmlFor="dq-type">Tipo de trabajo</Label><Input id="dq-type" value={contact.projectType} onChange={(e) => setContact({ ...contact, projectType: e.target.value })} data-testid="input-drawer-project-type" /></div>
            <div className="space-y-1"><Label htmlFor="dq-city">Ciudad</Label><Input id="dq-city" value={contact.city} onChange={(e) => setContact({ ...contact, city: e.target.value })} data-testid="input-drawer-city" /></div>
          </div>
          {contactError && <p className="text-xs text-destructive" role="alert">{contactError}</p>}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void saveContact()} disabled={updateQuote.isPending} data-testid="button-drawer-save-contact">{updateQuote.isPending ? "Guardando…" : "Guardar"}</Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)} disabled={updateQuote.isPending}>Cancelar</Button>
          </div>
        </section>
      ) : (
      <section className="grid gap-2 text-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-semibold" data-testid="text-drawer-customer-name">{quote.customerName}</p>
            <p className="font-semibold">{quote.projectType}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={startEdit} data-testid="button-drawer-edit-contact">Editar</Button>
        </div>
        {quote.customerPhone && <a className="flex items-center gap-2 text-primary underline-offset-4 hover:underline" href={`tel:${quote.customerPhone}`}><Phone className="h-4 w-4" aria-hidden="true" />{quote.customerPhone}</a>}
        {quote.customerEmail && <a className="flex items-center gap-2 text-primary underline-offset-4 hover:underline" href={`mailto:${quote.customerEmail}`}><Mail className="h-4 w-4" aria-hidden="true" />{quote.customerEmail}</a>}
        {(quote.siteAddress || quote.city) && <p className="text-muted-foreground">{[quote.siteAddress, quote.city, quote.zipCode].filter(Boolean).join(", ")}</p>}
        {displayNotes && <p className="whitespace-pre-wrap border-l-2 border-primary pl-3 text-muted-foreground">{displayNotes}</p>}
      </section>
      )}

      {images.length > 0 && (
        <section className="space-y-2" data-testid="drawer-quote-photos">
          <h3 className="text-sm font-semibold">Fotos del cliente · {images.length}</h3>
          <QuoteImageGallery images={images} />
        </section>
      )}
      {references.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Referencias del catálogo</h3>
          <QuoteImageGallery images={references} />
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setScheduling(true)} disabled={quote.status === "rejected" || (quote.workflowStage != null && quote.workflowStage >= 10)} data-testid="button-drawer-schedule-visit">
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />{isWorkflowManaged ? "Agendar visita en calendario" : "Agendar o reprogramar visita"}
        </Button>
        {!isWorkflowManaged && quote.status !== "accepted" && quote.status !== "rejected" && (
          <Button size="sm" onClick={accept} disabled={updateQuote.isPending} data-testid="button-drawer-accept-quote">Aceptar</Button>
        )}
        {!isWorkflowManaged && quote.status === "accepted" && (
          <Button size="sm" onClick={() => void sendToWorkshop()} disabled={createDossier.isPending} data-testid="button-drawer-send-workshop">
            <FolderKanban className="h-4 w-4" aria-hidden="true" />{createDossier.isPending ? "Abriendo…" : "Abrir trabajo en Taller"}
          </Button>
        )}
        {!isWorkflowManaged && quote.status !== "rejected" && (
          <Button size="sm" variant="destructive" onClick={() => setRejecting(quote)} data-testid="button-drawer-reject-quote">Rechazar</Button>
        )}
      </div>


      {!isWorkflowManaged && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Etapa comercial</h3>
          <QuoteCommercialStageControl
            quote={quote}
            timezone={timezone}
            onDecisionChange={(target, status) => (status === "rejected" ? setRejecting(target) : accept())}
          />
        </section>
      )}

      <section className="space-y-2">
        <Label htmlFor="drawer-admin-notes">Notas internas</Label>
        <Textarea id="drawer-admin-notes" rows={3} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} data-testid="input-drawer-admin-notes" />
        <Button size="sm" variant="outline" onClick={saveNotes} disabled={updateQuote.isPending || adminNotes === savedNotes} data-testid="button-drawer-save-notes">Guardar notas</Button>
      </section>


      {isWorkflowManaged ? (
        <section className="space-y-2" data-testid={`drawer-workflow-history-${quote.id}`}>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Historial de etapas</h3>
          <QuoteWorkflowHistory quoteId={quote.id} />
        </section>
      ) : (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Seguimiento y cronología</h3>
          <QuoteFollowUpPanel key={quote.id} quoteId={quote.id} followUpStatus={followUp} followUpVisitAt={quote.followUpVisitAt ?? null} timezone={timezone} />
        </section>
      )}

      {!isWorkflowManaged && (
        <Link href={`/admin/quotes?view=classic&focusQuoteId=${quote.id}`} className="block text-xs font-semibold text-primary underline-offset-4 hover:underline" data-testid="link-drawer-quote-classic">
          Herramientas avanzadas (correo de revisión, llamada, chat)
        </Link>
      )}

      {!isWorkflowManaged && (
        <>
          <RejectQuoteDialog quote={rejecting} onOpenChange={(open) => { if (!open) setRejecting(null); }} />
        </>
      )}
      <ScheduleVisitDialog open={scheduling} onOpenChange={setScheduling} quoteId={quote.id} customerName={quote.customerName} />
    </div>
  );
}
