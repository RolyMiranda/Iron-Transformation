import { useEffect, useState } from "react";
import { createMarketingCampaignGroup, updateMarketingCampaignOrganization } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { useToast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import { parseCampaignContactImport } from "@/lib/campaignContactImport";

type Campaign = { id: number; name: string; subject: string; htmlBody: string; textBody: string | null; status: string };
type Contact = { id: number; name: string | null; email: string; company: string | null; city: string | null; consentStatus: string; isActive?: boolean; deliverabilityStatus?: string };
type Member = { contactId: number; name: string | null; email: string; isActive?: boolean; consentStatus?: string; deliverabilityStatus?: string };
type Template = { id: number; name: string; subject: string; htmlBody: string; textBody: string | null };
type Props = { campaigns: Campaign[]; contacts: Contact[]; templates: Template[]; onSaved: () => Promise<void> };
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export default function CampaignOrganization({ campaigns, contacts, templates, onSaved }: Props) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [remove, setRemove] = useState<number[]>([]);
  const [importText, setImportText] = useState("");
  const [consent, setConsent] = useState(false);
  const [templateId, setTemplateId] = useState("none");
  const [message, setMessage] = useState({ name: "", subject: "", htmlBody: "", textBody: "" });
  const campaign = campaigns.find((item) => item.id === activeId);
  const editable = campaign?.status === "draft";
  const messageDirty = Boolean(campaign && (
    message.name !== campaign.name || message.subject !== campaign.subject ||
    message.htmlBody !== campaign.htmlBody || message.textBody !== (campaign.textBody ?? "")
  ));

  useEffect(() => {
    if (!campaign) return;
    setMessage({ name: campaign.name, subject: campaign.subject, htmlBody: campaign.htmlBody, textBody: campaign.textBody ?? "" });
    setSelected([]); setRemove([]); setImportText(""); setConsent(false); setTemplateId("none");
    // Only changing the selected campaign initializes the editor, not background reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id]);

  useEffect(() => {
    if (!activeId) return;
    const controller = new AbortController();
    setLoading(true); setLoadError(""); setMembers([]);
    void fetch(`${BASE}/api/email-marketing/campaigns/${activeId}/recipients`, { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "No se pudieron cargar los contactos.");
        if (!Array.isArray(body.recipients)) throw new Error("La lista de contactos no es válida.");
        if (!controller.signal.aborted) setMembers(body.recipients);
      })
      .catch((error) => { if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Error al cargar."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [activeId, revision]);

  useEffect(() => {
    if (!activeId || busy) return;
    const refresh = () => setRevision((value) => value + 1);
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [activeId, busy]);

  const assignedIds = new Set(members.map((member) => member.contactId));
  const eligible = members.filter((member) => member.isActive !== false && member.consentStatus === "subscribed" && member.deliverabilityStatus !== "bounced").length;
  const visibleContacts = contacts.filter((contact) => !assignedIds.has(contact.id) && [contact.name, contact.email, contact.company, contact.city].some((value) => value?.toLowerCase().includes(search.trim().toLowerCase())));
  const toggle = (id: number, values: number[], setter: (ids: number[]) => void) => setter(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  const reportError = (error: unknown) => toast({ title: "No se guardaron los cambios", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });

  const create = async () => {
    if (!name.trim() || busy || (messageDirty && !confirm("Hay cambios sin guardar. ¿Crear otra campaña?"))) return;
    setBusy(true);
    try {
      const result = await createMarketingCampaignGroup({ name: name.trim() });
      await onSaved(); setActiveId(result.campaignId); setName("");
      toast({ title: "Campaña creada", description: "Ahora puedes importar o asignar sus contactos. No se envió ningún correo." });
    } catch (error) { reportError(error); } finally { setBusy(false); }
  };

  const save = async (changes: Parameters<typeof updateMarketingCampaignOrganization>[1], label: string) => {
    if (!activeId || busy) return;
    setBusy(true);
    try {
      const result = await updateMarketingCampaignOrganization(activeId, changes);
      setSelected([]); setRemove([]);
      if (changes.contacts) { setImportText(""); setConsent(false); }
      await onSaved(); setRevision((value) => value + 1);
      toast({ title: label, description: `${result.assignedCount} contactos asignados a esta campaña. No se enviaron correos.` });
    } catch (error) { reportError(error); } finally { setBusy(false); }
  };

  return <section className="space-y-5 border border-primary/30 bg-card p-4 sm:p-6" data-testid="campaign-organization">
    <div>
      <h2 className="text-lg font-bold">Campañas con sus propios contactos</h2>
      <p className="mt-1 text-sm text-muted-foreground">Crea “Miércoles” o “Bradenton”, reúne los contactos y prepara un solo envío para ese grupo.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="space-y-2"><Label htmlFor="campaign-group-name">Nombre de la nueva campaña</Label><Input id="campaign-group-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} placeholder="Ej.: Campaña Bradenton" disabled={busy} /></div>
      <Button type="button" onClick={() => void create()} disabled={busy || !name.trim()} className="self-end">Crear campaña vacía</Button>
    </div>
    <div className="space-y-2">
      <Label htmlFor="campaign-group-select">Organizar una campaña</Label>
      <Select value={activeId ? String(activeId) : "none"} disabled={busy} onValueChange={(value) => {
        if (messageDirty && !confirm("Hay cambios de contenido sin guardar. ¿Cambiar de campaña?")) return;
        setActiveId(value === "none" ? null : Number(value));
      }}>
        <SelectTrigger id="campaign-group-select" className="w-full"><SelectValue placeholder="Elige una campaña" /></SelectTrigger>
        <SelectContent><SelectItem value="none">Elige una campaña</SelectItem>
        {campaigns.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name} · {item.status === "draft" ? "Borrador" : "Historial de envío"}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    {campaign && <>
      <div className="border border-border bg-background p-4">
        <p className="font-bold">{campaign.name}</p>
        {loading ? <p className="text-sm" role="status">Cargando contactos…</p> : loadError
          ? <div role="alert"><p>{loadError}</p><Button type="button" variant="outline" onClick={() => setRevision((value) => value + 1)}>Reintentar</Button></div>
          : <p className="text-sm text-muted-foreground">{members.length} asignados · {eligible} aptos para campañas · {members.length - eligible} sin autorización o no disponibles para enviar</p>}
        {!editable && <p className="mt-2 text-sm text-muted-foreground">Campaña enviada o en proceso: sus destinatarios e historial no se modifican. Crea un nuevo borrador para otro grupo.</p>}
      </div>
      {editable && <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-3 border border-border p-4">
          <h3 className="font-bold">1. Importar contactos a “{campaign.name}”</h3>
          <p className="text-xs text-muted-foreground">Pega hasta 1.000 contactos o carga un CSV. Columnas: nombre, email, empresa y ciudad. También se admite un email por línea.</p>
          <Input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" disabled={busy} aria-label="Archivo de contactos para esta campaña" onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              if (file.size > 2 * 1024 * 1024) throw new Error("El archivo debe pesar menos de 2 MB.");
              setImportText(await file.text());
            } catch (error) { reportError(error); }
            event.target.value = "";
          }} />
          <Textarea aria-label="Contactos para importar" value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={"nombre,email\nAlex,alex@example.com\nSam,sam@example.com"} rows={7} disabled={busy} />
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={consent} disabled={busy} onCheckedChange={(value) => setConsent(value === true)} className="mt-1" /><span>Confirmo que los contactos NUEVOS autorizaron recibir campañas. Los contactos existentes conservan su consentimiento y sus bajas.</span></label>
          <Button type="button" disabled={busy || !importText.trim()} onClick={() => {
            try { const imported = parseCampaignContactImport(importText); void save({ contacts: imported, newContactsSubscribed: consent }, "Lote importado sin duplicar contactos"); }
            catch (error) { reportError(error); }
          }}>Importar a esta campaña</Button>
        </div>
        <div className="space-y-3 border border-border p-4">
          <h3 className="font-bold">2. Añadir contactos existentes</h3>
          <Input aria-label="Buscar contactos para asignar" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, email, empresa o ciudad" disabled={busy} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy || loading || !!loadError} onClick={() => setSelected((current) => [...new Set([...current, ...visibleContacts.map((contact) => contact.id)])])}>Seleccionar resultados</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setSelected([])}>Limpiar</Button>
          </div>
          <div className="max-h-64 divide-y divide-border overflow-y-auto border border-border">
            {visibleContacts.map((contact) => <label key={contact.id} className="flex items-start gap-2 p-3 text-sm">
              <Checkbox checked={selected.includes(contact.id)} disabled={busy || loading || !!loadError} onCheckedChange={() => toggle(contact.id, selected, setSelected)} className="mt-1" />
              <span className="min-w-0"><span className="block font-semibold">{contact.name || contact.email}</span><span className="block break-all text-xs text-muted-foreground">{contact.email}{contact.city ? ` · ${contact.city}` : ""}{contact.consentStatus !== "subscribed" ? " · sin suscripción activa" : ""}</span></span>
            </label>)}
            {!visibleContacts.length && <p className="p-3 text-sm text-muted-foreground">No hay otros contactos que coincidan.</p>}
          </div>
          <Button type="button" disabled={busy || loading || !!loadError || !selected.length} onClick={() => void save({ addContactIds: selected }, "Contactos asignados")}>Añadir {selected.length} seleccionados</Button>
        </div>
      </div>}
      {!loading && !loadError && <div className="space-y-3">
        <h3 className="font-bold">Contactos de esta campaña ({members.length})</h3>
        <p className="text-xs text-muted-foreground">Retirar un contacto de aquí no lo elimina de tu lista ni de otras campañas.</p>
        <div className="max-h-72 divide-y divide-border overflow-y-auto border border-border">
          {members.map((member) => <label key={member.contactId} className="flex items-center gap-3 p-3 text-sm">
            {editable && <Checkbox disabled={busy} checked={remove.includes(member.contactId)} onCheckedChange={() => toggle(member.contactId, remove, setRemove)} />}
            <span className="min-w-0"><span className="block font-semibold">{member.name || member.email}</span><span className="block break-all text-xs text-muted-foreground">{member.email}</span></span>
          </label>)}
          {!members.length && <p className="p-4 text-sm text-muted-foreground">Todavía no hay contactos. Importa el lote o añade una selección.</p>}
        </div>
        {editable && <Button type="button" variant="outline" disabled={busy || !remove.length} onClick={() => void save({ removeContactIds: remove }, "Asignaciones retiradas")}>Retirar {remove.length} de esta campaña</Button>}
      </div>}
      {editable && <details className="border border-border p-4">
        <summary className="cursor-pointer font-bold">3. Nombre y correo de la campaña</summary>
        <div className="mt-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="organized-campaign-template">Usar una plantilla existente</Label>
            <Select value={templateId} disabled={busy} onValueChange={(value) => {
              setTemplateId(value);
              const template = templates.find((item) => String(item.id) === value);
              if (template) setMessage((current) => ({ ...current, subject: template.subject, htmlBody: template.htmlBody, textBody: template.textBody ?? "" }));
            }}>
              <SelectTrigger id="organized-campaign-template" className="w-full"><SelectValue placeholder="Elegir plantilla" /></SelectTrigger>
              <SelectContent><SelectItem value="none">Sin plantilla</SelectItem>{templates.map((template) => <SelectItem key={template.id} value={String(template.id)}>{template.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label htmlFor="organized-campaign-name">Nombre</Label><Input id="organized-campaign-name" maxLength={160} value={message.name} disabled={busy} onChange={(event) => setMessage({ ...message, name: event.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="organized-campaign-subject">Asunto del correo</Label><Input id="organized-campaign-subject" maxLength={240} value={message.subject} disabled={busy} onChange={(event) => setMessage({ ...message, subject: event.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="organized-campaign-html">Contenido HTML</Label><Textarea id="organized-campaign-html" rows={8} value={message.htmlBody} disabled={busy} onChange={(event) => setMessage({ ...message, htmlBody: event.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="organized-campaign-text">Texto alternativo</Label><Textarea id="organized-campaign-text" value={message.textBody} disabled={busy} onChange={(event) => setMessage({ ...message, textBody: event.target.value })} /></div>
          <Button type="button" disabled={busy || !message.name.trim() || !messageDirty} onClick={() => void save(message, "Contenido de campaña guardado")}>Guardar nombre y correo</Button>
          <p className="text-xs text-muted-foreground">El envío se confirma aparte en la lista de campañas. Solo se envía a contactos activos, suscritos y sin rebotes.</p>
        </div>
      </details>}
    </>}
  </section>;
}
