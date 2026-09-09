import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Eye, EyeOff, Mail, Map, MessageCircle, Save, ShieldCheck, Sparkles, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type Setting = { key: string; label: string; category: string; isSecret: boolean; value: string | null; isSet: boolean };
type Status = {
  activeAiProvider: string;
  providers: Record<string, { configured: boolean }>;
  social: Record<string, { configured: boolean }>;
  stripe: { configured: boolean; enabled: boolean };
  communicationsProvider: "google_voice_manual";
  textbee?: { configured: boolean; enabled: boolean; deviceId: string | null; devices: unknown[]; error?: string };
  googleVoice: { messagesUrl: string; callsUrl: string };
};

async function api(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, { credentials: "include", ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo completar la solicitud.");
  return data;
}

export default function AdminConnections() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState("Mensaje de prueba de Iron Transformation.");

  const load = async () => {
    const [nextSettings, nextStatus] = await Promise.all([
      api("/api/connections/settings"),
      api("/api/connections/status"),
    ]);
    setSettings(nextSettings);
    setStatus(nextStatus);
  };
  useEffect(() => { void load(); }, []);

  const byKey = useMemo(() => Object.fromEntries(settings.map((item) => [item.key, item])), [settings]);
  const valueFor = (key: string) => edits[key] ?? byKey[key]?.value ?? "";
  const setValue = (key: string, value: string) => setEdits((current) => ({ ...current, [key]: value }));
  const save = async (keys: string[]) => {
    setSaving(true);
    setMessage("");
    try {
      await api("/api/connections/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(keys.map((key) => [key, edits[key] ?? byKey[key]?.value ?? ""]))),
      });
      await load();
      setEdits({});
      setMessage("Configuración guardada.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  const field = (key: string, placeholder?: string) => {
    const setting = byKey[key];
    const secret = setting?.isSecret;
    return (
      <div key={key} className="space-y-2">
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{setting?.label ?? key}</label>
        <div className="relative">
          <Input
            type={secret && !showSecrets[key] ? "password" : "text"}
            value={valueFor(key)}
            placeholder={placeholder}
            onChange={(event) => setValue(key, event.target.value)}
            className="h-11 rounded-none bg-background pr-10"
          />
          {secret && <button type="button" onClick={() => setShowSecrets((current) => ({ ...current, [key]: !current[key] }))} className="absolute right-3 top-3 text-muted-foreground">{showSecrets[key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Infraestructura</p>
        <h1 className="mt-2 text-4xl font-display font-bold tracking-tight">Conexiones</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Administra las integraciones activas. Las llamadas y los mensajes permanecen manuales en Google Voice; no hay automatización ni tracking telefónico.</p>
      </header>
      {message && <p className="border border-primary/30 bg-primary/5 px-4 py-3 text-sm">{message}</p>}

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { title: "IA", icon: Sparkles, ok: Boolean(status?.providers?.[status.activeAiProvider]?.configured), detail: status?.activeAiProvider ?? "—" },
          { title: "Stripe", icon: CreditCard, ok: Boolean(status?.stripe.configured), detail: status?.stripe.enabled ? "Checkout activo" : "Conectado, checkout apagado" },
          { title: "Email", icon: Mail, ok: Boolean(byKey.email_from_address?.isSet), detail: byKey.email_from_address?.value || "No configurado" },
        ].map(({ title, icon: Icon, ok, detail }) => <div key={title} className="border border-border bg-card p-5"><Icon className="mb-3 h-5 w-5 text-primary" /><div className="flex items-center gap-2 font-semibold">{title}{ok && <CheckCircle2 className="h-4 w-4 text-green-600" />}</div><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>)}
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><Sparkles className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Proveedores de IA</h2><p className="text-xs text-muted-foreground">La clave del entorno se usa como respaldo; estas claves pueden sobrescribirse desde administración.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Proveedor activo<select value={valueFor("ai_provider_active")} onChange={(event) => setValue("ai_provider_active", event.target.value)} className="mt-2 h-11 w-full rounded-none border border-border bg-background px-3 text-sm font-normal text-foreground"><option value="groq">Groq</option><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option><option value="gemini">Gemini</option></select></label>
          {field("groq_model", "llama-3.3-70b-versatile")}
          {field("groq_api_key")}
          {field("openai_model", "gpt-4o-mini")}
          {field("openai_api_key")}
          {field("anthropic_model", "claude-3-5-sonnet")}
          {field("anthropic_api_key")}
          {field("gemini_model", "gemini-2.0-flash")}
          {field("gemini_api_key")}
        </div>
        <Button onClick={() => save(["ai_provider_active", "groq_model", "groq_api_key", "openai_model", "openai_api_key", "anthropic_model", "anthropic_api_key", "gemini_model", "gemini_api_key"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar IA</Button>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><Mail className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Email</h2><p className="text-xs text-muted-foreground">Usa Resend o SMTP para notificaciones y campañas autorizadas.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Proveedor<select value={valueFor("email_provider")} onChange={(event) => setValue("email_provider", event.target.value)} className="mt-2 h-11 w-full rounded-none border border-border bg-background px-3 text-sm font-normal text-foreground"><option value="resend">Resend</option><option value="smtp">SMTP</option></select></label>
          {field("email_resend_api_key")}
          {field("email_from_name", "Iron Transformation")}
          {field("email_from_address", "hello@irontransformation.com")}
          {field("email_reply_to")}
          {field("email_business_address", "Dirección postal comercial")}
          {field("email_site_url", "https://irontransformation.com")}
        </div>
        <Button onClick={() => save(["email_provider", "email_resend_api_key", "email_from_name", "email_from_address", "email_reply_to", "email_business_address", "email_site_url"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar email</Button>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><MessageCircle className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">TextBee</h2><p className="text-xs text-muted-foreground">SMS mediante un teléfono Android con SIM propia. Configura el webhook en TextBee como <code>/api/webhooks/textbee</code> para recibir estados.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Estado<select value={valueFor("textbee_enabled")} onChange={(event) => setValue("textbee_enabled", event.target.value)} className="mt-2 h-11 w-full rounded-none border border-border bg-background px-3 text-sm font-normal text-foreground"><option value="false">Desactivado</option><option value="true">Activo</option></select></label>
          {field("textbee_api_key")}
          {field("textbee_device_id", "ID del dispositivo Android")}
          {field("textbee_webhook_secret")}
        </div>
        <div className="mt-5 grid gap-3 border-t border-border pt-5 md:grid-cols-[1fr_2fr_auto]">
          <Input placeholder="+18135551234" value={testPhone} onChange={(event) => setTestPhone(event.target.value)} />
          <Input placeholder="Mensaje de prueba" value={testMessage} onChange={(event) => setTestMessage(event.target.value)} />
          <Button onClick={async () => { try { await api("/api/textbee/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: testPhone, message: testMessage }) }); setMessage("TextBee aceptó el mensaje de prueba."); } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo enviar el mensaje."); } }} disabled={!testPhone || !testMessage} className="rounded-none uppercase tracking-widest">Probar SMS</Button>
        </div>
        <Button onClick={() => save(["textbee_enabled", "textbee_api_key", "textbee_device_id", "textbee_webhook_secret"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar TextBee</Button>
        {status?.textbee?.devices && Array.isArray(status.textbee.devices) && status.textbee.devices.length > 0 && <p className="mt-4 text-xs text-muted-foreground">Dispositivos detectados: {status.textbee.devices.length}. Usa el ID del dispositivo seleccionado en tu dashboard de TextBee.</p>}
      </section>

      <section className="border border-primary/30 bg-primary/5 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="flex gap-3"><MessageCircle className="mt-1 h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Google Voice manual</h2><p className="mt-2 max-w-xl text-sm text-muted-foreground">Abre Google Voice, copia el teléfono del cliente y gestiona la llamada o el mensaje allí. El panel no marca envíos ni sincroniza estados automáticamente.</p></div></div><ShieldCheck className="hidden h-6 w-6 text-primary sm:block" /></div>
        <div className="mt-5 flex flex-wrap gap-3"><a className="inline-flex items-center gap-2 border border-border bg-background px-4 py-3 text-xs font-bold uppercase tracking-widest hover:border-primary" href={status?.googleVoice.messagesUrl ?? "https://voice.google.com/u/0/messages"} target="_blank" rel="noreferrer">Mensajes <ExternalLink className="h-3.5 w-3.5" /></a><a className="inline-flex items-center gap-2 border border-border bg-background px-4 py-3 text-xs font-bold uppercase tracking-widest hover:border-primary" href={status?.googleVoice.callsUrl ?? "https://voice.google.com/u/0/calls"} target="_blank" rel="noreferrer">Llamadas <ExternalLink className="h-3.5 w-3.5" /></a></div>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><Map className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Mapas</h2><p className="text-xs text-muted-foreground">Controla la visibilidad del mapa de instalaciones completadas.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">{field("maps_enabled")} {field("maps_widget_enabled")}</div>
        <Button onClick={() => save(["maps_enabled", "maps_widget_enabled"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar mapas</Button>
      </section>
    </div>
  );
}