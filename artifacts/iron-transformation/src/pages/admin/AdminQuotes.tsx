import { Fragment, useEffect, useState } from "react";
import { getListQuotesQueryKey, useDeleteQuote, useGetQuoteAppointmentConfig, useListQuotes, useSendQuoteReviewEmail, useStartManualQuoteVoiceCall, useUpdateQuote, type Quote } from "@workspace/api-client-react";
import { AlertCircle, ArrowLeft, CheckCircle2, ChevronDown, ChevronUp, Clock3, Download, Eye, FileText, FolderKanban, Image as ImageIcon, Mail, MapPin, MessageSquare, Phone, PhoneCall, Save, Send, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
import GoogleVoiceActions from "@/components/admin/GoogleVoiceActions";
import { QuoteFinishDisplay } from "@/components/admin/QuoteFinishDisplay";
import QuoteCommercialStageControl from "@/components/admin/QuoteCommercialStageControl";
import QuoteFollowUpPanel from "@/components/admin/QuoteFollowUpPanel";
import { QuoteImageGallery } from "@/components/admin/QuoteImageGallery";
import { quoteDisplayNotes, quoteReferenceImages } from "@/lib/quoteReferenceImages";
import { openNewQuoteFromDraft, type QuoteDraftRecord } from "@/lib/adminOperations";
import {
  formatDateTimeInTimeZone,
  getQuoteCommercialStage,
  quoteCommercialStageLabels,
  quoteFollowUpStatusLabels,
  QUOTE_COMMERCIAL_STAGES,
} from "@/lib/quoteFollowUp";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
type QuoteChatMessage = NonNullable<Quote["chatHistory"]>[number];
type QuoteCustomerType = "homeowner" | "contractor" | "designer" | "business";
const quoteCustomerTypeLabels: Record<QuoteCustomerType, string> = {
  homeowner: "Propietario",
  contractor: "Contratista / constructor",
  designer: "Diseñador / arquitecto",
  business: "Empresa / HOA",
};
const quoteDraftFieldLabels: Record<string, string> = {
  customerName: "Nombre",
  customerPhone: "Teléfono",
  customerEmail: "Correo electrónico",
  city: "Ciudad",
  zipCode: "Código postal",
  siteAddress: "Dirección del proyecto",
  siteState: "Estado",
  projectType: "Tipo de proyecto",
  customerType: "Tipo de cliente",
  quickProjectType: "Tipo de proyecto",
  quickRequestMode: "Tipo de solicitud",
  width: "Ancho",
  height: "Alto",
  sections: "Secciones",
  style: "Estilo",
  material: "Material",
  finish: "Acabado",
  finishColorId: "Color",
  notes: "Detalles del proyecto",
  fulfillmentOption: "Entrega o recogida",
  contactPreference: "Preferencia de contacto",
  gateCatalogCode: "Código de portón",
  gateCatalogName: "Diseño de portón",
  fenceCatalogCode: "Código de cerca",
  fenceCatalogName: "Diseño de cerca",
  stairRailingCatalogCode: "Código de barandal",
  stairRailingCatalogName: "Diseño de barandal",
};

const quoteDraftProjectLabels: Record<string, string> = {
  gate: "Portón",
  rail: "Barandal",
  door: "Puerta",
  fence: "Cerca",
  balcony: "Balcón",
  ornament: "Ornamento",
};

const quoteDraftContextLabels: Record<string, string> = {
  home: "Página principal",
  builder: "Configurador",
  commercial: "Comercial",
};

function formatQuoteDraftFieldLabel(field: string) {
  return quoteDraftFieldLabels[field]
    ?? field.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^./, (letter) => letter.toLocaleUpperCase());
}

function formatQuoteDraftFieldValue(value: string | boolean, field?: string) {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (field === "customerType" && Object.hasOwn(quoteCustomerTypeLabels, value)) {
    return quoteCustomerTypeLabels[value as QuoteCustomerType];
  }
  return value.trim();
}

function quoteAttachmentUrl(quoteId: number, index: number, storedUrl: string): string {
  if (storedUrl.includes("/objects/")) {
    return `${BASE}/api/quotes/${quoteId}/attachments/${index}`;
  }
  return /^https:\/\//i.test(storedUrl) || storedUrl.startsWith("/images/") ? storedUrl : "#";
}

const reviewedStatuses = new Set(["reviewed", "accepted", "rejected"]);

function quoteOrigin(quote: Quote) {
  const source = quote.pageSource?.toLocaleLowerCase() ?? "";
  if (source.includes("vapi-call") || source.includes("phone-call")) {
    return { key: "call", label: "Llamada telefónica" };
  }
  if (quote.status === "chat-lead" || source.includes("chat")) {
    return { key: "chat", label: "Chat con Laura" };
  }
  return { key: "form", label: "Formulario web" };
}

function dateKeyInTimeZone(value: string, timeZone: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "fecha-pendiente";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dayLabelInTimeZone(value: string, timeZone: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Fecha pendiente"
    : new Intl.DateTimeFormat("es-US", { dateStyle: "full", timeZone }).format(date);
}

const statusLabels: Record<string, string> = {
  "chat-lead": "Lead de Laura",
  pending: "Por revisar",
  reviewed: "Revisión registrada",
  accepted: "Aceptada",
  rejected: "Rechazada",
};

function statusColor(status: string) {
  if (status === "pending") return "bg-yellow-500/10 text-yellow-500";
  if (status === "accepted") return "bg-green-500/10 text-green-500";
  if (status === "rejected") return "bg-destructive/10 text-destructive";
  if (status === "chat-lead") return "bg-blue-500/10 text-blue-400";
  return "bg-primary/10 text-primary";
}

type ReviewEmailTemplateId = "reviewed" | "site-visit" | "follow-up";
type ReviewEmailLanguage = "es" | "en";
type ReviewEmailTemplate = {
  label: string;
  subject: Record<ReviewEmailLanguage, string>;
  message: Record<ReviewEmailLanguage, (quote: Quote) => string>;
};

const reviewEmailTemplates: Record<ReviewEmailTemplateId, ReviewEmailTemplate> = {
  reviewed: {
    label: "Revisión inicial / Initial review",
    subject: {
      es: "Revisamos tu solicitud de cotización — Iron Transformation",
      en: "We reviewed your quote request — Iron Transformation",
    },
    message: {
      es: (quote: Quote) => {
        const firstName = quote.customerName.trim().split(/\s+/)[0] || "cliente";
        return `Hola ${firstName},

Ya revisamos tu solicitud de cotización para ${quote.projectType || "tu proyecto de herrería personalizada"}.

Nos gustaría conversar contigo sobre los siguientes pasos y confirmar los detalles del proyecto. Puedes responder directamente a este correo y te ayudaremos a coordinar una llamada o una visita al sitio.

Gracias por considerar a Iron Transformation.
`;
      },
      en: (quote: Quote) => {
        const firstName = quote.customerName.trim().split(/\s+/)[0] || "there";
        return `Hello ${firstName},

We reviewed your quote request for ${quote.projectType || "your custom ironwork project"}.

We would like to discuss the next steps and confirm your project details. You can reply directly to this email and we will help coordinate a call or site visit.

Thank you for considering Iron Transformation.
`;
      },
    },
  },
  "site-visit": {
    label: "Coordinar visita / Schedule a site visit",
    subject: {
      es: "Coordinemos una visita — Iron Transformation",
      en: "Let’s schedule a site visit — Iron Transformation",
    },
    message: {
      es: (quote: Quote) => {
        const firstName = quote.customerName.trim().split(/\s+/)[0] || "cliente";
        return `Hola ${firstName},

Nos gustaría coordinar una visita al sitio para revisar tu proyecto de ${quote.projectType || "herrería personalizada"}, tomar medidas y conversar sobre materiales, acabado y diseño.

Respóndenos con algunos horarios que te funcionen y nuestro equipo confirmará la visita.
`;
      },
      en: (quote: Quote) => {
        const firstName = quote.customerName.trim().split(/\s+/)[0] || "there";
        return `Hello ${firstName},

We would like to schedule a site visit to review your ${quote.projectType || "custom ironwork"} project, take measurements, and discuss materials, finish, and design.

Reply with a few times that work for you and our team will confirm the visit.
`;
      },
    },
  },
  "follow-up": {
    label: "Seguimiento / Follow-up",
    subject: {
      es: "Seguimiento de tu cotización — Iron Transformation",
      en: "Following up on your quote — Iron Transformation",
    },
    message: {
      es: (quote: Quote) => {
        const firstName = quote.customerName.trim().split(/\s+/)[0] || "cliente";
        return `Hola ${firstName},

Queríamos dar seguimiento a tu solicitud de cotización para ${quote.projectType || "tu proyecto de herrería personalizada"} y saber si tienes alguna pregunta.

Estamos disponibles para revisar el alcance, los próximos pasos y cualquier detalle que quieras ajustar. Puedes responder directamente a este correo.
`;
      },
      en: (quote: Quote) => {
        const firstName = quote.customerName.trim().split(/\s+/)[0] || "there";
        return `Hello ${firstName},

We wanted to follow up on your quote request for ${quote.projectType || "your custom ironwork project"} and see if you have any questions.

We are available to review the scope, next steps, and any details you would like to adjust. You can reply directly to this email.`;
      },
    },
  },
};

function getReviewEmailDraft(
  quote: Quote,
  templateId: ReviewEmailTemplateId = "reviewed",
  language: ReviewEmailLanguage = "es",
) {
  const template = reviewEmailTemplates[templateId];
  return {
    templateId,
    language,
    subject: template.subject[language],
    message: template.message[language](quote),
  };
}

function QuoteDetails({
  quote,
  timezone,
  onSaveNotes,
  isSavingNotes,
  onUpdateCustomerType,
  isUpdatingCustomerType,
  onSendReviewEmail,
  isSendingReviewEmail,
  onCreateProjectDossier,
  isCreatingProjectDossier,
  onRetrySalesNotification,
  isRetryingSalesNotification,
  salesEmailNotice,
}: {
  quote: Quote;
  timezone: string;
  onSaveNotes: (id: number, adminNotes: string) => Promise<boolean>;
  isSavingNotes: boolean;
  onUpdateCustomerType: (id: number, customerType: QuoteCustomerType | null) => Promise<boolean>;
  isUpdatingCustomerType: boolean;
  onSendReviewEmail: (id: number, templateId: ReviewEmailTemplateId, language: ReviewEmailLanguage, subject: string, message: string) => Promise<boolean>;
  isSendingReviewEmail: boolean;
  onCreateProjectDossier: (quote: Quote) => Promise<void>;
  isCreatingProjectDossier: boolean;
  onRetrySalesNotification: (id: number) => Promise<boolean>;
  isRetryingSalesNotification: boolean;
  salesEmailNotice: { kind: "success" | "error"; text: string } | null;
}) {
  const startVoiceCall = useStartManualQuoteVoiceCall();
  const [voiceCallNotice, setVoiceCallNotice] = useState("");
  const [adminNotes, setAdminNotes] = useState(quote.adminNotes ?? "");
  const [emailTemplateId, setEmailTemplateId] = useState<ReviewEmailTemplateId>("reviewed");
  const [emailLanguage, setEmailLanguage] = useState<ReviewEmailLanguage>("es");
  const [emailSubject, setEmailSubject] = useState(() => getReviewEmailDraft(quote, "reviewed", "es").subject);
  const [emailMessage, setEmailMessage] = useState(() => getReviewEmailDraft(quote, "reviewed", "es").message);
  const [emailReady, setEmailReady] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const hasBeenReviewed = Boolean(quote.reviewedAt) || reviewedStatuses.has(quote.status);
  const isBulkOrnamentQuote = quote.pageSource === "ornament-bulk-order";
  const salesMail = quote as Quote & {
    updatedAt?: string;
    salesEmailStatus?: string;
    salesEmailAttempts?: number;
    salesEmailAcceptedAt?: string | null;
    salesEmailDeliveredAt?: string | null;
    salesEmailError?: string | null;
  };
  const salesEmailStatusLabel: Record<string, string> = {
    not_tracked: "Sin seguimiento (cotización anterior)",
    pending: "Pendiente de aviso",
    sending: "Enviando a ventas",
    accepted: "Aceptado por el proveedor; falta confirmar entrega",
    delivered: "Confirmado como entregado",
    failed: "No se entregó; requiere reenvío",
  };
  const sendingIsStale = salesMail.salesEmailStatus === "sending"
    && Date.now() - new Date(salesMail.updatedAt ?? quote.createdAt).getTime() > 10 * 60 * 1000;

  useEffect(() => {
    const draft = getReviewEmailDraft(quote, "reviewed", "es");
    setAdminNotes(quote.adminNotes ?? "");
    setEmailTemplateId("reviewed");
    setEmailLanguage("es");
    setEmailSubject(draft.subject);
    setEmailMessage(draft.message);
    setEmailReady(false);
    setNotesSaved(false);
  }, [quote.id]);

  const resetEmailTemplate = () => {
    const draft = getReviewEmailDraft(quote, emailTemplateId, emailLanguage);
    setEmailSubject(draft.subject);
    setEmailMessage(draft.message);
    setEmailReady(false);
  };

  const selectEmailTemplate = (templateId: ReviewEmailTemplateId) => {
    const draft = getReviewEmailDraft(quote, templateId, emailLanguage);
    setEmailTemplateId(templateId);
    setEmailSubject(draft.subject);
    setEmailMessage(draft.message);
    setEmailReady(false);
  };

  const selectEmailLanguage = (language: ReviewEmailLanguage) => {
    const draft = getReviewEmailDraft(quote, emailTemplateId, language);
    setEmailLanguage(language);
    setEmailSubject(draft.subject);
    setEmailMessage(draft.message);
    setEmailReady(false);
  };

  return (
    <div className="min-w-0 space-y-8">
      <section className="border border-border bg-card p-4 sm:p-5" data-testid={`quote-sales-email-status-${quote.id}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary/15 text-primary"><Mail className="h-4 w-4" /></div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Aviso interno a Sales</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {salesEmailStatusLabel[salesMail.salesEmailStatus ?? "not_tracked"] ?? "Estado pendiente de revisión"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Destino: sales@irontransformation.com
                {salesMail.salesEmailAttempts ? ` · Intentos: ${salesMail.salesEmailAttempts}` : ""}
                {salesMail.salesEmailDeliveredAt ? ` · Entregado ${new Date(salesMail.salesEmailDeliveredAt).toLocaleString("es-US")}` : ""}
              </p>
              {salesMail.salesEmailError && (
                <p role="alert" className="mt-2 break-words text-xs text-destructive">{salesMail.salesEmailError}</p>
              )}
              {salesEmailNotice && (
                <p role={salesEmailNotice.kind === "error" ? "alert" : "status"} className={`mt-2 text-xs font-semibold ${salesEmailNotice.kind === "error" ? "text-destructive" : "text-emerald-600"}`}>
                  {salesEmailNotice.text}
                </p>
              )}
            </div>
          </div>
          {(salesMail.salesEmailStatus !== "sending" || sendingIsStale) && salesMail.salesEmailStatus !== "delivered" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void onRetrySalesNotification(quote.id)}
              disabled={isRetryingSalesNotification || (!quote.customerEmail?.trim() && !quote.customerPhone?.trim())}
              data-testid={`button-resend-sales-notification-${quote.id}`}
            >
              <Send className="mr-2 h-3.5 w-3.5" />
              {isRetryingSalesNotification ? "Enviando…" : "Reenviar aviso"}
            </Button>
          )}
        </div>
        {!quote.customerEmail?.trim() && !quote.customerPhone?.trim() && (
          <p className="mt-3 text-xs text-destructive">No se puede reenviar: esta cotización no tiene datos de contacto.</p>
        )}
        {salesMail.salesEmailAcceptedAt && salesMail.salesEmailStatus === "accepted" && (
          <p className="mt-2 text-[11px] text-muted-foreground">La aceptación del proveedor no confirma que el correo llegó a la bandeja; la entrega se marca cuando Resend la confirma.</p>
        )}
      </section>
      {(quote.status === "reviewed" || quote.status === "accepted") && (
        <div className="flex flex-col justify-between gap-4 border-2 border-primary/40 bg-primary/10 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <FolderKanban className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Siguiente paso</p>
              <p className="mt-1 text-lg font-bold uppercase tracking-tight">Crear o abrir expediente</p>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">
                La cotización conserva su revisión comercial y el expediente el estado del trabajo. Algunas decisiones de la cotización también actualizan el expediente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onCreateProjectDossier(quote)}
            disabled={isCreatingProjectDossier}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 bg-primary px-5 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FolderKanban className="h-4 w-4" />
            {isCreatingProjectDossier ? "Abriendo expediente…" : "Crear o abrir expediente"}
          </button>
        </div>
      )}
      <div className="min-w-0 space-y-6">
        <section className="min-w-0 border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center bg-primary/15 text-primary"><MessageSquare className="h-4 w-4" /></div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Solicitud de cotización</p>
              <p className="mt-1 text-xs text-muted-foreground">Lo que pidió el cliente para que prepares el precio.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Servicio", quote.projectType],
              ["Tipo de cliente", quote.customerType ? quoteCustomerTypeLabels[quote.customerType] : null],
              ["Estilo", quote.style],
              ["Material", quote.material],
              ["Acabado", quote.finish],
              ["Ancho", quote.width != null ? `${quote.width} pies` : "Por confirmar"],
              ["Alto", quote.height != null ? `${quote.height} pies` : "Por confirmar"],
              [isBulkOrnamentQuote ? "Cantidad" : "Secciones", quote.sections ?? "Por confirmar"],
              ["Ubicación", [quote.siteAddress, quote.city, quote.siteState, quote.zipCode].filter(Boolean).join(", ") || "Por confirmar"],
              ["Modalidad", quote.fulfillmentOption === "fabrication_pickup" ? "Fabricación y recogida en taller" : quote.fulfillmentOption === "fabrication_delivery" ? "Fabricación y entrega" : quote.fulfillmentOption === "installation" ? "Medición e instalación" : "Por confirmar"],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 bg-background px-3 py-3">
                <dt className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
                <dd className="mt-1 min-w-0 break-words text-sm font-semibold">
                  {label === "Tipo de cliente"
                    ? (
                      <select
                        aria-label={`Tipo de cliente de ${quote.customerName}`}
                        value={quote.customerType ?? ""}
                        disabled={isUpdatingCustomerType}
                        onChange={(event) => {
                          const value = event.target.value;
                          void onUpdateCustomerType(
                            quote.id,
                            value === "homeowner" || value === "contractor" || value === "designer" || value === "business"
                              ? value
                              : null,
                          );
                        }}
                        className="min-h-9 w-full border border-input bg-background px-2 text-sm"
                      >
                        <option value="">Sin especificar</option>
                        {Object.entries(quoteCustomerTypeLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    )
                    : label === "Acabado"
                    ? <QuoteFinishDisplay finish={quote.finish} colorHex={quote.finishColorHex} testId={`quote-finish-display-${quote.id}`} />
                    : value || "—"}
                </dd>
              </div>
            ))}
          </div>
          <div className="mt-5 border border-primary/25 bg-primary/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Notas del cliente</p>
            <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6">{quoteDisplayNotes(quote.notes, quote.imageUrls ?? []) || "El cliente no agregó notas adicionales."}</p>
          </div>
          {(quote.gateCatalogCode || quote.gateCatalogName) && (
            <div className="mt-5 border-2 border-primary/35 bg-primary/10 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-primary-foreground">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Modelo de portón seleccionado</p>
                  <p className="mt-1 break-words text-lg font-bold">{quote.gateCatalogName || "Modelo del catálogo"}</p>
                  {quote.gateCatalogCode && <p className="mt-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{quote.gateCatalogCode}</p>}
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">El cliente eligió este modelo como referencia para preparar la cotización.</p>
                </div>
              </div>
            </div>
          )}
          {(quote.fenceCatalogCode || quote.fenceCatalogName) && (
            <div className="mt-5 border-2 border-primary/35 bg-primary/10 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-primary-foreground">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Diseño de cerca seleccionado</p>
                  <p className="mt-1 break-words text-lg font-bold">{quote.fenceCatalogName || "Diseño del catálogo"}</p>
                  {quote.fenceCatalogCode && <p className="mt-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{quote.fenceCatalogCode}</p>}
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">El cliente eligió este diseño como referencia para preparar la cotización.</p>
                </div>
              </div>
            </div>
          )}
          {(quote.stairRailingCatalogCode || quote.stairRailingCatalogName) && (
            <div className="mt-5 border-2 border-primary/35 bg-primary/10 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-primary-foreground">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Barandal de escalera seleccionado</p>
                  <p className="mt-1 break-words text-lg font-bold">{quote.stairRailingCatalogName || "Diseño del catálogo"}</p>
                  {quote.stairRailingCatalogCode && <p className="mt-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{quote.stairRailingCatalogCode}</p>}
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">El cliente eligió este diseño como referencia para preparar la cotización.</p>
                </div>
              </div>
            </div>
          )}
          {!!quote.imageUrls?.length && (
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Fotos adjuntas · {quote.imageUrls.length}</p>
              <QuoteImageGallery images={quote.imageUrls.map((url, index) => ({ src: quoteAttachmentUrl(quote.id, index, url), label: `Foto del cliente ${index + 1}`, pdf: url.toLowerCase().includes(".pdf") }))} />
            </div>
          )}
          {quoteReferenceImages(quote.notes).length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Imágenes de referencia del catálogo</p>
              <QuoteImageGallery images={quoteReferenceImages(quote.notes).map((src, index) => ({ src, label: `Referencia del catálogo ${index + 1}` }))} />
            </div>
          )}
        </section>

        <section className="min-w-0 border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center bg-secondary text-primary"><Phone className="h-4 w-4" /></div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Contacto y llamadas</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Google Voice se abre aparte y la llamada no se guarda automáticamente. Para anotar el resultado, usa la nota de “Qué sigue”.
              </p>
            </div>
          </div>
          <div className="border border-border bg-background p-4">
            <div className="flex min-w-0 items-start justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0 flex-1">
                <p className="break-words text-lg font-bold">{quote.customerName}</p>
                {quote.customerEmail
                  ? <a href={`mailto:${quote.customerEmail}`} className="mt-1 block break-all text-sm text-primary hover:underline">{quote.customerEmail}</a>
                  : <p className="mt-1 text-sm text-muted-foreground">Sin correo · contactar por teléfono</p>}
              </div>
              <div className={`max-w-[45%] shrink-0 break-words px-2 py-1 text-center text-[9px] font-bold uppercase leading-4 tracking-wider ${statusColor(quote.status)}`}>
                {statusLabels[quote.status] ?? quote.status}
              </div>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0"><dt className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Teléfono</dt><dd className="mt-1 break-words">{quote.customerPhone ? <a href={`tel:${quote.customerPhone}`} className="break-all font-semibold hover:text-primary">{quote.customerPhone}</a> : <span className={quote.customerEmail ? "font-semibold" : "font-semibold text-destructive"}>{quote.customerEmail ? "Prefiere correo electrónico" : "Falta teléfono o correo"}</span>}</dd></div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                 <div className="min-w-0"><dt className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Ubicación</dt><dd className="mt-1 break-words">{[quote.siteAddress, quote.city, quote.siteState, quote.zipCode].filter(Boolean).join(", ") || "No indicada"}</dd></div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                 <div className="min-w-0"><dt className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Preferencia</dt><dd className="mt-1 break-words">{quote.contactPreference || "Email"}</dd></div>
              </div>
            </dl>
            <div className="mt-4 border-t border-border pt-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Llamar o enviar un mensaje</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={!quote.customerPhone || startVoiceCall.isPending}
                  onClick={() => {
                    setVoiceCallNotice("");
                    startVoiceCall.mutate({ quoteId: quote.id }, {
                      onSuccess: () => setVoiceCallNotice("Mía inició la llamada. Revisa el historial de llamadas para ver el resultado."),
                      onError: (error) => setVoiceCallNotice(error instanceof Error ? error.message : "No se pudo iniciar la llamada de Mía."),
                    });
                  }}
                  data-testid={`button-call-mia-${quote.id}`}
                >
                  <PhoneCall className="mr-2 h-4 w-4" aria-hidden="true" />
                  {startVoiceCall.isPending ? "Iniciando…" : "Llamar con Mía"}
                </Button>
                <GoogleVoiceActions phone={quote.customerPhone} />
              </div>
              {voiceCallNotice && (
                <p role="status" className="mt-2 text-xs text-muted-foreground">{voiceCallNotice}</p>
              )}
            </div>
          </div>
        </section>

        <section className="min-w-0 border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center bg-secondary text-primary"><CheckCircle2 className="h-4 w-4" /></div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Revisión y planificación</p>
              <p className="mt-1 text-xs text-muted-foreground">La revisión marca si el equipo comprobó los datos; el avance se actualiza en “Qué sigue”.</p>
            </div>
          </div>
           {(quote.serviceZone || quote.travelMiles != null || quote.travelMinutes != null || quote.plannedVisits != null) && (
             <div className="mt-4 border border-primary/25 bg-primary/5 p-4">
               <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Desplazamiento interno</p>
                <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div className="min-w-0"><dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Zona</dt><dd className="mt-1 break-words font-semibold">{quote.serviceZone === "local" ? "Local · sin cargo de desplazamiento" : quote.serviceZone === "extended" ? "Fuera del área local · incluido en precio final" : "Por confirmar"}</dd></div>
                  <div className="min-w-0"><dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Viaje por carretera</dt><dd className="mt-1 break-words font-semibold">{quote.travelMiles != null ? `${quote.travelMiles} mi` : "Por confirmar"}</dd></div>
                  <div className="min-w-0"><dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Tiempo estimado</dt><dd className="mt-1 break-words font-semibold">{quote.travelMinutes != null ? `${quote.travelMinutes} min` : "Por confirmar"}</dd></div>
                  <div className="min-w-0"><dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Visitas previstas</dt><dd className="mt-1 break-words font-semibold">{quote.plannedVisits ?? "Por confirmar"}</dd></div>
                  <div className="min-w-0 sm:col-span-2"><dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Desplazamiento</dt><dd className="mt-1 break-words font-semibold">{quote.serviceZone === "extended" ? "Incluido en el precio final" : quote.serviceZone === "local" ? "Sin cargo" : "Por confirmar"}</dd></div>
               </dl>
             </div>
           )}
          <div className={`mt-4 flex items-start gap-3 border p-4 ${hasBeenReviewed ? "border-emerald-500/30 bg-emerald-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
            {hasBeenReviewed ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${hasBeenReviewed ? "text-emerald-500" : "text-amber-500"}`}>{hasBeenReviewed ? "Solicitud revisada" : "Pendiente de revisión"}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {quote.reviewedAt ? `Revisada el ${new Date(quote.reviewedAt).toLocaleString("es-US")}${quote.reviewedBy ? ` por ${quote.reviewedBy}` : ""}.` : hasBeenReviewed ? "El estado indica que esta solicitud ya fue procesada." : "Cambia el estado o envía el correo de revisión para dejar constancia."}
              </p>
            </div>
          </div>
        </section>
      </div>

      <QuoteFollowUpPanel
        quoteId={quote.id}
        followUpStatus={(quote.followUpStatus ?? "needs_review") as keyof typeof quoteFollowUpStatusLabels}
        followUpVisitAt={quote.followUpVisitAt ?? null}
        timezone={timezone}
      />

      <section className="border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Notas para el equipo</p>
            <p className="mt-1 text-xs text-muted-foreground">Solo las ve el equipo; no se envían al cliente.</p>
          </div>
          <button type="button" onClick={() => { void onSaveNotes(quote.id, adminNotes).then((saved) => { if (saved) setNotesSaved(true); }); }} disabled={isSavingNotes} className="inline-flex h-10 items-center justify-center gap-2 border border-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary transition-colors hover:bg-primary/10 disabled:opacity-50">
            <Save className="h-3.5 w-3.5" /> {isSavingNotes ? "Guardando…" : "Guardar notas"}
          </button>
        </div>
        <textarea value={adminNotes} onChange={(event) => setAdminNotes(event.target.value)} rows={4} maxLength={4000} placeholder="Ej. Llamar después de las 5 pm. Confirmar medidas del acceso y acabado con el cliente." className="mt-3 w-full resize-y border border-border bg-background px-3 py-3 text-sm leading-6 outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary" />
        {notesSaved && <p className="mt-3 text-xs font-semibold text-emerald-500">Notas internas guardadas.</p>}
      </section>

      <section className="border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Enviar correo al cliente</p>
            <p className="mt-1 text-xs text-muted-foreground">Revisa el idioma y el mensaje antes de enviarlo.</p>
          </div>
          <button type="button" onClick={resetEmailTemplate} className="text-[10px] font-bold uppercase tracking-widest text-primary hover:underline">Restablecer plantilla</button>
        </div>
        <div className="mt-4 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Idioma del correo / Email language</span><select value={emailLanguage} onChange={(event) => selectEmailLanguage(event.target.value as ReviewEmailLanguage)} className="h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary"><option value="es">Español</option><option value="en">English</option></select><span className="mt-2 block text-[10px] text-muted-foreground">El asunto y el mensaje se enviarán solo en este idioma.</span></label>
            <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Plantilla / Template</span><select value={emailTemplateId} onChange={(event) => selectEmailTemplate(event.target.value as ReviewEmailTemplateId)} className="h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary">{Object.entries(reviewEmailTemplates).map(([id, template]) => <option key={id} value={id}>{template.label}</option>)}</select></label>
          </div>
          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Asunto</span><input value={emailSubject} onChange={(event) => setEmailSubject(event.target.value)} maxLength={240} className="h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary" /></label>
          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Mensaje</span><textarea value={emailMessage} onChange={(event) => setEmailMessage(event.target.value)} maxLength={6000} rows={8} className="w-full resize-y border border-border bg-background px-3 py-3 text-sm leading-6 outline-none focus:border-primary" /></label>
        </div>
        {emailReady && quote.customerEmail && <p className="mt-3 text-xs font-semibold text-emerald-500">Correo enviado correctamente a {quote.customerEmail}.</p>}
        {!quote.customerEmail && <p className="mt-3 text-xs text-muted-foreground">Este lead no dejó correo. Usa el teléfono para darle seguimiento.</p>}
        <button type="button" onClick={() => { void onSendReviewEmail(quote.id, emailTemplateId, emailLanguage, emailSubject, emailMessage).then((sent) => { if (sent) setEmailReady(true); }); }} disabled={isSendingReviewEmail || !quote.customerEmail || !emailSubject.trim() || !emailMessage.trim()} className="mt-4 inline-flex h-11 items-center justify-center gap-2 bg-primary px-5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
          <Send className="h-3.5 w-3.5" /> {isSendingReviewEmail ? "Enviando…" : "Enviar correo de revisión"}
        </button>
      </section>
    </div>
  );
}

function QuoteChatHistory({ quote, history }: { quote: Quote; history: QuoteChatMessage[] }) {
  return (
    <div className="min-w-0 space-y-2 overflow-y-auto pr-2">
      <p className="mb-3 break-words text-[10px] font-bold uppercase tracking-widest text-blue-400">
        Historial de chat de Laura — {quote.customerName}
      </p>
      {history.map((msg, idx) => (
        <div key={idx} className={`flex min-w-0 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
          <div className={`min-w-0 max-w-[85%] break-words whitespace-pre-wrap rounded-none border px-3 py-2 text-xs ${
            msg.role === "user"
              ? "border-primary/30 bg-primary/20 text-foreground"
              : "border-border bg-card text-muted-foreground"
          }`}>
            <span className={`mb-1 block text-[9px] font-bold uppercase tracking-widest ${msg.role === "user" ? "text-primary" : "text-blue-400"}`}>
              {msg.role === "user" ? quote.customerName : "Laura"}
            </span>
            {msg.content}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminQuotes() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [originFilter, setOriginFilter] = useState("all");
  const { data: quotes, isLoading } = useListQuotes(undefined, {
    query: { queryKey: getListQuotesQueryKey(), refetchOnMount: "always" },
  });
  const { data: appointmentConfig } = useGetQuoteAppointmentConfig();
  const appointmentTimezone = appointmentConfig?.timezone || "America/New_York";
  const updateQuote = useUpdateQuote();
  const deleteQuote = useDeleteQuote();
  const sendReviewEmail = useSendQuoteReviewEmail();
  const queryClient = useQueryClient();
  const [expandedChat, setExpandedChat] = useState<number | null>(null);
  const [expandedQuote, setExpandedQuote] = useState<number | null>(null);
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);
  const [backupStatus, setBackupStatus] = useState<"idle" | "success" | "error">("idle");
  const [creatingDossierId, setCreatingDossierId] = useState<number | null>(null);
  const [dossierMessage, setDossierMessage] = useState<string | null>(null);
  const [quotePendingDeletion, setQuotePendingDeletion] = useState<Quote | null>(null);
  const [deletingQuoteId, setDeletingQuoteId] = useState<number | null>(null);
  const [deleteQuoteError, setDeleteQuoteError] = useState<string | null>(null);
  const [quoteDrafts, setQuoteDrafts] = useState<QuoteDraftRecord[]>([]);
  const [selectedQuoteDraft, setSelectedQuoteDraft] = useState<QuoteDraftRecord | null>(null);
  const [retryingSalesEmailId, setRetryingSalesEmailId] = useState<number | null>(null);
  const [salesEmailNotices, setSalesEmailNotices] = useState<Record<number, { kind: "success" | "error"; text: string }>>({});

  useEffect(() => {
    let active = true;
    const loadDrafts = async () => {
      try {
        const response = await fetch(`${BASE}/api/quotes/drafts`, { credentials: "include", cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json() as { drafts?: QuoteDraftRecord[] };
        if (active) {
          const drafts = payload.drafts ?? [];
          setQuoteDrafts(drafts);
          const requestedId = Number(new URLSearchParams(window.location.search).get("draftId"));
          if (Number.isSafeInteger(requestedId) && requestedId > 0) {
            setSelectedQuoteDraft(drafts.find((draft) => draft.id === requestedId) ?? null);
          }
        }
      } catch {
        // Drafts are optional to the rest of the quote-management screen.
      }
    };
    void loadDrafts();
    const interval = window.setInterval(() => void loadDrafts(), 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const requestedId = Number(new URLSearchParams(window.location.search).get("quoteId"));
    if (!Number.isSafeInteger(requestedId) || requestedId < 1 || !quotes) return;
    if (!quotes.some((quote) => quote.id === requestedId)) return;
    setExpandedQuote(requestedId);
    window.requestAnimationFrame(() => {
      document.getElementById(`quote-row-${requestedId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [quotes]);

  const applyQuoteToCache = (updatedQuote: Quote) => {
    queryClient.setQueriesData<Quote[]>({ queryKey: ["/api/quotes"] }, (currentQuotes) =>
      currentQuotes?.map((quote) => quote.id === updatedQuote.id ? { ...quote, ...updatedQuote } : quote),
    );
    void queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
    void queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
    void queryClient.invalidateQueries({ queryKey: ["/api/project-dossiers"] });
  };

  const handleRetrySalesNotification = async (id: number) => {
    setRetryingSalesEmailId(id);
    setSalesEmailNotices((current) => ({ ...current, [id]: { kind: "success", text: "Solicitando reenvío…" } }));
    try {
      const response = await fetch(`${BASE}/api/quotes/${id}/resend-notification`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await response.json().catch(() => null) as { message?: string; error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo reenviar el aviso a ventas.");
      setSalesEmailNotices((current) => ({
        ...current,
        [id]: { kind: "success", text: payload?.message ?? "El proveedor aceptó el reenvío; falta confirmar la entrega." },
      }));
      await queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      return true;
    } catch (error) {
      setSalesEmailNotices((current) => ({
        ...current,
        [id]: { kind: "error", text: error instanceof Error ? error.message : "No se pudo reenviar el aviso a ventas." },
      }));
      return false;
    } finally {
      setRetryingSalesEmailId(null);
    }
  };

  const requestQuoteDeletion = (quote: Quote) => {
    setDeleteQuoteError(null);
    setQuotePendingDeletion(quote);
  };

  const confirmQuoteDeletion = async () => {
    if (!quotePendingDeletion || deletingQuoteId !== null) return;
    const quoteId = quotePendingDeletion.id;
    setDeleteQuoteError(null);
    setDeletingQuoteId(quoteId);
    try {
      await deleteQuote.mutateAsync({ id: quoteId });
      queryClient.setQueriesData<Quote[]>({ queryKey: ["/api/quotes"] }, (currentQuotes) =>
        currentQuotes?.filter((quote) => quote.id !== quoteId),
      );
      void queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      void queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      void queryClient.invalidateQueries({ queryKey: ["/api/project-dossiers"] });
      setExpandedQuote((current) => current === quoteId ? null : current);
      setExpandedChat((current) => current === quoteId ? null : current);
      setQuotePendingDeletion(null);
    } catch (error) {
      setDeleteQuoteError(error instanceof Error ? error.message : "No se pudo eliminar la cotización.");
    } finally {
      setDeletingQuoteId(null);
    }
  };

  async function handleCreateProjectDossier(quote: Quote, navigateToDossier = true) {
    setCreatingDossierId(quote.id);
    setDossierMessage(null);
    try {
      const response = await fetch(`${BASE}/api/project-dossiers/from-quote/${quote.id}`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await response.json().catch(() => null) as { id?: number; error?: string };
      if (!response.ok || !payload?.id) {
        throw new Error(payload?.error ?? "No se pudo crear el expediente.");
      }
      queryClient.invalidateQueries({ queryKey: ["/api/project-dossiers"] });
      if (navigateToDossier) {
        window.location.assign(`${BASE}/admin/projects?projectId=${payload.id}&tab=calls&firstCall=1`);
      }
    } catch (error) {
      setDossierMessage(error instanceof Error ? error.message : "No se pudo crear el expediente.");
    } finally {
      setCreatingDossierId(null);
    }
  }

  const handleStatusChange = async (quote: Quote, newStatus: string) => {
    if (newStatus === "rejected") {
      if (!window.confirm("¿Rechazar esta cotización? Se conservarán el registro y su historial.")) return;
      try {
        await updateQuote.mutateAsync({id:quote.id,data:{status:"rejected"}});
        void queryClient.invalidateQueries({queryKey:["/api/quotes"]});
      } catch(error) {
        setDeleteQuoteError(error instanceof Error ? error.message : "No se pudo rechazar.");
      }
      return;
    }
    try {
      const updatedQuote = await updateQuote.mutateAsync({ id: quote.id, data: { status: newStatus } });
      applyQuoteToCache(updatedQuote);
    } catch (error) {
      setDossierMessage(error instanceof Error ? error.message : "No se pudo actualizar la cotización.");
    }
  };

  const handleSaveNotes = (id: number, adminNotes: string) => {
    return updateQuote.mutateAsync({ id, data: { adminNotes } })
      .then((updatedQuote) => {
        applyQuoteToCache(updatedQuote);
        return true;
      })
      .catch(() => false);
  };

  const handleUpdateCustomerType = async (
    id: number,
    customerType: QuoteCustomerType | null,
  ) => {
    try {
      const updatedQuote = await updateQuote.mutateAsync({ id, data: { customerType } });
      applyQuoteToCache(updatedQuote);
      return true;
    } catch {
      return false;
    }
  };

  const handleSendReviewEmail = async (id: number, templateId: "reviewed" | "site-visit" | "follow-up", language: "es" | "en", subject: string, message: string) => {
    try {
      await sendReviewEmail.mutateAsync({ id, data: { templateId, language, subject, message } });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-dossiers"] });
      const quote = quotes?.find((item) => item.id === id);
      if (quote && (quote.status === "pending" || quote.status === "chat-lead")) {
        await handleCreateProjectDossier({ ...quote, status: "reviewed" }, false);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleDownloadBackup = async () => {
    setIsDownloadingBackup(true);
    setBackupStatus("idle");
    try {
      const response = await fetch(`${BASE}/api/quotes/backup`, { credentials: "include" });
      if (!response.ok) throw new Error("Backup download failed");
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const filename = disposition.match(/filename="([^"]+)"/)?.[1]
        ?? `iron-transformation-quotes-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setBackupStatus("success");
    } catch {
      setBackupStatus("error");
    } finally {
      setIsDownloadingBackup(false);
    }
  };

  const allQuotes = quotes
    ? [...quotes].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];
  const sorted = allQuotes.filter((quote) =>
    (!statusFilter || getQuoteCommercialStage(quote.status, quote.followUpStatus) === statusFilter) &&
    (originFilter === "all" || quoteOrigin(quote).key === originFilter),
  );
  const quoteDayGroups = sorted.reduce<Array<{ key: string; label: string; quotes: Quote[] }>>((groups, quote) => {
    const key = dateKeyInTimeZone(quote.createdAt, appointmentTimezone);
    let group = groups.at(-1);
    if (!group || group.key !== key) {
      group = {
        key,
        label: key === "fecha-pendiente" ? "Fecha pendiente" : dayLabelInTimeZone(quote.createdAt, appointmentTimezone),
        quotes: [],
      };
      groups.push(group);
    }
    group.quotes.push(quote);
    return groups;
  }, []);
  const selectedMobileQuote = expandedQuote === null
    ? null
    : sorted.find((quote) => quote.id === expandedQuote) ?? null;
  const selectedMobileHistory = selectedMobileQuote?.chatHistory ?? [];
  const awaitingReviewCount = allQuotes.filter((quote) =>
    (quote.status === "pending" || quote.status === "chat-lead") && !quote.workflowAutoReviewedAt
  ).length;
  const reviewedCount = allQuotes.filter((quote) =>
    Boolean(quote.reviewedAt)
    || reviewedStatuses.has(quote.status)
    || Boolean(quote.workflowAutoReviewedAt && quote.workflowStage !== 10)
  ).length;
  const incompleteCount = allQuotes.filter((quote) => !quote.customerPhone && !quote.customerEmail).length;

  return (
    <div className="min-w-0 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Solicitudes de cotización</h1>
          <p className="text-muted-foreground">Administra las consultas entrantes de herrería personalizada.</p>
        </div>
        <Button variant="outline" asChild data-testid="link-primary-quote-workflow">
          <Link href="/admin/quotes">Abrir flujo de diez pasos</Link>
        </Button>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <button
            type="button"
            onClick={() => void handleDownloadBackup()}
            disabled={isDownloadingBackup}
            className="inline-flex min-h-10 items-center justify-center gap-2 border border-primary px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="button-download-quotes-backup"
          >
            <Download className="h-4 w-4" />
            {isDownloadingBackup ? "Preparando salva..." : "Descargar salva"}
          </button>
          <p className="max-w-xs text-right text-[10px] leading-4 text-muted-foreground">
            Descárgala antes de publicar. Incluye cotizaciones, notas, cronología de seguimiento, citas y chat.
          </p>
          {backupStatus === "success" && <p className="text-right text-[10px] font-bold uppercase tracking-widest text-emerald-500">Salva descargada</p>}
          {backupStatus === "error" && <p className="text-right text-[10px] font-bold uppercase tracking-widest text-destructive">No se pudo descargar la salva</p>}
        </div>
      </div>
      {dossierMessage && <div className="border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{dossierMessage}</div>}

      <section className="border border-border bg-card" aria-labelledby="quote-drafts-heading" data-testid="quote-drafts">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 id="quote-drafts-heading" className="text-xs font-bold uppercase tracking-[0.14em]">Borradores guardados</h2>
            <p className="mt-1 text-xs text-muted-foreground">Solicitudes en curso, guardadas automáticamente aunque no se hayan enviado.</p>
          </div>
          <span className="border border-border px-2 py-1 text-xs font-bold tabular-nums">{quoteDrafts.length}</span>
        </div>
        {quoteDrafts.length === 0 ? (
          <p className="px-4 py-5 text-sm text-muted-foreground">No hay borradores recientes.</p>
        ) : (
          <div className="divide-y divide-border">
            {quoteDrafts.map((draft) => {
              const form = draft.formData;
              const name = typeof form.customerName === "string" ? form.customerName.trim() : "";
              const phone = typeof form.customerPhone === "string" ? form.customerPhone.trim() : "";
              const email = typeof form.customerEmail === "string" ? form.customerEmail.trim() : "";
              const city = typeof form.city === "string" ? form.city.trim() : "";
              const project = typeof form.projectType === "string" ? form.projectType.trim() : draft.projectId;
              const draftName = name || "Nombre pendiente";
              const contact = [phone, email].filter(Boolean).join(" · ");
              return (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => setSelectedQuoteDraft(draft)}
                  className="grid w-full gap-2 px-4 py-3 text-left transition-colors hover:bg-secondary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:grid-cols-[1fr_auto] sm:items-center"
                  aria-label={`Ver datos del borrador de ${draftName}`}
                  data-testid={`button-open-quote-draft-${draft.id}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{draftName} · {project || "Proyecto pendiente"}</span>
                    <span className="mt-1 block break-words text-xs text-muted-foreground">
                      {[contact, city].filter(Boolean).join(" · ") || "Contacto pendiente"}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:justify-end">
                    {formatDateTimeInTimeZone(draft.updatedAt, appointmentTimezone)}
                    <span className="inline-flex items-center gap-1 text-primary"><Eye className="h-3.5 w-3.5" /> Ver datos</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-card px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total de solicitudes</p>
          <p className="mt-2 font-display text-3xl font-bold">{sorted.length}</p>
        </div>
        <div className="bg-card px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500">Pendientes de revisión</p>
          <p className="mt-2 font-display text-3xl font-bold text-amber-500">{awaitingReviewCount}</p>
        </div>
        <div className="bg-card px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">Ya revisadas</p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-500">{reviewedCount}</p>
        </div>
        <div className="bg-card px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-destructive">Fichas incompletas</p>
          <p className="mt-2 font-display text-3xl font-bold text-destructive">{incompleteCount}</p>
        </div>
      </div>

      <div className="min-w-0 overflow-hidden border border-border bg-card">
        <div className="flex flex-col items-stretch gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Filtrar por etapa comercial
            </span>
            <select
              className="h-10 w-full max-w-full border border-border bg-background px-3 text-xs font-bold uppercase tracking-widest outline-none sm:w-auto"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar cotizaciones por etapa comercial"
              data-testid="select-quotes-status-filter"
            >
              <option value="">Todas las etapas</option>
              {QUOTE_COMMERCIAL_STAGES.map((stage) => (
                <option key={stage} value={stage}>{quoteCommercialStageLabels[stage]}</option>
              ))}
            </select>
            <select
              className="h-10 w-full max-w-full border border-border bg-background px-3 text-xs font-bold uppercase tracking-widest outline-none sm:w-auto"
              value={originFilter}
              onChange={(event) => setOriginFilter(event.target.value)}
              aria-label="Filtrar cotizaciones por origen"
              data-testid="select-quotes-origin-filter"
            >
              <option value="all">Todos los orígenes</option>
              <option value="call">Llamadas</option>
              <option value="form">Formularios web</option>
              <option value="chat">Chat con Laura</option>
            </select>
          </div>
        </div>

        <div className="hidden min-w-0 overflow-x-auto sm:block">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Cliente</th>
                <th className="px-6 py-4 font-bold">Información del proyecto</th>
                <th className="px-6 py-4 font-bold">Estado</th>
                <th className="px-6 py-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">Cargando cotizaciones...</td></tr>
              ) : sorted.length === 0 ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">No se encontraron cotizaciones.</td></tr>
              ) : (
                quoteDayGroups.map((group) => (
                  <Fragment key={group.key}>
                    <tr className="bg-secondary/60">
                      <td colSpan={4} className="px-6 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-widest">{group.label}</span>
                          <span className="font-mono text-[10px] text-muted-foreground">{group.quotes.length} cotización{group.quotes.length === 1 ? "" : "es"}</span>
                        </div>
                      </td>
                    </tr>
                    {group.quotes.map((quote) => {
                  const history = quote.chatHistory ?? [];
                  const isExpanded = expandedChat === quote.id;
                  const isDetailsExpanded = expandedQuote === quote.id;
                  return (
                    <Fragment key={quote.id}>
                      <tr key={quote.id} id={`quote-row-${quote.id}`} className="hover:bg-secondary/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold">{quote.customerName}</div>
                          <div className="text-xs text-muted-foreground">{quote.customerEmail || "Sin correo electrónico"}</div>
                          {quote.customerPhone && <div className="text-xs text-muted-foreground">{quote.customerPhone}</div>}
                           {!quote.customerPhone && !quote.customerEmail && <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-destructive">Ficha incompleta · falta contacto</div>}
                           {(quote.siteAddress || quote.city || quote.zipCode) && (
                            <a
                               href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([quote.siteAddress, quote.city, quote.siteState, quote.zipCode].filter(Boolean).join(", "))}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block text-xs text-primary/70 hover:underline"
                               title="Abrir la ubicación del cliente en Google Maps"
                            >
                               {[quote.siteAddress, quote.city, quote.siteState, quote.zipCode].filter(Boolean).join(", ")}
                            </a>
                          )}
                          <div className="text-[10px] text-muted-foreground/50 mt-1">
                            {new Date(quote.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </div>
                          <Badge variant="outline" className="mt-2">{quoteOrigin(quote).label}</Badge>
                        </td>
                        <td
                          className="cursor-pointer px-6 py-4"
                          onClick={() => setExpandedQuote(isDetailsExpanded ? null : quote.id)}
                          title={isDetailsExpanded ? "Ocultar ficha de la cotización" : "Abrir ficha de la cotización"}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="font-bold uppercase tracking-widest text-[10px] text-primary">{quote.projectType}</div>
                            {quote.pageSource === "ornament-bulk-order" && (
                              <span className="border border-primary/40 bg-primary/10 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-primary">
                                Pedido por cantidad
                              </span>
                            )}
                          </div>
                          <div className="text-muted-foreground">{quote.style || "Por confirmar"} • {quote.material || "Por confirmar"}</div>
                          {quote.orderNumber && (
                            <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-primary">Orden {quote.orderNumber}</div>
                          )}
                          {quote.width && quote.height && (
                            <div className="text-xs text-muted-foreground mt-1">Dimensiones: {quote.width}' x {quote.height}' ({quote.sections} secciones)</div>
                          )}
                          {quote.notes && (
                             <div className="text-xs text-muted-foreground mt-1 line-clamp-2 max-w-xs">{quoteDisplayNotes(quote.notes, quote.imageUrls ?? [])}</div>
                          )}
                           {quote.adminNotes && <div className="mt-2 line-clamp-1 max-w-xs text-xs text-primary">Nota interna: {quote.adminNotes}</div>}
                          {!!quote.imageUrls?.length && (
                            <div className="flex items-center gap-1 text-xs text-primary mt-2">
                               <ImageIcon className="w-3 h-3" /> {quote.imageUrls.length} foto{quote.imageUrls.length === 1 ? "" : "s"}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setExpandedQuote(isDetailsExpanded ? null : quote.id);
                            }}
                            className="mt-3 text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                          >
                            {isDetailsExpanded ? "Ocultar ficha" : "Abrir ficha completa"}
                          </button>
                          {history && history.length > 0 && (
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                setExpandedChat(isExpanded ? null : quote.id);
                              }}
                              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-2 transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" />
                               {isExpanded ? "Ocultar" : "Ver"} chat ({history.length} mensajes)
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </td>
                        <td className="min-w-64 px-6 py-4">
                          {quote.workflowStage != null ? (
                            <div className="space-y-3" data-testid={`quote-workflow-redirect-${quote.id}`}>
                              <p className="text-sm font-semibold">Esta cotización ya usa el flujo de diez pasos.</p>
                              <Button variant="outline" size="sm" asChild>
                                <Link href={`/admin/quotes?quoteId=${quote.id}`}>Gestionar etapa {quote.workflowStage}</Link>
                              </Button>
                            </div>
                          ) : (
                          <>
                          <div className="mb-3 flex flex-wrap items-center gap-2">
                            <span className={`inline-flex px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${reviewedStatuses.has(quote.status) ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"}`}>
                              {reviewedStatuses.has(quote.status) ? "Revisión registrada" : "Requiere revisión"}
                            </span>
                            {quote.status === "chat-lead" && (
                              <span className="inline-flex border border-primary/30 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-primary">
                                Lead de Laura
                              </span>
                            )}
                          </div>
                          <label className="block text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                            ¿Ya revisaste los datos?
                            <span className="mt-1 block text-[9px] font-normal normal-case leading-4 tracking-normal text-muted-foreground">
                              Esto solo marca si abriste y revisaste la solicitud.
                            </span>
                            <select
                              value={reviewedStatuses.has(quote.status) ? "reviewed" : "pending"}
                              onChange={(event) => void handleStatusChange(quote, event.target.value)}
                              disabled={quote.status === "accepted" || quote.status === "rejected"}
                              aria-label={`Revisión de la solicitud de ${quote.customerName}`}
                              data-testid={`select-quote-review-status-${quote.id}`}
                              className="mt-1.5 h-9 w-full border border-border bg-background px-2 text-xs font-medium text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <option value="pending">Por revisar</option>
                              <option value="reviewed">Revisión registrada</option>
                            </select>
                          </label>
                          <div className="mt-3">
                            <QuoteCommercialStageControl
                              quote={quote}
                              timezone={appointmentTimezone}
                              onDecisionChange={handleStatusChange}
                            />
                          </div>
                          {quote.followUpStatus === "visit_scheduled" && quote.followUpVisitAt && (
                            <p className="mt-2 text-[10px] text-muted-foreground">
                              Visita: {formatDateTimeInTimeZone(quote.followUpVisitAt, appointmentTimezone)}
                            </p>
                          )}
                           {(quote.status === "reviewed" || quote.status === "accepted") && (
                             <button
                               type="button"
                               onClick={() => void handleCreateProjectDossier(quote)}
                               disabled={creatingDossierId === quote.id}
                               className="mt-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-primary hover:underline disabled:opacity-50"
                             >
                               <FolderKanban className="h-3.5 w-3.5" />
                               {creatingDossierId === quote.id ? "Abriendo expediente…" : "Crear / abrir expediente"}
                             </button>
                           )}
                          </>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex flex-col items-end gap-2">
                            {!!quote.imageUrls?.length && (
                              <QuoteImageGallery compact images={quote.imageUrls.map((url, index) => ({ src: quoteAttachmentUrl(quote.id, index, url), label: `Foto del cliente ${index + 1}`, pdf: url.toLowerCase().includes(".pdf") }))} />
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedQuote(isDetailsExpanded ? null : quote.id)}
                              className="text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                            >
                              {isDetailsExpanded ? "Ocultar detalles" : "Ver detalles"}
                            </button>
                            {quote.status === "rejected" && (
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => requestQuoteDeletion(quote)}
                                disabled={deletingQuoteId === quote.id}
                                aria-label={`Eliminar cotización de ${quote.customerName}`}
                                data-testid={`button-delete-rejected-quote-${quote.id}`}
                              >
                                <Trash2 className="mr-2 h-3.5 w-3.5" />
                                Eliminar
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isDetailsExpanded && (
                        <tr key={`${quote.id}-details`} className="bg-primary/5">
                          <td colSpan={4} className="px-6 py-6">
                             <QuoteDetails
                               quote={quote}
                                timezone={appointmentTimezone}
                               onSaveNotes={handleSaveNotes}
                               isSavingNotes={updateQuote.isPending}
                               onUpdateCustomerType={handleUpdateCustomerType}
                               isUpdatingCustomerType={updateQuote.isPending}
                               onSendReviewEmail={handleSendReviewEmail}
                               isSendingReviewEmail={sendReviewEmail.isPending}
                               onCreateProjectDossier={handleCreateProjectDossier}
                               isCreatingProjectDossier={creatingDossierId === quote.id}
                                onRetrySalesNotification={handleRetrySalesNotification}
                                isRetryingSalesNotification={retryingSalesEmailId === quote.id}
                                salesEmailNotice={salesEmailNotices[quote.id] ?? null}
                             />
                          </td>
                        </tr>
                      )}
                      {/* Chat history inline expansion */}
                      {isExpanded && history && history.length > 0 && (
                        <tr key={`${quote.id}-chat`} className="bg-blue-500/5">
                          <td colSpan={4} className="px-6 py-4">
                            <QuoteChatHistory quote={quote} history={history} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                    })}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="min-w-0 sm:hidden" data-testid="mobile-quotes-view">
          {selectedMobileQuote ? (
            <section className="min-w-0 p-4" data-testid={`mobile-quote-detail-view-${selectedMobileQuote.id}`}>
              <button
                type="button"
                onClick={() => {
                  setExpandedQuote(null);
                  setExpandedChat(null);
                }}
                className="mb-5 inline-flex min-h-10 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary hover:underline"
                data-testid="button-mobile-quotes-back"
              >
                <ArrowLeft className="h-4 w-4" /> Volver a cotizaciones
              </button>
              <div className="flex min-w-0 items-start justify-between gap-3 border-b border-border pb-4">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{selectedMobileQuote.projectType}</p>
                  <h2 className="mt-1 break-words text-2xl font-display font-bold leading-tight">{selectedMobileQuote.customerName}</h2>
                  <p className="mt-2 break-words text-sm text-muted-foreground">{selectedMobileQuote.style || "Estilo por confirmar"} · {selectedMobileQuote.material || "Material por confirmar"}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    Recibida {new Date(selectedMobileQuote.createdAt).toLocaleDateString("es-US", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <span className={`max-w-[45%] shrink-0 break-words px-2 py-1 text-center text-[9px] font-bold uppercase leading-4 tracking-[0.1em] ${reviewedStatuses.has(selectedMobileQuote.status) ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"}`}>
                  {reviewedStatuses.has(selectedMobileQuote.status) ? "Revisión registrada" : "Requiere revisión"}
                </span>
              </div>

              {selectedMobileQuote.workflowStage != null ? (
                <div className="mt-4 space-y-3 border border-primary/40 bg-primary/5 p-4" data-testid={`mobile-quote-workflow-link-${selectedMobileQuote.id}`}>
                  <div>
                    <p className="text-sm font-semibold">Esta cotización se gestiona en el flujo de diez pasos.</p>
                    <p className="mt-1 text-xs text-muted-foreground">Abre su expediente para registrar visitas y guardar el avance en el mismo lugar.</p>
                  </div>
                  <Button asChild className="w-full" data-testid={`button-mobile-open-quote-workflow-${selectedMobileQuote.id}`}>
                    <Link href={`/admin/quotes?quoteId=${selectedMobileQuote.id}`}>Abrir seguimiento de cotización</Link>
                  </Button>
                </div>
              ) : (
                <>
                  <label className="mt-4 block text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    ¿Ya revisaste los datos?
                    <span className="mt-1 block text-[9px] font-normal normal-case leading-4 tracking-normal text-muted-foreground">
                      Esto solo marca si abriste y revisaste la solicitud.
                    </span>
                    <select
                      value={reviewedStatuses.has(selectedMobileQuote.status) ? "reviewed" : "pending"}
                      onChange={(event) => void handleStatusChange(selectedMobileQuote, event.target.value)}
                      disabled={selectedMobileQuote.status === "accepted" || selectedMobileQuote.status === "rejected"}
                      className="mt-2 h-11 w-full border border-border bg-background px-3 text-xs font-bold uppercase tracking-widest outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
                      aria-label={`Revisión de la solicitud de ${selectedMobileQuote.customerName}`}
                      data-testid={`select-mobile-quote-review-status-${selectedMobileQuote.id}`}
                    >
                      <option value="pending">Por revisar</option>
                      <option value="reviewed">Revisión registrada</option>
                    </select>
                  </label>
                  <div className="mt-4">
                    <QuoteCommercialStageControl
                      quote={selectedMobileQuote}
                      timezone={appointmentTimezone}
                      onDecisionChange={handleStatusChange}
                    />
                  </div>
                </>
              )}

              {selectedMobileQuote.status === "rejected" && (
                <Button
                  type="button"
                  variant="destructive"
                  className="mt-4 w-full"
                  onClick={() => requestQuoteDeletion(selectedMobileQuote)}
                  disabled={deletingQuoteId === selectedMobileQuote.id}
                  data-testid={`button-mobile-delete-rejected-quote-${selectedMobileQuote.id}`}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Eliminar cotización
                </Button>
              )}

              {selectedMobileQuote.workflowStage == null
                && (selectedMobileQuote.status === "reviewed" || selectedMobileQuote.status === "accepted") && (
                <button
                  type="button"
                  onClick={() => void handleCreateProjectDossier(selectedMobileQuote)}
                  disabled={creatingDossierId === selectedMobileQuote.id}
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 border border-primary px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                >
                  <FolderKanban className="h-4 w-4" />
                  {creatingDossierId === selectedMobileQuote.id ? "Abriendo expediente…" : "Crear / abrir expediente"}
                </button>
              )}

              <div className="mt-5 border border-border bg-primary/5 px-3 py-5" data-testid={`mobile-quote-details-${selectedMobileQuote.id}`}>
                 <QuoteDetails
                   quote={selectedMobileQuote}
                   timezone={appointmentTimezone}
                   onSaveNotes={handleSaveNotes}
                   isSavingNotes={updateQuote.isPending}
                   onUpdateCustomerType={handleUpdateCustomerType}
                   isUpdatingCustomerType={updateQuote.isPending}
                   onSendReviewEmail={handleSendReviewEmail}
                   isSendingReviewEmail={sendReviewEmail.isPending}
                    onCreateProjectDossier={handleCreateProjectDossier}
                    isCreatingProjectDossier={creatingDossierId === selectedMobileQuote.id}
                    onRetrySalesNotification={handleRetrySalesNotification}
                    isRetryingSalesNotification={retryingSalesEmailId === selectedMobileQuote.id}
                    salesEmailNotice={salesEmailNotices[selectedMobileQuote.id] ?? null}
                 />
              </div>

              {selectedMobileHistory.length > 0 && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setExpandedChat(expandedChat === selectedMobileQuote.id ? null : selectedMobileQuote.id)}
                    className="flex min-h-11 w-full items-center justify-between border border-border px-3 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-blue-400 transition-colors hover:bg-secondary"
                    data-testid={`button-mobile-quote-chat-${selectedMobileQuote.id}`}
                  >
                    <span>{expandedChat === selectedMobileQuote.id ? "Ocultar chat" : `Ver chat · ${selectedMobileHistory.length} mensajes`}</span>
                    {expandedChat === selectedMobileQuote.id ? <ChevronUp className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
                  </button>
                  {expandedChat === selectedMobileQuote.id && (
                    <div className="mt-3 max-h-72 overflow-y-auto border border-border bg-blue-500/5 px-3 py-5" data-testid={`mobile-quote-chat-${selectedMobileQuote.id}`}>
                      <QuoteChatHistory quote={selectedMobileQuote} history={selectedMobileHistory} />
                    </div>
                  )}
                </div>
              )}
            </section>
          ) : (
          <div className="min-w-0 divide-y divide-border" data-testid="mobile-quotes-list">
          {isLoading ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground" data-testid="state-mobile-quotes-loading">
              Cargando cotizaciones…
            </div>
          ) : sorted.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground" data-testid="state-mobile-quotes-empty">
              No se encontraron cotizaciones.
            </div>
          ) : (
            quoteDayGroups.map((group) => (
              <Fragment key={`mobile-${group.key}`}>
                <div className="border-y border-border bg-background px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-widest">{group.label}</p>
                    <span className="font-mono text-[10px] text-muted-foreground">{group.quotes.length} cotización{group.quotes.length === 1 ? "" : "es"}</span>
                  </div>
                </div>
                {group.quotes.map((quote) => {
              return (
                <article key={quote.id} className="min-w-0 space-y-3 p-4" data-testid={`mobile-quote-card-${quote.id}`}>
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{quote.projectType}</p>
                      <h2 className="mt-1 break-words text-lg font-display font-bold leading-tight">{quote.customerName}</h2>
                      <p className="mt-1 break-words text-xs text-muted-foreground">{quote.style || "Estilo por confirmar"} · {quote.material || "Material por confirmar"}</p>
                    </div>
                    <span className={`max-w-[45%] shrink-0 break-words px-2 py-1 text-center text-[9px] font-bold uppercase leading-4 tracking-[0.1em] ${statusColor(quote.status)}`}>
                      {statusLabels[quote.status] ?? quote.status}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedQuote(quote.id)}
                      className="flex min-h-11 w-full items-center justify-between border border-primary/40 px-3 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary/[0.08]"
                      data-testid={`button-mobile-quote-details-${quote.id}`}
                    >
                      <span className="min-w-0 break-words">Abrir datos de la cotización</span>
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    </button>
                  </div>

                  <div className="mt-3 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    Recibida {new Date(quote.createdAt).toLocaleDateString("es-US", { day: "numeric", month: "short", year: "numeric" })}
                    <Badge variant="outline" className="ml-2">{quoteOrigin(quote).label}</Badge>
                  </div>

                </article>
                );
              })}
              </Fragment>
            ))
          )}
          </div>
          )}
        </div>
      </div>
      <AlertDialog
        open={quotePendingDeletion !== null}
        onOpenChange={(open) => {
          if (!open && deletingQuoteId === null) {
            setQuotePendingDeletion(null);
            setDeleteQuoteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar cotización</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Confirmas que deseas eliminar definitivamente la cotización de{" "}
              <span className="font-semibold text-foreground">{quotePendingDeletion?.customerName}</span>?
              <br />
              Si tiene un expediente de proyecto vinculado, también se eliminarán el expediente y sus registros de seguimiento. La orden interna asociada se conservará en Órdenes. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteQuoteError && <p role="alert" className="text-sm text-destructive">{deleteQuoteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingQuoteId !== null}>Cancelar</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant="destructive"
                disabled={!quotePendingDeletion || deletingQuoteId === quotePendingDeletion.id}
                onClick={(event) => {
                  event.preventDefault();
                  void confirmQuoteDeletion();
                }}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {deletingQuoteId === quotePendingDeletion?.id ? "Eliminando…" : "Eliminar definitivamente"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={selectedQuoteDraft !== null} onOpenChange={(open) => { if (!open) setSelectedQuoteDraft(null); }}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle>
              {selectedQuoteDraft
                ? (typeof selectedQuoteDraft.formData.customerName === "string" && selectedQuoteDraft.formData.customerName.trim())
                  || "Borrador de cotización"
                : "Borrador de cotización"}
            </DialogTitle>
            <DialogDescription>
              Información guardada automáticamente. Este borrador todavía no se ha enviado como cotización.
            </DialogDescription>
          </DialogHeader>
          {selectedQuoteDraft && (() => {
            const form = selectedQuoteDraft.formData;
            const contactPhone = typeof form.customerPhone === "string" ? form.customerPhone.trim() : "";
            const contactEmail = typeof form.customerEmail === "string" ? form.customerEmail.trim() : "";
            const contactPreference = typeof form.contactPreference === "string" ? form.contactPreference.trim().toLowerCase() : "";
            const preferredContactLabel = contactPreference.includes("email")
              ? "Correo electrónico"
              : contactPreference
                ? "Llamada telefónica"
                : "No indicada";
            const entries = Object.entries(selectedQuoteDraft.formData)
              .map(([key, value]) => ({ key, value: formatQuoteDraftFieldValue(value, key) }))
              .filter(({ key, value }) => {
                if (!value.length || ["customerPhone", "customerEmail", "contactPreference", "style", "fulfillmentOption", "finishColorId"].includes(key)) return false;
                if (key === "sections" && value === "1") return false;
                if (key === "quickRequestMode" && value === "No") return false;
                if (key === "material" && ["Iron", "Hierro"].includes(value)) return false;
                if (key === "finish" && ["Black", "Negro"].includes(value)) return false;
                return true;
              });
            const photos = selectedQuoteDraft.uploadedPhotos ?? [];
            return (
              <div className="space-y-5">
                <DialogFooter>
                  <Button type="button" data-testid="button-create-quote-from-classic-draft" onClick={() => {
                    setSelectedQuoteDraft(null);
                    openNewQuoteFromDraft(selectedQuoteDraft);
                  }}>
                    Crear cotización desde este borrador
                  </Button>
                </DialogFooter>
                <dl className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Proyecto</dt>
                    <dd className="mt-1 text-sm font-medium">{quoteDraftProjectLabels[selectedQuoteDraft.projectId] ?? selectedQuoteDraft.projectId}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Origen</dt>
                    <dd className="mt-1 text-sm font-medium">{quoteDraftContextLabels[selectedQuoteDraft.contextId] ?? selectedQuoteDraft.contextId}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Última actividad</dt>
                    <dd className="mt-1 text-sm font-medium">{formatDateTimeInTimeZone(selectedQuoteDraft.updatedAt, appointmentTimezone)}</dd>
                  </div>
                </dl>
                <section className="border border-primary/30 bg-primary/5 p-4" aria-label="Información para contactar">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-primary">Cómo contactar</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Preferencia indicada: {preferredContactLabel}</p>
                  {contactPhone || contactEmail ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {contactPhone && (
                        <a
                          href={`tel:${contactPhone}`}
                          className="inline-flex min-h-10 items-center gap-2 border border-primary px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
                        >
                          <Phone className="h-4 w-4" />
                          Llamar · {contactPhone}
                        </a>
                      )}
                      {contactEmail && (
                        <a
                          href={`mailto:${contactEmail}`}
                          className="inline-flex min-h-10 items-center gap-2 border border-primary px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
                        >
                          <Mail className="h-4 w-4" />
                          Escribir · {contactEmail}
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm font-medium">
                      Este borrador todavía no contiene teléfono ni correo electrónico. Aunque indique una preferencia de contacto, aún no hay un medio para llamar o escribir.
                    </p>
                  )}
                </section>
                {entries.length > 0 ? (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    {entries.map(({ key, value }) => (
                      <div key={key} className="min-w-0">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{formatQuoteDraftFieldLabel(key)}</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">Todavía no hay información de contacto o detalles guardados.</p>
                )}
                {photos.length > 0 && (
                  <section className="border-t border-border pt-4" aria-label="Archivos adjuntos">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Archivos adjuntos ({photos.length})</h3>
                    <ul className="mt-2 space-y-2">
                      {photos.map((photo, index) => (
                        <li key={`${photo.name}-${index}`} className="flex items-center gap-2 text-sm">
                          <FileText className="h-4 w-4 shrink-0 text-primary" />
                          <span className="break-all">{photo.name}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
