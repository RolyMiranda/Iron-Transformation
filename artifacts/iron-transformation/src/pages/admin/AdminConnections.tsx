import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Eye, EyeOff, Mail, Map, MessageCircle, PhoneCall, Save, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type Setting = { key: string; label: string; category: string; isSecret: boolean; value: string | null; isSet: boolean };
type TwilioMessage = { id: number; quoteId: number | null; appointmentId: number | null; toPhone: string; channel: string; body: string; status: string; scheduledAt: string | null; sentAt: string | null; failureReason: string | null };
type VapiPhoneNumber = { number: string; provider: string; status: string | null };
type Status = {
  activeAiProvider: string;
  providers: Record<string, { configured: boolean }>;
  social: Record<string, { configured: boolean }>;
  communicationsProvider: "google_voice_manual";
  communicationsApiEnabled: boolean;
  futureCommunicationsProvider: string | null;
  googleVoice: { messagesUrl: string; callsUrl: string };
  voiceAssistant: {
    enabled: boolean;
    inboundEnabled: boolean;
    outboundEnabled: boolean;
    transcriptStorageConfirmed: boolean;
    customerSmsEnabled: boolean;
    vapiApiKeyConfigured: boolean;
    webhookSecretConfigured: boolean;
    assistantConfigured: boolean;
    phoneNumberConfigured: boolean;
    outboundPhoneNumberConfigured: boolean;
    transferNumberConfigured: boolean;
  };
};
async function api(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, { credentials: "include", ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo completar la solicitud.");
  return data;
}

function TwilioMessagingPanel() {
  const [quoteId, setQuoteId] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [channel, setChannel] = useState<"sms" | "mms">("sms");
  const [body, setBody] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [messages, setMessages] = useState<TwilioMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadMessages = async () => {
    try { setMessages(await api("/api/admin/twilio-messages")); }
    catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo cargar el historial."); }
  };
  useEffect(() => { void loadMessages(); }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const result = await api("/api/admin/twilio-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId: Number(quoteId),
          appointmentId: appointmentId ? Number(appointmentId) : undefined,
          channel,
          body,
          mediaUrl: channel === "mms" ? mediaUrl || undefined : undefined,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        }),
      });
      setNotice(result.status === "queued" ? "Recordatorio guardado y programado." : "Mensaje aceptado para envío.");
      setBody("");
      setMediaUrl("");
      setScheduledAt("");
      await loadMessages();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo enviar el mensaje.");
    } finally { setBusy(false); }
  };

  const cancel = async (id: number) => {
    try {
      await api(`/api/admin/twilio-messages/${id}`, { method: "DELETE" });
      setNotice("Recordatorio cancelado.");
      await loadMessages();
    } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo cancelar."); }
  };

  return (
    <section className="space-y-5 border border-border bg-card p-6">
      <div>
        <h2 className="font-bold uppercase tracking-widest">Mensajes Twilio</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Envíos manuales y recordatorios persistentes. Solo se habilitan para una cotización con consentimiento SMS explícito; las bajas STOP se aplican globalmente.</p>
      </div>
      {notice && <p role="status" className="border border-primary/30 bg-primary/5 px-4 py-3 text-sm">{notice}</p>}
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="twilio-quote">ID de cotización con consentimiento</Label>
          <Input id="twilio-quote" type="number" min="1" required value={quoteId} onChange={(event) => setQuoteId(event.target.value)} className="h-11 rounded-none" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="twilio-appointment">ID de cita confirmada (para recordatorios)</Label>
          <Input id="twilio-appointment" type="number" min="1" value={appointmentId} onChange={(event) => setAppointmentId(event.target.value)} className="h-11 rounded-none" />
        </div>
        <label className="space-y-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Canal
          <select value={channel} onChange={(event) => setChannel(event.target.value as typeof channel)} className="mt-2 h-11 w-full rounded-none border border-border bg-background px-3 text-sm font-normal text-foreground">
            <option value="sms">SMS</option><option value="mms">MMS con imagen</option>
          </select>
        </label>
        <div className="space-y-2">
          <Label htmlFor="twilio-schedule">Programar (opcional)</Label>
          <Input id="twilio-schedule" type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className="h-11 rounded-none" />
        </div>
        {channel === "mms" && <div className="space-y-2 md:col-span-2"><Label htmlFor="twilio-media">URL HTTPS pública de la imagen</Label><Input id="twilio-media" type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} required className="h-11 rounded-none" /></div>}
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="twilio-body">Mensaje</Label>
          <textarea id="twilio-body" required maxLength={1400} value={body} onChange={(event) => setBody(event.target.value)} className="min-h-28 w-full border border-border bg-background p-3 text-sm" />
        </div>
        <div className="md:col-span-2"><Button type="submit" disabled={busy} className="rounded-none uppercase tracking-widest">{busy ? "Procesando…" : scheduledAt ? "Programar recordatorio" : "Enviar mensaje"}</Button></div>
      </form>
      <div className="border-t border-border pt-5">
        <div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-bold uppercase tracking-widest">Actividad reciente</h3><Button type="button" variant="outline" onClick={() => void loadMessages()} className="rounded-none">Actualizar</Button></div>
        {messages.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay mensajes.</p> : <div className="space-y-2">
          {messages.map((item) => <article key={item.id} className="flex flex-col gap-2 border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><p className="text-xs font-semibold uppercase">{item.channel} · {item.status} · cotización #{item.quoteId}</p><p className="mt-1 truncate text-sm">{item.body}</p><p className="mt-1 text-xs text-muted-foreground">{item.scheduledAt ? `Programado: ${new Date(item.scheduledAt).toLocaleString()}` : item.sentAt ? `Enviado: ${new Date(item.sentAt).toLocaleString()}` : item.failureReason ?? item.toPhone}</p></div>
            {item.status === "queued" && <Button type="button" variant="outline" onClick={() => void cancel(item.id)} className="rounded-none">Cancelar</Button>}
          </article>)}
        </div>}
      </div>
    </section>
  );
}

export default function AdminConnections() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [vapiPhoneNumber, setVapiPhoneNumber] = useState<VapiPhoneNumber | null>(null);
  const [vapiPhoneNumberError, setVapiPhoneNumberError] = useState("");
  const [connectingTwilioNumber, setConnectingTwilioNumber] = useState(false);
  const [twilioNumberNotice, setTwilioNumberNotice] = useState("");
  const [twilioTargetNumber, setTwilioTargetNumber] = useState("4176743747");

  const load = async () => {
    try {
      const [nextSettings, nextStatus] = await Promise.all([
        api("/api/connections/settings"),
        api("/api/connections/status"),
      ]);
      setSettings(nextSettings);
      setStatus(nextStatus);
      setVapiPhoneNumber(null);
      setVapiPhoneNumberError("");
      if (nextStatus.voiceAssistant.outboundPhoneNumberConfigured) {
        try {
          setVapiPhoneNumber(await api("/api/connections/vapi-phone-number"));
        } catch (error) {
          setVapiPhoneNumberError(error instanceof Error ? error.message : "No se pudo consultar Vapi.");
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo cargar la configuración.");
    }
  };
  useEffect(() => { void load(); }, []);

  const useTwilioNumberForOutbound = async () => {
    setConnectingTwilioNumber(true);
    setTwilioNumberNotice("");
    try {
      const result = await api("/api/connections/vapi-phone-number/use-twilio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: twilioTargetNumber }),
      });
      setTwilioNumberNotice("Las llamadas salientes de Vapi ahora usarán la línea Twilio conectada.");
      setVapiPhoneNumber(result);
      setVapiPhoneNumberError("");
      await load();
    } catch (error) {
      setTwilioNumberNotice(error instanceof Error ? error.message : "No se pudo conectar la línea Twilio.");
    } finally {
      setConnectingTwilioNumber(false);
    }
  };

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
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Administra las integraciones activas. Google Voice sigue siendo manual; Laura por teléfono usa Vapi y permanece desactivada hasta que la configures.</p>
      </header>
      {message && <p className="border border-primary/30 bg-primary/5 px-4 py-3 text-sm">{message}</p>}
      <TwilioMessagingPanel />

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { title: "IA", icon: Sparkles, ok: Boolean(status?.providers?.[status.activeAiProvider]?.configured), detail: status?.activeAiProvider ?? "—" },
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

      <section className="border border-primary/30 bg-primary/5 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="flex gap-3"><MessageCircle className="mt-1 h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Google Voice manual</h2><p className="mt-2 max-w-xl text-sm text-muted-foreground">Para llamadas y mensajes que no formen parte del flujo telefónico de Laura, abre Google Voice y gestiona la comunicación allí. Esos envíos no se automatizan ni se sincronizan.</p><p className="mt-3 text-xs font-semibold uppercase tracking-widest text-primary">La automatización telefónica de Laura se configura por separado</p></div></div><ShieldCheck className="hidden h-6 w-6 text-primary sm:block" /></div>
        <div className="mt-5 flex flex-wrap gap-3"><a className="inline-flex items-center gap-2 border border-border bg-background px-4 py-3 text-xs font-bold uppercase tracking-widest hover:border-primary" href={status?.googleVoice.messagesUrl ?? "https://voice.google.com/u/0/messages"} target="_blank" rel="noreferrer">Mensajes <ExternalLink className="h-3.5 w-3.5" /></a><a className="inline-flex items-center gap-2 border border-border bg-background px-4 py-3 text-xs font-bold uppercase tracking-widest hover:border-primary" href={status?.googleVoice.callsUrl ?? "https://voice.google.com/u/0/calls"} target="_blank" rel="noreferrer">Llamadas <ExternalLink className="h-3.5 w-3.5" /></a></div>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3">
          <PhoneCall className="h-5 w-5 text-primary" />
          <div>
            <h2 className="font-bold uppercase tracking-widest">Laura por teléfono · Vapi</h2>
            <p className="text-xs text-muted-foreground">Las llamadas salientes solo se procesan con consentimiento telefónico guardado, dentro del horario de Laura y cuando la automatización esté activada.</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {[
            ["voice_assistant_enabled", "Activar el asistente telefónico"],
            ["voice_inbound_enabled", "Permitir llamadas entrantes"],
            ["voice_outbound_enabled", "Permitir seguimientos salientes consentidos"],
            ["voice_transcription_storage_confirmed", "Confirmo audio apagado y transcripción habilitada en Vapi"],
          ].map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-4 border border-border bg-background px-4 py-3">
              <Label htmlFor={key} className="text-sm font-medium">{label}</Label>
              <Switch
                id={key}
                checked={valueFor(key) === "true"}
                onCheckedChange={(checked) => setValue(key, String(checked))}
                aria-label={label}
              />
            </div>
          ))}
          {field("voice_vapi_assistant_id", "ID del asistente Iron Transformation Receptionist")}
          {field("voice_vapi_phone_number_id", "ID del número configurado en Vapi")}
          {field("voice_transfer_number", "+1… · número del taller para transferencias")}
        </div>

        <div className="mt-4 border border-border bg-background p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Número telefónico conectado en Vapi</p>
          {vapiPhoneNumber
            ? <p className="mt-2 font-mono text-sm font-semibold">{vapiPhoneNumber.number}<span className="ml-2 font-sans text-xs font-normal text-muted-foreground">{vapiPhoneNumber.provider}{vapiPhoneNumber.status ? ` · ${vapiPhoneNumber.status}` : ""}</span></p>
            : <p className="mt-2 text-sm text-muted-foreground">{vapiPhoneNumberError || (status?.voiceAssistant.phoneNumberConfigured ? "Consultando Vapi…" : "Configura el Phone Number ID y la clave privada de Vapi.")}</p>}
          {twilioNumberNotice && <p role="status" className="mt-3 text-sm text-muted-foreground">{twilioNumberNotice}</p>}
          {status?.voiceAssistant.vapiApiKeyConfigured && (
            <div className="mt-4">
              <Label htmlFor="vapi-twilio-number">Número Twilio ya registrado en Vapi</Label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <Input id="vapi-twilio-number" type="tel" value={twilioTargetNumber} onChange={(event) => setTwilioTargetNumber(event.target.value)} className="h-11 rounded-none sm:max-w-xs" />
                <Button type="button" variant="outline" disabled={connectingTwilioNumber} onClick={() => void useTwilioNumberForOutbound()} className="rounded-none uppercase tracking-widest">
                  {connectingTwilioNumber ? "Conectando…" : "Usar para llamadas salientes"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Busca exactamente ese número como línea Twilio de Vapi y actualiza solo el ID de llamadas salientes. Las llamadas entrantes y SMS no cambian; el límite diario de Vapi sigue igual.</p>
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-2 border border-border bg-background p-4 text-sm sm:grid-cols-2">
          {[
            ["Clave privada Vapi en Secrets", status?.voiceAssistant.vapiApiKeyConfigured],
            ["Secreto del webhook en Secrets", status?.voiceAssistant.webhookSecretConfigured],
            ["Transcripción de texto configurada", status?.voiceAssistant.transcriptStorageConfirmed],
            ["Assistant ID configurado", status?.voiceAssistant.assistantConfigured],
            ["Phone Number ID configurado", status?.voiceAssistant.phoneNumberConfigured],
            ["Phone Number ID saliente configurado", status?.voiceAssistant.outboundPhoneNumberConfigured],
            ["Número humano de transferencia", status?.voiceAssistant.transferNumberConfigured],
          ].map(([label, configured]) => (
            <p key={String(label)} className="flex items-center gap-2 text-muted-foreground">
              {configured
                ? <CheckCircle2 className="h-4 w-4 text-primary" />
                : <ShieldCheck className="h-4 w-4" />}
              <span>{label}: <strong className="font-semibold text-foreground">{configured ? "listo" : "pendiente"}</strong></span>
            </p>
          ))}
        </div>

        <div className="mt-5 space-y-2 border border-border bg-background p-4 text-sm text-muted-foreground">
          <p><strong className="text-foreground">Webhook público (después de publicar esta versión):</strong> <code className="font-mono">https://irontransformation.com/api/voice/vapi/webhook</code>. Crea en Vapi una credencial Bearer personalizada con el mismo valor de <code className="font-mono">VAPI_WEBHOOK_SECRET</code> y asígnala tanto al servidor del asistente como al del número telefónico. No guardes ese valor en estos ajustes ni lo compartas por chat.</p>
          <p>En el servidor del asistente configura <code className="font-mono">tool-calls</code>, <code className="font-mono">status-update</code> y <code className="font-mono">end-of-call-report</code>, junto con las herramientas <code className="font-mono">captureLead</code>, <code className="font-mono">getAvailableSlots</code>, <code className="font-mono">bookVisit</code>, <code className="font-mono">requestHumanHandoff</code> y <code className="font-mono">optOutAutomatedCalls</code>.</p>
          <p><code className="font-mono">assistant-request</code> se configura en el servidor del número telefónico, no como evento del asistente. Deja el número sin un asistente asignado directamente y configura ahí el webhook y la credencial para que Laura solo sea seleccionada cuando la entrada esté activada.</p>
          <p>Configura en Vapi <code className="font-mono">recordingEnabled: false</code>, <code className="font-mono">loggingEnabled: false</code> y <code className="font-mono">pcapEnabled: false</code>, pero mantén <code className="font-mono">transcriptPlan.enabled: true</code>. Esta app guarda la transcripción de texto, duración, resumen, resultado y cita; nunca guarda audio ni enlaces a grabaciones. Los SMS de clientes siguen fuera de este flujo.</p>
          <p><strong className="text-foreground">First Message para llamadas entrantes:</strong> <code className="font-mono">Hi, this is Mía from Iron Transformation. This call may be transcribed. If we get disconnected before I can capture your project details, may I call you back once in about 30 minutes? Please say yes or no.</code> El callback automático solo se programa si esa pregunta aparece en la transcripción, la respuesta inmediata es un sí explícito y no se capturó información del proyecto. Un “no”, silencio o respuesta ambigua deja la llamada para seguimiento manual.</p>
          <p><strong className="text-foreground">First Message para seguimiento de cotizaciones:</strong> <code className="font-mono">Hi, this is Mía, Iron Transformation&apos;s automated assistant. I&apos;m calling about the quote request you just sent. Is now a good time for a few quick questions about your project?</code> La app sobrescribe el saludo solo para estas llamadas salientes; el saludo entrante de arriba no cambia. La llamada se programa cinco minutos después del envío, se limita a un intento y espera al horario de oficina si la solicitud llega fuera de horario. En las instrucciones del asistente, dile que use el tipo de proyecto, la ciudad y las notas ya capturadas; confirme solo los datos que falten, como alcance y plazo; guarde la información nueva con <code className="font-mono">captureLead</code>; no invente precios ni prometa disponibilidad. Si la persona no puede hablar, debe cerrar con amabilidad y dejar seguimiento manual, sin programar otra llamada automática.</p>
          <p><strong className="text-foreground">Mensaje de devolución:</strong> <code className="font-mono">Hi! This is Mía from Iron Transformation. We got your call a little while ago, but we weren&apos;t able to take your information. How can I help you today?</code> Se intenta una sola llamada; sale después de 30 minutos dentro del horario de Laura. Si se revoca el permiso antes de marcar, la cola se cancela.</p>
        </div>

        <Button
          onClick={() => save([
            "voice_assistant_enabled",
            "voice_inbound_enabled",
            "voice_outbound_enabled",
            "voice_transcription_storage_confirmed",
            "voice_vapi_assistant_id",
            "voice_vapi_phone_number_id",
            "voice_transfer_number",
          ])}
          disabled={saving}
          className="mt-5 rounded-none uppercase tracking-widest"
        >
          <Save className="mr-2 h-4 w-4" />Guardar configuración telefónica
        </Button>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><Map className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Mapas</h2><p className="text-xs text-muted-foreground">Controla la visibilidad del mapa de instalaciones completadas.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">{field("maps_enabled")} {field("maps_widget_enabled")}</div>
        <Button onClick={() => save(["maps_enabled", "maps_widget_enabled"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar mapas</Button>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><Map className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Área de cotizaciones</h2><p className="text-xs text-muted-foreground">La zona local se determina por un radio de 40 millas en línea recta desde el ZIP del taller. Estos ZIP pueden servir como lista editable de inclusión.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            ZIP locales
            <textarea value={valueFor("quote_local_zip_codes")} onChange={(event) => setValue("quote_local_zip_codes", event.target.value)} placeholder="33755, 33756, 33764" rows={4} className="mt-2 w-full resize-y rounded-none border border-border bg-background px-3 py-3 text-sm font-normal tracking-normal outline-none focus:border-primary" />
            <span className="block text-[10px] font-normal normal-case tracking-normal text-muted-foreground">Separados por coma, espacio o salto de línea. El radio de 40 millas sigue siendo la regla principal.</span>
          </label>
        </div>
        <Button onClick={() => save(["quote_local_zip_codes"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar área</Button>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3"><Map className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Dirección del taller</h2><p className="text-xs text-muted-foreground">Se usa como origen para el radio local y para calcular el recorrido por carretera. Completa el ZIP antes de publicar el flujo.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          {field("shipping_origin_name", "Iron Transformation")}
          {field("shipping_origin_address", "4477 122nd Ave N")}
          {field("shipping_origin_city", "Clearwater")}
          {field("shipping_origin_state", "FL")}
          {field("shipping_origin_zip", "33762")}
        </div>
        <Button onClick={() => save(["shipping_origin_name", "shipping_origin_address", "shipping_origin_city", "shipping_origin_state", "shipping_origin_zip"])} disabled={saving} className="mt-5 rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar taller</Button>
      </section>
    </div>
  );
}