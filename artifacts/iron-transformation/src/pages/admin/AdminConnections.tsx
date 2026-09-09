import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  Cpu,
  Globe,
  Share2,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Save,
  RefreshCw,
  MessageSquare,
  Instagram,
  Truck,
  CreditCard,
  Activity,
  ExternalLink,
  PlayCircle,
  ShieldCheck,
  Users,
  UserPlus,
  Pencil,
  Power,
  Map,
  PhoneCall,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

// ── Types ─────────────────────────────────────────────────────────────────────
interface SettingRow {
  key: string;
  label: string;
  category: string;
  isSecret: boolean;
  value: string | null;
  isSet: boolean;
  updatedAt: string | null;
}

interface StatusResp {
  activeAiProvider: string;
  providers: Record<string, { configured: boolean }>;
  social: Record<string, { configured: boolean }>;
  stripe: { configured: boolean; enabled: boolean };
  communicationsProvider: "google_voice_manual" | "twilio";
  googleVoice: {
    mode: "manual";
    messagesUrl: string;
    callsUrl: string;
  };
  twilio: {
    enabled: boolean;
    mode: "direct" | "replit_connector";
    configured: boolean;
    credentialsConfigured: boolean;
    senderConfigured: boolean;
    authTokenConfigured: boolean;
    confirmed: boolean;
    fromNumber: string | null;
    messagingServiceSid: string | null;
  };
}

interface SmsMessageRow {
  id: number;
  toPhone: string;
  category: string;
  eventType: string | null;
  body: string;
  status: string;
  error: string | null;
  messageSid: string | null;
  attemptCount: number;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
}

interface SmsPreferenceRow {
  id: number;
  phone: string;
  consentStatus: string;
  consentSource: string | null;
  optedOutAt: string | null;
  updatedAt: string;
}

interface StripeAccount {
  ok: boolean;
  accountId: string;
  businessName: string | null;
  email: string | null;
  country: string | null;
  defaultCurrency: string | null;
  livemode: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  connectEnabled: boolean;
  dashboardUrl: string;
  accountSettingsUrl: string;
}

interface QaCheck {
  id: string;
  label: string;
  status: "passed" | "failed" | "skipped";
  detail: string;
  durationMs: number;
}

interface QaReport {
  ok: boolean;
  ranAt: string;
  actor: string;
  safeMode: boolean;
  summary: { total: number; passed: number; failed: number; skipped: number };
  checks: QaCheck[];
}

interface AdminUser {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface ShippingConfig {
  mode: "manual" | "automatic";
  provider: "manual" | "shippo";
  providerConfigured: boolean;
  originConfigured: boolean;
  origin: {
    name: string;
    street1: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  } | null;
}

const AI_PROVIDERS = [
  {
    id: "groq",
    name: "Groq (Llama)",
    description: "Ultra-rápido · Llama 3 · Gratuito con límites",
    color: "from-orange-500/10 to-amber-500/10 border-orange-500/30",
    badge: "bg-orange-500/20 text-orange-300",
    models: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"],
    keyField: "groq_api_key",
    modelField: "groq_model",
    docsUrl: "https://console.groq.com/keys",
    defaultModel: "openai/gpt-oss-20b",
  },
  {
    id: "openai",
    name: "OpenAI (ChatGPT)",
    description: "GPT-4o · GPT-4o mini · Más usado del mundo",
    color: "from-green-500/10 to-emerald-500/10 border-green-500/30",
    badge: "bg-green-500/20 text-green-300",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
    keyField: "openai_api_key",
    modelField: "openai_model",
    docsUrl: "https://platform.openai.com/api-keys",
    defaultModel: "gpt-4o-mini",
  },
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    description: "Claude 3.5 · Excelente para texto y análisis",
    color: "from-violet-500/10 to-purple-500/10 border-violet-500/30",
    badge: "bg-violet-500/20 text-violet-300",
    models: [
      "claude-opus-4-5",
      "claude-sonnet-4-5",
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",
      "claude-3-opus-20240229",
    ],
    keyField: "anthropic_api_key",
    modelField: "anthropic_model",
    docsUrl: "https://console.anthropic.com/settings/keys",
    defaultModel: "claude-3-5-haiku-20241022",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    description: "Gemini 1.5 Flash/Pro · Google AI Studio",
    color: "from-blue-500/10 to-cyan-500/10 border-blue-500/30",
    badge: "bg-blue-500/20 text-blue-300",
    models: ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-1.0-pro"],
    keyField: "gemini_api_key",
    modelField: "gemini_model",
    docsUrl: "https://aistudio.google.com/app/apikey",
    defaultModel: "gemini-1.5-flash",
  },
];

// ── Helper ────────────────────────────────────────────────────────────────────
function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "Ingresa la clave…"}
        className="w-full bg-secondary border border-border rounded-sm px-3 py-2 pr-10 text-sm font-mono focus:outline-none focus:border-primary transition-colors"
        autoComplete="new-password"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function AdminConnections() {
  const { toast } = useToast();

  const [settings, setSettings] = useState<Record<string, SettingRow>>({});
  const [status, setStatus] = useState<StatusResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  // Local editable values (only keys the user has typed something in)
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [shippingConfig, setShippingConfig] = useState<ShippingConfig | null>(null);
  const [stripeTesting, setStripeTesting] = useState(false);
  const [stripeAccount, setStripeAccount] = useState<StripeAccount | null>(null);
  const [stripeAccountLoading, setStripeAccountLoading] = useState(false);
  const [qaRunning, setQaRunning] = useState(false);
  const [qaReport, setQaReport] = useState<QaReport | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminForm, setAdminForm] = useState({ name: "", email: "", password: "" });
  const [adminSaving, setAdminSaving] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState<number | null>(null);
  const [adminEditForm, setAdminEditForm] = useState({ name: "", email: "", password: "" });
  const [adminEditSaving, setAdminEditSaving] = useState(false);
  const [twilioTesting, setTwilioTesting] = useState(false);
  const [twilioTestPhone, setTwilioTestPhone] = useState("");
  const [smsMessages, setSmsMessages] = useState<SmsMessageRow[]>([]);
  const [smsPreferences, setSmsPreferences] = useState<SmsPreferenceRow[]>([]);
  const [smsFilter, setSmsFilter] = useState("all");
  const [smsLoading, setSmsLoading] = useState(false);
  const [smsPreferencePhone, setSmsPreferencePhone] = useState("");
  const [smsPreferenceStatus, setSmsPreferenceStatus] = useState<"subscribed" | "unsubscribed" | "unknown">("unsubscribed");

  // ── Fetch ───────────────────────────────────────────────────────────────────
  const fetchData = async () => {
    setLoading(true);
    try {
      const [sResp, stResp, shipResp, stripeResp, usersResp, smsResp, prefResp] = await Promise.all([
        fetch(`${BASE}/api/connections/settings`, { credentials: "include" }),
        fetch(`${BASE}/api/connections/status`, { credentials: "include" }),
        fetch(`${BASE}/api/shipping/config`, { credentials: "include" }),
        fetch(`${BASE}/api/connections/stripe/account`, { credentials: "include" }),
        fetch(`${BASE}/api/admin/users`, { credentials: "include" }),
        fetch(`${BASE}/api/sms/messages?limit=100`, { credentials: "include" }),
        fetch(`${BASE}/api/sms/preferences`, { credentials: "include" }),
      ]);
      const sData: SettingRow[] = await sResp.json();
      const stData: StatusResp = await stResp.json();
      const shipData: ShippingConfig = await shipResp.json();
      const stripeData = await stripeResp.json().catch(() => null);
      const usersData: AdminUser[] = usersResp.ok ? await usersResp.json() : [];
      const smsData: SmsMessageRow[] = smsResp.ok ? await smsResp.json() : [];
      const prefData: SmsPreferenceRow[] = prefResp.ok ? await prefResp.json() : [];
      setSettings(Object.fromEntries(sData.map((r) => [r.key, r])));
      setStatus(stData);
      setShippingConfig(shipData);
      setStripeAccount(stripeResp.ok && stripeData?.ok ? stripeData : null);
      setAdminUsers(usersData);
      setSmsMessages(smsData);
      setSmsPreferences(prefData);
    } catch {
      toast({ title: "Error cargando configuración", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const retrySms = async (id: number) => {
    setSmsLoading(true);
    try {
      const response = await fetch(`${BASE}/api/sms/messages/${id}/retry`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("retry failed");
      toast({ title: "SMS reenviado" });
      await fetchData();
    } catch {
      toast({ title: "No se pudo reenviar el SMS", variant: "destructive" });
    } finally {
      setSmsLoading(false);
    }
  };

  const saveSmsPreference = async () => {
    if (!smsPreferencePhone.trim()) return;
    setSmsLoading(true);
    try {
      const response = await fetch(`${BASE}/api/sms/preferences`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: smsPreferencePhone,
          consentStatus: smsPreferenceStatus,
          consentSource: "admin",
          consentVersion: "admin",
        }),
      });
      if (!response.ok) throw new Error("preference failed");
      setSmsPreferencePhone("");
      toast({ title: "Preferencia SMS guardada" });
      await fetchData();
    } catch {
      toast({ title: "No se pudo guardar la preferencia", variant: "destructive" });
    } finally {
      setSmsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ── Save helpers ────────────────────────────────────────────────────────────
  const setEdit = (key: string, value: string) =>
    setEdits((prev) => ({ ...prev, [key]: value }));

  const getDisplayValue = (key: string) =>
    edits[key] !== undefined ? edits[key] : "";

  const saveSection = async (keys: string[], sectionId: string) => {
    setSaving(sectionId);
    // Only send keys that the user has typed a value for
    const body: Record<string, string> = {};
    for (const key of keys) {
      if (edits[key] !== undefined) body[key] = edits[key];
    }
    if (Object.keys(body).length === 0) {
      toast({ title: "Sin cambios", description: "No hay valores nuevos para guardar." });
      setSaving(null);
      return;
    }
    let twilioEnableDeferred = false;
    if (sectionId === "twilio" && body.twilio_enabled === "true") {
      const twilioCredentialKeys = [
        "twilio_direct_api", "twilio_account_sid", "twilio_api_key_sid",
        "twilio_api_key_secret", "twilio_auth_token", "twilio_from_number",
        "twilio_messaging_service_sid",
      ];
      const twilioCredentialsChanging = twilioCredentialKeys.some((key) => body[key] !== undefined);
      const twilioReady = Boolean(status?.twilio.configured && status.twilio.confirmed);
      if (twilioCredentialsChanging || !twilioReady) {
        // Saving a credential change clears confirmation. Persist the settings
        // first, then require a real test before allowing SMS activation.
        body.twilio_enabled = "false";
        twilioEnableDeferred = true;
      }
    }
    try {
      const resp = await fetch(`${BASE}/api/connections/settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!resp.ok) throw new Error("Error del servidor");
      // Clear edits for saved keys
      setEdits((prev) => {
        const next = { ...prev };
        for (const k of keys) delete next[k];
        return next;
      });
      await fetchData();
      toast({
        title: "✓ Guardado",
        description: twilioEnableDeferred
          ? "Configuración guardada. Ejecuta una prueba SMS exitosa y luego activa los envíos."
          : "Configuración actualizada correctamente.",
      });
    } catch {
      toast({ title: "Error guardando", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const activateGoogleVoice = async () => {
    setSaving("communications");
    try {
      const response = await fetch(`${BASE}/api/connections/settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communications_provider: "google_voice_manual",
          twilio_enabled: "false",
        }),
      });
      if (!response.ok) throw new Error("Error del servidor");
      await fetchData();
      toast({
        title: "Google Voice seleccionado",
        description: "Los envíos automáticos de Twilio quedaron desactivados.",
      });
    } catch {
      toast({ title: "No se pudo seleccionar Google Voice", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const activeProvider = edits["ai_provider_active"] ?? status?.activeAiProvider ?? "groq";

  const testStripeConnection = async () => {
    setStripeTesting(true);
    try {
      const response = await fetch(`${BASE}/api/connections/stripe/test`, {
        method: "POST",
        credentials: "include",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(result.error ?? "Stripe no pudo verificarse.");
      }
      toast({
        title: "✓ Stripe conectado",
        description: result.message,
      });
      await fetchData();
    } catch (error) {
      toast({
        title: "Stripe no está listo",
        description: error instanceof Error ? error.message : "No se pudo verificar Stripe.",
        variant: "destructive",
      });
    } finally {
      setStripeTesting(false);
    }
  };

  const testTwilioConnection = async () => {
    setTwilioTesting(true);
    try {
      const response = await fetch(`${BASE}/api/connections/twilio/test`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: twilioTestPhone }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.error ?? "Twilio could not be verified.");
      toast({ title: "✓ SMS aceptado por Twilio", description: "La prueba fue enviada al número indicado." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo enviar la prueba.";
      const isTrialRestriction = /trial account|upgrade your account/i.test(message);
      toast({
        title: isTrialRestriction ? "Actualiza la cuenta de Twilio" : "Twilio rechazó la prueba",
        description: isTrialRestriction
          ? "La cuenta de prueba de Twilio bloquea este envío. Actualiza la cuenta en Twilio para habilitar las notificaciones SMS."
          : message,
        variant: "destructive",
      });
    } finally {
      setTwilioTesting(false);
    }
  };

  const loadStripeAccount = async () => {
    setStripeAccountLoading(true);
    try {
      const response = await fetch(`${BASE}/api/connections/stripe/account`, {
        credentials: "include",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.error ?? "No se pudo cargar la cuenta Stripe.");
      setStripeAccount(result);
      toast({ title: "✓ Cuenta Stripe identificada", description: "Los cobros se crean en esta cuenta conectada." });
    } catch (error) {
      toast({
        title: "No se pudo cargar la cuenta",
        description: error instanceof Error ? error.message : "Verifica la conexión de Stripe.",
        variant: "destructive",
      });
    } finally {
      setStripeAccountLoading(false);
    }
  };

  const runQaBot = async () => {
    setQaRunning(true);
    try {
      const response = await fetch(`${BASE}/api/admin/qa/run`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "No se pudo ejecutar el QA Bot.");
      setQaReport(result);
      toast({
        title: result.ok ? "✓ QA Bot terminó sin errores" : "QA Bot encontró errores",
        description: `${result.summary.passed}/${result.summary.total} pruebas pasaron.`,
        variant: result.ok ? "default" : "destructive",
      });
    } catch (error) {
      toast({
        title: "No se pudo ejecutar QA Bot",
        description: error instanceof Error ? error.message : "Error inesperado.",
        variant: "destructive",
      });
    } finally {
      setQaRunning(false);
    }
  };

  const createAdminUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setAdminSaving(true);
    try {
      const response = await fetch(`${BASE}/api/admin/users`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adminForm),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "No se pudo crear el administrador.");
      setAdminForm({ name: "", email: "", password: "" });
      const usersResponse = await fetch(`${BASE}/api/admin/users`, { credentials: "include" });
      if (usersResponse.ok) setAdminUsers(await usersResponse.json());
      toast({ title: "✓ Administrador creado", description: `${result.email} ya puede iniciar sesión.` });
    } catch (error) {
      toast({
        title: "No se pudo crear el administrador",
        description: error instanceof Error ? error.message : "Revisa los datos e inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setAdminSaving(false);
    }
  };

  const toggleAdminUser = async (user: AdminUser) => {
    try {
      const response = await fetch(`${BASE}/api/admin/users/${user.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "No se pudo actualizar el administrador.");
      setAdminUsers((current) => current.map((item) => item.id === user.id ? { ...item, isActive: result.isActive } : item));
      toast({ title: user.isActive ? "Administrador desactivado" : "Administrador activado" });
    } catch (error) {
      toast({
        title: "No se pudo actualizar el administrador",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  };

  const startEditingAdmin = (user: AdminUser) => {
    setEditingAdminId(user.id);
    setAdminEditForm({ name: user.name, email: user.email, password: "" });
  };

  const cancelEditingAdmin = () => {
    setEditingAdminId(null);
    setAdminEditForm({ name: "", email: "", password: "" });
  };

  const updateAdminUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editingAdminId === null) return;
    setAdminEditSaving(true);
    try {
      const body: { name: string; email: string; password?: string } = {
        name: adminEditForm.name,
        email: adminEditForm.email,
      };
      if (adminEditForm.password.trim()) body.password = adminEditForm.password;
      const response = await fetch(`${BASE}/api/admin/users/${editingAdminId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "No se pudo editar el administrador.");
      setAdminUsers((current) => current.map((user) => user.id === result.id ? result : user));
      toast({ title: "✓ Administrador actualizado", description: "Los cambios se guardaron correctamente." });
      cancelEditingAdmin();
    } catch (error) {
      toast({
        title: "No se pudo editar el administrador",
        description: error instanceof Error ? error.message : "Revisa los datos e inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setAdminEditSaving(false);
    }
  };

  const saveStripe = async () => {
    const enabled = edits.stripe_enabled ?? (status?.stripe.enabled ? "true" : "false");
    setSaving("stripe");
    try {
      const response = await fetch(`${BASE}/api/connections/settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stripe_enabled: enabled }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error ?? "No se pudo actualizar Stripe.");
      }
      setEdits((previous) => {
        const next = { ...previous };
        delete next.stripe_enabled;
        return next;
      });
      await fetchData();
      toast({
        title: enabled === "true" ? "✓ Checkout Stripe activado" : "Stripe desactivado",
        description: enabled === "true"
          ? "Los clientes ya pueden pagar con tarjeta mediante transacciones reales de Stripe."
          : "El checkout online permanece cerrado para los clientes.",
      });
    } catch (error) {
      toast({
        title: "No se pudo actualizar Stripe",
        description: error instanceof Error ? error.message : "Verifica la conexión de Stripe.",
        variant: "destructive",
      });
    } finally {
      setSaving(null);
    }
  };

  const saveShipping = async () => {
    setSaving("shipping");
    try {
      const response = await fetch(`${BASE}/api/shipping/config`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: edits.shipping_mode ?? shippingConfig?.mode ?? "manual",
          provider: edits.shipping_provider ?? shippingConfig?.provider ?? "manual",
          apiKey: edits.shipping_api_key || undefined,
          originName: edits.shipping_origin_name ?? shippingConfig?.origin?.name ?? "",
          originAddress: edits.shipping_origin_address ?? shippingConfig?.origin?.street1 ?? "",
          originCity: edits.shipping_origin_city ?? shippingConfig?.origin?.city ?? "",
          originState: edits.shipping_origin_state ?? shippingConfig?.origin?.state ?? "FL",
          originZip: edits.shipping_origin_zip ?? shippingConfig?.origin?.zip ?? "",
        }),
      });
      if (!response.ok) throw new Error("Error del servidor");
      setEdits((previous) => {
        const next = { ...previous };
        [
          "shipping_mode", "shipping_provider", "shipping_api_key",
          "shipping_origin_name", "shipping_origin_address", "shipping_origin_city",
          "shipping_origin_state", "shipping_origin_zip",
        ].forEach((key) => delete next[key]);
        return next;
      });
      await fetchData();
      toast({ title: "✓ Guardado", description: "Configuración de envíos actualizada." });
    } catch {
      toast({ title: "Error guardando envíos", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Cargando…
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Conexiones del Sistema</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Configura pagos, integraciones de IA y redes sociales que usa la plataforma.
          </p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-3 py-2 rounded-sm border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Actualizar
        </button>
      </div>

      {/* ── ADMIN USERS ─────────────────────────────────────────────────────── */}
      <section className="rounded-sm border border-border bg-card">
        <div className="border-b border-border px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 shrink-0 bg-primary/10 text-primary flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Administradores del panel</h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
                Crea accesos individuales para tu equipo. Las contraseñas se guardan cifradas y nunca se muestran en esta pantalla.
              </p>
            </div>
          </div>
        </div>
        <div className="p-6 space-y-6">
          <form onSubmit={createAdminUser} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Nombre
              <input
                required
                minLength={2}
                value={adminForm.name}
                onChange={(event) => setAdminForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Nombre del administrador"
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              />
            </label>
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Email
              <input
                required
                type="email"
                value={adminForm.email}
                onChange={(event) => setAdminForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="admin@empresa.com"
                autoComplete="username"
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              />
            </label>
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Contraseña
              <input
                required
                minLength={12}
                type="password"
                value={adminForm.password}
                onChange={(event) => setAdminForm((current) => ({ ...current, password: event.target.value }))}
                placeholder="Mínimo 12 caracteres"
                autoComplete="new-password"
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              />
            </label>
            <button
              type="submit"
              disabled={adminSaving}
              className="h-10 flex items-center justify-center gap-2 px-4 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest hover:bg-primary/90 disabled:opacity-50"
            >
              {adminSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              Crear administrador
            </button>
          </form>
          <p className="text-xs text-muted-foreground">
            La contraseña maestra configurada en Replit sigue disponible como acceso de emergencia. Los nuevos administradores entran con su email y su propia contraseña.
          </p>
          <div className="border border-border divide-y divide-border">
            {adminUsers.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">Todavía no hay administradores individuales creados.</p>
            ) : adminUsers.map((user) => (
              <div key={user.id} className="p-4">
                {editingAdminId === user.id ? (
                  <form onSubmit={updateAdminUser} className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1.2fr_1fr_auto_auto] lg:items-end">
                    <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                      Nombre
                      <input
                        required
                        minLength={2}
                        value={adminEditForm.name}
                        onChange={(event) => setAdminEditForm((current) => ({ ...current, name: event.target.value }))}
                        className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
                      />
                    </label>
                    <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                      Email
                      <input
                        required
                        type="email"
                        value={adminEditForm.email}
                        onChange={(event) => setAdminEditForm((current) => ({ ...current, email: event.target.value }))}
                        autoComplete="username"
                        className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
                      />
                    </label>
                    <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                      Nueva contraseña
                      <input
                        minLength={12}
                        type="password"
                        value={adminEditForm.password}
                        onChange={(event) => setAdminEditForm((current) => ({ ...current, password: event.target.value }))}
                        placeholder="Vacío = conservar actual"
                        autoComplete="new-password"
                        className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={adminEditSaving}
                      className="h-10 flex items-center justify-center gap-2 px-4 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest hover:bg-primary/90 disabled:opacity-50"
                    >
                      {adminEditSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditingAdmin}
                      disabled={adminEditSaving}
                      className="h-10 px-4 border border-border text-xs font-bold uppercase tracking-widest hover:bg-secondary disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{user.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {user.lastLoginAt ? `Último acceso: ${new Date(user.lastLoginAt).toLocaleString()}` : "Sin accesos todavía"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditingAdmin(user)}
                        className="flex items-center justify-center gap-2 px-3 py-2 border border-border text-xs font-medium hover:bg-secondary"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAdminUser(user)}
                        className={`flex items-center justify-center gap-2 px-3 py-2 border text-xs font-medium ${
                          user.isActive
                            ? "border-green-500/40 text-green-400 hover:bg-green-500/10"
                            : "border-border text-muted-foreground hover:bg-secondary"
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {user.isActive ? "Activo — desactivar" : "Inactivo — activar"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── STRIPE PAYMENTS ───────────────────────────────────────────────── */}
      <section className="rounded-sm border border-primary/40 bg-card shadow-sm">
        <div className="border-b border-primary/20 bg-primary/5 px-6 py-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 shrink-0 bg-[#635bff] flex items-center justify-center">
                <CreditCard className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-lg font-semibold">Stripe — pagos con tarjeta</h2>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border ${
                    status?.stripe.configured
                      ? "border-green-500/40 text-green-400"
                      : "border-border text-muted-foreground"
                  }`}>
                    {status?.stripe.configured ? "Conectado" : "No conectado"}
                  </span>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border ${
                    status?.stripe.enabled
                      ? "border-green-500/40 text-green-400"
                      : "border-border text-muted-foreground"
                  }`}>
                    {status?.stripe.enabled ? "Checkout activo" : "Checkout desactivado"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-2 max-w-3xl">
                  Usa la conexión segura de Stripe del proyecto. No necesitas pegar claves aquí.
                  Al activarlo, los clientes podrán pagar con tarjeta y los pagos se crearán en la cuenta Stripe conectada.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={testStripeConnection}
              disabled={stripeTesting}
              className="flex items-center justify-center gap-2 px-4 py-2.5 border border-border text-sm font-medium hover:bg-secondary disabled:opacity-50 shrink-0"
            >
              {stripeTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {stripeTesting ? "Verificando…" : "Probar conexión"}
            </button>
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div>
              <p className="text-sm font-semibold">
                {status?.stripe.enabled ? "El checkout está abierto para clientes." : "El checkout está cerrado para clientes."}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Solo se mostrará el formulario de tarjeta; no se mostrarán bancos, wallets ni herramientas de desarrollador.
              </p>
            </div>
            <label className="flex items-center gap-3 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={(edits.stripe_enabled ?? (status?.stripe.enabled ? "true" : "false")) === "true"}
                onChange={(event) => setEdit("stripe_enabled", event.target.checked ? "true" : "false")}
                disabled={!status?.stripe.configured}
                className="h-5 w-5 accent-primary disabled:opacity-40"
              />
              <span className="text-xs uppercase tracking-widest font-bold">
                Activar checkout
              </span>
            </label>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-5 pt-5 border-t border-border">
            <p className="text-xs text-muted-foreground">
              {status?.stripe.configured
                ? "Stripe está disponible para validar y activar."
                : "Primero conecta Stripe en las integraciones de Replit; después pulsa “Probar conexión”."}
            </p>
            <button
              type="button"
              onClick={saveStripe}
              disabled={saving === "stripe" || !status?.stripe.configured}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "stripe" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar estado de Stripe
            </button>
          </div>
          <div className="mt-6 pt-6 border-t border-border space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 bg-secondary flex items-center justify-center text-primary shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Cuenta que recibe los cobros</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
                    Los pagos entran directamente en la cuenta Stripe conectada. La cuenta bancaria y el calendario de transferencias se configuran en Stripe, no en este sitio.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={loadStripeAccount}
                  disabled={stripeAccountLoading || !status?.stripe.configured}
                  className="flex items-center gap-2 px-3 py-2 border border-border text-xs font-medium hover:bg-secondary disabled:opacity-50"
                >
                  {stripeAccountLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
                  Ver cuenta conectada
                </button>
                <a
                  href={stripeAccount?.dashboardUrl ?? "https://dashboard.stripe.com/settings/payouts"}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-3 py-2 border border-primary/40 text-primary text-xs font-medium hover:bg-primary/10"
                >
                  Configurar transferencias <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            {stripeAccount && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  ["Cuenta", stripeAccount.businessName || stripeAccount.accountId],
                  ["Modo", stripeAccount.livemode ? "Live" : "Test"],
                  ["Cobros", stripeAccount.chargesEnabled ? "Habilitados" : "Pendientes"],
                  ["Transferencias", stripeAccount.payoutsEnabled ? "Habilitadas" : "Pendientes"],
                ].map(([label, value]) => (
                  <div key={label} className="bg-secondary/60 border border-border p-3">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
                    <p className="text-sm font-semibold mt-1 break-words">{value}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-secondary/40 border border-border p-4">
              <div className="flex items-start gap-3">
                <PlayCircle className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Iron QA Bot — revisión automática</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Prueba API, catálogo, slugs, SEO, checkout, tracking, webhook y Stripe. Modo seguro: no cobra, no envía SMS y no modifica ni borra datos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={runQaBot}
                disabled={qaRunning}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest hover:bg-primary/90 disabled:opacity-50 shrink-0"
              >
                {qaRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />}
                {qaRunning ? "Probando…" : "Ejecutar QA Bot"}
              </button>
            </div>
            {qaReport && (
              <div className="border border-border">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border">
                  <div>
                    <p className="text-sm font-semibold">{qaReport.actor}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(qaReport.ranAt).toLocaleString()} · modo seguro
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border ${
                    qaReport.ok ? "border-green-500/40 text-green-400" : "border-red-500/40 text-red-400"
                  }`}>
                    {qaReport.summary.passed}/{qaReport.summary.total} aprobadas
                  </span>
                </div>
                <div className="divide-y divide-border">
                  {qaReport.checks.map((item) => (
                    <div key={item.id} className="flex items-start gap-3 px-4 py-3">
                      {item.status === "passed" ? (
                        <CheckCircle2 className="w-4 h-4 text-green-400 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">{item.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.detail}</p>
                      </div>
                      <span className="ml-auto text-[10px] text-muted-foreground font-mono shrink-0">{item.durationMs} ms</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── GOOGLE VOICE MANUAL ──────────────────────────────────────────────── */}
      <section className="rounded-sm border border-primary/40 bg-card shadow-sm">
        <div className="border-b border-border px-6 py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-primary-foreground">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">Google Voice — SMS y llamadas</h2>
                  <span className="border border-green-500/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-green-400">
                    {status?.communicationsProvider === "google_voice_manual" ? "Canal activo" : "Canal manual"}
                  </span>
                </div>
                <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                  Google Voice se abre directamente para que el equipo envíe mensajes y gestione llamadas. Google Voice no ofrece una API oficial para automatizar estos eventos desde el sitio.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void activateGoogleVoice()}
              disabled={saving === "communications" || status?.communicationsProvider === "google_voice_manual"}
              className="inline-flex shrink-0 items-center justify-center gap-2 border border-primary px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving === "communications" && <RefreshCw className="h-4 w-4 animate-spin" />}
              {status?.communicationsProvider === "google_voice_manual" ? "Google Voice activo" : "Usar Google Voice"}
            </button>
          </div>
        </div>
        <div className="grid gap-3 p-6 sm:grid-cols-2">
          <a
            href={status?.googleVoice.messagesUrl ?? "https://voice.google.com/u/0/messages"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between border border-border px-4 py-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
          >
            <span><MessageSquare className="mr-2 inline h-4 w-4" />Abrir mensajes</span>
            <ExternalLink className="h-4 w-4" />
          </a>
          <a
            href={status?.googleVoice.callsUrl ?? "https://voice.google.com/u/0/calls"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between border border-border px-4 py-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
          >
            <span><PhoneCall className="mr-2 inline h-4 w-4" />Abrir llamadas</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
        <p className="px-6 pb-6 text-xs leading-5 text-muted-foreground">
          El sitio conserva la cotización y las notas, pero no marcará un SMS como enviado ni registrará automáticamente una llamada de Google Voice.
        </p>
      </section>

      {status?.communicationsProvider === "twilio" && (
      <>
      {/* ── TWILIO SMS NOTIFICATIONS ───────────────────────────────────────── */}
      <section className="rounded-sm border border-border bg-card shadow-sm">
        <div className="border-b border-border px-6 py-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 shrink-0 bg-[#F22F46] flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">Twilio — Notificaciones SMS</h2>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border ${
                    status?.twilio.configured ? "border-green-500/40 text-green-400" : "border-border text-muted-foreground"
                  }`}>
                    {status?.twilio.configured ? "Conexión disponible" : "No configurado"}
                  </span>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border ${
                    status?.twilio.enabled ? "border-green-500/40 text-green-400" : "border-border text-muted-foreground"
                  }`}>
                    {status?.twilio.enabled ? "SMS activo" : "SMS desactivado"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-2 max-w-3xl">
                   Un solo canal para notificaciones de cotizaciones, órdenes, envíos, Laura y reseñas.
                   El envío real permanece apagado hasta activarlo aquí. Nunca mostramos secretos en el panel.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-wider font-bold shrink-0">
              <span className={`px-2.5 py-1 border ${status?.twilio.credentialsConfigured ? "border-green-500/40 text-green-400" : "border-border text-muted-foreground"}`}>
                {status?.twilio.mode === "direct" ? "API directa" : "Conector Replit"}
              </span>
              <span className={`px-2.5 py-1 border ${status?.twilio.senderConfigured ? "border-green-500/40 text-green-400" : "border-yellow-500/40 text-yellow-400"}`}>
                Remitente: {status?.twilio.fromNumber ?? "auto"}
              </span>
            </div>
          </div>
        </div>
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Método de conexión
              <select
                value={(edits.twilio_direct_api ?? (status?.twilio.mode === "direct" ? "true" : "false"))}
                onChange={(event) => setEdit("twilio_direct_api", event.target.value)}
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              >
                <option value="false">Conexión Twilio de Replit</option>
                <option value="true">API directa con credenciales</option>
              </select>
            </label>
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Messaging Service SID
              <input
                value={getDisplayValue("twilio_messaging_service_sid") || ""}
                onChange={(event) => setEdit("twilio_messaging_service_sid", event.target.value)}
                placeholder="MG… (opcional si usas From Number)"
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              />
              <span className="block text-[11px] normal-case tracking-normal font-normal text-muted-foreground">
                Si lo configuras, Twilio usará el pool y las reglas del Messaging Service.
              </span>
            </label>
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Número remitente (E.164)
              <input
                value={getDisplayValue("twilio_from_number") || ""}
                onChange={(event) => setEdit("twilio_from_number", event.target.value)}
                placeholder={status?.twilio.fromNumber ?? "+1… (opcional: se detecta automáticamente)"}
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              />
            </label>
          </div>
          <div className="border-t border-border pt-5">
            <label className="text-xs uppercase tracking-widest font-bold block mb-2">Auth Token para webhooks</label>
            <SecretInput
              value={getDisplayValue("twilio_auth_token")}
              onChange={(value) => setEdit("twilio_auth_token", value)}
              placeholder="dejar vacío para conservar"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Se usa para validar STOP y estados de entrega enviados por Twilio. Nunca se muestra.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 border-t border-border pt-5 md:grid-cols-2">
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Teléfono para alertas administrativas
              <input
                value={edits.twilio_notification_phone ?? settings.twilio_notification_phone?.value ?? ""}
                onChange={(event) => setEdit("twilio_notification_phone", event.target.value)}
                placeholder="+1…"
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              />
            </label>
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Horario silencioso
              <select
                value={edits.sms_quiet_hours_enabled ?? settings.sms_quiet_hours_enabled?.value ?? "true"}
                onChange={(event) => setEdit("sms_quiet_hours_enabled", event.target.value)}
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              >
                <option value="true">Activo — retiene SMS de clientes</option>
                <option value="false">Desactivado</option>
              </select>
            </label>
            {[
              ["sms_quiet_hours_start", "Inicio silencioso", settings.sms_quiet_hours_start?.value ?? "21"],
              ["sms_quiet_hours_end", "Fin silencioso", settings.sms_quiet_hours_end?.value ?? "8"],
              ["sms_max_per_phone_per_day", "Máximo por teléfono / 24 h", settings.sms_max_per_phone_per_day?.value ?? "5"],
              ["sms_max_attempts", "Máximo de intentos", settings.sms_max_attempts?.value ?? "3"],
            ].map(([key, label, fallback]) => (
              <label key={key} className="space-y-2 text-xs uppercase tracking-widest font-bold">
                {label}
                <input
                  type="number"
                  min="0"
                  max="99"
                  value={edits[key] ?? fallback}
                  onChange={(event) => setEdit(key, event.target.value)}
                  className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
                />
              </label>
            ))}
          </div>
          {(edits.twilio_direct_api ?? (status?.twilio.mode === "direct" ? "true" : "false")) === "true" && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-border pt-5">
                {[
                  ["twilio_account_sid", "Account SID"],
                  ["twilio_api_key_sid", "API Key SID"],
                  ["twilio_api_key_secret", "API Key Secret"],
                ].map(([key, label]) => (
                  <div key={key}>
                    <label className="text-xs uppercase tracking-widest font-bold block mb-2">{label}</label>
                    <SecretInput
                      value={getDisplayValue(key)}
                      onChange={(value) => setEdit(key, value)}
                      placeholder="dejar vacío para conservar"
                    />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                También puedes usar el método que muestra Twilio en su cURL: Account SID + Auth Token. En ese caso deja vacíos los campos de API Key.
              </p>
            </>
          )}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 border-t border-border pt-5">
            <div>
              <p className="text-sm font-semibold">
                 {status?.twilio.enabled ? "Las notificaciones SMS están activas para todas las categorías." : "Las notificaciones se guardan, pero no envían SMS todavía."}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Configura el webhook de mensajes entrantes en Twilio a <code>/api/twilio/incoming</code> y el de estados a <code>/api/twilio/status</code> para procesar STOP y entregas.
              </p>
            </div>
            <label className="flex items-center gap-3 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={(edits.twilio_enabled ?? (status?.twilio.enabled ? "true" : "false")) === "true"}
                onChange={(event) => setEdit("twilio_enabled", event.target.checked ? "true" : "false")}
                className="h-5 w-5 accent-primary"
              />
              <span className="text-xs uppercase tracking-widest font-bold">Activar envíos</span>
            </label>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <button
              type="button"
              onClick={() => saveSection([
                "twilio_enabled", "twilio_direct_api", "twilio_from_number",
                "twilio_account_sid", "twilio_api_key_sid", "twilio_api_key_secret", "twilio_auth_token",
                "twilio_messaging_service_sid",
                "twilio_notification_phone", "sms_quiet_hours_enabled", "sms_quiet_hours_start",
                "sms_quiet_hours_end", "sms_max_per_phone_per_day", "sms_max_attempts",
              ], "twilio")}
              disabled={saving === "twilio"}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "twilio" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar configuración de Twilio
            </button>
            <div className="flex items-center gap-2">
              <input
                value={twilioTestPhone}
                onChange={(event) => setTwilioTestPhone(event.target.value)}
                placeholder="+1 863 612 7558"
                className="h-10 w-48 px-3 bg-secondary border border-border text-sm"
              />
              <button
                type="button"
                onClick={testTwilioConnection}
                disabled={!twilioTestPhone || twilioTesting || !status?.twilio.configured}
                className="h-10 flex items-center gap-2 px-4 border border-border text-xs font-bold uppercase tracking-wider hover:bg-secondary disabled:opacity-40"
              >
                {twilioTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                Probar SMS
              </button>
            </div>
          </div>
        </div>
      </section>
      </>
      )}

      {/* ── VOICE CALL TRACKING ─────────────────────────────────────────────── */}
      <section className="rounded-sm border border-border bg-card shadow-sm">
        <div className="border-b border-border px-6 py-5">
          <div className="flex items-start gap-3">
            <PhoneCall className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-semibold">Llamadas y conversiones</h2>
              <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                Configura números de seguimiento de Twilio sin confundir un clic con una llamada real.
                El teléfono de la persona se cifra en la base de datos y las grabaciones están apagadas por defecto.
              </p>
            </div>
          </div>
        </div>
        <div className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="space-y-2 text-xs font-bold uppercase tracking-widest">
              Número de seguimiento del sitio
              <input
                value={edits.call_tracking_site_number ?? settings.call_tracking_site_number?.value ?? ""}
                onChange={(event) => setEdit("call_tracking_site_number", event.target.value)}
                placeholder="+1 813 797 2316"
                className="h-10 w-full border border-border bg-secondary px-3 font-normal tracking-normal"
              />
              <span className="block text-[11px] font-normal normal-case tracking-normal text-muted-foreground">Configúralo en Twilio con el webhook de voz.</span>
            </label>
            <label className="space-y-2 text-xs font-bold uppercase tracking-widest">
              Número de seguimiento de Google Ads
              <input
                value={edits.call_tracking_google_ads_number ?? settings.call_tracking_google_ads_number?.value ?? ""}
                onChange={(event) => setEdit("call_tracking_google_ads_number", event.target.value)}
                placeholder="+1…"
                className="h-10 w-full border border-border bg-secondary px-3 font-normal tracking-normal"
              />
              <span className="block text-[11px] font-normal normal-case tracking-normal text-muted-foreground">Opcional: sepáralo del número del sitio para atribución directa.</span>
            </label>
            <label className="space-y-2 text-xs font-bold uppercase tracking-widest">
              Número al que se desvían las llamadas
              <input
                value={edits.call_tracking_forward_to ?? settings.call_tracking_forward_to?.value ?? ""}
                onChange={(event) => setEdit("call_tracking_forward_to", event.target.value)}
                placeholder="+1…"
                className="h-10 w-full border border-border bg-secondary px-3 font-normal tracking-normal"
              />
            </label>
            <label className="space-y-2 text-xs font-bold uppercase tracking-widest">
              Segundos mínimos para calificar
              <input
                type="number"
                min="0"
                max="3600"
                value={edits.call_tracking_qualification_seconds ?? settings.call_tracking_qualification_seconds?.value ?? "60"}
                onChange={(event) => setEdit("call_tracking_qualification_seconds", event.target.value)}
                className="h-10 w-full border border-border bg-secondary px-3 font-normal tracking-normal"
              />
            </label>
          </div>
          <div className="grid gap-4 border-t border-border pt-5 md:grid-cols-2">
            <label className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest">
              <input
                type="checkbox"
                checked={(edits.call_tracking_enabled ?? settings.call_tracking_enabled?.value ?? "false") === "true"}
                onChange={(event) => setEdit("call_tracking_enabled", event.target.checked ? "true" : "false")}
                className="h-5 w-5 accent-primary"
              />
              Activar documentación de llamadas
            </label>
            <label className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest">
              <input
                type="checkbox"
                checked={(edits.call_tracking_record_calls ?? settings.call_tracking_record_calls?.value ?? "false") === "true"}
                onChange={(event) => setEdit("call_tracking_record_calls", event.target.checked ? "true" : "false")}
                className="h-5 w-5 accent-primary"
              />
              Grabar llamadas (requiere consentimiento y política aplicable)
            </label>
          </div>
          <div className="border-t border-border pt-5">
            <p className="text-xs font-bold uppercase tracking-widest">URLs para Twilio</p>
            <div className="mt-3 grid gap-2 text-xs text-muted-foreground">
              <code className="break-all border border-border bg-secondary px-3 py-2">Voz: {`${window.location.origin}${BASE}/api/call-tracking/voice`}</code>
              <code className="break-all border border-border bg-secondary px-3 py-2">Estado: {`${window.location.origin}${BASE}/api/call-tracking/status`}</code>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-muted-foreground">Twilio debe firmar estas solicitudes con el Auth Token. Si no hay Auth Token configurado, el endpoint rechazará el webhook aunque la API de SMS funcione.</p>
          </div>
          <button
            type="button"
            onClick={() => saveSection([
              "call_tracking_enabled", "call_tracking_site_number", "call_tracking_google_ads_number",
              "call_tracking_forward_to", "call_tracking_qualification_seconds", "call_tracking_record_calls",
            ], "call_tracking")}
            disabled={saving === "call_tracking"}
            className="flex items-center justify-center gap-2 bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving === "call_tracking" ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar configuración de llamadas
          </button>
        </div>
      </section>

      {/* ── SMS ACTIVITY ───────────────────────────────────────────────────── */}
      <section className="rounded-sm border border-border bg-card shadow-sm">
        <div className="border-b border-border px-6 py-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">Historial SMS y bajas globales</h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Cada intento queda registrado. “Sent” significa aceptado por Twilio; “delivered” confirma la entrega del operador.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select value={smsFilter} onChange={(event) => setSmsFilter(event.target.value)} className="h-10 border border-border bg-secondary px-3 text-xs">
                <option value="all">Todos</option>
                <option value="failed">Fallidos</option>
                <option value="delivered">Entregados</option>
                <option value="admin">Administración</option>
                <option value="review">Reseñas</option>
                <option value="transactional">Transaccionales</option>
              </select>
              <button type="button" onClick={fetchData} className="inline-flex h-10 items-center gap-2 border border-border px-3 text-xs font-bold uppercase tracking-wider hover:bg-secondary">
                <RefreshCw className="h-4 w-4" /> Actualizar
              </button>
            </div>
          </div>
        </div>
        <div className="grid gap-4 border-b border-border p-6 sm:grid-cols-3">
          {[
            ["Registrados", smsMessages.length],
            ["Entregados", smsMessages.filter((message) => ["delivered", "read"].includes(message.status)).length],
            ["Bajas activas", smsPreferences.filter((preference) => preference.consentStatus === "unsubscribed").length],
          ].map(([label, value]) => (
            <div key={label} className="border border-border bg-background p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-border bg-secondary/40 uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-6 py-3">Fecha</th>
                <th className="px-3 py-3">Destino / evento</th>
                <th className="px-3 py-3">Mensaje</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-3 py-3">SID / entrega</th>
                <th className="px-6 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {smsMessages
                .filter((message) => smsFilter === "all" || message.status === smsFilter || message.category === smsFilter)
                .slice(0, 50)
                .map((message) => (
                  <tr key={message.id} className="border-b border-border/70 align-top">
                    <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">{new Date(message.createdAt).toLocaleString()}</td>
                    <td className="px-3 py-4">
                      <div className="font-semibold">{message.toPhone}</div>
                      <div className="mt-1 text-muted-foreground">{message.eventType ?? message.category}</div>
                    </td>
                    <td className="max-w-[330px] px-3 py-4 text-muted-foreground">{message.body}</td>
                    <td className="px-3 py-4">
                      <span className={`border px-2 py-1 font-bold uppercase tracking-wider ${
                        ["delivered", "read"].includes(message.status)
                          ? "border-green-500/40 text-green-400"
                          : message.status === "failed" || message.status === "opted_out"
                            ? "border-red-500/40 text-red-400"
                            : "border-border text-foreground"
                      }`}>{message.status}</span>
                      {message.error && <div className="mt-2 max-w-[220px] text-red-400">{message.error}</div>}
                    </td>
                    <td className="px-3 py-4 text-muted-foreground">
                      <div>{message.messageSid ?? "—"}</div>
                      <div className="mt-1">{message.deliveredAt ? new Date(message.deliveredAt).toLocaleString() : "Sin entrega confirmada"}</div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {["failed", "undelivered"].includes(message.status) && (
                        <button type="button" disabled={smsLoading} onClick={() => retrySms(message.id)} className="border border-border px-3 py-2 font-bold uppercase tracking-wider hover:bg-secondary disabled:opacity-50">Reintentar</button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {smsMessages.length === 0 && <p className="p-8 text-sm text-muted-foreground">Todavía no hay mensajes SMS registrados.</p>}
        </div>
        <div className="grid gap-6 border-t border-border p-6 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest">Administrar un número</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Una baja manual bloquea todos los eventos. Solo marca suscrito cuando exista consentimiento explícito.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                value={smsPreferencePhone}
                onChange={(event) => setSmsPreferencePhone(event.target.value)}
                placeholder="+1 813 000 0000"
                className="h-10 flex-1 border border-border bg-secondary px-3 text-sm"
              />
              <select value={smsPreferenceStatus} onChange={(event) => setSmsPreferenceStatus(event.target.value as typeof smsPreferenceStatus)} className="h-10 border border-border bg-secondary px-3 text-xs">
                <option value="unsubscribed">Bloquear</option>
                <option value="subscribed">Suscrito</option>
                <option value="unknown">Desconocido</option>
              </select>
              <button type="button" disabled={smsLoading || !smsPreferencePhone.trim()} onClick={saveSmsPreference} className="h-10 border border-primary bg-primary px-4 text-xs font-bold uppercase tracking-wider text-primary-foreground disabled:opacity-50">Guardar</button>
            </div>
          </div>
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-widest">Números con preferencia</p>
            <div className="max-h-44 space-y-2 overflow-y-auto">
              {smsPreferences.slice(0, 50).map((preference) => (
                <div key={preference.id} className="flex items-center justify-between border border-border px-3 py-2 text-xs">
                  <span>{preference.phone}</span>
                  <span className={preference.consentStatus === "unsubscribed" ? "text-red-400" : preference.consentStatus === "subscribed" ? "text-green-400" : "text-muted-foreground"}>{preference.consentStatus}</span>
                </div>
              ))}
              {smsPreferences.length === 0 && <p className="text-sm text-muted-foreground">No hay preferencias registradas.</p>}
            </div>
          </div>
        </div>
      </section>

      {/* ── AI PROVIDERS ─────────────────────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-5">
          <Cpu className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Inteligencia Artificial</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          Selecciona el proveedor activo. Solo necesitas configurar la llave del que vayas a usar.
          El sistema usa el proveedor activo para generar contenido SEO, alt-texts, y más.
        </p>

        {/* Active provider selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-8">
          {AI_PROVIDERS.map((p) => {
            const isActive = activeProvider === p.id;
            const isConfigured = status?.providers[p.id]?.configured;
            return (
              <button
                key={p.id}
                onClick={() => setEdit("ai_provider_active", p.id)}
                className={`relative text-left p-4 rounded-sm border bg-gradient-to-br transition-all ${p.color} ${
                  isActive
                    ? "ring-2 ring-primary ring-offset-1 ring-offset-background"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.badge}`}>
                    {p.id.toUpperCase()}
                  </span>
                  {isConfigured ? (
                    <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-muted-foreground shrink-0" />
                  )}
                </div>
                <p className="font-semibold text-sm mt-2">{p.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>
                {isActive && (
                  <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary animate-pulse" />
                )}
              </button>
            );
          })}
        </div>

        {/* Per-provider key + model */}
        <div className="space-y-4">
          {AI_PROVIDERS.map((p) => {
            const isActive = activeProvider === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-sm border border-border bg-card p-5 transition-opacity ${
                  isActive ? "opacity-100" : "opacity-50"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.badge}`}>
                      {p.name}
                    </span>
                    {isActive && (
                      <span className="text-xs text-primary font-medium">— ACTIVO</span>
                    )}
                  </div>
                  <a
                    href={p.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-muted-foreground hover:text-primary transition-colors underline underline-offset-2"
                  >
                    Obtener llave →
                  </a>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                      API Key
                      {settings[p.keyField]?.isSet && (
                        <span className="ml-2 text-green-400 normal-case tracking-normal">✓ configurada</span>
                      )}
                    </label>
                    <SecretInput
                      value={getDisplayValue(p.keyField)}
                      onChange={(v) => setEdit(p.keyField, v)}
                      placeholder={
                        settings[p.keyField]?.isSet
                          ? "••••••••••••  (dejar vacío para no cambiar)"
                          : "Pega tu API key aquí…"
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                      Modelo por defecto
                    </label>
                    <select
                      value={getDisplayValue(p.modelField) || settings[p.modelField]?.value || p.defaultModel}
                      onChange={(e) => setEdit(p.modelField, e.target.value)}
                      className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
                    >
                      {p.models.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end mt-4">
          <button
            onClick={() =>
              saveSection(
                [
                  "ai_provider_active",
                  ...AI_PROVIDERS.flatMap((p) => [p.keyField, p.modelField]),
                ],
                "ai",
              )
            }
            disabled={saving === "ai"}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving === "ai" ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Guardar configuración de IA
          </button>
        </div>
      </section>

      <div className="border-t border-border" />

      {/* ── COMPLETED PROJECT MAP ─────────────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-5">
          <Map className="w-5 h-5 text-primary" />
          <div>
            <h2 className="text-lg font-semibold">Mapa de trabajos finalizados</h2>
            <p className="text-xs text-muted-foreground">Mapa propio del sitio para mostrar instalaciones completadas.</p>
          </div>
        </div>
        <div className="rounded-sm border border-border bg-card p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center gap-3 border border-border p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={(edits.maps_enabled ?? (settings.maps_enabled?.value === "true" ? "true" : "false")) === "true"}
                onChange={(event) => setEdit("maps_enabled", event.target.checked ? "true" : "false")}
                className="h-5 w-5 accent-primary"
              />
              <span>
                <span className="block text-sm font-semibold">Activar mapa público</span>
                <span className="block text-xs text-muted-foreground mt-1">Permite mostrar trabajos publicados fuera del panel.</span>
              </span>
            </label>
            <label className="flex items-center gap-3 border border-border p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={(edits.maps_widget_enabled ?? (settings.maps_widget_enabled?.value === "true" ? "true" : "false")) === "true"}
                onChange={(event) => setEdit("maps_widget_enabled", event.target.checked ? "true" : "false")}
                className="h-5 w-5 accent-primary"
              />
              <span>
                <span className="block text-sm font-semibold">Widget en Home</span>
                <span className="block text-xs text-muted-foreground mt-1">Inserta el mapa después de los trabajos recientes.</span>
              </span>
            </label>
          </div>
           <div className="border border-primary/20 bg-primary/5 p-4">
             <p className="text-sm font-semibold">Leaflet + OpenStreetMap activo</p>
             <p className="mt-2 text-xs leading-5 text-muted-foreground">
               El mapa propio usa OpenStreetMap y no necesita una clave de Google Maps. Los botones de cada trabajo todavía pueden abrir Google Maps mediante una dirección pública aproximada.
             </p>
           </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-xs text-muted-foreground">
               Configura direcciones, privacidad, imágenes y enlaces desde <strong className="text-foreground">Mapa de trabajos</strong> en el menú lateral.
            </p>
            <button
               onClick={() => saveSection(["maps_enabled", "maps_widget_enabled"], "maps")}
              disabled={saving === "maps"}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "maps" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar mapa
            </button>
          </div>
        </div>
      </section>

      <div className="border-t border-border" />

      {/* ── SOCIAL / META ─────────────────────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-5">
          <Share2 className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Redes Sociales — Meta</h2>
        </div>

        {/* Meta / Facebook */}
        <div className="rounded-sm border border-border bg-card p-6 mb-4">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 rounded bg-[#1877F2] flex items-center justify-center">
              <Globe className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-semibold text-sm">Meta / Facebook</p>
              <p className="text-xs text-muted-foreground">Conecta tu página y pixel de seguimiento</p>
            </div>
            {status?.social.meta.configured && (
              <span className="ml-auto flex items-center gap-1 text-xs text-green-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Conectado
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { key: "meta_app_id",            label: "App ID",            secret: false, placeholder: "123456789012345" },
              { key: "meta_app_secret",         label: "Secreto de la app",        secret: true,  placeholder: "••••••••••••••••" },
              { key: "meta_page_access_token",  label: "Token de acceso de página", secret: true,  placeholder: "EAAxxxxxxxx…" },
              { key: "meta_pixel_id",           label: "ID del píxel",          secret: false, placeholder: "987654321098765" },
            ].map((f) => (
              <div key={f.key}>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                  {f.label}
                  {settings[f.key]?.isSet && (
                    <span className="ml-2 text-green-400 normal-case tracking-normal">✓ configurado</span>
                  )}
                </label>
                {f.secret ? (
                  <SecretInput
                    value={getDisplayValue(f.key)}
                    onChange={(v) => setEdit(f.key, v)}
                    placeholder={settings[f.key]?.isSet ? "dejar vacío = sin cambios" : f.placeholder}
                  />
                ) : (
                  <input
                    type="text"
                    value={getDisplayValue(f.key) || settings[f.key]?.value || ""}
                    onChange={(e) => setEdit(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
                  />
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Obtén tus credenciales en{" "}
            <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">
              developers.facebook.com/apps
            </a>
          </p>
        </div>

        {/* Instagram */}
        <div className="rounded-sm border border-border bg-card p-6 mb-4">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-[#833AB4] via-[#FD1D1D] to-[#FCAF45] flex items-center justify-center">
              <Instagram className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-semibold text-sm">Instagram</p>
              <p className="text-xs text-muted-foreground">Business Graph API</p>
            </div>
            {status?.social.instagram.configured && (
              <span className="ml-auto flex items-center gap-1 text-xs text-green-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Conectado
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { key: "instagram_access_token",  label: "Token de acceso",         secret: true,  placeholder: "IGQxxx…" },
              { key: "instagram_business_id",   label: "ID de cuenta comercial",  secret: false, placeholder: "17841400000000000" },
            ].map((f) => (
              <div key={f.key}>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                  {f.label}
                  {settings[f.key]?.isSet && (
                    <span className="ml-2 text-green-400 normal-case tracking-normal">✓ configurado</span>
                  )}
                </label>
                {f.secret ? (
                  <SecretInput
                    value={getDisplayValue(f.key)}
                    onChange={(v) => setEdit(f.key, v)}
                    placeholder={settings[f.key]?.isSet ? "dejar vacío = sin cambios" : f.placeholder}
                  />
                ) : (
                  <input
                    type="text"
                    value={getDisplayValue(f.key) || settings[f.key]?.value || ""}
                    onChange={(e) => setEdit(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* WhatsApp */}
        <div className="rounded-sm border border-border bg-card p-6 mb-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 rounded bg-[#25D366] flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-semibold text-sm">WhatsApp Business API</p>
              <p className="text-xs text-muted-foreground">Mensajes automáticos y notificaciones</p>
            </div>
            {status?.social.whatsapp.configured && (
              <span className="ml-auto flex items-center gap-1 text-xs text-green-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Conectado
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { key: "whatsapp_phone_number_id", label: "ID del número de teléfono", secret: false, placeholder: "123456789012345" },
              { key: "whatsapp_access_token",    label: "Token de acceso",    secret: true,  placeholder: "EAAxxxxxxxx…" },
            ].map((f) => (
              <div key={f.key}>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                  {f.label}
                  {settings[f.key]?.isSet && (
                    <span className="ml-2 text-green-400 normal-case tracking-normal">✓ configurado</span>
                  )}
                </label>
                {f.secret ? (
                  <SecretInput
                    value={getDisplayValue(f.key)}
                    onChange={(v) => setEdit(f.key, v)}
                    placeholder={settings[f.key]?.isSet ? "dejar vacío = sin cambios" : f.placeholder}
                  />
                ) : (
                  <input
                    type="text"
                    value={getDisplayValue(f.key) || settings[f.key]?.value || ""}
                    onChange={(e) => setEdit(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
                  />
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Configura en{" "}
            <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">
              Meta for Developers → WhatsApp → API Setup
            </a>
          </p>
        </div>

        <div className="flex justify-end">
          <button
            onClick={() =>
              saveSection(
                [
                  "meta_app_id", "meta_app_secret", "meta_page_access_token", "meta_pixel_id",
                  "instagram_access_token", "instagram_business_id",
                  "whatsapp_phone_number_id", "whatsapp_access_token",
                ],
                "social",
              )
            }
            disabled={saving === "social"}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving === "social" ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Guardar redes sociales
          </button>
        </div>
      </section>

      <div className="border-t border-border" />

      {/* ── PAYMENTS / SHIPPING ───────────────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-5">
          <Truck className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Pagos y envíos</h2>
        </div>
        <div className="rounded-sm border border-border bg-card p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Despacho
              <select
                value={edits.shipping_mode ?? shippingConfig?.mode ?? "manual"}
                onChange={(event) => setEdit("shipping_mode", event.target.value)}
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              >
                <option value="manual">Manual — confirmar y enviar desde Administración</option>
                <option value="automatic">Automático — calcular tarifas con el proveedor</option>
              </select>
            </label>
            <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
              Proveedor
              <select
                value={edits.shipping_provider ?? shippingConfig?.provider ?? "manual"}
                onChange={(event) => setEdit("shipping_provider", event.target.value)}
                className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
              >
                <option value="manual">Manual</option>
                <option value="shippo">Shippo</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <span className={`px-3 py-1 border ${shippingConfig?.providerConfigured ? "border-green-500/40 text-green-400" : "border-border text-muted-foreground"}`}>
              {shippingConfig?.providerConfigured ? "Clave de Shippo configurada" : "Clave de Shippo no configurada"}
            </span>
            <span className={`px-3 py-1 border ${shippingConfig?.originConfigured ? "border-green-500/40 text-green-400" : "border-border text-muted-foreground"}`}>
              {shippingConfig?.originConfigured ? "Dirección de origen configurada" : "Dirección de origen incompleta"}
            </span>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
              Clave API de Shippo
              {shippingConfig?.providerConfigured && <span className="ml-2 text-green-400 normal-case tracking-normal">✓ configurado</span>}
            </label>
            <SecretInput
              value={getDisplayValue("shipping_api_key")}
              onChange={(value) => setEdit("shipping_api_key", value)}
              placeholder={shippingConfig?.providerConfigured ? "deja vacío para conservar la clave actual" : "ShippoToken…"}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              ["shipping_origin_name", "Origin name", shippingConfig?.origin?.name ?? "Iron Transformation"],
              ["shipping_origin_address", "Origin street", shippingConfig?.origin?.street1 ?? ""],
              ["shipping_origin_city", "Origin city", shippingConfig?.origin?.city ?? ""],
              ["shipping_origin_state", "Origin state", shippingConfig?.origin?.state ?? "FL"],
              ["shipping_origin_zip", "Origin ZIP", shippingConfig?.origin?.zip ?? ""],
            ].map(([key, label, fallback]) => (
              <label key={key} className="space-y-2 text-xs uppercase tracking-widest font-bold">
                {label}
                <input
                  value={edits[key] ?? fallback}
                  onChange={(event) => setEdit(key, event.target.value)}
                  className="w-full h-10 px-3 bg-secondary border border-border font-normal tracking-normal"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <button onClick={saveShipping} disabled={saving === "shipping"} className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50">
              {saving === "shipping" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar pagos y envíos
            </button>
          </div>
        </div>
      </section>

      {/* ── INFO BOX ─────────────────────────────────────────────────────── */}
      <div className="rounded-sm border border-border bg-card/50 p-5">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Seguridad
        </p>
        <p className="text-sm text-muted-foreground">
          Las API keys se almacenan cifradas en la base de datos del servidor y nunca se
          exponen en el frontend. Solo se muestran enmascaradas (••••) en esta pantalla.
          El proveedor de IA activo se usa automáticamente en todo el sistema.
        </p>
      </div>
    </div>
  );
}
