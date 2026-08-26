import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, CheckCircle2, Clock3, Edit3, Mail, PauseCircle, PlayCircle, Plus, RefreshCw,
  Save, Send, ShieldCheck, Trash2, Users, XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const RESEND_DOMAIN = "irontransformation.com";
const RESEND_SENDER = `sales@${RESEND_DOMAIN}`;
const PUBLIC_EMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "icloud.com"]);

type Contact = {
  id: number; email: string; name: string | null; company: string | null;
  phone: string | null; city: string | null; state: string; source: string; sourceUrl: string | null;
  researchGroup: "builders" | "contractors" | "architecture_design" | "other";
  consentStatus: "subscribed" | "unknown" | "unsubscribed"; consentSource: string | null;
  createdAt: string;
};
type Template = { id: number; name: string; subject: string; preheader: string | null; htmlBody: string; textBody: string | null; category: string; isSystem: boolean };
type Campaign = { id: number; name: string; subject: string; htmlBody: string; textBody: string | null; status: string; audience: string; totalRecipients: number; deliveredCount: number; failedCount: number; createdAt: string };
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
  templates: Template[];
  campaigns: Campaign[];
  email: {
    provider: "resend" | "smtp";
    configured: boolean;
    confirmed: boolean;
    ready: boolean;
    missing: string[];
    domainStatus: "verified" | "pending" | "failed" | "not_found" | "unavailable" | "not_configured";
    domainName: string | null;
    domainMessage: string;
    fromAddress: string | null;
    host: string | null;
    businessAddress: string | null;
    siteUrl: string | null;
  };
  automation: Automation;
};

const emptyContact = { email: "", name: "", company: "", phone: "", city: "", state: "FL", source: "admin", sourceUrl: "", researchGroup: "other", consentStatus: "unknown", consentSource: "", notes: "" };
const emptyCampaign = { name: "", subject: "", htmlBody: "", textBody: "" };
const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  sending: "Enviando",
  sent: "Enviada",
  failed: "Fallida",
};
const TEMPLATE_CATEGORY_LABELS: Record<string, string> = {
  welcome: "Bienvenida",
  newsletter: "Boletín",
  promotion: "Promoción",
  review: "Reseñas",
};
const CONTACT_GROUP_LABELS: Record<Contact["researchGroup"], string> = {
  builders: "Constructores",
  contractors: "Contratistas y remodeladores",
  architecture_design: "Arquitectura y diseño",
  other: "Otros",
};

async function requestJSON(path: string, options?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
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
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"contacts" | "templates" | "campaigns">("contacts");
  const [contactForm, setContactForm] = useState(emptyContact);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactGroupFilter, setContactGroupFilter] = useState<Contact["researchGroup"] | "all">("all");
  const [campaignForm, setCampaignForm] = useState(emptyCampaign);
  const [smtp, setSmtp] = useState({
    provider: "resend", host: "smtpout.secureserver.net", port: "465",
    secure: true, user: "", password: "", fromName: "Iron Transformation",
    fromAddress: RESEND_SENDER, replyTo: "", domain: RESEND_DOMAIN,
    businessAddress: "", siteUrl: "",
  });
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [checkingResend, setCheckingResend] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [bulkSubscribing, setBulkSubscribing] = useState(false);
  const [recipientMode, setRecipientMode] = useState<"subscribed" | "selected">("subscribed");
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [recipientSearch, setRecipientSearch] = useState("");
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

  const load = async () => {
    setLoading(true);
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
      setData(overview);
       setAutomationForm({
         enabled: overview.automation.config.enabled,
         frequency: overview.automation.config.frequency,
         hour: overview.automation.config.hour,
         minute: overview.automation.config.minute,
         timezone: overview.automation.config.timezone,
         templateId: overview.automation.config.templateId,
       });
      setSmtp((current) => ({
        ...current,
         provider: savedProvider,
        host: byKey.email_smtp_host || current.host,
        port: byKey.email_smtp_port || current.port,
        secure: byKey.email_smtp_secure ? byKey.email_smtp_secure === "true" : current.secure,
        user: byKey.email_smtp_user || current.user,
        fromName: byKey.email_from_name || current.fromName,
         fromAddress: invalidResendSender ? RESEND_SENDER : (byKey.email_from_address || current.fromAddress),
        replyTo: byKey.email_reply_to || current.replyTo,
         domain: invalidResendSender ? RESEND_DOMAIN : (byKey.email_domain || current.domain),
         businessAddress: byKey.email_business_address || overview.email.businessAddress || current.businessAddress,
         siteUrl: byKey.email_site_url || overview.email.siteUrl || current.siteUrl,
      }));
    }
    catch (error) { toast({ title: "No se pudo cargar el marketing por correo", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const subscribedCount = useMemo(() => data?.contacts.filter((contact) => contact.consentStatus === "subscribed").length ?? 0, [data]);
  const eligibleCount = subscribedCount;
  const subscribedContacts = useMemo(
    () => (data?.contacts ?? []).filter((contact) => contact.consentStatus === "subscribed"),
    [data],
  );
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
      await requestJSON("/api/email-marketing/test", {
        method: "POST",
        body: JSON.stringify({
          to: testTo, subject: template?.subject ?? "Iron Transformation test email",
          htmlBody: template?.htmlBody ?? "<p>Email provider test from Iron Transformation.</p>",
          textBody: template?.textBody ?? "Email provider test from Iron Transformation.",
        }),
      });
       toast({ title: "Correo de prueba enviado", description: `${smtp.provider === "resend" ? "Resend" : "SMTP"} está verificado. Las campañas todavía solo se envían a contactos suscritos.` });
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
          ? "Se enviarán como máximo 10 contactos suscritos según el horario elegido."
          : "No se crearán ni enviarán campañas automáticas.",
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
    try {
      await requestJSON("/api/email-marketing/contacts", { method: "POST", body: JSON.stringify(contactForm) });
      setContactForm(emptyContact); setContactOpen(false);
       toast({ title: "Contacto agregado", description: "El contacto queda bloqueado para campañas hasta que se suscriba." });
      await load();
    } catch (error) { toast({ title: "No se pudo agregar el contacto", description: error instanceof Error ? error.message : "Revisa el correo electrónico.", variant: "destructive" }); }
  };

  const updateConsent = async (contact: Contact, consentStatus: Contact["consentStatus"]) => {
    try {
      await requestJSON(`/api/email-marketing/contacts/${contact.id}`, { method: "PATCH", body: JSON.stringify({ consentStatus }) });
      await load();
    } catch (error) { toast({ title: "No se pudo actualizar el contacto", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
  };

  const subscribeAllContacts = async () => {
     if (!confirm(`¿Marcar los ${data?.contacts.length ?? 0} contactos activos como suscritos y aptos para recibir marketing por correo?`)) return;
    setBulkSubscribing(true);
    try {
      const result = await requestJSON("/api/email-marketing/contacts/bulk-subscribe", { method: "POST" });
       toast({ title: "Contactos suscritos", description: `${result.subscribed} contacto(s) ahora pueden recibir campañas.` });
      await load();
    } catch (error) {
       toast({ title: "No se pudieron suscribir los contactos", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setBulkSubscribing(false);
    }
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
      await requestJSON("/api/email-marketing/campaigns", {
        method: "POST",
        body: JSON.stringify({ ...campaignForm, audience: recipientMode, contactIds }),
      });
      setCampaignForm(emptyCampaign);
      setRecipientMode("subscribed");
      setSelectedContactIds([]);
      setRecipientSearch("");
       toast({ title: "Campaña guardada", description: `${contactIds.length} destinatario(s) guardados con esta campaña.` });
      await load();
     } catch (error) { toast({ title: "No se pudo guardar la campaña", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" }); }
  };

  const sendCampaign = async (campaign: Campaign) => {
    const recipientCount = campaign.totalRecipients || eligibleCount;
     if (!confirm(`¿Enviar "${campaign.name}" a ${recipientCount} destinatario(s)?`)) return;
    try {
      const result = await requestJSON(`/api/email-marketing/campaigns/${campaign.id}/send`, { method: "POST" });
       toast({ title: "Campaña procesada", description: `${result.sent} enviados, ${result.failed} fallidos.` }); await load();
     } catch (error) { toast({ title: "Campaña bloqueada", description: error instanceof Error ? error.message : "Verifica primero el proveedor de correo y el consentimiento.", variant: "destructive" }); }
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

  const recipientCountForCampaign = (campaign: Campaign) =>
    campaign.totalRecipients || (campaign.status === "draft" ? eligibleCount : 0);

  const getCampaignBlockReason = (campaign: Campaign) => {
     if (!data) return "Cargando disponibilidad de la campaña.";
     if (campaign.status === "sending") return "El envío está en curso.";
     if (!data.email.ready) return data.email.missing[0] || "Completa la configuración del remitente de correo.";
     if (recipientCountForCampaign(campaign) === 0) return "No hay destinatarios suscritos guardados para esta campaña.";
    return null;
  };

  if (loading || !data) return <div className="py-16 text-center text-muted-foreground">Cargando marketing por correo…</div>;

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
            : data.email.confirmed
               ? <><CheckCircle2 className="w-4 h-4 text-green-600" /> {data.email.provider === "resend" ? "Resend verificado" : "SMTP verificado"}</>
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
               Envía como máximo 10 contactos suscritos por ejecución. El sistema evita repetir contactos cuando existen otros elegibles, respeta las bajas y permanece pausado hasta que lo actives.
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
           <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-3">Historial del programador</p>
           {data.automation.runs.length === 0
             ? <p className="text-sm text-muted-foreground">No hay ejecuciones registradas.</p>
             : <div className="space-y-2">{data.automation.runs.map((run) => (
               <div key={run.id} className="flex flex-col gap-1 border border-border bg-background p-3 text-sm md:flex-row md:items-center md:justify-between">
                 <div>
                   <p className="font-bold">{run.campaignName || "Ejecución sin campaña"} <span className="ml-2 text-[10px] uppercase tracking-widest text-muted-foreground">{run.status}</span></p>
                   <p className="text-xs text-muted-foreground">{new Date(run.scheduledFor).toLocaleString("es-US", { timeZone: data.automation.config.timezone })}</p>
                 </div>
                 <div className="text-xs text-muted-foreground md:text-right">
                   <p>{run.selectedCount} seleccionados · {run.sentCount} enviados · {run.failedCount} fallidos</p>
                   {run.selectedContacts.length > 0 && <p className="mt-1 max-w-xl truncate" title={run.selectedContacts.map((contact) => contact.email).join(", ")}>Destinatarios: {run.selectedContacts.map((contact) => contact.email).join(", ")}</p>}
                   {run.error && <p className="text-amber-700 mt-1">{run.error}</p>}
                 </div>
               </div>
             ))}</div>}
         </div>
       </section>

           <section className="bg-card border border-border p-6 space-y-5">
           <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="font-bold uppercase tracking-widest text-sm">Configuración del proveedor de correo</h2><p className="text-sm text-muted-foreground mt-1">{smtp.provider === "resend" ? "Resend está conectado mediante Replit. Esta pantalla consulta en vivo el estado del dominio en la cuenta conectada de Resend; la prueba de envío es un paso separado." : "GoDaddy Professional Email suele usar smtpout.secureserver.net. Confirma el servidor exacto en tu plan de GoDaddy."}</p></div><div className="flex items-center gap-3 shrink-0"><span className={`text-xs uppercase tracking-widest font-bold ${smtp.provider === "resend" && data.email.domainStatus === "verified" ? "text-green-600" : "text-amber-600"}`}>{smtp.provider === "resend" ? resendDomainLabel : (data.email.confirmed ? "Verificado" : "Se requiere una prueba")}</span>{smtp.provider === "resend" && <Button type="button" variant="outline" onClick={() => void checkResendStatus()} disabled={checkingResend} className="rounded-none uppercase tracking-widest text-[10px] font-bold gap-2"><RefreshCw className={`w-3 h-3 ${checkingResend ? "animate-spin" : ""}`} />{checkingResend ? "Consultando…" : "Consultar estado"}</Button>}</div></div>
        <form onSubmit={saveSmtp} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
           <Field label="Proveedor"><select value={smtp.provider} onChange={e => setSmtp({ ...smtp, provider: e.target.value as "resend" | "smtp" })} className="h-9 w-full border border-input bg-background px-3 text-sm"><option value="resend">Resend API</option><option value="smtp">GoDaddy SMTP</option></select></Field>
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

      <div className="flex border-b border-border gap-6">
         {(["contacts", "templates", "campaigns"] as const).map(tab => <button key={tab} onClick={() => setActiveTab(tab)} className={`pb-3 text-xs uppercase tracking-widest font-bold border-b-2 ${activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>{tab === "contacts" ? "Contactos" : tab === "templates" ? "Plantillas" : "Campañas"}</button>)}
      </div>

      {activeTab === "contacts" && <section className="space-y-4">
         <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><h2 className="font-bold">Lista de contactos</h2><p className="text-sm text-muted-foreground">El origen y el consentimiento se registran para cada contacto.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void subscribeAllContacts()} disabled={bulkSubscribing || data.contacts.length === 0} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><ShieldCheck className="w-4 h-4" />{bulkSubscribing ? "Actualizando…" : "Suscribir todos los contactos"}</Button><Button onClick={() => setContactOpen(!contactOpen)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Plus className="w-4 h-4" /> Agregar contacto</Button></div></div>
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
          <div className="flex items-end gap-2"><Button type="submit" className="rounded-none uppercase tracking-widest text-xs font-bold">Guardar contacto</Button><Button type="button" variant="outline" onClick={() => setContactOpen(false)} className="rounded-none">Cancelar</Button></div>
        </form>}
           <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>Mostrando {visibleContacts.length} de {data.contacts.length} contactos</span><span>Los prospectos públicos quedan bloqueados hasta confirmar consentimiento.</span></div>
           <div className="bg-card border border-border overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border"><tr><th className="px-5 py-4">Contacto</th><th className="px-5 py-4">Empresa</th><th className="px-5 py-4">Grupo</th><th className="px-5 py-4">Origen</th><th className="px-5 py-4">Consentimiento</th><th className="px-5 py-4 text-right">Acciones</th></tr></thead><tbody className="divide-y divide-border">{visibleContacts.map(contact => <tr key={contact.id}><td className="px-5 py-4"><p className="font-bold">{contact.name || "Sin nombre"}</p><p className="text-xs text-muted-foreground">{contact.email}</p>{contact.phone && <p className="text-xs text-muted-foreground">{contact.phone}</p>}<p className="text-[10px] text-muted-foreground mt-1">{new Date(contact.createdAt).toLocaleDateString()}</p></td><td className="px-5 py-4">{contact.company || "—"}<p className="text-xs text-muted-foreground">{contact.city || ""}{contact.city ? `, ${contact.state}` : ""}</p></td><td className="px-5 py-4"><span className="inline-block max-w-44 text-xs font-medium leading-4">{CONTACT_GROUP_LABELS[contact.researchGroup ?? "other"]}</span></td><td className="px-5 py-4 text-xs text-muted-foreground max-w-56 truncate" title={contact.sourceUrl || undefined}>{contact.sourceUrl ? <a href={contact.sourceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{contact.source}</a> : contact.source}</td><td className="px-5 py-4"><select value={contact.consentStatus} onChange={e => void updateConsent(contact, e.target.value as Contact["consentStatus"])} className={`border-0 px-2 py-1 text-[10px] uppercase tracking-widest font-bold ${contact.consentStatus === "subscribed" ? "bg-green-500/10 text-green-700" : contact.consentStatus === "unsubscribed" ? "bg-red-500/10 text-red-700" : "bg-amber-500/10 text-amber-700"}`}><option value="unknown">Desconocido</option><option value="subscribed">Suscrito</option><option value="unsubscribed">Dado de baja</option></select></td><td className="px-5 py-4 text-right"><button onClick={() => void deleteContact(contact)} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button></td></tr>)}</tbody></table></div>
      </section>}

      {activeTab === "templates" && <section className="space-y-4">
         <div><h2 className="font-bold">Plantillas profesionales</h2><p className="text-sm text-muted-foreground">Se crean automáticamente cuatro plantillas iniciales. Usa <code>{"{{site_url}}"}</code> para insertar la URL configurada del sitio.</p></div>
         <div className="grid gap-4 lg:grid-cols-4">{data.templates.map(template => <div key={template.id} className="bg-card border border-border p-5 flex flex-col"><span className="text-[10px] uppercase tracking-widest text-primary font-bold">{TEMPLATE_CATEGORY_LABELS[template.category] ?? template.category}</span><h3 className="font-bold mt-3">{template.name}</h3><p className="text-sm text-muted-foreground mt-2 flex-1">{template.subject}</p><div className="flex flex-wrap gap-2 mt-5"><Button variant="outline" onClick={() => setSelectedTemplate(selectedTemplate === template.id ? null : template.id)} className="rounded-none text-xs uppercase tracking-widest">Vista previa</Button><Button variant="outline" onClick={() => useTemplate(template)} className="rounded-none text-xs uppercase tracking-widest">Usar plantilla</Button><Button onClick={() => setEditingTemplate({ ...template })} className="rounded-none text-xs uppercase tracking-widest gap-1"><Edit3 className="w-3.5 h-3.5" /> Editar</Button></div>{selectedTemplate === template.id && <div className="mt-4 border-t border-border pt-4"><p className="text-xs font-bold">{template.subject}</p><div className="mt-3 max-h-48 overflow-auto text-xs" dangerouslySetInnerHTML={{ __html: template.htmlBody }} /></div>}</div>)}</div>
         {editingTemplate && <form onSubmit={saveTemplate} className="bg-card border border-border p-5 space-y-4"><div className="flex justify-between"><h3 className="font-bold">Editar plantilla</h3><button type="button" onClick={() => setEditingTemplate(null)}><XCircle className="w-5 h-5" /></button></div><Field label="Nombre"><Input value={editingTemplate.name} onChange={e => setEditingTemplate({ ...editingTemplate, name: e.target.value })} className="rounded-none" /></Field><Field label="Asunto"><Input value={editingTemplate.subject} onChange={e => setEditingTemplate({ ...editingTemplate, subject: e.target.value })} className="rounded-none" /></Field><Field label="Cuerpo HTML"><Textarea value={editingTemplate.htmlBody} onChange={e => setEditingTemplate({ ...editingTemplate, htmlBody: e.target.value })} className="rounded-none min-h-64 font-mono text-xs" /></Field><Field label="Texto plano de respaldo"><Textarea value={editingTemplate.textBody || ""} onChange={e => setEditingTemplate({ ...editingTemplate, textBody: e.target.value })} className="rounded-none" /></Field><Button type="submit" className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Save className="w-4 h-4" /> Guardar plantilla</Button></form>}
      </section>}

      {activeTab === "campaigns" && <section className="space-y-5">
         <div><h2 className="font-bold">Editor de campañas</h2><p className="text-sm text-muted-foreground">Las campañas se guardan como borradores. El servidor solo permite enviarlas a contactos suscritos.</p></div>
         <form onSubmit={createCampaign} className="bg-card border border-border p-5 space-y-4">
            <div className="grid gap-4 md:grid-cols-2"><Field label="Nombre de la campaña"><Input required value={campaignForm.name} onChange={e => setCampaignForm({ ...campaignForm, name: e.target.value })} className="rounded-none" /></Field><Field label="Asunto"><Input required value={campaignForm.subject} onChange={e => setCampaignForm({ ...campaignForm, subject: e.target.value })} className="rounded-none" /></Field></div>
           <div className="border border-border bg-background p-4 space-y-4">
              <div><p className="text-xs uppercase tracking-widest font-bold">Destinatarios</p><p className="text-sm text-muted-foreground mt-1">Elige exactamente quién debe recibir esta campaña. Los contactos deben estar suscritos.</p></div>
              {subscribedCount === 0 && data.contacts.length > 0 && <div className="border border-amber-500/30 bg-amber-500/5 p-4"><p className="text-sm font-bold">Todavía no hay contactos suscritos.</p><p className="mt-1 text-xs text-muted-foreground">Confirmaste anteriormente que estos contactos comerciales pueden recibir marketing. Confirma esa decisión antes de activarlos.</p><Button type="button" variant="outline" onClick={() => void subscribeAllContacts()} disabled={bulkSubscribing} className="mt-3 rounded-none uppercase tracking-widest text-xs font-bold gap-2"><ShieldCheck className="w-4 h-4" />{bulkSubscribing ? "Actualizando…" : `Suscribir los ${data.contacts.length} contactos`}</Button></div>}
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
               <div className="max-h-64 overflow-y-auto border border-border divide-y divide-border">
                 {visibleRecipientContacts.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No hay contactos suscritos que coincidan con esta búsqueda.</p> : visibleRecipientContacts.map(contact => <label key={contact.id} className="flex cursor-pointer items-center gap-3 p-3 hover:bg-primary/5"><input type="checkbox" checked={selectedContactIds.includes(contact.id)} onChange={() => setSelectedContactIds(current => current.includes(contact.id) ? current.filter(id => id !== contact.id) : [...current, contact.id])} /><span className="min-w-0"><span className="block text-sm font-bold truncate">{contact.name || "Contacto sin nombre"}</span><span className="block text-xs text-muted-foreground truncate">{contact.company || contact.email} · {contact.email}</span></span></label>)}
               </div>
             </div>}
           </div>
           <Field label="Cuerpo HTML"><Textarea required value={campaignForm.htmlBody} onChange={e => setCampaignForm({ ...campaignForm, htmlBody: e.target.value })} className="rounded-none min-h-48 font-mono text-xs" placeholder="Pega o escribe aquí el HTML del correo." /></Field>
           <Field label="Texto plano de respaldo"><Textarea value={campaignForm.textBody} onChange={e => setCampaignForm({ ...campaignForm, textBody: e.target.value })} className="rounded-none" /></Field>
           <Button type="submit" disabled={(recipientMode === "subscribed" ? subscribedCount : selectedContactIds.length) === 0} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Save className="w-4 h-4" /> Guardar borrador con destinatarios</Button>
         </form>
          <div className="space-y-3">{data.campaigns.length === 0 ? <div className="border border-dashed border-border p-8 text-center text-muted-foreground">Todavía no hay campañas.</div> : data.campaigns.map(campaign => { const recipientCount = recipientCountForCampaign(campaign); const blockReason = getCampaignBlockReason(campaign); return <div key={campaign.id} className="bg-card border border-border p-5 flex flex-col md:flex-row md:items-center gap-4"><div className="flex-1"><p className="font-bold">{campaign.name}</p><p className="text-sm text-muted-foreground">{campaign.subject}</p>{blockReason && <p className="mt-2 text-xs text-amber-700">{blockReason}</p>}</div><span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{CAMPAIGN_STATUS_LABELS[campaign.status] ?? campaign.status} · {campaign.deliveredCount}/{recipientCount} destinatarios</span><Button disabled={Boolean(blockReason)} onClick={() => void sendCampaign(campaign)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Send className="w-4 h-4" /> Enviar</Button></div>; })}</div>
      </section>}
    </div>
  );
}