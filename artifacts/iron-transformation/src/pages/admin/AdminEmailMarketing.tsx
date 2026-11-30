import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, Ban, Building2, CalendarDays, CheckCircle2, Check, Clock3, Edit3,
  Copy, ExternalLink, Eye, Filter, Mail, MapPin, MessageCircle, PauseCircle, PlayCircle, Plus,
  RefreshCw, Save, Search, Send, ShieldCheck, Trash2, UserCheck, UserRound, UserX, Users,
  X, XCircle,
} from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { useToast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import CampaignOrganization from "@/components/admin/CampaignOrganization";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const RESEND_DOMAIN = "irontransformation.com";
const RESEND_SENDER = `sales@${RESEND_DOMAIN}`;
const MICROSOFT_365_SMTP_HOST = "smtp.office365.com";
const BUSINESS_EMAIL = `sales@${RESEND_DOMAIN}`;
const PUBLIC_EMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "icloud.com"]);

type Contact = {
  id: number; email: string; name: string | null; company: string | null;
  phone: string | null; city: string | null; state: string; source: string; sourceUrl: string | null;
  researchGroup: "builders" | "contractors" | "architecture_design" | "other";
  consentStatus: "subscribed" | "unknown" | "unsubscribed"; consentSource: string | null;
  isActive?: boolean; deliverabilityStatus?: DeliverabilityStatus;
  notes?: string | null; createdAt: string;
};
type Template = { id: number; name: string; subject: string; preheader: string | null; htmlBody: string; textBody: string | null; category: string; isSystem: boolean };
type CampaignStats = {
  sentCount: number;
  deliveredCount: number;
  openedCount: number;
  repliedCount: number;
  interestedCount: number;
  convertedCount: number;
  noResponseCount: number;
  followUpDueCount: number;
  bouncedCount: number;
  failedCount: number;
};
type Campaign = { id: number; name: string; subject: string; htmlBody: string; textBody: string | null; status: string; audience: string; totalRecipients: number; deliveredCount: number; failedCount: number; createdAt: string; sentAt?: string | null; stats?: CampaignStats };
type CampaignResponseStatus = "no_response" | "replied" | "interested" | "not_interested" | "converted";
type CampaignRecipient = {
  contactId: number;
  name: string | null;
  email: string;
  company: string | null;
  phone: string | null;
  status: string;
  error: string | null;
  sentAt: string | null;
  openedAt: string | null;
  lastOpenedAt: string | null;
  openCount: number;
  responseStatus: CampaignResponseStatus;
  responseNote: string | null;
  respondedAt: string | null;
  followUpDate: string | null;
};
type RadarStatus = "pending" | "approved" | "dismissed" | "contacted" | "replied" | "do_not_contact";
type DeliverabilityStatus = "unknown" | "deliverable" | "bounced";
type RadarContact = Contact & {
  queueDate: string;
  queuedAt: string;
  radarStatus: RadarStatus;
  deliverabilityStatus: DeliverabilityStatus;
  approvedAt: string | null;
  lastVerifiedAt: string | null;
  lastContactedAt: string | null;
  bouncedAt: string | null;
};
type RadarEvent = {
  id?: number;
  contact?: Pick<RadarContact, "id" | "email" | "name" | "company"> | null;
  contactSummary?: Pick<RadarContact, "id" | "email" | "name" | "company"> | null;
  contactId?: number;
  eventType: string;
  fromStatus: RadarStatus | null;
  toStatus: RadarStatus | null;
  note: string | null;
  subject: string | null;
  providerMessageId: string | null;
  error: string | null;
  createdAt: string;
};
type RadarBulkResultRow = {
  contactId: number;
  email?: string;
  status: "updated" | "sent" | "blocked" | "failed";
  subject?: string;
  message?: string;
};
type RadarBulkResult = {
  action: "status" | "send";
  selectedCount: number;
  updatedCount?: number;
  sentCount?: number;
  blockedCount: number;
  failedCount: number;
  results: RadarBulkResultRow[];
};
type LeadRadar = {
  queueDate: string;
  limit: number;
  queue: RadarContact[];
  events: RadarEvent[];
  counts: Record<string, number>;
};
type AutomationRun = {
  id: number; status: string; campaignId: number | null; campaignName: string | null;
  scheduledFor: string; startedAt: string; completedAt: string | null;
  selectedCount: number; sentCount: number; failedCount: number; error: string | null;
  selectedContacts: Array<{ name: string | null; company: string | null; email: string }>;
};
type Automation = {
  config: {
    enabled: boolean; frequency: "daily" | "every_2_days"; hour: number; minute: number;
    timezone: string; templateId: number | null; batchSize: number; minGapDays: number;
    nextRunAt: string | null; lastRunAt: string | null;
  };
  eligibleCount: number;
  runs: AutomationRun[];
};
type Overview = {
  contacts: Contact[];
  ledFollowups: Record<string, string>;
  templates: Template[];
  campaigns: Campaign[];
  email: {
    provider: "resend" | "smtp";
    configured: boolean;
    testAccepted: boolean;
    ready: boolean;
    resendWebhookConfigured: boolean;
    missing: string[];
    domainStatus: "verified" | "pending" | "failed" | "not_found" | "unavailable" | "not_configured";
    domainName: string | null;
    domainMessage: string;
    resendAuthSource: "project_secret" | "replit_connector" | null;
    fromAddress: string | null;
    host: string | null;
    businessAddress: string | null;
    siteUrl: string | null;
  };
  automation: Automation;
  leadRadar: LeadRadar;
};

const emptyContact = { email: "", name: "", company: "", phone: "", city: "", state: "FL", source: "admin", sourceUrl: "", researchGroup: "other", consentStatus: "unknown", consentSource: "", notes: "" };
const emptyCampaign = { name: "", subject: "", htmlBody: "", textBody: "" };
const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  awaiting_approval: "Requiere aprobación",
  sending: "Enviando",
  sent: "Enviada",
  failed: "Fallida",
};
const RADAR_EVENT_LABELS: Record<string, string> = {
  status_change: "Cambio de estado",
  outreach_sent: "Correo enviado",
  outreach_failed: "Error al enviar",
  led_inquiry_followup_sent: "Seguimiento enviado",
  provider_delivered: "Correo entregado",
  provider_bounced: "Correo rebotado",
  provider_complained: "Queja recibida",
  provider_replied: "Respuesta recibida",
};
const CAMPAIGN_RESPONSE_LABELS: Record<CampaignResponseStatus, string> = {
  no_response: "Sin respuesta",
  replied: "Respondió",
  interested: "Interesado",
  not_interested: "No interesado",
  converted: "Convertido",
};
const EMPTY_CAMPAIGN_STATS: CampaignStats = {
  sentCount: 0, deliveredCount: 0, openedCount: 0, repliedCount: 0,
  interestedCount: 0, convertedCount: 0, noResponseCount: 0, followUpDueCount: 0,
  bouncedCount: 0, failedCount: 0,
};
const TEMPLATE_CATEGORY_LABELS: Record<string, string> = {
  welcome: "Bienvenida",
  newsletter: "Boletín",
  promotion: "Promoción",
  review: "Reseñas",
};

function emailTemplatePreviewDocument(html: string): string {
  const policy = "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:; media-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'";
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"></head><body>${html}</body></html>`;
}
function parseLedInquiryImport(value: string) {
  const contacts: Array<{ name: string; email: string }> = [];
  const invalidLines: string[] = [];
  const lines = value.replace(/^\uFEFF/, "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  for (const [index, line] of lines.entries()) {
    if (index === 0 && /^(name|full name|nombre)\s*,\s*(email|correo)$/i.test(line.replaceAll('"', ""))) continue;
    const dashMatch = line.match(/^(.+?)\s*[—–]\s*(.+)$/);
    const csvMatch = line.match(/^\s*(?:"((?:[^"]|"")*)"|([^,]*))\s*,\s*(?:"((?:[^"]|"")*)"|([^,]*))\s*$/);
    const name = (dashMatch?.[1] ?? csvMatch?.[1] ?? csvMatch?.[2] ?? "").replaceAll('""', '"').replace(/^["']|["']$/g, "").trim();
    const email = (dashMatch?.[2] ?? csvMatch?.[3] ?? csvMatch?.[4] ?? "").replaceAll('""', '"').replace(/^["']|["']$/g, "").trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalidLines.push(line);
    else contacts.push({ name, email });
  }
  return { contacts, invalidLines };
}
const CONTACT_GROUP_LABELS: Record<Contact["researchGroup"], string> = {
  builders: "Constructores",
  contractors: "Contratistas y remodeladores",
  architecture_design: "Arquitectura y diseño",
  other: "Otros",
};
const RADAR_STATUS_LABELS: Record<RadarStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  dismissed: "Descartado",
  contacted: "Contactado",
  replied: "Respondió",
  do_not_contact: "No contactar",
};
const RADAR_STATUS_STYLES: Record<RadarStatus, string> = {
  pending: "border-amber-500/30 bg-amber-500/10 text-amber-800",
  approved: "border-green-600/30 bg-green-600/10 text-green-800",
  dismissed: "border-border bg-muted text-muted-foreground",
  contacted: "border-primary/30 bg-primary/10 text-primary",
  replied: "border-sky-600/30 bg-sky-600/10 text-sky-800",
  do_not_contact: "border-red-600/30 bg-red-600/10 text-red-800",
};
const EMPTY_RADAR: LeadRadar = { queueDate: "", limit: 0, queue: [], events: [], counts: {} };

function formatRadarDate(value: string | null | undefined) {
  if (!value) return "Sin registro";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Sin registro"
    : date.toLocaleDateString("es-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatRadarDateTime(value: string | null | undefined) {
  if (!value) return "Sin registro";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Sin registro"
    : date.toLocaleString("es-US", { dateStyle: "medium", timeStyle: "short" });
}

function formatCampaignActivityDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("es-US", { dateStyle: "medium", timeStyle: "short" });
}

async function requestJSON(path: string, options?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
    cache: options?.cache ?? "no-store",
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "La solicitud falló");
  return data;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{label}</span>{children}</label>;
}

export default function AdminEmailMarketing() {
  const { toast } = useToast();
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"contacts" | "templates" | "campaigns" | "radar" | "led">("contacts");
  const [contactForm, setContactForm] = useState(emptyContact);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactGroupFilter, setContactGroupFilter] = useState<Contact["researchGroup"] | "all">("all");
  const [campaignForm, setCampaignForm] = useState(emptyCampaign);
  const [editingCampaignId, setEditingCampaignId] = useState<number | null>(null);
  const campaignHtmlRef = useRef<HTMLTextAreaElement>(null);
  const campaignEditorRef = useRef<HTMLDetailsElement>(null);
  const [smtp, setSmtp] = useState({
    provider: "smtp", host: MICROSOFT_365_SMTP_HOST, port: "587",
    secure: false, user: BUSINESS_EMAIL, password: "", fromName: "Iron Transformation",
    fromAddress: BUSINESS_EMAIL, replyTo: BUSINESS_EMAIL, domain: RESEND_DOMAIN,
    businessAddress: "", siteUrl: "",
  });
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [checkingResend, setCheckingResend] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [recipientMode, setRecipientMode] = useState<"subscribed" | "selected">("subscribed");
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [campaignRecipients, setCampaignRecipients] = useState<Record<number, CampaignRecipient[]>>({});
  const [expandedCampaignId, setExpandedCampaignId] = useState<number | null>(null);
  const [loadingCampaignRecipientsId, setLoadingCampaignRecipientsId] = useState<number | null>(null);
  const [savingCampaignRecipientKey, setSavingCampaignRecipientKey] = useState<string | null>(null);
  const [campaignRecipientDrafts, setCampaignRecipientDrafts] = useState<Record<string, { responseStatus: CampaignResponseStatus; responseNote: string; followUpDate: string }>>({});
  const [campaignHistorySearch, setCampaignHistorySearch] = useState("");
  const [campaignHistoryStatus, setCampaignHistoryStatus] = useState("all");
  const [campaignRecipientSearch, setCampaignRecipientSearch] = useState("");
  const [campaignRecipientFilter, setCampaignRecipientFilter] = useState("all");
  const [sendingCampaignId, setSendingCampaignId] = useState<number | null>(null);
  const [duplicatingCampaignId, setDuplicatingCampaignId] = useState<number | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<number | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [automationSaving, setAutomationSaving] = useState(false);
  const [automationForm, setAutomationForm] = useState({
    enabled: false,
    frequency: "daily" as "daily" | "every_2_days",
    hour: 9,
    minute: 0,
    timezone: "America/New_York",
    templateId: null as number | null,
  });
  const [radarGroupFilter, setRadarGroupFilter] = useState<RadarContact["researchGroup"] | "all">("all");
  const [radarStatusFilter, setRadarStatusFilter] = useState<RadarStatus | "all">("all");
  const [radarSearch, setRadarSearch] = useState("");
  const [radarSelectedId, setRadarSelectedId] = useState<number | null>(null);
  const [radarTemplateId, setRadarTemplateId] = useState<number | null>(null);
  const [radarPreview, setRadarPreview] = useState<{ contact: RadarContact; template: Template; subject: string; html: string; text: string } | null>(null);
  const [radarPreviewLoading, setRadarPreviewLoading] = useState(false);
  const [radarBusy, setRadarBusy] = useState<number | null>(null);
  const [radarSendContact, setRadarSendContact] = useState<RadarContact | null>(null);
  const [radarSending, setRadarSending] = useState(false);
  const [radarNote, setRadarNote] = useState("");
  const [radarSelectedIds, setRadarSelectedIds] = useState<number[]>([]);
  const [radarBulkBusy, setRadarBulkBusy] = useState(false);
  const [radarBulkResult, setRadarBulkResult] = useState<RadarBulkResult | null>(null);
  const [ledSelectedIds, setLedSelectedIds] = useState<number[]>([]);
  const [ledSending, setLedSending] = useState(false);
  const [ledImportText, setLedImportText] = useState("");
  const [ledImporting, setLedImporting] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [overview, settings] = await Promise.all([
        requestJSON("/api/email-marketing/overview"),
        requestJSON("/api/connections/settings"),
      ]);
      const byKey = Object.fromEntries((settings as Array<{ key: string; value: string | null }>).map((row) => [row.key, row.value ?? ""]));
      const savedProvider = byKey.email_provider === "smtp" ? "smtp" : "resend";
      const savedFromAddress = byKey.email_from_address || "";
      const savedFromDomain = savedFromAddress.split("@")[1]?.toLowerCase() || "";
      const invalidResendSender = savedProvider === "resend" && (
        PUBLIC_EMAIL_DOMAINS.has(savedFromDomain)
        || byKey.email_domain === "yourdomain.com"
        || (Boolean(byKey.email_domain) && Boolean(savedFromDomain) && byKey.email_domain!.toLowerCase() !== savedFromDomain)
      );
       setData({
         ...overview,
         ledFollowups: overview.ledFollowups ?? {},
         leadRadar: {
           ...EMPTY_RADAR,
           ...(overview.leadRadar ?? {}),
           queue: overview.leadRadar?.queue ?? [],
           events: overview.leadRadar?.events ?? [],
           counts: overview.leadRadar?.counts ?? {},
         },
       });
       setRadarSelectedIds((current) => current.filter((id) => overview.leadRadar?.queue?.some((contact: RadarContact) => contact.id === id)));
       setLedSelectedIds((current) => {
         const eligible = (overview.contacts as Contact[])
           .filter((contact) => contact.source === "led-inquiry-form" && contact.isActive !== false &&
             contact.deliverabilityStatus !== "bounced" && contact.consentStatus !== "unsubscribed" &&
             !overview.ledFollowups?.[String(contact.id)])
           .map((contact) => contact.id);
         return current.length ? current.filter((id) => eligible.includes(id)) : eligible;
       });
       setAutomationForm({
         enabled: overview.automation.config.enabled,
         frequency: overview.automation.config.frequency,
         hour: overview.automation.config.hour,
         minute: overview.automation.config.minute,
         timezone: overview.automation.config.timezone,
         templateId: overview.automation.config.templateId,
       });
       const useMicrosoft365Defaults = savedProvider === "smtp" && (
         !byKey.email_smtp_host || byKey.email_smtp_host.toLowerCase() === "smtpout.secureserver.net"
       );
       setSmtp((current) => ({
        ...current,
         provider: savedProvider,
         host: useMicrosoft365Defaults ? MICROSOFT_365_SMTP_HOST : (byKey.email_smtp_host || current.host),
         port: useMicrosoft365Defaults ? "587" : (byKey.email_smtp_port || current.port),
         secure: useMicrosoft365Defaults ? false : (byKey.email_smtp_secure ? byKey.email_smtp_secure === "true" : current.secure),
         user: byKey.email_smtp_user || current.user,
        fromName: byKey.email_from_name || current.fromName,
         fromAddress: invalidResendSender ? RESEND_SENDER : (byKey.email_from_address || current.fromAddress),
        replyTo: byKey.email_reply_to || current.replyTo,
         domain: invalidResendSender ? RESEND_DOMAIN : (byKey.email_domain || current.domain),
         businessAddress: byKey.email_business_address || overview.email.businessAddress || current.businessAddress,
         siteUrl: byKey.email_site_url || overview.email.siteUrl || current.siteUrl,
      }));
    }
    catch (error) {
      const message = error instanceof Error ? error.message : "Inténtalo de nuevo.";
      setLoadError(message);
      toast({ title: "No se pudo cargar el marketing por correo", description: message, variant: "destructive" });
    }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const subscribedContacts = useMemo(
    () => (data?.contacts ?? []).filter((contact) =>
      contact.consentStatus === "subscribed"
        && contact.isActive !== false
        && contact.deliverabilityStatus !== "bounced",
    ),
    [data],
  );
  const subscribedCount = subscribedContacts.length;
  const eligibleCount = subscribedCount;
  const contactGroupCounts = useMemo(() => {
    const counts: Record<Contact["researchGroup"], number> = {
      builders: 0,
      contractors: 0,
      architecture_design: 0,
      other: 0,
    };
    for (const contact of data?.contacts ?? []) counts[contact.researchGroup ?? "other"] += 1;
    return counts;
  }, [data]);
  const visibleContacts = useMemo(
    () => (data?.contacts ?? []).filter((contact) => contactGroupFilter === "all" || contact.researchGroup === contactGroupFilter),
    [contactGroupFilter, data],
  );
  const visibleRecipientContacts = useMemo(() => {
    const query = recipientSearch.trim().toLowerCase();
    if (!query) return subscribedContacts;
    return subscribedContacts.filter((contact) =>
      [contact.name, contact.company, contact.email, contact.city]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query)),
    );
  }, [recipientSearch, subscribedContacts]);
  const visibleRecipientIds = visibleRecipientContacts.map((contact) => contact.id);
  const allVisibleRecipientsSelected = visibleRecipientIds.length > 0
    && visibleRecipientIds.every((id) => selectedContactIds.includes(id));
  const toggleVisibleRecipients = () => {
    setSelectedContactIds((current) => {
      if (allVisibleRecipientsSelected) {
        const visibleIds = new Set(visibleRecipientIds);
        return current.filter((id) => !visibleIds.has(id));
      }
      return [...new Set([...current, ...visibleRecipientIds])];
    });
  };
  const campaignTotals = useMemo(() => (data?.campaigns ?? []).reduce((totals, campaign) => {
    const stats = campaign.stats ?? EMPTY_CAMPAIGN_STATS;
    totals.campaigns += 1;
    totals.sent += stats.sentCount;
    totals.delivered += stats.deliveredCount;
    totals.opened += stats.openedCount;
    totals.replied += stats.repliedCount;
    totals.converted += stats.convertedCount;
    totals.awaitingReply += stats.noResponseCount;
    totals.followUpDue += stats.followUpDueCount;
    return totals;
  }, { campaigns: 0, sent: 0, delivered: 0, opened: 0, replied: 0, converted: 0, awaitingReply: 0, followUpDue: 0 }), [data?.campaigns]);
  const visibleCampaigns = useMemo(() => {
    const query = campaignHistorySearch.trim().toLowerCase();
    return (data?.campaigns ?? []).filter((campaign) =>
      (campaignHistoryStatus === "all" || campaign.status === campaignHistoryStatus)
      && (!query || `${campaign.name} ${campaign.subject}`.toLowerCase().includes(query)),
    );
  }, [campaignHistorySearch, campaignHistoryStatus, data?.campaigns]);
  const leadRadar = data?.leadRadar ?? EMPTY_RADAR;
  const radarCounts = leadRadar.counts ?? {};
  const radarQueueItems = leadRadar.queue ?? [];
  const ledInquiryContacts = useMemo(
    () => (data?.contacts ?? []).filter((contact) => contact.source === "led-inquiry-form"),
    [data],
  );
  const eligibleLedContacts = ledInquiryContacts.filter(
    (contact) => contact.isActive !== false && contact.deliverabilityStatus !== "bounced" &&
      contact.consentStatus !== "unsubscribed" &&
      !data?.ledFollowups?.[String(contact.id)],
  );
  const radarQueue = useMemo(() => {
    const query = radarSearch.trim().toLowerCase();
    return radarQueueItems.filter((contact) => {
      const matchesGroup = radarGroupFilter === "all" || contact.researchGroup === radarGroupFilter;
      const matchesStatus = radarStatusFilter === "all" || contact.radarStatus === radarStatusFilter;
      const matchesSearch = !query || [contact.name, contact.company, contact.email, contact.city, contact.source]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query));
      return matchesGroup && matchesStatus && matchesSearch;
    });
  }, [radarGroupFilter, radarQueueItems, radarSearch, radarStatusFilter]);
  const radarSelectedSet = useMemo(() => new Set(radarSelectedIds), [radarSelectedIds]);
  const allVisibleRadarSelected = radarQueue.length > 0 && radarQueue.every((contact) => radarSelectedSet.has(contact.id));
  const selectedRadarItems = useMemo(
    () => radarQueueItems.filter((contact) => radarSelectedSet.has(contact.id)),
    [radarQueueItems, radarSelectedSet],
  );
  const selectedRadarContact = useMemo(
    () => radarQueueItems.find((contact) => contact.id === radarSelectedId) ?? null,
    [radarQueueItems, radarSelectedId],
  );
  const selectRadarContact = (contact: RadarContact) => {
    setRadarSelectedId(contact.id);
    setRadarPreview(null);
    setRadarNote(contact.notes ?? "");
  };

  const saveSmtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setSmtpSaving(true);
    try {
      const body: Record<string, string> = {
        email_provider: smtp.provider, email_smtp_host: smtp.host, email_smtp_port: smtp.port,
        email_smtp_secure: String(smtp.secure), email_smtp_user: smtp.user,
        email_from_name: smtp.fromName, email_from_address: smtp.fromAddress,
        email_reply_to: smtp.replyTo, email_domain: smtp.domain,
        email_business_address: smtp.businessAddress, email_site_url: smtp.siteUrl,
      };
      if (smtp.password) body.email_smtp_password = smtp.password;
      await requestJSON("/api/connections/settings", { method: "PATCH", body: JSON.stringify(body) });
      toast({ title: `${smtp.provider === "resend" ? "Resend" : "SMTP"} guardado`, description: "Envía un correo de prueba para verificar la conexión." });
      await load();
    } catch (error) { toast({ title: "No se pudieron guardar los ajustes de email", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
    finally { setSmtpSaving(false); }
  };

  const checkResendStatus = async () => {
    setCheckingResend(true);
    try {
      await load();
      toast({ title: "Estado de Resend actualizado", description: "El estado del dominio se comprobó contra la cuenta de Resend conectada." });
    } finally {
      setCheckingResend(false);
    }
  };

  const senderDomain = smtp.fromAddress.split("@")[1]?.trim().toLowerCase() || "";
  const resendSenderIssue = smtp.provider === "resend"
    ? PUBLIC_EMAIL_DOMAINS.has(senderDomain)
      ? `Resend rechazará ${senderDomain}. Usa una dirección en ${RESEND_DOMAIN}.`
      : smtp.domain.trim() && senderDomain && smtp.domain.trim().toLowerCase() !== senderDomain
        ? `El dominio del remitente debe coincidir con el dominio autenticado (${smtp.domain.trim().toLowerCase()}).`
        : null
    : null;

  const resendDomainLabel = data?.email.domainStatus === "verified"
    ? "Dominio verificado"
    : data?.email.domainStatus === "pending"
      ? "Verificación DNS pendiente"
      : data?.email.domainStatus === "failed"
        ? "Verificación DNS fallida"
        : data?.email.domainStatus === "not_found"
          ? "Dominio no encontrado en Resend"
          : data?.email.domainStatus === "unavailable"
            ? "Dominio configurado · consulta limitada"
            : "Dominio no configurado";
  const resendDomainNeedsAttention = data?.email.provider === "resend"
    && !["verified", "unavailable"].includes(data.email.domainStatus);

  const sendTest = async () => {
    if (!testTo) return;
    setTesting(true);
    try {
      const template = data?.templates[0];
      const result = await requestJSON("/api/email-marketing/test", {
        method: "POST",
        body: JSON.stringify({
          to: testTo, subject: template?.subject ?? "Iron Transformation test email",
          htmlBody: template?.htmlBody ?? "<p>Email provider test from Iron Transformation.</p>",
          textBody: template?.textBody ?? "Email provider test from Iron Transformation.",
        }),
      });
      toast({
        title: "Proveedor aceptó la prueba",
        description: `${result.message ?? "Se aceptó la solicitud."} Las campañas siguen sin enviarse hasta una acción manual.`,
      });
      await load();
    } catch (error) { toast({ title: "Falló la prueba del proveedor de correo", description: error instanceof Error ? error.message : "Revisa tus ajustes.", variant: "destructive" }); }
    finally { setTesting(false); }
  };

  const saveAutomation = async (event: React.FormEvent) => {
    event.preventDefault();
    setAutomationSaving(true);
    try {
      await requestJSON("/api/email-marketing/automation", {
        method: "PATCH",
        body: JSON.stringify(automationForm),
      });
      toast({
        title: automationForm.enabled ? "Automatismo activado" : "Automatismo pausado",
        description: automationForm.enabled
          ? "Se prepararán hasta 10 borradores según el horario. Ningún correo se envía sin aprobación manual."
          : "No se crearán borradores automáticos.",
      });
      await load();
    } catch (error) {
      toast({
        title: "No se pudo guardar el automatismo",
        description: error instanceof Error ? error.message : "Revisa la plantilla y la configuración.",
        variant: "destructive",
      });
    } finally {
      setAutomationSaving(false);
    }
  };

  const addContact = async (event: React.FormEvent) => {
    event.preventDefault();
    if (contactForm.consentStatus === "subscribed" && !contactForm.consentSource.trim()) {
      toast({ title: "Falta el registro del consentimiento", description: "Indica dónde se comprobó el permiso antes de suscribir este contacto.", variant: "destructive" });
      return;
    }
    try {
      await requestJSON("/api/email-marketing/contacts", { method: "POST", body: JSON.stringify(contactForm) });
      setContactForm(emptyContact); setContactOpen(false);
       toast({ title: "Contacto agregado", description: "El contacto queda bloqueado para campañas hasta que se suscriba." });
      await load();
    } catch (error) { toast({ title: "No se pudo agregar el contacto", description: error instanceof Error ? error.message : "Revisa el correo electrónico.", variant: "destructive" }); }
  };

  const updateConsent = async (contact: Contact, consentStatus: Contact["consentStatus"]) => {
    let consentSource: string | undefined;
    if (consentStatus === "subscribed" && contact.consentStatus !== "subscribed") {
      consentSource = window.prompt("¿Dónde está registrado el consentimiento explícito de este contacto?")?.trim() || undefined;
      if (!consentSource) return;
    }
    try {
      await requestJSON(`/api/email-marketing/contacts/${contact.id}`, { method: "PATCH", body: JSON.stringify({ consentStatus, ...(consentSource ? { consentSource } : {}) }) });
      await load();
    } catch (error) { toast({ title: "No se pudo actualizar el contacto", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
  };

  const deleteContact = async (contact: Contact) => {
     if (!confirm(`¿Eliminar ${contact.email}? Esta acción no se puede deshacer.`)) return;
    try { await requestJSON(`/api/email-marketing/contacts/${contact.id}`, { method: "DELETE" }); await load(); }
     catch (error) { toast({ title: "No se pudo eliminar el contacto", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
  };

  const saveTemplate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingTemplate) return;
    try {
      await requestJSON(`/api/email-marketing/templates/${editingTemplate.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editingTemplate.name, subject: editingTemplate.subject, preheader: editingTemplate.preheader, htmlBody: editingTemplate.htmlBody, textBody: editingTemplate.textBody, category: editingTemplate.category }),
      });
       toast({ title: "Plantilla guardada" }); setEditingTemplate(null); await load();
     } catch (error) { toast({ title: "No se pudo guardar la plantilla", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
  };

  const createCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    const contactIds = recipientMode === "selected"
      ? selectedContactIds
      : subscribedContacts.map((contact) => contact.id);
    if (!contactIds.length) {
       toast({ title: "No hay destinatarios seleccionados", description: "Suscribe contactos primero o elige al menos un contacto suscrito.", variant: "destructive" });
      return;
    }
    try {
      await requestJSON(
        editingCampaignId
          ? `/api/email-marketing/campaigns/${editingCampaignId}`
          : "/api/email-marketing/campaigns",
        {
        method: editingCampaignId ? "PATCH" : "POST",
        body: JSON.stringify({ ...campaignForm, audience: recipientMode, contactIds }),
        },
      );
      setCampaignForm(emptyCampaign);
      setEditingCampaignId(null);
      setRecipientMode("subscribed");
      setSelectedContactIds([]);
      setRecipientSearch("");
      toast({
        title: editingCampaignId ? "Borrador actualizado" : "Campaña guardada",
        description: `${contactIds.length} destinatario(s) guardados con esta campaña. No se envió ningún correo.`,
      });
      await load();
     } catch (error) { toast({ title: "No se pudo guardar la campaña", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
  };

  const editCampaign = async (campaign: Campaign) => {
    if (campaign.status !== "draft") return;
    try {
      const result = await requestJSON(`/api/email-marketing/campaigns/${campaign.id}/recipients`);
      const recipients: CampaignRecipient[] = result.recipients ?? [];
      setCampaignForm({
        name: campaign.name,
        subject: campaign.subject,
        htmlBody: campaign.htmlBody,
        textBody: campaign.textBody ?? "",
      });
      setRecipientMode("selected");
      setSelectedContactIds(recipients.map((recipient) => recipient.contactId));
      setEditingCampaignId(campaign.id);
      setActiveTab("campaigns");
      if (campaignEditorRef.current) campaignEditorRef.current.open = true;
      document.getElementById("campaign-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      toast({
        title: "No se pudo abrir el borrador",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  };

  const duplicateCampaign = async (campaign: Campaign) => {
    if (duplicatingCampaignId !== null) return;
    setDuplicatingCampaignId(campaign.id);
    try {
      const duplicate = await requestJSON(`/api/email-marketing/campaigns/${campaign.id}/duplicate`, { method: "POST" });
      setCampaignForm({
        name: duplicate.name,
        subject: campaign.subject,
        htmlBody: campaign.htmlBody,
        textBody: campaign.textBody ?? "",
      });
      setEditingCampaignId(duplicate.id);
      setRecipientMode("selected");
      setSelectedContactIds([]);
      setActiveTab("campaigns");
      if (campaignEditorRef.current) campaignEditorRef.current.open = true;
      document.getElementById("campaign-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
      await load();
      toast({
        title: "Borrador duplicado",
        description: "Se copió el contenido, sin destinatarios ni envío. Así puedes revisar una versión nueva.",
      });
    } catch (error) {
      toast({
        title: "No se pudo duplicar la campaña",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setDuplicatingCampaignId(null);
    }
  };

  const cancelCampaignEdit = () => {
    setCampaignForm(emptyCampaign);
    setEditingCampaignId(null);
    setRecipientMode("subscribed");
    setSelectedContactIds([]);
    setRecipientSearch("");
  };

  const insertCampaignImage = (url: string) => {
    const textarea = campaignHtmlRef.current;
    const html = campaignForm.htmlBody;
    const start = textarea?.selectionStart ?? html.length;
    const end = textarea?.selectionEnd ?? html.length;
    const safeUrl = url.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    const imageMarkup = `<img src="${safeUrl}" alt="" style="display:block;max-width:100%;height:auto;margin:16px 0" />`;
    const next = `${html.slice(0, start)}${imageMarkup}${html.slice(end)}`;
    setCampaignForm((current) => ({ ...current, htmlBody: next }));
    window.requestAnimationFrame(() => {
      if (!textarea) return;
      const cursor = start + imageMarkup.length;
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const sendCampaign = async (campaign: Campaign) => {
    const recipientCount = campaign.totalRecipients;
    if (sendingCampaignId !== null) return;
    if (!confirm(`"${campaign.name}" tiene ${recipientCount} contacto(s) asignados. Solo se enviará a los activos, suscritos y sin rebotes; cada persona recibirá su correo privado. ¿Confirmar el envío?`)) return;
    setSendingCampaignId(campaign.id);
    try {
      const result = await requestJSON(`/api/email-marketing/campaigns/${campaign.id}/send`, { method: "POST" });
      toast({ title: "Campaña procesada", description: `${result.sent} enviados, ${result.failed} fallidos.` });
      setCampaignRecipients((current) => {
        const next = { ...current };
        delete next[campaign.id];
        return next;
      });
      await load();
    } catch (error) {
      toast({ title: "Campaña bloqueada", description: error instanceof Error ? error.message : "Verifica primero el proveedor de correo y el consentimiento.", variant: "destructive" });
    } finally {
      setSendingCampaignId(null);
    }
  };

  const toggleCampaignRecipients = async (campaign: Campaign) => {
    if (expandedCampaignId === campaign.id) {
      setExpandedCampaignId(null);
      return;
    }
    setExpandedCampaignId(campaign.id);
    if (Object.prototype.hasOwnProperty.call(campaignRecipients, campaign.id)) return;
    setLoadingCampaignRecipientsId(campaign.id);
    try {
      const result = await requestJSON(`/api/email-marketing/campaigns/${campaign.id}/recipients`);
      setCampaignRecipients((current) => ({ ...current, [campaign.id]: result.recipients ?? [] }));
    } catch (error) {
      setExpandedCampaignId(null);
      toast({
        title: "No se pudo cargar la lista de destinatarios",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setLoadingCampaignRecipientsId(null);
    }
  };

  const saveCampaignRecipientFollowup = async (campaignId: number, recipient: CampaignRecipient) => {
    const key = `${campaignId}:${recipient.contactId}`;
    const draft = campaignRecipientDrafts[key] ?? {
      responseStatus: recipient.responseStatus ?? "no_response",
      responseNote: recipient.responseNote ?? "",
      followUpDate: recipient.followUpDate ?? "",
    };
    setSavingCampaignRecipientKey(key);
    try {
      const updated = await requestJSON(`/api/email-marketing/campaigns/${campaignId}/recipients/${recipient.contactId}`, {
        method: "PATCH",
        body: JSON.stringify({
          responseStatus: draft.responseStatus,
          responseNote: draft.responseNote,
          followUpDate: draft.followUpDate || null,
        }),
      });
      setCampaignRecipients((current) => ({
        ...current,
        [campaignId]: (current[campaignId] ?? []).map((item) =>
          item.contactId === recipient.contactId ? { ...item, ...updated } : item,
        ),
      }));
      setCampaignRecipientDrafts((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      const repliedDelta = Number(updated.responseStatus !== "no_response") - Number(recipient.responseStatus !== "no_response");
      const interestedDelta = Number(updated.responseStatus === "interested") - Number(recipient.responseStatus === "interested");
      const convertedDelta = Number(updated.responseStatus === "converted") - Number(recipient.responseStatus === "converted");
      const sentRecipient = recipient.status === "sent" || recipient.status === "delivered";
      const noResponseDelta = Number(updated.responseStatus === "no_response" && sentRecipient)
        - Number(recipient.responseStatus === "no_response" && sentRecipient);
      const today = new Date().toISOString().slice(0, 10);
      const isFollowUpDue = (date: string | null | undefined, status: CampaignResponseStatus) =>
        Boolean(date && date <= today && status !== "converted" && status !== "not_interested");
      const followUpDueDelta = Number(isFollowUpDue(updated.followUpDate, updated.responseStatus))
        - Number(isFollowUpDue(recipient.followUpDate, recipient.responseStatus));
      setData((current) => current ? {
        ...current,
        campaigns: current.campaigns.map((campaign) => campaign.id !== campaignId ? campaign : {
          ...campaign,
          stats: {
            ...(campaign.stats ?? EMPTY_CAMPAIGN_STATS),
            repliedCount: Math.max(0, (campaign.stats?.repliedCount ?? 0) + repliedDelta),
            interestedCount: Math.max(0, (campaign.stats?.interestedCount ?? 0) + interestedDelta),
            convertedCount: Math.max(0, (campaign.stats?.convertedCount ?? 0) + convertedDelta),
            noResponseCount: Math.max(0, (campaign.stats?.noResponseCount ?? 0) + noResponseDelta),
            followUpDueCount: Math.max(0, (campaign.stats?.followUpDueCount ?? 0) + followUpDueDelta),
          },
        }),
      } : current);
      toast({ title: "Seguimiento guardado", description: `${recipient.name || recipient.email}: ${CAMPAIGN_RESPONSE_LABELS[updated.responseStatus as CampaignResponseStatus]}.` });
    } catch (error) {
      toast({ title: "No se pudo guardar el seguimiento", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setSavingCampaignRecipientKey(null);
    }
  };

  const sendLedFollowups = async () => {
    if (!ledSelectedIds.length || !confirm(`Send the prepared English follow-up individually to ${ledSelectedIds.length} LED inquiry contact(s)?`)) return;
    setLedSending(true);
    try {
      const result = await requestJSON("/api/email-marketing/led-inquiries/send", {
        method: "POST",
        body: JSON.stringify({ contactIds: ledSelectedIds }),
      });
      const sent = result.results.filter((row: { status: string }) => row.status === "sent").length;
      const failed = result.results.filter((row: { status: string }) => row.status === "failed").length;
      const blocked = result.results.filter((row: { status: string }) => row.status === "blocked").length;
      toast({ title: "LED follow-up processed", description: `${sent} sent, ${failed} failed, ${blocked} already sent.` });
      await load();
    } catch (error) {
      toast({ title: "Could not send LED follow-up", description: error instanceof Error ? error.message : "Check the email provider and try again.", variant: "destructive" });
    } finally {
      setLedSending(false);
    }
  };

  const importLedFollowups = async () => {
    const parsed = parseLedInquiryImport(ledImportText);
    if (parsed.invalidLines.length || !parsed.contacts.length) {
      toast({
        title: "Check the contact list",
        description: parsed.invalidLines.length
          ? `${parsed.invalidLines.length} line(s) need the format Name — email.`
          : "Paste at least one contact in the format Name — email.",
        variant: "destructive",
      });
      return;
    }
    if (!confirm(`Import ${parsed.contacts.length} LED inquiry contact(s) into this environment? This will not send email or subscribe them to the newsletter.`)) return;
    setLedImporting(true);
    try {
      const result = await requestJSON("/api/email-marketing/led-inquiries/import", {
        method: "POST",
        body: JSON.stringify({ contacts: parsed.contacts }),
      });
      setLedImportText("");
      toast({ title: "Contacts imported", description: `${result.imported} added, ${result.updated} already-existing contacts linked to LED inquiries.` });
      await load();
    } catch (error) {
      toast({ title: "Import failed", description: error instanceof Error ? error.message : "Check the contact list and try again.", variant: "destructive" });
    } finally {
      setLedImporting(false);
    }
  };

  const useTemplate = (template: Template) => {
    setCampaignForm({
      name: template.name,
      subject: template.subject,
      htmlBody: template.htmlBody,
      textBody: template.textBody || "",
    });
    setRecipientMode("subscribed");
    setSelectedContactIds([]);
    setRecipientSearch("");
    setActiveTab("campaigns");
     toast({ title: "Plantilla cargada", description: "Puedes personalizarla antes de guardar la campaña." });
  };

  const recipientCountForCampaign = (campaign: Campaign) => campaign.totalRecipients;

  const getCampaignBlockReason = (campaign: Campaign) => {
     if (!data) return "Cargando disponibilidad de la campaña.";
     if (campaign.status === "sending") return "El envío está en curso.";
      if (campaign.status === "sent") return "Esta campaña ya se envió.";
     if (!campaign.subject.trim() || !campaign.htmlBody.trim()) return "Prepara y guarda el asunto y el contenido antes de enviar.";
     if (!data.email.ready) return data.email.missing[0] || "Completa la configuración del remitente de correo.";
     if (recipientCountForCampaign(campaign) === 0) return "No hay destinatarios suscritos guardados para esta campaña.";
    return null;
  };

  const updateRadarContact = async (
    contact: RadarContact,
    status: RadarStatus,
    extra: { note?: string; deliverabilityStatus?: DeliverabilityStatus } = {},
  ) => {
    setRadarBusy(contact.id);
    try {
      await requestJSON(`/api/email-marketing/radar/${contact.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          ...(extra.note?.trim() ? { note: extra.note.trim() } : {}),
          ...(extra.deliverabilityStatus ? { deliverabilityStatus: extra.deliverabilityStatus } : {}),
        }),
      });
      setRadarNote("");
      toast({
        title: "Prospecto actualizado",
        description: `${contact.name || contact.email} ahora está marcado como ${RADAR_STATUS_LABELS[status].toLowerCase()}.`,
      });
      await load();
    } catch (error) {
      toast({
        title: "No se pudo actualizar el prospecto",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setRadarBusy(null);
    }
  };

  const updateRadarDeliverability = async (contact: RadarContact, deliverabilityStatus: DeliverabilityStatus) => {
    setRadarBusy(contact.id);
    try {
      await requestJSON(`/api/email-marketing/radar/${contact.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: deliverabilityStatus === "bounced" ? "do_not_contact" : contact.radarStatus,
          deliverabilityStatus,
        }),
      });
      toast({ title: "Entregabilidad actualizada", description: `${contact.email} · ${deliverabilityStatus === "deliverable" ? "Entregable" : deliverabilityStatus === "bounced" ? "Rebotado" : "Sin verificar"}.` });
      await load();
    } catch (error) {
      toast({ title: "No se pudo actualizar la entregabilidad", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setRadarBusy(null);
    }
  };

  const toggleRadarSelection = (contactId: number) => {
    setRadarSelectedIds((current) =>
      current.includes(contactId) ? current.filter((id) => id !== contactId) : [...current, contactId],
    );
  };

  const toggleAllVisibleRadarSelection = () => {
    const visibleIds = radarQueue.map((contact) => contact.id);
    setRadarSelectedIds((current) => {
      if (visibleIds.every((id) => current.includes(id))) {
        return current.filter((id) => !visibleIds.includes(id));
      }
      return [...new Set([...current, ...visibleIds])];
    });
  };

  const applyBulkRadarStatus = async (status: "pending" | "approved" | "dismissed" | "do_not_contact") => {
    if (!radarSelectedIds.length) return;
    const label = RADAR_STATUS_LABELS[status].toLowerCase();
    if (!confirm(`¿Marcar ${radarSelectedIds.length} prospecto(s) como ${label}? Cada cambio quedará registrado en su historial.`)) return;
    setRadarBulkBusy(true);
    try {
      const result = await requestJSON("/api/email-marketing/radar/bulk", {
        method: "PATCH",
        body: JSON.stringify({ contactIds: radarSelectedIds, status }),
      }) as RadarBulkResult;
      setRadarBulkResult(result);
      setRadarSelectedIds([]);
      toast({
        title: "Acción masiva procesada",
        description: `${result.updatedCount ?? 0} actualizado(s), ${result.blockedCount} bloqueado(s) y ${result.failedCount} fallido(s).`,
      });
      await load();
    } catch (error) {
      toast({ title: "No se pudo aplicar la acción masiva", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setRadarBulkBusy(false);
    }
  };

  const sendRadarGroup = async () => {
    if (!radarSelectedIds.length || !radarTemplateId) {
      toast({ title: "Selecciona una plantilla", description: "Elige una plantilla antes de enviar el grupo.", variant: "destructive" });
      return;
    }
    const approvedCount = selectedRadarItems.filter((contact) => contact.radarStatus === "approved").length;
    if (!approvedCount) {
      toast({ title: "No hay prospectos aprobados", description: "Solo los prospectos aprobados pueden recibir outreach.", variant: "destructive" });
      return;
    }
    if (!confirm(`¿Enviar una copia individual a ${approvedCount} prospecto(s) aprobado(s)? Los demás seleccionados se volverán a validar y pueden quedar bloqueados.`)) return;
    setRadarBulkBusy(true);
    try {
      const result = await requestJSON("/api/email-marketing/radar/bulk-send", {
        method: "POST",
        body: JSON.stringify({ contactIds: radarSelectedIds, templateId: radarTemplateId }),
      }) as RadarBulkResult;
      setRadarBulkResult(result);
      setRadarSelectedIds([]);
      toast({
        title: "Envío de grupo procesado",
        description: `${result.sentCount ?? 0} enviado(s), ${result.blockedCount} bloqueado(s) y ${result.failedCount} fallido(s).`,
      });
      await load();
    } catch (error) {
      toast({ title: "No se pudo enviar el grupo", description: error instanceof Error ? error.message : "Verifica la configuración del remitente.", variant: "destructive" });
    } finally {
      setRadarBulkBusy(false);
    }
  };

  const previewRadarEmail = async (contact: RadarContact) => {
    if (!radarTemplateId) {
      toast({ title: "Selecciona una plantilla", description: "Elige la plantilla que quieres revisar para este prospecto.", variant: "destructive" });
      return;
    }
    setRadarSelectedId(contact.id);
    setRadarPreviewLoading(true);
    try {
      const result = await requestJSON(`/api/email-marketing/radar/${contact.id}/preview`, {
        method: "POST",
        body: JSON.stringify({ templateId: radarTemplateId }),
      });
      const template = data?.templates.find((item) => item.id === radarTemplateId);
      if (!template) throw new Error("La plantilla seleccionada ya no está disponible.");
      setRadarPreview({
        contact,
        template,
        subject: result.subject ?? template.subject,
        html: result.html ?? template.htmlBody,
        text: result.text ?? template.textBody ?? "",
      });
    } catch (error) {
      toast({ title: "No se pudo generar la vista previa", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setRadarPreviewLoading(false);
    }
  };

  const sendRadarEmail = async () => {
    if (!radarSendContact || !radarTemplateId) return;
    if (radarSendContact.radarStatus !== "approved") {
      toast({ title: "El prospecto no está aprobado", description: "Aprueba el prospecto antes de enviar un correo individual.", variant: "destructive" });
      setRadarSendContact(null);
      return;
    }
    setRadarSending(true);
    try {
      const result = await requestJSON(`/api/email-marketing/radar/${radarSendContact.id}/send`, {
        method: "POST",
        body: JSON.stringify({ templateId: radarTemplateId }),
      });
      toast({ title: "Correo enviado", description: `${result.subject} · ${result.contactedAt ? formatRadarDateTime(result.contactedAt) : "Enviado ahora"}.` });
      setRadarSendContact(null);
      await load();
    } catch (error) {
      toast({ title: "No se pudo enviar el correo", description: error instanceof Error ? error.message : "Verifica la configuración del remitente.", variant: "destructive" });
    } finally {
      setRadarSending(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-5 py-8" aria-label="Cargando marketing por correo">
        <div className="h-4 w-36 animate-pulse bg-muted" />
        <div className="h-10 w-80 animate-pulse bg-muted" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse border border-border bg-card" />)}
        </div>
        <div className="h-64 animate-pulse border border-border bg-card" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="border border-red-600/30 bg-red-600/5 p-8 text-center">
        <AlertTriangle className="mx-auto h-6 w-6 text-red-700" />
        <h2 className="mt-3 font-bold">No se pudo abrir el marketing por correo</h2>
        <p className="mt-1 text-sm text-muted-foreground">{loadError || "La información no está disponible."}</p>
        <Button type="button" onClick={() => void load()} className="mt-5 rounded-none gap-2 uppercase tracking-widest text-xs font-bold">
          <RefreshCw className="h-4 w-4" /> Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-primary font-bold">Estudio de marketing</p>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Marketing por correo</h1>
          <p className="text-muted-foreground max-w-2xl">Administra contactos, redacta campañas y controla el consentimiento desde un solo lugar.</p>
        </div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-bold">
          {resendDomainNeedsAttention
             ? <><XCircle className="w-4 h-4 text-amber-600" /> {resendDomainLabel}</>
             : data.email.provider === "resend" && data.email.domainStatus === "unavailable"
               ? <><AlertTriangle className="w-4 h-4 text-amber-600" /> {resendDomainLabel}</>
             : data.email.testAccepted
                ? <><CheckCircle2 className="w-4 h-4 text-green-600" /> Prueba aceptada por el proveedor</>
              : <><XCircle className="w-4 h-4 text-amber-600" /> Se requiere un email de prueba</>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-card border border-border p-5"><Users className="w-5 h-5 text-primary mb-4" /><p className="text-3xl font-bold">{data.contacts.length}</p><p className="text-xs uppercase tracking-widest text-muted-foreground">Todos los contactos</p></div>
        <div className="bg-card border border-border p-5"><ShieldCheck className="w-5 h-5 text-green-600 mb-4" /><p className="text-3xl font-bold">{subscribedCount}</p><p className="text-xs uppercase tracking-widest text-muted-foreground">Suscritos</p></div>
         <div className={`border p-5 ${data.email.ready ? "bg-green-500/5 border-green-500/30" : "bg-amber-500/5 border-amber-500/30"}`}><Mail className={`w-5 h-5 mb-4 ${data.email.ready ? "text-green-600" : "text-amber-600"}`} /><p className="font-bold">{data.email.ready ? data.email.fromAddress : "Envío bloqueado"}</p><p className="text-xs uppercase tracking-widest text-muted-foreground mt-1">Estado del remitente</p>{!data.email.ready && <ul className="mt-3 space-y-1 text-xs text-muted-foreground">{data.email.missing.map(item => <li key={item}>• {item}</li>)}</ul>}</div>
      </div>
       <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Contactos por grupo de investigación">
         <button type="button" onClick={() => setContactGroupFilter("all")} className={`border p-4 text-left transition-colors ${contactGroupFilter === "all" ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"}`}>
           <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Todos los grupos</p>
           <p className="mt-2 text-2xl font-bold">{data.contacts.length}</p>
           <p className="mt-1 text-xs text-muted-foreground">Mostrar lista completa</p>
         </button>
         {(Object.keys(CONTACT_GROUP_LABELS) as Contact["researchGroup"][]).filter((group) => group !== "other").map((group) => (
           <button type="button" key={group} onClick={() => setContactGroupFilter(group)} className={`border p-4 text-left transition-colors ${contactGroupFilter === group ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"}`}>
             <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{CONTACT_GROUP_LABELS[group]}</p>
             <p className="mt-2 text-2xl font-bold">{contactGroupCounts[group]}</p>
             <p className="mt-1 text-xs text-muted-foreground">Prospectos públicos · consentimiento desconocido</p>
           </button>
         ))}
       </section>

      <section className="border border-primary/30 bg-primary/5 p-5 flex gap-3">
        <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
         <div className="text-sm"><p className="font-bold">Envío con consentimiento</p><p className="text-muted-foreground mt-1">Los contactos comerciales importados aparecen como “Desconocido” y no pueden recibir campañas. El servidor solo envía a contactos marcados explícitamente como “Suscrito”. Cada correo comercial debe incluir una identidad clara y una opción para darse de baja antes de activarse.</p></div>
      </section>

       <section className={`border p-6 space-y-5 ${data.automation.config.enabled ? "border-green-500/30 bg-green-500/5" : "border-border bg-card"}`}>
         <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
           <div>
             <div className="flex items-center gap-2">
               {data.automation.config.enabled
                 ? <PlayCircle className="w-5 h-5 text-green-600" />
                 : <PauseCircle className="w-5 h-5 text-muted-foreground" />}
               <h2 className="font-bold uppercase tracking-widest text-sm">Campañas automáticas</h2>
             </div>
             <p className="text-sm text-muted-foreground mt-2 max-w-3xl">
                Prepara borradores para un máximo de 10 contactos suscritos por ejecución. No envía correos: cada campaña requiere revisión y un envío manual.
             </p>
           </div>
           <div className="text-right text-xs uppercase tracking-widest font-bold">
             <p className={data.automation.config.enabled ? "text-green-700" : "text-muted-foreground"}>
               {data.automation.config.enabled ? "Activo" : "Pausado"}
             </p>
             <p className="text-muted-foreground mt-1">{data.automation.eligibleCount} elegible(s) suscrito(s)</p>
           </div>
         </div>

         <form onSubmit={saveAutomation} className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
           <Field label="Estado">
             <select
               value={automationForm.enabled ? "enabled" : "paused"}
               onChange={(event) => setAutomationForm({ ...automationForm, enabled: event.target.value === "enabled" })}
               className="h-9 w-full border border-input bg-background px-3 text-sm"
             >
               <option value="paused">Pausado</option>
               <option value="enabled">Activo</option>
             </select>
           </Field>
           <Field label="Frecuencia">
             <select
               value={automationForm.frequency}
               onChange={(event) => setAutomationForm({ ...automationForm, frequency: event.target.value as "daily" | "every_2_days" })}
               className="h-9 w-full border border-input bg-background px-3 text-sm"
             >
               <option value="daily">Cada día</option>
               <option value="every_2_days">Cada dos días</option>
             </select>
           </Field>
           <Field label="Plantilla">
             <select
               required={automationForm.enabled}
               value={automationForm.templateId ?? ""}
               onChange={(event) => setAutomationForm({ ...automationForm, templateId: event.target.value ? Number(event.target.value) : null })}
               className="h-9 w-full border border-input bg-background px-3 text-sm"
             >
               <option value="">Seleccionar plantilla…</option>
               {data.templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
             </select>
           </Field>
           <Field label="Hora">
             <Input
               type="time"
               value={`${String(automationForm.hour).padStart(2, "0")}:${String(automationForm.minute).padStart(2, "0")}`}
               onChange={(event) => {
                 const [hour, minute] = event.target.value.split(":").map(Number);
                 setAutomationForm({ ...automationForm, hour, minute });
               }}
               className="rounded-none"
             />
           </Field>
           <Field label="Zona horaria">
             <select
               value={automationForm.timezone}
               onChange={(event) => setAutomationForm({ ...automationForm, timezone: event.target.value })}
               className="h-9 w-full border border-input bg-background px-3 text-sm"
             >
               <option value="America/New_York">Eastern · Florida</option>
               <option value="America/Chicago">Central</option>
               <option value="America/Denver">Mountain</option>
               <option value="America/Los_Angeles">Pacific</option>
               <option value="UTC">UTC</option>
             </select>
           </Field>
           <div className="flex items-end md:col-span-2 lg:col-span-5">
             <Button type="submit" disabled={automationSaving} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
               {data.automation.config.enabled ? <PauseCircle className="w-4 h-4" /> : <Clock3 className="w-4 h-4" />}
               {automationSaving ? "Guardando…" : "Guardar automatismo"}
             </Button>
             <span className="ml-4 text-xs text-muted-foreground self-center">Lote fijo: {data.automation.config.batchSize} · Separación recomendada: {data.automation.config.minGapDays} días</span>
           </div>
         </form>

         <div className="grid gap-4 md:grid-cols-2 text-sm">
           <div className="border border-border bg-background p-4">
             <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Próxima ejecución</p>
             <p className="mt-2 font-bold">{data.automation.config.nextRunAt ? new Date(data.automation.config.nextRunAt).toLocaleString("es-US", { timeZone: data.automation.config.timezone }) : "No programada"}</p>
           </div>
           <div className="border border-border bg-background p-4">
             <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Última ejecución</p>
             <p className="mt-2 font-bold">{data.automation.config.lastRunAt ? new Date(data.automation.config.lastRunAt).toLocaleString("es-US", { timeZone: data.automation.config.timezone }) : "Todavía no se ha ejecutado"}</p>
           </div>
         </div>

         <div className="border-t border-border pt-5">
            <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-3">Historial de borradores automáticos</p>
           {data.automation.runs.length === 0
             ? <p className="text-sm text-muted-foreground">No hay ejecuciones registradas.</p>
             : <div className="space-y-2">{data.automation.runs.map((run) => (
               <div key={run.id} className="flex flex-col gap-1 border border-border bg-background p-3 text-sm md:flex-row md:items-center md:justify-between">
                 <div>
                    <p className="font-bold">{run.campaignName || "Ejecución sin campaña"} <span className="ml-2 text-[10px] uppercase tracking-widest text-muted-foreground">{run.status === "awaiting_approval" ? "requiere aprobación" : run.status}</span></p>
                   <p className="text-xs text-muted-foreground">{new Date(run.scheduledFor).toLocaleString("es-US", { timeZone: data.automation.config.timezone })}</p>
                 </div>
                 <div className="text-xs text-muted-foreground md:text-right">
                   <p>{run.selectedCount} seleccionados · {run.sentCount} enviados · {run.failedCount} fallidos</p>
                   {run.selectedContacts.length > 0 && <p className="mt-1 max-w-xl truncate" title={run.selectedContacts.map((contact) => contact.email).join(", ")}>Destinatarios: {run.selectedContacts.map((contact) => contact.email).join(", ")}</p>}
                    {run.status === "awaiting_approval" && <p className="text-amber-700 mt-1">Borrador preparado; no se envió ningún correo. Requiere aprobación y envío manual.</p>}
                    {run.error && run.status !== "awaiting_approval" && <p className="text-amber-700 mt-1">{run.error}</p>}
                 </div>
               </div>
             ))}</div>}
         </div>
       </section>

           <section className="bg-card border border-border p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="font-bold uppercase tracking-widest text-sm">Configuración del proveedor de correo</h2><p className="text-sm text-muted-foreground mt-1">{smtp.provider === "resend" ? (data.email.resendAuthSource === "project_secret" ? "Resend usa la API key segura del proyecto. Esta pantalla consulta en vivo el dominio configurado; la prueba de envío es un paso separado." : "Resend está conectado mediante Replit. Esta pantalla consulta en vivo el estado del dominio en la cuenta conectada; la prueba de envío es un paso separado.") : "Microsoft 365 usa smtp.office365.com en el puerto 587 con STARTTLS. SMTP AUTH debe estar habilitado para este buzón en Microsoft 365."}</p><p className="mt-1 text-xs text-muted-foreground">Una prueba aceptada por el proveedor no confirma que el mensaje llegó a la bandeja.</p></div><div className="flex items-center gap-3 shrink-0"><span className={`text-xs uppercase tracking-widest font-bold ${smtp.provider === "resend" && data.email.domainStatus === "verified" ? "text-green-600" : "text-amber-600"}`}>{smtp.provider === "resend" ? resendDomainLabel : (data.email.testAccepted ? "Prueba aceptada" : "Se requiere una prueba")}</span>{smtp.provider === "resend" && <Button type="button" variant="outline" onClick={() => void checkResendStatus()} disabled={checkingResend} className="rounded-none uppercase tracking-widest text-[10px] font-bold gap-2"><RefreshCw className={`w-3 h-3 ${checkingResend ? "animate-spin" : ""}`} />{checkingResend ? "Consultando…" : "Consultar estado"}</Button>}</div></div>
        {smtp.provider === "resend" && <div className={`border p-3 text-xs ${data.email.resendWebhookConfigured ? "border-green-500/30 bg-green-500/5 text-green-800" : "border-amber-500/30 bg-amber-500/5 text-amber-900"}`}>
          <strong>{data.email.resendWebhookConfigured ? "Secreto del webhook configurado." : "Los rebotes y respuestas automáticas todavía no están conectados."}</strong>{" "}
          {data.email.resendWebhookConfigured
            ? "Confirma en Resend que el webhook incluya email.delivered, email.bounced, email.complained y email.received."
            : "Crea en Resend un webhook hacia /api/email-marketing/webhooks/resend, activa esos cuatro eventos y guarda su Signing Secret en Replit Secrets como RESEND_WEBHOOK_SECRET."}
          <p className="mt-1">Para recibir respuestas, activa Resend Receiving en un subdominio dedicado y configura «Responder a» con ese buzón. No cambies los MX actuales de ventas en Microsoft 365.</p>
        </div>}
        <form onSubmit={saveSmtp} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
           <Field label="Proveedor"><select value={smtp.provider} onChange={e => setSmtp({ ...smtp, provider: e.target.value as "resend" | "smtp" })} className="h-9 w-full border border-input bg-background px-3 text-sm"><option value="resend">Resend API</option><option value="smtp">Microsoft 365 SMTP</option></select></Field>
            {smtp.provider === "resend" ? <div className={`rounded-none border p-3 text-xs ${data.email.domainStatus === "verified" ? "border-green-500/30 bg-green-500/5" : "border-amber-500/30 bg-amber-500/5"}`}><strong className={data.email.domainStatus === "verified" ? "text-green-700" : "text-amber-700"}>Resend conectado. {resendDomainLabel}.</strong><br />La conexión de Replit proporciona la credencial de API de forma segura. {data.email.domainMessage}</div> : <><Field label="Servidor SMTP"><Input value={smtp.host} onChange={e => setSmtp({ ...smtp, host: e.target.value })} className="rounded-none" /></Field>
          <Field label="Puerto"><Input value={smtp.port} onChange={e => setSmtp({ ...smtp, port: e.target.value })} className="rounded-none" inputMode="numeric" /></Field>
          <Field label="Usuario SMTP"><Input type="email" value={smtp.user} onChange={e => setSmtp({ ...smtp, user: e.target.value })} className="rounded-none" placeholder="hello@yourdomain.com" /></Field>
          <Field label="Contraseña SMTP"><Input type="password" value={smtp.password} onChange={e => setSmtp({ ...smtp, password: e.target.value })} className="rounded-none" placeholder="Déjalo vacío para conservar la contraseña guardada" /></Field></>}
          <Field label="Nombre del remitente"><Input value={smtp.fromName} onChange={e => setSmtp({ ...smtp, fromName: e.target.value })} className="rounded-none" /></Field>
          <Field label="Dirección del remitente"><Input type="email" value={smtp.fromAddress} onChange={e => setSmtp({ ...smtp, fromAddress: e.target.value })} className="rounded-none" placeholder={`hello@${RESEND_DOMAIN}`} /></Field>
          <Field label="Responder a"><Input type="email" value={smtp.replyTo} onChange={e => setSmtp({ ...smtp, replyTo: e.target.value })} className="rounded-none" placeholder="Opcional" /></Field>
          <Field label="Dominio autenticado"><Input value={smtp.domain} onChange={e => setSmtp({ ...smtp, domain: e.target.value })} className="rounded-none" placeholder={RESEND_DOMAIN} /></Field>
          <Field label="URL pública del sitio"><Input type="url" value={smtp.siteUrl} onChange={e => setSmtp({ ...smtp, siteUrl: e.target.value })} className="rounded-none" placeholder="https://irontransformation.com" /></Field>
          <div className="flex items-end gap-2 md:col-span-2 lg:col-span-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={smtp.secure} onChange={e => setSmtp({ ...smtp, secure: e.target.checked })} /> Usar TLS/SSL seguro</label></div>
            <div className="flex items-end"><Button type="submit" disabled={smtpSaving || Boolean(resendSenderIssue)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2 w-full"><Save className="w-4 h-4" />{smtpSaving ? "Guardando…" : "Guardar ajustes"}</Button></div>
        </form>
          {resendSenderIssue && <div className="border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><span>{resendSenderIssue}</span><Button type="button" variant="outline" onClick={() => setSmtp({ ...smtp, fromAddress: RESEND_SENDER, domain: RESEND_DOMAIN })} className="rounded-none uppercase tracking-widest text-xs font-bold shrink-0">Usar {RESEND_DOMAIN}</Button></div>}
         <div className="border-t border-border pt-5 flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <Field label="Destinatario de prueba"><Input type="email" value={testTo} onChange={e => setTestTo(e.target.value)} className="rounded-none sm:w-80" placeholder="tu-correo@example.com" /></Field>
           <Button type="button" variant="outline" disabled={testing || !testTo} onClick={() => void sendTest()} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Send className="w-4 h-4" />{testing ? "Enviando…" : `Probar ${smtp.provider === "resend" ? "Resend" : "SMTP"}`}</Button>
        </div>
      </section>

       <div className="flex flex-wrap border-b border-border gap-x-6 gap-y-3">
          {(["contacts", "templates", "campaigns", "radar", "led"] as const).map(tab => <button type="button" data-testid={`tab-email-${tab}`} key={tab} onClick={() => { setActiveTab(tab); if (tab === "led") void load(); }} className={`pb-3 text-xs uppercase tracking-widest font-bold border-b-2 transition-colors ${activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{tab === "contacts" ? "Contactos" : tab === "templates" ? "Plantillas" : tab === "campaigns" ? "Campañas" : tab === "radar" ? `Lead Radar${radarQueueItems.length ? ` · ${radarQueueItems.length}` : ""}` : `LED inquiries · ${ledInquiryContacts.length}`}</button>)}
      </div>

      {activeTab === "led" && <section className="space-y-5" data-testid="section-led-inquiries">
        <div className="flex flex-col gap-4 border border-border bg-card p-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">Customer-requested follow-up</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">LED form contacts</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">A personal English follow-up for people identified as having contacted Iron Transformation through the LED inquiry form. Messages go individually, never as a group-visible email.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => void load()} disabled={loading} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh contacts
            </Button>
            <Button type="button" onClick={() => void sendLedFollowups()} disabled={ledSending || !ledSelectedIds.length || !data?.email.ready} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
              <Send className="h-4 w-4" />{ledSending ? "Sending…" : `Send selected (${ledSelectedIds.length})`}
            </Button>
          </div>
        </div>
        <div className="flex gap-3 border border-primary/30 bg-primary/5 p-4 text-sm leading-6">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p>This is kept separate from newsletter consent. Contacts remain unsubscribed or unknown as recorded; bounced, inactive, and opted-out addresses are blocked. Each person gets a separate message with an unsubscribe link.</p>
        </div>
        <div className="grid gap-4 border border-border bg-card p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <Field label="Import contacts into this environment">
            <Textarea
              data-testid="textarea-led-contact-import"
              value={ledImportText}
              onChange={(event) => setLedImportText(event.target.value)}
              placeholder={"Paste contacts, one per line: Name — email, or upload a CSV with name,email columns."}
              className="min-h-28 rounded-none font-mono text-xs"
            />
            <div className="flex flex-wrap items-center gap-3">
              <Input
                type="file"
                accept=".csv,text/csv"
                data-testid="input-led-contact-csv"
                onChange={async (event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  setLedImportText(await file.text());
                  event.currentTarget.value = "";
                }}
                className="max-w-sm rounded-none text-xs"
              />
              <span className="text-xs text-muted-foreground">CSV needs name and email columns. Import saves contacts here only; it never sends or subscribes them.</span>
            </div>
          </Field>
          <Button type="button" onClick={() => void importLedFollowups()} disabled={ledImporting || !ledImportText.trim()} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
            <Plus className="h-4 w-4" />{ledImporting ? "Importing…" : "Import contacts"}
          </Button>
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
          <div className="overflow-hidden border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div><h3 className="font-bold">Recipients</h3><p className="text-xs text-muted-foreground">{eligibleLedContacts.length} eligible · {ledInquiryContacts.length - eligibleLedContacts.length} already sent or opted out</p></div>
              <Button type="button" variant="outline" size="sm" onClick={() => setLedSelectedIds(ledSelectedIds.length === eligibleLedContacts.length ? [] : eligibleLedContacts.map((contact) => contact.id))}>
                {ledSelectedIds.length === eligibleLedContacts.length ? "Limpiar selección" : "Seleccionar todos los aptos"}
              </Button>
            </div>
            <div className="max-h-[520px] divide-y divide-border overflow-y-auto">
              {ledInquiryContacts.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Aún no hay contactos del formulario LED importados.</p> : ledInquiryContacts.map((contact) => {
                const sentAt = data?.ledFollowups?.[String(contact.id)];
                const optedOut = contact.consentStatus === "unsubscribed" || contact.isActive === false || contact.deliverabilityStatus === "bounced";
                return <label key={contact.id} className="flex items-start gap-3 p-4 hover:bg-muted/40">
                  <input type="checkbox" className="mt-1" checked={ledSelectedIds.includes(contact.id)} disabled={Boolean(sentAt) || optedOut} onChange={(event) => setLedSelectedIds((current) => event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id))} />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{contact.name || "Contacto"}</span><span className="block break-all text-sm text-muted-foreground">{contact.email}</span></span>
                  <span className="shrink-0 text-right text-[10px] uppercase tracking-wider text-muted-foreground">{sentAt ? `Enviado ${formatRadarDate(sentAt)}` : contact.deliverabilityStatus === "bounced" ? "Rebotado" : optedOut ? "Dado de baja" : "Listo"}</span>
                </label>;
              })}
            </div>
          </div>
          <div className="space-y-4 border border-border bg-card p-5">
            <div><p className="text-[10px] font-bold uppercase tracking-widest text-primary">Correo preparado · inglés</p><h3 className="mt-2 text-xl font-bold">Let’s bring your ironwork project to life</h3></div>
            <div className="space-y-3 text-sm leading-6 text-muted-foreground">
              <p>Hi [First name], thanks for reaching out. We’d love to help create custom ironwork that suits your home, style, and space.</p>
              <p>Explore the full catalog, gates, railings, and fencing, then share a few details through the free quote form. Our team can help compare designs, measurements, and finishes—no pressure, just thoughtful guidance.</p>
              <ul className="list-inside list-disc space-y-1 text-primary">
                <li><a href="https://irontransformation.com/catalog" target="_blank" rel="noreferrer">Full catalog</a></li>
                <li><a href="https://irontransformation.com/gates" target="_blank" rel="noreferrer">Custom gates</a></li>
                <li><a href="https://irontransformation.com/railings" target="_blank" rel="noreferrer">Iron railings</a></li>
                <li><a href="https://irontransformation.com/fencing" target="_blank" rel="noreferrer">Iron fencing</a></li>
                <li><a href="https://irontransformation.com/quote" target="_blank" rel="noreferrer">Free quote form</a></li>
              </ul>
            </div>
            {!data?.email.ready && <p className="border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800">El correo no está listo para enviarse: {data?.email.missing.join(" ") || "revisa la configuración del proveedor"}.</p>}
          </div>
        </div>
      </section>}

      {activeTab === "radar" && <section className="space-y-5" data-testid="section-lead-radar">
        <div className="flex flex-col gap-4 border border-border bg-card p-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <Activity className="h-4 w-4" />
              <p className="text-[10px] font-bold uppercase tracking-[0.25em]">Prospección comercial</p>
            </div>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Lead Radar</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Revisa los prospectos públicos que el radar encontró para Iron Transformation. Decide con criterio antes de abrir una conversación individual.</p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="border-l-2 border-primary pl-3">
              <p className="font-bold uppercase tracking-widest text-muted-foreground">Cola del día</p>
              <p className="mt-1 font-mono font-bold text-foreground">{leadRadar.queueDate ? formatRadarDate(leadRadar.queueDate) : "Sin fecha"}</p>
            </div>
            <Button type="button" variant="outline" data-testid="button-refresh-radar" onClick={() => void load()} disabled={loading} className="h-9 rounded-none gap-2 px-3 text-[10px] font-bold uppercase tracking-widest">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Actualizar
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {([
            ["pending", "Por revisar", AlertTriangle, "text-amber-700"],
            ["approved", "Aprobados", UserCheck, "text-green-700"],
            ["contacted", "Contactados", Send, "text-primary"],
            ["replied", "Respondieron", MessageCircle, "text-sky-700"],
          ] as const).map(([status, label, Icon, color]) => {
            const count = radarCounts[status] ?? radarQueueItems.filter((item) => item.radarStatus === status).length;
            return <div key={status} className="border border-border bg-card p-4" data-testid={`metric-radar-${status}`}>
              <div className="flex items-center justify-between"><Icon className={`h-4 w-4 ${color}`} /><span className="font-mono text-2xl font-bold">{count}</span></div>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
            </div>;
          })}
        </div>

        <div className="flex gap-3 border border-primary/30 bg-primary/5 p-4" data-testid="notice-radar-consent">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm leading-6">
            <p className="font-bold">Consentimiento separado, decisión documentada</p>
            <p className="mt-1 text-muted-foreground">El consentimiento desconocido del Lead Radar no se convierte en consentimiento para el boletín. Se mantiene separado del consentimiento de newsletter; solo un prospecto aprobado puede recibir un correo individual y cada cambio queda en el historial.</p>
          </div>
        </div>

        <div className="grid gap-3 border border-border bg-card p-4 md:grid-cols-[1fr_200px_200px_1fr]">
          <label className="relative block">
            <span className="sr-only">Buscar en Lead Radar</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input data-testid="input-radar-search" value={radarSearch} onChange={(event) => setRadarSearch(event.target.value)} placeholder="Buscar nombre, empresa, correo o ciudad" className="h-10 rounded-none pl-9" />
          </label>
          <label className="relative">
            <span className="sr-only">Filtrar por grupo</span>
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <select data-testid="select-radar-group" value={radarGroupFilter} onChange={(event) => setRadarGroupFilter(event.target.value as RadarContact["researchGroup"] | "all")} className="h-10 w-full appearance-none border border-input bg-background pl-9 pr-2 text-sm">
              <option value="all">Todos los grupos</option>
              {(Object.keys(CONTACT_GROUP_LABELS) as RadarContact["researchGroup"][]).map((group) => <option key={group} value={group}>{CONTACT_GROUP_LABELS[group]}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filtrar por estado</span>
            <select data-testid="select-radar-status" value={radarStatusFilter} onChange={(event) => setRadarStatusFilter(event.target.value as RadarStatus | "all")} className="h-10 w-full border border-input bg-background px-3 text-sm">
              <option value="all">Todos los estados</option>
              {(Object.keys(RADAR_STATUS_LABELS) as RadarStatus[]).map((status) => <option key={status} value={status}>{RADAR_STATUS_LABELS[status]}</option>)}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Plantilla para contacto</span>
            <select data-testid="select-radar-template" value={radarTemplateId ?? ""} onChange={(event) => { setRadarTemplateId(event.target.value ? Number(event.target.value) : null); setRadarPreview(null); }} className="h-10 w-full border border-input bg-background px-3 text-sm">
              <option value="">Seleccionar plantilla…</option>
              {data.templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </select>
          </label>
        </div>

         {radarSelectedIds.length > 0 && <div className="border border-primary/40 bg-primary/5 p-4" data-testid="panel-radar-bulk-actions">
           <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
             <div>
               <p className="text-xs font-bold uppercase tracking-widest text-primary">{radarSelectedIds.length} prospecto(s) seleccionado(s)</p>
               <p className="mt-1 text-xs leading-5 text-muted-foreground">Las acciones se vuelven a validar por contacto en el servidor. El envío siempre usa correos separados.</p>
             </div>
             <div className="flex flex-wrap gap-2">
               <Button type="button" data-testid="button-radar-bulk-approve" disabled={radarBulkBusy} onClick={() => void applyBulkRadarStatus("approved")} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><Check className="h-3.5 w-3.5" /> Aprobar</Button>
               <Button type="button" variant="outline" data-testid="button-radar-bulk-dismiss" disabled={radarBulkBusy} onClick={() => void applyBulkRadarStatus("dismissed")} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><UserX className="h-3.5 w-3.5" /> Descartar</Button>
               <Button type="button" variant="outline" data-testid="button-radar-bulk-dnc" disabled={radarBulkBusy} onClick={() => void applyBulkRadarStatus("do_not_contact")} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest text-red-700 hover:text-red-800"><Ban className="h-3.5 w-3.5" /> No contactar</Button>
               <Button type="button" data-testid="button-radar-bulk-send" disabled={radarBulkBusy || !radarTemplateId || !data.email.ready} onClick={() => void sendRadarGroup()} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><Send className="h-3.5 w-3.5" /> {radarBulkBusy ? "Procesando…" : "Enviar grupo"}</Button>
               <Button type="button" variant="ghost" data-testid="button-radar-clear-selection" disabled={radarBulkBusy} onClick={() => setRadarSelectedIds([])} className="h-9 rounded-none text-[10px] font-bold uppercase tracking-widest">Limpiar</Button>
             </div>
           </div>
           {!radarTemplateId && <p className="mt-3 text-[11px] text-amber-700">Selecciona una plantilla para habilitar el envío de grupo.</p>}
           {!data.email.ready && <p className="mt-1 text-[11px] text-amber-700">El envío está bloqueado hasta completar la configuración del remitente.</p>}
         </div>}

         {radarBulkResult && <div className="border border-border bg-card p-4" data-testid="panel-radar-bulk-result">
           <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
             <div>
               <p className="text-xs font-bold uppercase tracking-widest">{radarBulkResult.action === "send" ? "Resultado del envío de grupo" : "Resultado de la acción masiva"}</p>
               <p className="mt-1 text-xs text-muted-foreground">{radarBulkResult.action === "send" ? `${radarBulkResult.sentCount ?? 0} enviado(s)` : `${radarBulkResult.updatedCount ?? 0} actualizado(s)`} · {radarBulkResult.blockedCount} bloqueado(s) · {radarBulkResult.failedCount} fallido(s) de {radarBulkResult.selectedCount}</p>
             </div>
             <button type="button" onClick={() => setRadarBulkResult(null)} className="self-start p-1 text-muted-foreground hover:text-foreground" aria-label="Cerrar resultado masivo"><X className="h-4 w-4" /></button>
           </div>
           {radarBulkResult.results.some((result) => result.status === "blocked" || result.status === "failed") && <div className="mt-3 space-y-1 border-t border-border pt-3 text-xs">
             {radarBulkResult.results.filter((result) => result.status === "blocked" || result.status === "failed").slice(0, 8).map((result) => <p key={`${result.contactId}-${result.status}`} className={result.status === "failed" ? "text-red-700" : "text-muted-foreground"}><span className="font-bold">{result.email || `Prospecto ${result.contactId}`}</span> · {result.message || (result.status === "failed" ? "Falló el procesamiento." : "Bloqueado por las reglas de seguridad.")}</p>)}
             {radarBulkResult.results.filter((result) => result.status === "blocked" || result.status === "failed").length > 8 && <p className="text-muted-foreground">Se muestran los primeros 8 bloqueos o fallos.</p>}
           </div>}
         </div>}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,.65fr)]">
          <div className="min-w-0 border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest">Cola priorizada</p>
                <p className="mt-1 text-xs text-muted-foreground">{radarQueue.length} de {radarQueueItems.length} prospecto(s) visibles · límite diario {leadRadar.limit || "sin límite"}</p>
              </div>
               <div className="flex items-center gap-3">
                 <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                   <input type="checkbox" data-testid="checkbox-radar-select-all" checked={allVisibleRadarSelected} onChange={toggleAllVisibleRadarSelection} aria-label="Seleccionar todos los prospectos visibles" />
                   Todos visibles
                 </label>
                 <span className="font-mono text-xs text-muted-foreground">{radarQueueItems.length ? `${Math.round((radarQueue.length / radarQueueItems.length) * 100)}%` : "0%"}</span>
               </div>
            </div>
            {radarQueue.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center">
                <Search className="h-6 w-6 text-muted-foreground" />
                <p className="mt-3 font-bold">No hay prospectos con estos filtros</p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">Prueba otra combinación de grupo, estado o búsqueda. La cola no cambia el consentimiento de los contactos.</p>
                <Button type="button" variant="outline" onClick={() => { setRadarSearch(""); setRadarGroupFilter("all"); setRadarStatusFilter("all"); }} className="mt-4 rounded-none text-xs font-bold uppercase tracking-widest">Limpiar filtros</Button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {radarQueue.map((contact) => {
                  const active = selectedRadarContact?.id === contact.id;
                   return <div data-testid={`row-radar-contact-${contact.id}`} key={contact.id} className={`w-full p-4 transition-colors hover:bg-primary/5 ${active ? "bg-primary/5 shadow-[inset_3px_0_0_hsl(var(--primary))]" : ""}`}>
                     <div className="flex gap-3">
                       <label className="flex shrink-0 items-start pt-1" onClick={(event) => event.stopPropagation()}>
                         <input type="checkbox" data-testid={`checkbox-radar-contact-${contact.id}`} checked={radarSelectedSet.has(contact.id)} onChange={() => toggleRadarSelection(contact.id)} aria-label={`Seleccionar ${contact.email}`} />
                       </label>
                       <button type="button" onClick={() => selectRadarContact(contact)} className="min-w-0 flex-1 text-left">
                         <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                           <div className="flex min-w-0 gap-3">
                             <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/30 bg-primary/10 text-xs font-bold text-primary">{(contact.name || contact.company || contact.email).slice(0, 2).toUpperCase()}</div>
                             <div className="min-w-0">
                               <p className="truncate font-bold">{contact.name || "Contacto sin nombre"}</p>
                               <p className="truncate text-xs text-muted-foreground">{contact.company || "Empresa no registrada"} · {contact.email}</p>
                               <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                                 <span>{CONTACT_GROUP_LABELS[contact.researchGroup ?? "other"]}</span>
                                 {contact.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{contact.city}, {contact.state}</span>}
                               </div>
                          </div>
                        </div>
                           <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                             <span className={`border px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${RADAR_STATUS_STYLES[contact.radarStatus]}`}>{RADAR_STATUS_LABELS[contact.radarStatus]}</span>
                             <span className={`text-[10px] font-bold uppercase tracking-widest ${contact.deliverabilityStatus === "bounced" ? "text-red-700" : contact.deliverabilityStatus === "deliverable" ? "text-green-700" : "text-muted-foreground"}`}>{contact.deliverabilityStatus === "deliverable" ? "Correo entregable" : contact.deliverabilityStatus === "bounced" ? "Correo rebotado" : "Entregabilidad sin verificar"}</span>
                           </div>
                      </div>
                         <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/70 pt-3 text-[10px] text-muted-foreground">
                           <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> En cola {formatRadarDate(contact.queuedAt || contact.queueDate)}</span>
                           <span>Origen: {contact.source || "No indicado"}</span>
                         </div>
                       </button>
                     </div>
                   </div>;
                })}
              </div>
            )}
          </div>

          <aside className="min-w-0 space-y-4">
            {!selectedRadarContact ? (
              <div className="flex min-h-72 flex-col items-center justify-center border border-dashed border-border bg-card px-6 text-center">
                <UserRound className="h-7 w-7 text-muted-foreground" />
                <p className="mt-3 font-bold">Selecciona un prospecto</p>
                <p className="mt-1 max-w-xs text-sm leading-6 text-muted-foreground">Aquí verás el contexto, las acciones de revisión y la vista previa antes de enviar.</p>
              </div>
            ) : (
              <div className="border border-border bg-card" data-testid={`panel-radar-contact-${selectedRadarContact.id}`}>
                <div className="border-b border-border bg-secondary/35 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-primary/30 bg-primary/10 font-bold text-primary">{(selectedRadarContact.name || selectedRadarContact.company || selectedRadarContact.email).slice(0, 2).toUpperCase()}</div>
                      <div className="min-w-0"><h3 className="truncate text-lg font-bold">{selectedRadarContact.name || "Contacto sin nombre"}</h3><p className="truncate text-xs text-muted-foreground">{selectedRadarContact.email}</p></div>
                    </div>
                    <button type="button" data-testid="button-close-radar-detail" onClick={() => { setRadarSelectedId(null); setRadarPreview(null); }} className="p-1 text-muted-foreground hover:text-foreground" aria-label="Cerrar detalle"><X className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2"><span className={`border px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${RADAR_STATUS_STYLES[selectedRadarContact.radarStatus]}`}>{RADAR_STATUS_LABELS[selectedRadarContact.radarStatus]}</span><span className="text-[10px] uppercase tracking-widest text-muted-foreground">Grupo: {CONTACT_GROUP_LABELS[selectedRadarContact.researchGroup ?? "other"]}</span></div>
                </div>
                <div className="space-y-5 p-5">
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Empresa</p><p className="mt-1 flex items-center gap-2 font-medium"><Building2 className="h-3.5 w-3.5 text-primary" />{selectedRadarContact.company || "Sin empresa"}</p></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Ubicación</p><p className="mt-1 flex items-center gap-2 font-medium"><MapPin className="h-3.5 w-3.5 text-primary" />{selectedRadarContact.city ? `${selectedRadarContact.city}, ${selectedRadarContact.state}` : "Sin ubicación"}</p></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Teléfono</p><p className="mt-1 font-medium">{selectedRadarContact.phone || "Sin teléfono"}</p></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Fuente</p><p className="mt-1 truncate font-medium" title={selectedRadarContact.sourceUrl || undefined}>{selectedRadarContact.sourceUrl ? <a href={selectedRadarContact.sourceUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1 text-primary hover:underline">{selectedRadarContact.source || "Fuente pública"} <ExternalLink className="h-3 w-3" /></a> : selectedRadarContact.source || "No indicada"}</p></div>
                  </div>

                  <div className="border-y border-border py-4">
                    <div className="flex items-center justify-between gap-3"><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Entregabilidad del correo</p><select data-testid={`select-radar-deliverability-${selectedRadarContact.id}`} value={selectedRadarContact.deliverabilityStatus} onChange={(event) => void updateRadarDeliverability(selectedRadarContact, event.target.value as DeliverabilityStatus)} disabled={radarBusy === selectedRadarContact.id} className="h-8 border border-input bg-background px-2 text-xs"><option value="unknown">Sin verificar</option><option value="deliverable">Entregable</option><option value="bounced">Rebotado</option></select></div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">{selectedRadarContact.lastVerifiedAt ? `Verificado ${formatRadarDateTime(selectedRadarContact.lastVerifiedAt)}.` : "Aún no hay una verificación registrada."}{selectedRadarContact.bouncedAt ? ` Rebote registrado ${formatRadarDateTime(selectedRadarContact.bouncedAt)}.` : ""}</p>
                  </div>

                  <div className="space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Decisión del revisor</p>
                    <Textarea data-testid={`textarea-radar-note-${selectedRadarContact.id}`} value={radarNote} onChange={(event) => setRadarNote(event.target.value)} placeholder="Añadir una nota al historial (opcional)" className="min-h-20 rounded-none text-sm" />
                    <div className="grid grid-cols-2 gap-2">
                      <Button type="button" data-testid={`button-radar-approve-${selectedRadarContact.id}`} disabled={radarBusy === selectedRadarContact.id || selectedRadarContact.radarStatus === "approved"} onClick={() => void updateRadarContact(selectedRadarContact, "approved", { note: radarNote })} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><Check className="h-3.5 w-3.5" /> Aprobar</Button>
                      <Button type="button" variant="outline" data-testid={`button-radar-dismiss-${selectedRadarContact.id}`} disabled={radarBusy === selectedRadarContact.id || selectedRadarContact.radarStatus === "dismissed"} onClick={() => void updateRadarContact(selectedRadarContact, "dismissed", { note: radarNote })} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><UserX className="h-3.5 w-3.5" /> Descartar</Button>
                      <Button type="button" variant="outline" data-testid={`button-radar-dnc-${selectedRadarContact.id}`} disabled={radarBusy === selectedRadarContact.id || selectedRadarContact.radarStatus === "do_not_contact"} onClick={() => void updateRadarContact(selectedRadarContact, "do_not_contact", { note: radarNote })} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest text-red-700 hover:text-red-800"><Ban className="h-3.5 w-3.5" /> No contactar</Button>
                      <Button type="button" variant="outline" data-testid={`button-radar-replied-${selectedRadarContact.id}`} disabled={radarBusy === selectedRadarContact.id || selectedRadarContact.radarStatus === "replied"} onClick={() => void updateRadarContact(selectedRadarContact, "replied", { note: radarNote })} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><MessageCircle className="h-3.5 w-3.5" /> Marcar respuesta</Button>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-border pt-4">
                    <div><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Correo individual</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Solo disponible después de aprobar este prospecto. No entra en una campaña ni modifica su consentimiento de newsletter.</p></div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Button type="button" variant="outline" data-testid={`button-radar-preview-${selectedRadarContact.id}`} disabled={!radarTemplateId || radarPreviewLoading} onClick={() => void previewRadarEmail(selectedRadarContact)} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><Eye className="h-3.5 w-3.5" /> {radarPreviewLoading ? "Generando…" : "Vista previa"}</Button>
                      <Button type="button" data-testid={`button-radar-send-${selectedRadarContact.id}`} disabled={!radarTemplateId || selectedRadarContact.radarStatus !== "approved" || radarSending || !data.email.ready} onClick={() => setRadarSendContact(selectedRadarContact)} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest"><Send className="h-3.5 w-3.5" /> Enviar correo</Button>
                    </div>
                    {!data.email.ready && <p className="text-[11px] text-amber-700">El envío está bloqueado hasta completar la configuración del remitente.</p>}
                    {selectedRadarContact.radarStatus !== "approved" && <p className="text-[11px] text-muted-foreground">Aprueba primero el prospecto para habilitar el envío.</p>}
                  </div>
                </div>
              </div>
            )}

            {radarPreview && selectedRadarContact?.id === radarPreview.contact.id && <div className="border border-border bg-card" data-testid="panel-radar-preview">
              <div className="flex items-center justify-between border-b border-border px-4 py-3"><div><p className="text-[10px] font-bold uppercase tracking-widest text-primary">Vista previa del servidor</p><p className="mt-1 text-sm font-bold">{radarPreview.subject}</p></div><button type="button" onClick={() => setRadarPreview(null)} className="p-1 text-muted-foreground hover:text-foreground" aria-label="Cerrar vista previa"><X className="h-4 w-4" /></button></div>
              <div className="bg-muted/35 p-3"><iframe title={`Vista previa para ${radarPreview.contact.email}`} srcDoc={radarPreview.html} sandbox="" className="h-72 w-full border border-border bg-background" /></div>
              <details className="border-t border-border px-4 py-3 text-xs"><summary className="cursor-pointer font-bold uppercase tracking-widest text-muted-foreground">Ver texto alternativo</summary><pre className="mt-3 max-h-32 overflow-auto whitespace-pre-wrap font-sans leading-5 text-muted-foreground">{radarPreview.text}</pre></details>
            </div>}
          </aside>
        </div>

        <div className="border border-border bg-card">
           <div className="flex items-center gap-2 border-b border-border px-4 py-3"><Clock3 className="h-4 w-4 text-primary" /><div><p className="text-xs font-bold uppercase tracking-widest">Historial reciente del radar</p><p className="mt-1 text-xs text-muted-foreground">Cambios de estado y envíos individuales o de grupo registrados por el servidor.</p></div></div>
          {leadRadar.events.length === 0 ? <p className="p-5 text-sm text-muted-foreground">Todavía no hay actividad registrada para esta cola.</p> : <div className="divide-y divide-border">{leadRadar.events.slice(0, 12).map((event, index) => {
            const eventContact = event.contact || event.contactSummary || radarQueueItems.find((contact) => contact.id === event.contactId);
            return <div key={event.id ?? `${event.createdAt}-${index}`} className="flex flex-col gap-2 p-4 text-sm md:flex-row md:items-start md:justify-between"><div className="flex gap-3"><div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-primary" /><div><p className="font-bold">{eventContact?.name || eventContact?.email || "Prospecto"} <span className="ml-2 text-[10px] font-normal uppercase tracking-widest text-muted-foreground">{RADAR_EVENT_LABELS[event.eventType] ?? event.eventType}</span></p><p className="mt-1 text-xs text-muted-foreground">{event.fromStatus ? `${RADAR_STATUS_LABELS[event.fromStatus]} → ` : ""}{event.toStatus ? RADAR_STATUS_LABELS[event.toStatus] : event.subject || "Actividad registrada"}{event.note ? ` · ${event.note}` : ""}</p>{event.error && <p className="mt-1 text-xs text-red-700">{event.error}</p>}</div></div><time className="shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground">{formatRadarDateTime(event.createdAt)}</time></div>;
          })}</div>}
        </div>
      </section>}

      {radarSendContact && <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/35 p-4" role="dialog" aria-modal="true" aria-labelledby="radar-send-confirm-title">
        <div className="w-full max-w-md border border-border bg-card p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Confirmar envío individual</p><h2 id="radar-send-confirm-title" className="mt-2 text-2xl font-bold">¿Enviar este correo?</h2></div><button type="button" onClick={() => setRadarSendContact(null)} className="p-1 text-muted-foreground hover:text-foreground" aria-label="Cancelar confirmación"><X className="h-5 w-5" /></button></div>
          <div className="mt-5 border border-border bg-background p-4 text-sm"><p className="font-bold">{radarSendContact.name || "Contacto sin nombre"}</p><p className="mt-1 text-muted-foreground">{radarSendContact.email}</p><p className="mt-3 text-xs leading-5 text-muted-foreground">Plantilla: <span className="font-bold text-foreground">{data.templates.find((template) => template.id === radarTemplateId)?.name || "Sin seleccionar"}</span>. El servidor marcará el prospecto como contactado si el proveedor acepta el envío.</p></div>
          <div className="mt-5 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setRadarSendContact(null)} disabled={radarSending} className="rounded-none text-xs font-bold uppercase tracking-widest">Cancelar</Button><Button type="button" onClick={() => void sendRadarEmail()} disabled={radarSending} className="rounded-none gap-2 text-xs font-bold uppercase tracking-widest"><Send className="h-4 w-4" /> {radarSending ? "Enviando…" : "Confirmar envío"}</Button></div>
        </div>
      </div>}

      {activeTab === "contacts" && <section className="space-y-4">
         <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><h2 className="font-bold">Lista de contactos</h2><p className="text-sm text-muted-foreground">El origen y el consentimiento se registran para cada contacto.</p></div><div className="flex flex-wrap gap-2"><Button onClick={() => setContactOpen(!contactOpen)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Plus className="w-4 h-4" /> Agregar contacto</Button></div></div>
        {contactOpen && <form onSubmit={addContact} className="bg-card border border-border p-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
           <Field label="Correo electrónico *"><Input required type="email" value={contactForm.email} onChange={e => setContactForm({ ...contactForm, email: e.target.value })} className="rounded-none" /></Field>
          <Field label="Nombre del contacto"><Input value={contactForm.name} onChange={e => setContactForm({ ...contactForm, name: e.target.value })} className="rounded-none" /></Field>
          <Field label="Empresa"><Input value={contactForm.company} onChange={e => setContactForm({ ...contactForm, company: e.target.value })} className="rounded-none" /></Field>
          <Field label="Teléfono comercial"><Input value={contactForm.phone} onChange={e => setContactForm({ ...contactForm, phone: e.target.value })} className="rounded-none" /></Field>
          <Field label="Ciudad"><Input value={contactForm.city} onChange={e => setContactForm({ ...contactForm, city: e.target.value })} className="rounded-none" /></Field>
          <Field label="Origen"><Input value={contactForm.source} onChange={e => setContactForm({ ...contactForm, source: e.target.value })} className="rounded-none" /></Field>
          <Field label="URL de origen"><Input type="url" value={contactForm.sourceUrl} onChange={e => setContactForm({ ...contactForm, sourceUrl: e.target.value })} className="rounded-none" /></Field>
           <Field label="Grupo de investigación"><select value={contactForm.researchGroup} onChange={e => setContactForm({ ...contactForm, researchGroup: e.target.value as typeof contactForm.researchGroup })} className="h-9 w-full border border-input bg-background px-3 text-sm">{(Object.keys(CONTACT_GROUP_LABELS) as Contact["researchGroup"][]).map(group => <option key={group} value={group}>{CONTACT_GROUP_LABELS[group]}</option>)}</select></Field>
          <Field label="Estado de consentimiento"><select value={contactForm.consentStatus} onChange={e => setContactForm({ ...contactForm, consentStatus: e.target.value })} className="h-9 w-full border border-input bg-background px-3 text-sm"><option value="unknown">Desconocido — bloqueado</option><option value="subscribed">Suscrito</option><option value="unsubscribed">Dado de baja</option></select></Field>
           {contactForm.consentStatus === "subscribed" && <Field label="Registro verificable del consentimiento"><Input required value={contactForm.consentSource} onChange={e => setContactForm({ ...contactForm, consentSource: e.target.value })} placeholder="Formulario, fecha y origen del permiso" className="rounded-none" /></Field>}
          <div className="flex items-end gap-2"><Button type="submit" className="rounded-none uppercase tracking-widest text-xs font-bold">Guardar contacto</Button><Button type="button" variant="outline" onClick={() => setContactOpen(false)} className="rounded-none">Cancelar</Button></div>
        </form>}
           <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>Mostrando {visibleContacts.length} de {data.contacts.length} contactos</span><span>Los prospectos públicos quedan bloqueados hasta confirmar consentimiento.</span></div>
           <div className="bg-card border border-border overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border"><tr><th className="px-5 py-4">Contacto</th><th className="px-5 py-4">Empresa</th><th className="px-5 py-4">Grupo</th><th className="px-5 py-4">Origen</th><th className="px-5 py-4">Consentimiento</th><th className="px-5 py-4 text-right">Acciones</th></tr></thead><tbody className="divide-y divide-border">{visibleContacts.map(contact => <tr key={contact.id}><td className="px-5 py-4"><p className="font-bold">{contact.name || "Sin nombre"}</p><p className="text-xs text-muted-foreground">{contact.email}</p>{contact.phone && <p className="text-xs text-muted-foreground">{contact.phone}</p>}<p className="text-[10px] text-muted-foreground mt-1">{new Date(contact.createdAt).toLocaleDateString()}</p></td><td className="px-5 py-4">{contact.company || "—"}<p className="text-xs text-muted-foreground">{contact.city || ""}{contact.city ? `, ${contact.state}` : ""}</p></td><td className="px-5 py-4"><span className="inline-block max-w-44 text-xs font-medium leading-4">{CONTACT_GROUP_LABELS[contact.researchGroup ?? "other"]}</span></td><td className="px-5 py-4 text-xs text-muted-foreground max-w-56 truncate" title={contact.sourceUrl || undefined}>{contact.sourceUrl ? <a href={contact.sourceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{contact.source}</a> : contact.source}</td><td className="px-5 py-4"><select value={contact.consentStatus} onChange={e => void updateConsent(contact, e.target.value as Contact["consentStatus"])} className={`border-0 px-2 py-1 text-[10px] uppercase tracking-widest font-bold ${contact.consentStatus === "subscribed" ? "bg-green-500/10 text-green-700" : contact.consentStatus === "unsubscribed" ? "bg-red-500/10 text-red-700" : "bg-amber-500/10 text-amber-700"}`}><option value="unknown">Desconocido</option><option value="subscribed">Suscrito</option><option value="unsubscribed">Dado de baja</option></select></td><td className="px-5 py-4 text-right"><button onClick={() => void deleteContact(contact)} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button></td></tr>)}</tbody></table></div>
      </section>}

      {activeTab === "templates" && <section className="space-y-4">
         <div><h2 className="font-bold">Plantillas profesionales</h2><p className="text-sm text-muted-foreground">Se crean automáticamente cuatro plantillas iniciales. Usa <code>{"{{site_url}}"}</code> para insertar la URL configurada del sitio.</p></div>
         <div className="grid gap-4 lg:grid-cols-4">{data.templates.map(template => <div key={template.id} className="bg-card border border-border p-5 flex flex-col"><span className="text-[10px] uppercase tracking-widest text-primary font-bold">{TEMPLATE_CATEGORY_LABELS[template.category] ?? template.category}</span><h3 className="font-bold mt-3">{template.name}</h3><p className="text-sm text-muted-foreground mt-2 flex-1">{template.subject}</p><div className="flex flex-wrap gap-2 mt-5"><Button variant="outline" onClick={() => setSelectedTemplate(selectedTemplate === template.id ? null : template.id)} className="rounded-none text-xs uppercase tracking-widest">Vista previa</Button><Button variant="outline" onClick={() => useTemplate(template)} className="rounded-none text-xs uppercase tracking-widest">Usar plantilla</Button><Button onClick={() => setEditingTemplate({ ...template })} className="rounded-none text-xs uppercase tracking-widest gap-1"><Edit3 className="w-3.5 h-3.5" /> Editar</Button></div>{selectedTemplate === template.id && <div className="mt-4 border-t border-border pt-4"><p className="text-xs font-bold">{template.subject}</p><iframe title={`Vista previa para ${template.name}`} srcDoc={emailTemplatePreviewDocument(template.htmlBody)} sandbox="" referrerPolicy="no-referrer" className="mt-3 h-48 w-full border border-border bg-background" /></div>}</div>)}</div>
         {editingTemplate && <form onSubmit={saveTemplate} className="bg-card border border-border p-5 space-y-4"><div className="flex justify-between"><h3 className="font-bold">Editar plantilla</h3><button type="button" onClick={() => setEditingTemplate(null)}><XCircle className="w-5 h-5" /></button></div><Field label="Nombre"><Input value={editingTemplate.name} onChange={e => setEditingTemplate({ ...editingTemplate, name: e.target.value })} className="rounded-none" /></Field><Field label="Asunto"><Input value={editingTemplate.subject} onChange={e => setEditingTemplate({ ...editingTemplate, subject: e.target.value })} className="rounded-none" /></Field><Field label="Cuerpo HTML"><Textarea value={editingTemplate.htmlBody} onChange={e => setEditingTemplate({ ...editingTemplate, htmlBody: e.target.value })} className="rounded-none min-h-64 font-mono text-xs" /></Field><Field label="Texto plano de respaldo"><Textarea value={editingTemplate.textBody || ""} onChange={e => setEditingTemplate({ ...editingTemplate, textBody: e.target.value })} className="rounded-none" /></Field><Button type="submit" className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Save className="w-4 h-4" /> Guardar plantilla</Button></form>}
      </section>}

      {activeTab === "campaigns" && <section className="space-y-5">
          <div><h2 className="font-bold">Editor y seguimiento de campañas</h2><p className="text-sm text-muted-foreground">Controla envíos, entregas, aperturas, respuestas registradas por tu equipo y próximos seguimientos. Las respuestas no se importan automáticamente del buzón.</p></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8" aria-label="Resumen de marketing por correo">
            {[
              ["Campañas", campaignTotals.campaigns, Mail],
              ["Envíos aceptados", campaignTotals.sent, Send],
              ["Entregados", campaignTotals.delivered, CheckCircle2],
              ["Con apertura", campaignTotals.opened, Eye],
              ["Respondieron", campaignTotals.replied, MessageCircle],
              ["Esperando respuesta", campaignTotals.awaitingReply, Clock3],
              ["Seguimientos vencidos", campaignTotals.followUpDue, CalendarDays],
              ["Convertidos", campaignTotals.converted, UserCheck],
            ].map(([label, value, Icon]) => {
              const MetricIcon = Icon as typeof Mail;
              return <div key={String(label)} className="border border-border bg-card p-4">
                <div className="flex items-center justify-between"><MetricIcon className="h-4 w-4 text-primary" /><span className="font-mono text-2xl font-bold">{value as number}</span></div>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{String(label)}</p>
              </div>;
            })}
          </div>
          <CampaignOrganization campaigns={data.campaigns} contacts={data.contacts} templates={data.templates} onSaved={async () => {
            setCampaignRecipients({});
            setExpandedCampaignId(null);
            await load();
          }} />
          <details ref={campaignEditorRef} id="campaign-editor" className="border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-bold">
            {editingCampaignId ? "Editar borrador" : "Crear campaña o borrador"}
          </summary>
          <form onSubmit={createCampaign} className="bg-card border border-border p-5 space-y-4">
            <div className="grid gap-4 md:grid-cols-2"><Field label="Nombre de la campaña"><Input required value={campaignForm.name} onChange={e => setCampaignForm({ ...campaignForm, name: e.target.value })} className="rounded-none" /></Field><Field label="Asunto"><Input required value={campaignForm.subject} onChange={e => setCampaignForm({ ...campaignForm, subject: e.target.value })} className="rounded-none" /></Field></div>
           <div className="border border-border bg-background p-4 space-y-4">
               <div><p className="text-xs uppercase tracking-widest font-bold">Destinatarios</p><p className="text-sm text-muted-foreground mt-1">Selecciona varios contactos y guarda una sola campaña. Se enviará en lote, con un correo independiente para cada persona.</p></div>
              {subscribedCount === 0 && data.contacts.length > 0 && <div className="border border-amber-500/30 bg-amber-500/5 p-4"><p className="text-sm font-bold">Todavía no hay contactos suscritos.</p><p className="mt-1 text-xs text-muted-foreground">Los contactos permanecen bloqueados hasta registrar consentimiento verificable de forma individual. No se suscribe una lista completa.</p></div>}
             <div className="grid gap-2 sm:grid-cols-2">
               <label className={`flex cursor-pointer items-start gap-3 border p-3 ${recipientMode === "subscribed" ? "border-primary bg-primary/5" : "border-border"}`}>
                 <input type="radio" name="recipient-mode" checked={recipientMode === "subscribed"} onChange={() => setRecipientMode("subscribed")} className="mt-1" />
                <span><span className="block text-sm font-bold">Todos los contactos suscritos</span><span className="block text-xs text-muted-foreground mt-1">{subscribedCount} destinatario(s)</span></span>
               </label>
               <label className={`flex cursor-pointer items-start gap-3 border p-3 ${recipientMode === "selected" ? "border-primary bg-primary/5" : "border-border"}`}>
                 <input type="radio" name="recipient-mode" checked={recipientMode === "selected"} onChange={() => setRecipientMode("selected")} className="mt-1" />
                <span><span className="block text-sm font-bold">Elegir contactos específicos</span><span className="block text-xs text-muted-foreground mt-1">{selectedContactIds.length} seleccionados</span></span>
               </label>
             </div>
             {recipientMode === "selected" && <div className="space-y-3">
               <Input value={recipientSearch} onChange={e => setRecipientSearch(e.target.value)} placeholder="Buscar por nombre, empresa, email o ciudad" className="rounded-none" />
                <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-card p-3">
                  <span className="text-xs text-muted-foreground">{selectedContactIds.length} seleccionados · {visibleRecipientContacts.length} visibles</span>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={toggleVisibleRecipients}>
                      {allVisibleRecipientsSelected ? "Quitar selección visible" : `Seleccionar los ${visibleRecipientIds.length} visibles`}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => setSelectedContactIds([])} disabled={!selectedContactIds.length}>
                      Limpiar
                    </Button>
                  </div>
                </div>
               <div className="max-h-64 overflow-y-auto border border-border divide-y divide-border">
                 {visibleRecipientContacts.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No hay contactos suscritos que coincidan con esta búsqueda.</p> : visibleRecipientContacts.map(contact => <label key={contact.id} className="flex cursor-pointer items-center gap-3 p-3 hover:bg-primary/5"><input type="checkbox" checked={selectedContactIds.includes(contact.id)} onChange={() => setSelectedContactIds(current => current.includes(contact.id) ? current.filter(id => id !== contact.id) : [...current, contact.id])} /><span className="min-w-0"><span className="block text-sm font-bold truncate">{contact.name || "Contacto sin nombre"}</span><span className="block text-xs text-muted-foreground truncate">{contact.company || contact.email} · {contact.email}</span></span></label>)}
               </div>
             </div>}
           </div>
            <div className="space-y-2">
              <Field label="Contenido del correo (HTML)">
                <Textarea
                  ref={campaignHtmlRef}
                  required
                  value={campaignForm.htmlBody}
                  onChange={e => setCampaignForm({ ...campaignForm, htmlBody: e.target.value })}
                  className="min-h-48 rounded-none font-mono text-xs"
                  placeholder="Escribe o pega aquí el contenido del correo."
                />
              </Field>
              <div className="flex flex-wrap items-center gap-3">
                <ImageUploadButton onUploaded={insertCampaignImage} />
                <span className="text-xs text-muted-foreground">Sube una imagen y la insertaré donde esté el cursor. Las imágenes solo se agregan al borrador al guardar.</span>
              </div>
              <div className="border border-border bg-background p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Vista previa del correo</p>
                <iframe
                  title="Vista previa de la campaña"
                  srcDoc={emailTemplatePreviewDocument(campaignForm.htmlBody)}
                  sandbox=""
                  referrerPolicy="no-referrer"
                  className="h-64 w-full border border-border bg-white"
                />
              </div>
            </div>
           <Field label="Texto plano de respaldo"><Textarea value={campaignForm.textBody} onChange={e => setCampaignForm({ ...campaignForm, textBody: e.target.value })} className="rounded-none" /></Field>
             <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={(recipientMode === "subscribed" ? subscribedCount : selectedContactIds.length) === 0} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Save className="w-4 h-4" /> {editingCampaignId ? "Guardar cambios del borrador" : `Guardar borrador para ${recipientMode === "subscribed" ? subscribedCount : selectedContactIds.length} contacto(s)`}</Button>
                {editingCampaignId && <Button type="button" variant="outline" onClick={cancelCampaignEdit} className="rounded-none uppercase tracking-widest text-xs font-bold">Cancelar edición</Button>}
                <span className="text-xs text-muted-foreground">Guardar no envía correos. El envío requiere otra acción y confirmación explícitas.</span>
             </div>
         </form>
          </details>
          <div className="grid gap-3 border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <label className="relative block">
              <span className="sr-only">Buscar campañas</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={campaignHistorySearch} onChange={(event) => setCampaignHistorySearch(event.target.value)} placeholder="Buscar campaña por nombre o asunto" className="h-10 rounded-none pl-9" />
            </label>
            <label>
              <span className="sr-only">Filtrar campañas por estado</span>
              <select value={campaignHistoryStatus} onChange={(event) => setCampaignHistoryStatus(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm">
                <option value="all">Todos los estados</option>
                {Object.entries(CAMPAIGN_STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
              </select>
            </label>
          </div>
           <div className="space-y-3">
             {visibleCampaigns.length === 0
               ? <div className="border border-dashed border-border p-8 text-center text-muted-foreground">{data.campaigns.length === 0 ? "Todavía no hay campañas." : "No hay campañas que coincidan con esta búsqueda."}</div>
               : visibleCampaigns.map((campaign) => {
                const recipientCount = recipientCountForCampaign(campaign);
                const blockReason = getCampaignBlockReason(campaign);
                const recipients = campaignRecipients[campaign.id] ?? [];
                const isExpanded = expandedCampaignId === campaign.id;
                 const stats = campaign.stats ?? EMPTY_CAMPAIGN_STATS;
                 const recipientQuery = campaignRecipientSearch.trim().toLowerCase();
                 const visibleCampaignRecipients = recipients.filter((recipient) => {
                   const searchMatches = !recipientQuery || [
                     recipient.name, recipient.email, recipient.company, recipient.phone,
                   ].filter(Boolean).some((value) => value!.toLowerCase().includes(recipientQuery));
                   const statusMatches = campaignRecipientFilter === "all"
                     || (campaignRecipientFilter === "opened" && Boolean(recipient.openedAt))
                     || (campaignRecipientFilter === "follow_up_due" && Boolean(
                       recipient.followUpDate && recipient.followUpDate <= new Date().toISOString().slice(0, 10)
                       && recipient.responseStatus !== "converted" && recipient.responseStatus !== "not_interested",
                     ))
                     || recipient.responseStatus === campaignRecipientFilter;
                   return searchMatches && statusMatches;
                 });
                return <div key={campaign.id} className="overflow-hidden border border-border bg-card">
                  <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{campaign.name}</p>
                      <p className="text-sm text-muted-foreground">{campaign.subject}</p>
                       <p className="mt-1 text-[11px] text-muted-foreground">Creada {formatCampaignActivityDate(campaign.createdAt)}{campaign.sentAt ? ` · enviada ${formatCampaignActivityDate(campaign.sentAt)}` : ""}</p>
                      {blockReason && <p className="mt-2 text-xs text-amber-700">{blockReason}</p>}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {CAMPAIGN_STATUS_LABELS[campaign.status] ?? campaign.status} · {stats.deliveredCount}/{recipientCount} entregados
                    </span>
                    <div className="flex flex-wrap gap-2">
                       {campaign.status === "draft" && (
                         <Button type="button" variant="outline" onClick={() => void editCampaign(campaign)} className="rounded-none gap-2 text-xs font-bold uppercase tracking-widest">
                           <Edit3 className="h-4 w-4" /> Editar borrador
                         </Button>
                       )}
                       <Button
                         type="button"
                         variant="outline"
                         onClick={() => void duplicateCampaign(campaign)}
                         disabled={duplicatingCampaignId !== null}
                         className="rounded-none gap-2 text-xs font-bold uppercase tracking-widest"
                       >
                         <Copy className="h-4 w-4" />
                         {duplicatingCampaignId === campaign.id ? "Duplicando…" : "Duplicar"}
                       </Button>
                      <Button type="button" variant="outline" onClick={() => void toggleCampaignRecipients(campaign)} disabled={loadingCampaignRecipientsId === campaign.id} className="rounded-none gap-2 text-xs font-bold uppercase tracking-widest">
                        <Users className="h-4 w-4" />
                        {loadingCampaignRecipientsId === campaign.id ? "Cargando…" : isExpanded ? "Cerrar contactos" : `Ver contactos (${recipientCount})`}
                      </Button>
                      <Button disabled={Boolean(blockReason) || sendingCampaignId !== null} onClick={() => void sendCampaign(campaign)} className="rounded-none gap-2 text-xs font-bold uppercase tracking-widest">
                        <Send className="h-4 w-4" />
                        {sendingCampaignId === campaign.id ? "Enviando…" : "Enviar campaña"}
                      </Button>
                    </div>
                  </div>
                   <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-4 lg:grid-cols-8">
                     {[
                       ["Aceptados", stats.sentCount],
                       ["Entregados", stats.deliveredCount],
                       ["Aperturas", stats.openedCount],
                       ["Respondieron", stats.repliedCount],
                       ["Sin respuesta", stats.noResponseCount],
                       ["Interesados", stats.interestedCount],
                       ["Convertidos", stats.convertedCount],
                       ["Seguimiento vencido / hoy", stats.followUpDueCount],
                       ["Rebotes / quejas", stats.bouncedCount],
                       ["Fallidos", stats.failedCount],
                     ].map(([label, value]) => <div key={String(label)} className="bg-background px-3 py-2">
                       <p className="font-mono text-lg font-bold">{value as number}</p>
                       <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{String(label)}</p>
                     </div>)}
                   </div>
                  {isExpanded && <div className="border-t border-border">
                    <div className="flex flex-col gap-1 border-b border-border bg-muted/30 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                       <div><p className="text-xs font-bold uppercase tracking-widest">Destinatarios y seguimiento</p><p className="mt-1 text-[11px] text-muted-foreground">Marca las respuestas y registra notas o fechas para volver a contactar.</p></div>
                        <p className="text-[11px] text-muted-foreground">Las cargas del píxel solo se cuentan entre correos entregados; los proxys de privacidad también pueden activar imágenes.</p>
                    </div>
                    {loadingCampaignRecipientsId === campaign.id
                      ? <p className="p-5 text-sm text-muted-foreground">Cargando destinatarios…</p>
                      : recipients.length === 0
                        ? <p className="p-5 text-sm text-muted-foreground">Esta campaña no tiene destinatarios registrados.</p>
                         : <>
                           <div className="grid gap-3 border-b border-border bg-background p-4 sm:grid-cols-[minmax(0,1fr)_220px]">
                             <label className="relative block">
                               <span className="sr-only">Buscar destinatarios de esta campaña</span>
                               <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                               <Input value={campaignRecipientSearch} onChange={(event) => setCampaignRecipientSearch(event.target.value)} placeholder="Buscar nombre, correo, empresa o teléfono" className="h-9 rounded-none pl-9" />
                             </label>
                             <label>
                               <span className="sr-only">Filtrar destinatarios por respuesta</span>
                               <select value={campaignRecipientFilter} onChange={(event) => setCampaignRecipientFilter(event.target.value)} className="h-9 w-full border border-input bg-background px-3 text-sm">
                                 <option value="all">Todos los destinatarios</option>
                                 <option value="no_response">Sin respuesta</option>
                                 <option value="replied">Respondió</option>
                                 <option value="interested">Interesado</option>
                                 <option value="not_interested">No interesado</option>
                                 <option value="converted">Convertido</option>
                                 <option value="follow_up_due">Seguimiento vencido o para hoy</option>
                                 <option value="opened">Con apertura registrada</option>
                               </select>
                             </label>
                             <p className="text-[11px] text-muted-foreground sm:col-span-2">Mostrando {visibleCampaignRecipients.length} de {recipients.length} destinatarios.</p>
                           </div>
                           {visibleCampaignRecipients.length === 0
                             ? <p className="p-5 text-sm text-muted-foreground">No hay destinatarios que coincidan con esos filtros.</p>
                             : <div className="divide-y divide-border">
                           {visibleCampaignRecipients.map((recipient) => {
                            const status = recipient.status === "sent" ? "Enviado"
                              : recipient.status === "delivered" ? "Entregado"
                                : recipient.status === "bounced" ? "Rebotado"
                                  : recipient.status === "complained" ? "Marcado como spam"
                                    : recipient.status === "failed" ? "Falló"
                                      : "En cola";
                             const key = `${campaign.id}:${recipient.contactId}`;
                             const draft = campaignRecipientDrafts[key];
                             const responseStatus = draft?.responseStatus ?? recipient.responseStatus ?? "no_response";
                             const responseNote = draft?.responseNote ?? recipient.responseNote ?? "";
                             const followUpDate = draft?.followUpDate ?? recipient.followUpDate ?? "";
                             return <div key={recipient.contactId} className="space-y-3 px-5 py-4">
                               <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                                 <div className="min-w-0">
                                   <p className="truncate font-semibold">{recipient.name || "Contacto sin nombre"}</p>
                                   <p className="break-all text-xs text-muted-foreground">{recipient.email}{recipient.phone ? ` · ${recipient.phone}` : ""}{recipient.company ? ` · ${recipient.company}` : ""}</p>
                                   <p className="mt-1 text-[11px] text-muted-foreground">Envío: {recipient.sentAt ? formatCampaignActivityDate(recipient.sentAt) : "sin fecha"}{recipient.respondedAt ? ` · Respuesta registrada: ${formatCampaignActivityDate(recipient.respondedAt)}` : ""}</p>
                                   {recipient.error && <p className="mt-1 text-xs text-red-700">{recipient.error}</p>}
                                 </div>
                                 <div className="flex shrink-0 flex-wrap items-center gap-2 text-[11px]">
                                   <span className={`border px-2 py-1 font-semibold uppercase tracking-wide ${recipient.status === "failed" || recipient.status === "bounced" || recipient.status === "complained" ? "border-red-500/30 bg-red-500/10 text-red-700" : "border-border bg-background text-muted-foreground"}`}>{status}</span>
                                   {recipient.openedAt
                                     ? <span className="inline-flex items-center gap-1 border border-sky-600/25 bg-sky-600/10 px-2 py-1 text-sky-800" title={recipient.lastOpenedAt ? `Última apertura: ${formatCampaignActivityDate(recipient.lastOpenedAt)}` : undefined}><Eye className="h-3.5 w-3.5" /> Abierto · {recipient.openCount}× · {formatCampaignActivityDate(recipient.openedAt)}</span>
                                     : <span className="text-muted-foreground">Sin apertura registrada</span>}
                                   <a href={`mailto:${encodeURIComponent(recipient.email)}`} className="inline-flex items-center gap-1 border border-border px-2 py-1 text-primary hover:bg-primary/5"><Mail className="h-3.5 w-3.5" /> Escribir</a>
                                   {recipient.phone && <a href={`tel:${recipient.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 border border-border px-2 py-1 text-primary hover:bg-primary/5"><span className="sr-only">Llamar</span>{recipient.phone}</a>}
                                 </div>
                               </div>
                               <div className="grid gap-3 border-t border-border pt-3 md:grid-cols-[180px_minmax(0,1fr)_170px_auto] md:items-end">
                                 <Field label="Resultado del contacto">
                                   <select value={responseStatus} onChange={(event) => setCampaignRecipientDrafts((current) => ({ ...current, [key]: { responseStatus: event.target.value as CampaignResponseStatus, responseNote, followUpDate } }))} className="h-9 w-full border border-input bg-background px-2 text-sm">
                                     {Object.entries(CAMPAIGN_RESPONSE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                   </select>
                                 </Field>
                                 <Field label="Nota del equipo">
                                   <Input value={responseNote} onChange={(event) => setCampaignRecipientDrafts((current) => ({ ...current, [key]: { responseStatus, responseNote: event.target.value, followUpDate } }))} placeholder="Qué respondió o qué acordaron" className="h-9 rounded-none" />
                                 </Field>
                                 <Field label="Volver a contactar">
                                   <Input type="date" value={followUpDate} onChange={(event) => setCampaignRecipientDrafts((current) => ({ ...current, [key]: { responseStatus, responseNote, followUpDate: event.target.value } }))} className="h-9 rounded-none" />
                                 </Field>
                                 <Button type="button" size="sm" variant="outline" disabled={savingCampaignRecipientKey === key} onClick={() => void saveCampaignRecipientFollowup(campaign.id, recipient)} className="h-9 rounded-none gap-2 text-[10px] font-bold uppercase tracking-widest">
                                   <Save className="h-3.5 w-3.5" />{savingCampaignRecipientKey === key ? "Guardando…" : "Guardar"}
                                 </Button>
                               </div>
                            </div>;
                          })}
                         </div>}
                         </>}
                  </div>}
                </div>;
              })}
          </div>
      </section>}
    </div>
  );
}