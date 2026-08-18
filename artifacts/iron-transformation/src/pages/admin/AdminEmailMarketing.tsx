import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, CheckCircle2, Edit3, Mail, Plus, Save, Send, ShieldCheck,
  Trash2, Users, XCircle,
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
  consentStatus: "subscribed" | "unknown" | "unsubscribed"; consentSource: string | null;
  createdAt: string;
};
type Template = { id: number; name: string; subject: string; preheader: string | null; htmlBody: string; textBody: string | null; category: string; isSystem: boolean };
type Campaign = { id: number; name: string; subject: string; htmlBody: string; textBody: string | null; status: string; audience: string; totalRecipients: number; deliveredCount: number; failedCount: number; createdAt: string };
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
    fromAddress: string | null;
    host: string | null;
  };
};

const emptyContact = { email: "", name: "", company: "", phone: "", city: "", state: "FL", source: "admin", sourceUrl: "", consentStatus: "unknown", consentSource: "", notes: "" };
const emptyCampaign = { name: "", subject: "", htmlBody: "", textBody: "" };

async function requestJSON(path: string, options?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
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
  const [campaignForm, setCampaignForm] = useState(emptyCampaign);
  const [smtp, setSmtp] = useState({
    provider: "resend", host: "smtpout.secureserver.net", port: "465",
    secure: true, user: "", password: "", fromName: "Iron Transformation",
    fromAddress: RESEND_SENDER, replyTo: "", domain: RESEND_DOMAIN,
    businessAddress: "", siteUrl: "",
  });
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [bulkSubscribing, setBulkSubscribing] = useState(false);
  const [recipientMode, setRecipientMode] = useState<"subscribed" | "selected">("subscribed");
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<number | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);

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
        businessAddress: byKey.email_business_address || current.businessAddress,
        siteUrl: byKey.email_site_url || current.siteUrl,
      }));
    }
    catch (error) { toast({ title: "Could not load email marketing", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const subscribedCount = useMemo(() => data?.contacts.filter((contact) => contact.consentStatus === "subscribed").length ?? 0, [data]);
  const eligibleCount = subscribedCount;
  const subscribedContacts = useMemo(
    () => (data?.contacts ?? []).filter((contact) => contact.consentStatus === "subscribed"),
    [data],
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
      toast({ title: `${smtp.provider === "resend" ? "Resend" : "SMTP"} settings saved`, description: "Send a test email to verify the connection." });
      await load();
    } catch (error) { toast({ title: "Could not save email settings", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" }); }
    finally { setSmtpSaving(false); }
  };

  const senderDomain = smtp.fromAddress.split("@")[1]?.trim().toLowerCase() || "";
  const resendSenderIssue = smtp.provider === "resend"
    ? PUBLIC_EMAIL_DOMAINS.has(senderDomain)
      ? `Resend will reject ${senderDomain}. Use an address on ${RESEND_DOMAIN}.`
      : smtp.domain.trim() && senderDomain && smtp.domain.trim().toLowerCase() !== senderDomain
        ? `The sender domain must match the authenticated domain (${smtp.domain.trim().toLowerCase()}).`
        : null
    : null;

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
      toast({ title: "Test email sent", description: `${smtp.provider === "resend" ? "Resend" : "SMTP"} is verified. Campaigns still only target subscribed contacts.` });
      await load();
    } catch (error) { toast({ title: "Email provider test failed", description: error instanceof Error ? error.message : "Check your settings.", variant: "destructive" }); }
    finally { setTesting(false); }
  };

  const addContact = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await requestJSON("/api/email-marketing/contacts", { method: "POST", body: JSON.stringify(contactForm) });
      setContactForm(emptyContact); setContactOpen(false);
      toast({ title: "Contact added", description: "The contact is blocked from campaigns until subscribed." });
      await load();
    } catch (error) { toast({ title: "Could not add contact", description: error instanceof Error ? error.message : "Check the email.", variant: "destructive" }); }
  };

  const updateConsent = async (contact: Contact, consentStatus: Contact["consentStatus"]) => {
    try {
      await requestJSON(`/api/email-marketing/contacts/${contact.id}`, { method: "PATCH", body: JSON.stringify({ consentStatus }) });
      await load();
    } catch (error) { toast({ title: "Could not update contact", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" }); }
  };

  const subscribeAllContacts = async () => {
    if (!confirm(`Mark all ${data?.contacts.length ?? 0} active contacts as subscribed and eligible for marketing email?`)) return;
    setBulkSubscribing(true);
    try {
      const result = await requestJSON("/api/email-marketing/contacts/bulk-subscribe", { method: "POST" });
      toast({ title: "Contacts subscribed", description: `${result.subscribed} contact(s) are now eligible for campaigns.` });
      await load();
    } catch (error) {
      toast({ title: "Could not subscribe contacts", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
    } finally {
      setBulkSubscribing(false);
    }
  };

  const deleteContact = async (contact: Contact) => {
    if (!confirm(`Delete ${contact.email}? This cannot be undone.`)) return;
    try { await requestJSON(`/api/email-marketing/contacts/${contact.id}`, { method: "DELETE" }); await load(); }
    catch (error) { toast({ title: "Could not delete contact", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" }); }
  };

  const saveTemplate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingTemplate) return;
    try {
      await requestJSON(`/api/email-marketing/templates/${editingTemplate.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editingTemplate.name, subject: editingTemplate.subject, preheader: editingTemplate.preheader, htmlBody: editingTemplate.htmlBody, textBody: editingTemplate.textBody, category: editingTemplate.category }),
      });
      toast({ title: "Template saved" }); setEditingTemplate(null); await load();
    } catch (error) { toast({ title: "Could not save template", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" }); }
  };

  const createCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    const contactIds = recipientMode === "selected"
      ? selectedContactIds
      : subscribedContacts.map((contact) => contact.id);
    if (!contactIds.length) {
      toast({ title: "No recipients selected", description: "Subscribe contacts first or choose at least one subscribed contact.", variant: "destructive" });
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
      toast({ title: "Campaign saved", description: `${contactIds.length} recipient(s) saved with this campaign.` });
      await load();
    } catch (error) { toast({ title: "Could not save campaign", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" }); }
  };

  const sendCampaign = async (campaign: Campaign) => {
    const recipientCount = campaign.totalRecipients || eligibleCount;
    if (!confirm(`Send "${campaign.name}" to ${recipientCount} recipient(s)?`)) return;
    try {
      const result = await requestJSON(`/api/email-marketing/campaigns/${campaign.id}/send`, { method: "POST" });
      toast({ title: "Campaign processed", description: `${result.sent} sent, ${result.failed} failed.` }); await load();
    } catch (error) { toast({ title: "Campaign blocked", description: error instanceof Error ? error.message : "Verify the email provider and consent first.", variant: "destructive" }); }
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
    toast({ title: "Template loaded", description: "You can customize it before saving the campaign." });
  };

  const recipientCountForCampaign = (campaign: Campaign) =>
    campaign.totalRecipients || (campaign.status === "draft" ? eligibleCount : 0);

  const getCampaignBlockReason = (campaign: Campaign) => {
    if (!data) return "Loading campaign readiness.";
    if (campaign.status === "sending") return "Sending in progress.";
    if (!data.email.ready) return data.email.missing[0] || "Complete email sender setup.";
    if (recipientCountForCampaign(campaign) === 0) return "No subscribed recipients are saved for this campaign.";
    return null;
  };

  if (loading || !data) return <div className="py-16 text-center text-muted-foreground">Loading email marketing…</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-primary font-bold">Marketing studio</p>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Email Marketing</h1>
          <p className="text-muted-foreground max-w-2xl">Manage contacts, write campaigns, and keep consent controls in one place.</p>
        </div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-bold">
          {data.email.confirmed ? <><CheckCircle2 className="w-4 h-4 text-green-600" /> {data.email.provider === "resend" ? "Resend verified" : "SMTP verified"}</> : <><XCircle className="w-4 h-4 text-amber-600" /> Sending locked</>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-card border border-border p-5"><Users className="w-5 h-5 text-primary mb-4" /><p className="text-3xl font-bold">{data.contacts.length}</p><p className="text-xs uppercase tracking-widest text-muted-foreground">All contacts</p></div>
        <div className="bg-card border border-border p-5"><ShieldCheck className="w-5 h-5 text-green-600 mb-4" /><p className="text-3xl font-bold">{subscribedCount}</p><p className="text-xs uppercase tracking-widest text-muted-foreground">Subscribed</p></div>
         <div className={`border p-5 ${data.email.ready ? "bg-green-500/5 border-green-500/30" : "bg-amber-500/5 border-amber-500/30"}`}><Mail className={`w-5 h-5 mb-4 ${data.email.ready ? "text-green-600" : "text-amber-600"}`} /><p className="font-bold">{data.email.ready ? data.email.fromAddress : "Sending locked"}</p><p className="text-xs uppercase tracking-widest text-muted-foreground mt-1">Sender status</p>{!data.email.ready && <ul className="mt-3 space-y-1 text-xs text-muted-foreground">{data.email.missing.map(item => <li key={item}>• {item}</li>)}</ul>}</div>
      </div>

      <section className="border border-primary/30 bg-primary/5 p-5 flex gap-3">
        <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm"><p className="font-bold">Consent-first sending</p><p className="text-muted-foreground mt-1">Imported business contacts are marked “Unknown” and cannot receive campaigns. The server only sends to contacts explicitly marked “Subscribed”. Every commercial email must include a clear identity, business address, and unsubscribe path before activation.</p></div>
      </section>

      <section className="bg-card border border-border p-6 space-y-5">
         <div className="flex items-center justify-between gap-4"><div><h2 className="font-bold uppercase tracking-widest text-sm">Email provider setup</h2><p className="text-sm text-muted-foreground mt-1">{smtp.provider === "resend" ? "Resend is connected through Replit. Verify your sending domain in Resend and use that address as the sender." : "GoDaddy Professional Email commonly uses smtpout.secureserver.net. Confirm the exact host in your GoDaddy plan."}</p></div><span className={`text-xs uppercase tracking-widest font-bold ${data.email.confirmed ? "text-green-600" : "text-amber-600"}`}>{data.email.confirmed ? "Verified" : "Not verified"}</span></div>
        <form onSubmit={saveSmtp} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Field label="Provider"><select value={smtp.provider} onChange={e => setSmtp({ ...smtp, provider: e.target.value as "resend" | "smtp" })} className="h-9 w-full border border-input bg-background px-3 text-sm"><option value="resend">Resend API</option><option value="smtp">GoDaddy SMTP</option></select></Field>
           {smtp.provider === "resend" ? <div className="rounded-none border border-green-500/30 bg-green-500/5 p-3 text-xs text-muted-foreground"><strong className="text-green-700">Resend connected.</strong><br />The Replit connection supplies the API credential securely. Enter a sender address verified in Resend below.</div> : <><Field label="SMTP host"><Input value={smtp.host} onChange={e => setSmtp({ ...smtp, host: e.target.value })} className="rounded-none" /></Field>
          <Field label="Port"><Input value={smtp.port} onChange={e => setSmtp({ ...smtp, port: e.target.value })} className="rounded-none" inputMode="numeric" /></Field>
          <Field label="SMTP username"><Input type="email" value={smtp.user} onChange={e => setSmtp({ ...smtp, user: e.target.value })} className="rounded-none" placeholder="hello@yourdomain.com" /></Field>
          <Field label="SMTP password"><Input type="password" value={smtp.password} onChange={e => setSmtp({ ...smtp, password: e.target.value })} className="rounded-none" placeholder="Leave blank to keep saved password" /></Field></>}
          <Field label="From name"><Input value={smtp.fromName} onChange={e => setSmtp({ ...smtp, fromName: e.target.value })} className="rounded-none" /></Field>
          <Field label="From address"><Input type="email" value={smtp.fromAddress} onChange={e => setSmtp({ ...smtp, fromAddress: e.target.value })} className="rounded-none" placeholder={`hello@${RESEND_DOMAIN}`} /></Field>
          <Field label="Reply-to"><Input type="email" value={smtp.replyTo} onChange={e => setSmtp({ ...smtp, replyTo: e.target.value })} className="rounded-none" placeholder="Optional" /></Field>
          <Field label="Authenticated domain"><Input value={smtp.domain} onChange={e => setSmtp({ ...smtp, domain: e.target.value })} className="rounded-none" placeholder={RESEND_DOMAIN} /></Field>
          <Field label="Business mailing address"><Input value={smtp.businessAddress} onChange={e => setSmtp({ ...smtp, businessAddress: e.target.value })} className="rounded-none" placeholder="123 Main St, Tampa, FL 33602" /></Field>
          <Field label="Public site URL"><Input type="url" value={smtp.siteUrl} onChange={e => setSmtp({ ...smtp, siteUrl: e.target.value })} className="rounded-none" placeholder="https://irontransformation.com" /></Field>
          <div className="flex items-end gap-2 md:col-span-2 lg:col-span-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={smtp.secure} onChange={e => setSmtp({ ...smtp, secure: e.target.checked })} /> Use secure TLS/SSL</label></div>
            <div className="flex items-end"><Button type="submit" disabled={smtpSaving || Boolean(resendSenderIssue)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2 w-full"><Save className="w-4 h-4" />{smtpSaving ? "Saving…" : "Save settings"}</Button></div>
        </form>
         {resendSenderIssue && <div className="border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><span>{resendSenderIssue}</span><Button type="button" variant="outline" onClick={() => setSmtp({ ...smtp, fromAddress: RESEND_SENDER, domain: RESEND_DOMAIN })} className="rounded-none uppercase tracking-widest text-xs font-bold shrink-0">Use {RESEND_DOMAIN}</Button></div>}
        <div className="border-t border-border pt-5 flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <Field label="Test recipient"><Input type="email" value={testTo} onChange={e => setTestTo(e.target.value)} className="rounded-none sm:w-80" placeholder="your-inbox@example.com" /></Field>
           <Button type="button" variant="outline" disabled={testing || !testTo} onClick={() => void sendTest()} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Send className="w-4 h-4" />{testing ? "Sending…" : `Test ${smtp.provider === "resend" ? "Resend" : "SMTP"}`}</Button>
        </div>
      </section>

      <div className="flex border-b border-border gap-6">
        {(["contacts", "templates", "campaigns"] as const).map(tab => <button key={tab} onClick={() => setActiveTab(tab)} className={`pb-3 text-xs uppercase tracking-widest font-bold border-b-2 ${activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>{tab}</button>)}
      </div>

      {activeTab === "contacts" && <section className="space-y-4">
         <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><h2 className="font-bold">Contact list</h2><p className="text-sm text-muted-foreground">Source and consent are recorded for every contact.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void subscribeAllContacts()} disabled={bulkSubscribing || data.contacts.length === 0} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><ShieldCheck className="w-4 h-4" />{bulkSubscribing ? "Updating…" : "Subscribe all contacts"}</Button><Button onClick={() => setContactOpen(!contactOpen)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Plus className="w-4 h-4" /> Add contact</Button></div></div>
        {contactOpen && <form onSubmit={addContact} className="bg-card border border-border p-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Field label="Email *"><Input required type="email" value={contactForm.email} onChange={e => setContactForm({ ...contactForm, email: e.target.value })} className="rounded-none" /></Field>
          <Field label="Contact name"><Input value={contactForm.name} onChange={e => setContactForm({ ...contactForm, name: e.target.value })} className="rounded-none" /></Field>
          <Field label="Company"><Input value={contactForm.company} onChange={e => setContactForm({ ...contactForm, company: e.target.value })} className="rounded-none" /></Field>
           <Field label="Business phone"><Input value={contactForm.phone} onChange={e => setContactForm({ ...contactForm, phone: e.target.value })} className="rounded-none" /></Field>
          <Field label="City"><Input value={contactForm.city} onChange={e => setContactForm({ ...contactForm, city: e.target.value })} className="rounded-none" /></Field>
          <Field label="Source"><Input value={contactForm.source} onChange={e => setContactForm({ ...contactForm, source: e.target.value })} className="rounded-none" /></Field>
          <Field label="Source URL"><Input type="url" value={contactForm.sourceUrl} onChange={e => setContactForm({ ...contactForm, sourceUrl: e.target.value })} className="rounded-none" /></Field>
          <Field label="Consent status"><select value={contactForm.consentStatus} onChange={e => setContactForm({ ...contactForm, consentStatus: e.target.value })} className="h-9 w-full border border-input bg-background px-3 text-sm"><option value="unknown">Unknown — blocked</option><option value="subscribed">Subscribed</option><option value="unsubscribed">Unsubscribed</option></select></Field>
          <div className="flex items-end gap-2"><Button type="submit" className="rounded-none uppercase tracking-widest text-xs font-bold">Save contact</Button><Button type="button" variant="outline" onClick={() => setContactOpen(false)} className="rounded-none">Cancel</Button></div>
        </form>}
         <div className="bg-card border border-border overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border"><tr><th className="px-5 py-4">Contact</th><th className="px-5 py-4">Company</th><th className="px-5 py-4">Source</th><th className="px-5 py-4">Consent</th><th className="px-5 py-4 text-right">Actions</th></tr></thead><tbody className="divide-y divide-border">{data.contacts.map(contact => <tr key={contact.id}><td className="px-5 py-4"><p className="font-bold">{contact.name || "Unnamed"}</p><p className="text-xs text-muted-foreground">{contact.email}</p>{contact.phone && <p className="text-xs text-muted-foreground">{contact.phone}</p>}<p className="text-[10px] text-muted-foreground mt-1">{new Date(contact.createdAt).toLocaleDateString()}</p></td><td className="px-5 py-4">{contact.company || "—"}<p className="text-xs text-muted-foreground">{contact.city || ""}{contact.city ? `, ${contact.state}` : ""}</p></td><td className="px-5 py-4 text-xs text-muted-foreground max-w-56 truncate" title={contact.sourceUrl || undefined}>{contact.sourceUrl ? <a href={contact.sourceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{contact.source}</a> : contact.source}</td><td className="px-5 py-4"><select value={contact.consentStatus} onChange={e => void updateConsent(contact, e.target.value as Contact["consentStatus"])} className={`border-0 px-2 py-1 text-[10px] uppercase tracking-widest font-bold ${contact.consentStatus === "subscribed" ? "bg-green-500/10 text-green-700" : contact.consentStatus === "unsubscribed" ? "bg-red-500/10 text-red-700" : "bg-amber-500/10 text-amber-700"}`}><option value="unknown">unknown</option><option value="subscribed">subscribed</option><option value="unsubscribed">unsubscribed</option></select></td><td className="px-5 py-4 text-right"><button onClick={() => void deleteContact(contact)} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button></td></tr>)}</tbody></table></div>
      </section>}

      {activeTab === "templates" && <section className="space-y-4">
         <div><h2 className="font-bold">Professional templates</h2><p className="text-sm text-muted-foreground">Four starting templates are created automatically. Use <code>{"{{site_url}}"}</code> for the configured site URL.</p></div>
         <div className="grid gap-4 lg:grid-cols-4">{data.templates.map(template => <div key={template.id} className="bg-card border border-border p-5 flex flex-col"><span className="text-[10px] uppercase tracking-widest text-primary font-bold">{template.category}</span><h3 className="font-bold mt-3">{template.name}</h3><p className="text-sm text-muted-foreground mt-2 flex-1">{template.subject}</p><div className="flex flex-wrap gap-2 mt-5"><Button variant="outline" onClick={() => setSelectedTemplate(selectedTemplate === template.id ? null : template.id)} className="rounded-none text-xs uppercase tracking-widest">Preview</Button><Button variant="outline" onClick={() => useTemplate(template)} className="rounded-none text-xs uppercase tracking-widest">Use template</Button><Button onClick={() => setEditingTemplate({ ...template })} className="rounded-none text-xs uppercase tracking-widest gap-1"><Edit3 className="w-3.5 h-3.5" /> Edit</Button></div>{selectedTemplate === template.id && <div className="mt-4 border-t border-border pt-4"><p className="text-xs font-bold">{template.subject}</p><div className="mt-3 max-h-48 overflow-auto text-xs" dangerouslySetInnerHTML={{ __html: template.htmlBody }} /></div>}</div>)}</div>
        {editingTemplate && <form onSubmit={saveTemplate} className="bg-card border border-border p-5 space-y-4"><div className="flex justify-between"><h3 className="font-bold">Edit template</h3><button type="button" onClick={() => setEditingTemplate(null)}><XCircle className="w-5 h-5" /></button></div><Field label="Name"><Input value={editingTemplate.name} onChange={e => setEditingTemplate({ ...editingTemplate, name: e.target.value })} className="rounded-none" /></Field><Field label="Subject"><Input value={editingTemplate.subject} onChange={e => setEditingTemplate({ ...editingTemplate, subject: e.target.value })} className="rounded-none" /></Field><Field label="HTML body"><Textarea value={editingTemplate.htmlBody} onChange={e => setEditingTemplate({ ...editingTemplate, htmlBody: e.target.value })} className="rounded-none min-h-64 font-mono text-xs" /></Field><Field label="Plain text fallback"><Textarea value={editingTemplate.textBody || ""} onChange={e => setEditingTemplate({ ...editingTemplate, textBody: e.target.value })} className="rounded-none" /></Field><Button type="submit" className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Save className="w-4 h-4" /> Save template</Button></form>}
      </section>}

      {activeTab === "campaigns" && <section className="space-y-5">
        <div><h2 className="font-bold">Campaign composer</h2><p className="text-sm text-muted-foreground">Campaigns are saved as drafts. Sending is limited to subscribed contacts on the server.</p></div>
         <form onSubmit={createCampaign} className="bg-card border border-border p-5 space-y-4">
           <div className="grid gap-4 md:grid-cols-2"><Field label="Campaign name"><Input required value={campaignForm.name} onChange={e => setCampaignForm({ ...campaignForm, name: e.target.value })} className="rounded-none" /></Field><Field label="Subject"><Input required value={campaignForm.subject} onChange={e => setCampaignForm({ ...campaignForm, subject: e.target.value })} className="rounded-none" /></Field></div>
           <div className="border border-border bg-background p-4 space-y-4">
             <div><p className="text-xs uppercase tracking-widest font-bold">Recipients</p><p className="text-sm text-muted-foreground mt-1">Choose exactly who should receive this campaign. Contacts must be subscribed.</p></div>
             {subscribedCount === 0 && data.contacts.length > 0 && <div className="border border-amber-500/30 bg-amber-500/5 p-4"><p className="text-sm font-bold">There are no subscribed contacts yet.</p><p className="mt-1 text-xs text-muted-foreground">You previously confirmed that these business contacts may receive marketing email. Confirm that choice before activating them.</p><Button type="button" variant="outline" onClick={() => void subscribeAllContacts()} disabled={bulkSubscribing} className="mt-3 rounded-none uppercase tracking-widest text-xs font-bold gap-2"><ShieldCheck className="w-4 h-4" />{bulkSubscribing ? "Updating…" : `Subscribe all ${data.contacts.length} contacts`}</Button></div>}
             <div className="grid gap-2 sm:grid-cols-2">
               <label className={`flex cursor-pointer items-start gap-3 border p-3 ${recipientMode === "subscribed" ? "border-primary bg-primary/5" : "border-border"}`}>
                 <input type="radio" name="recipient-mode" checked={recipientMode === "subscribed"} onChange={() => setRecipientMode("subscribed")} className="mt-1" />
                 <span><span className="block text-sm font-bold">All subscribed contacts</span><span className="block text-xs text-muted-foreground mt-1">{subscribedCount} recipient(s)</span></span>
               </label>
               <label className={`flex cursor-pointer items-start gap-3 border p-3 ${recipientMode === "selected" ? "border-primary bg-primary/5" : "border-border"}`}>
                 <input type="radio" name="recipient-mode" checked={recipientMode === "selected"} onChange={() => setRecipientMode("selected")} className="mt-1" />
                 <span><span className="block text-sm font-bold">Choose specific contacts</span><span className="block text-xs text-muted-foreground mt-1">{selectedContactIds.length} selected</span></span>
               </label>
             </div>
             {recipientMode === "selected" && <div className="space-y-3">
               <Input value={recipientSearch} onChange={e => setRecipientSearch(e.target.value)} placeholder="Search by name, company, email, or city" className="rounded-none" />
               <div className="max-h-64 overflow-y-auto border border-border divide-y divide-border">
                 {visibleRecipientContacts.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No subscribed contacts match this search.</p> : visibleRecipientContacts.map(contact => <label key={contact.id} className="flex cursor-pointer items-center gap-3 p-3 hover:bg-primary/5"><input type="checkbox" checked={selectedContactIds.includes(contact.id)} onChange={() => setSelectedContactIds(current => current.includes(contact.id) ? current.filter(id => id !== contact.id) : [...current, contact.id])} /><span className="min-w-0"><span className="block text-sm font-bold truncate">{contact.name || "Unnamed contact"}</span><span className="block text-xs text-muted-foreground truncate">{contact.company || contact.email} · {contact.email}</span></span></label>)}
               </div>
             </div>}
           </div>
           <Field label="HTML body"><Textarea required value={campaignForm.htmlBody} onChange={e => setCampaignForm({ ...campaignForm, htmlBody: e.target.value })} className="rounded-none min-h-48 font-mono text-xs" placeholder="Paste or write the email HTML here." /></Field>
           <Field label="Plain text fallback"><Textarea value={campaignForm.textBody} onChange={e => setCampaignForm({ ...campaignForm, textBody: e.target.value })} className="rounded-none" /></Field>
           <Button type="submit" disabled={(recipientMode === "subscribed" ? subscribedCount : selectedContactIds.length) === 0} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Save className="w-4 h-4" /> Save draft with recipients</Button>
         </form>
          <div className="space-y-3">{data.campaigns.length === 0 ? <div className="border border-dashed border-border p-8 text-center text-muted-foreground">No campaigns yet.</div> : data.campaigns.map(campaign => { const recipientCount = recipientCountForCampaign(campaign); const blockReason = getCampaignBlockReason(campaign); return <div key={campaign.id} className="bg-card border border-border p-5 flex flex-col md:flex-row md:items-center gap-4"><div className="flex-1"><p className="font-bold">{campaign.name}</p><p className="text-sm text-muted-foreground">{campaign.subject}</p>{blockReason && <p className="mt-2 text-xs text-amber-700">{blockReason}</p>}</div><span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{campaign.status} · {campaign.deliveredCount}/{recipientCount} recipients</span><Button disabled={Boolean(blockReason)} onClick={() => void sendCampaign(campaign)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Send className="w-4 h-4" /> Send</Button></div>; })}</div>
      </section>}
    </div>
  );
}