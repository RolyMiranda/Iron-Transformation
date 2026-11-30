import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, KeyRound, Link2, Loader2, LogOut, PhoneCall, PlayCircle, RefreshCw, ShieldCheck, Sparkles, Target, TestTube2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type Status = {
  configured: boolean;
  connected: boolean;
  email: string | null;
  customerId: string | null;
  loginCustomerId: string | null;
  connectedAt: string | null;
  apiVersion: string;
  redirectUri: string;
  missingConfiguration: string[];
  phoneConversionActionId: string | null;
  offlineConversionActionId: string | null;
};

type Account = {
  customerId: string;
  resourceName: string;
  descriptiveName: string;
  currencyCode: string | null;
  timeZone: string | null;
  manager: boolean;
};

type Campaign = {
  campaignId: string;
  resourceName: string;
  name: string;
  status: string;
  channelType: string;
  budgetResourceName: string | null;
  budgetMicros: number | null;
  impressions: number;
  clicks: number;
  ctr: number;
  costMicros: number;
  conversions: number;
  searchImpressionShare: number | null;
};

type Finding = {
  id: string;
  severity: "high" | "medium" | "low";
  campaignName: string;
  title: string;
  detail: string;
  recommendation: string;
};

type GoogleAdsCall = {
  resourceName: string;
  date: string | null;
  startAt: string | null;
  endAt: string | null;
  durationSeconds: number;
  status: string;
  type: string;
  trackingDisplayLocation: string;
  callerCountryCode: string | null;
  callerAreaCode: string | null;
  campaignId: string | null;
  campaignName: string | null;
  adGroupId: string | null;
  adGroupName: string | null;
  adId: string | null;
  adName: string | null;
  conversions: number;
  allConversions: number;
};

type Audit = {
  auditedAt: string;
  period: string;
  campaigns: Campaign[];
  findings: Finding[];
  ai: {
    summary?: string;
    priorities?: Array<{ severity?: string; title?: string; why?: string; nextStep?: string }>;
  } | null;
};

function formatMoney(micros: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(micros / 1_000_000);
}

function formatPercent(value: number | null) {
  return value == null ? "—" : `${(value * 100).toFixed(2)}%`;
}

function formatCallDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function callerAreaLabel(call: GoogleAdsCall) {
  const country = call.callerCountryCode ? `+${call.callerCountryCode}` : "";
  const area = call.callerAreaCode ? ` (${call.callerAreaCode})` : "";
  return country || area ? `${country}${area}` : "No disponible vía API";
}

export default function AdminGoogleAds() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [loginCustomerId, setLoginCustomerId] = useState("");
  const [phoneConversionActionId, setPhoneConversionActionId] = useState("");
  const [offlineConversionActionId, setOfflineConversionActionId] = useState("");
  const [audit, setAudit] = useState<Audit | null>(null);
  const [calls, setCalls] = useState<GoogleAdsCall[]>([]);
  const [callsPeriod, setCallsPeriod] = useState("30");
  const [loading, setLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [callsLoading, setCallsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const selectedAccount = useMemo(() => accounts.find((account) => account.customerId === customerId), [accounts, customerId]);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/status`, { credentials: "include" });
      const data = await response.json();
      setStatus(data);
      setCustomerId(data.customerId || "");
      setLoginCustomerId(data.loginCustomerId || "");
      setPhoneConversionActionId(data.phoneConversionActionId || "");
      setOfflineConversionActionId(data.offlineConversionActionId || "");
    } catch {
      toast({ title: "No se pudo cargar Google Ads", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const saveConversionSettings = async () => {
    setSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/conversion-settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneConversionActionId, offlineConversionActionId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar la configuración de conversiones.");
      setStatus(data);
      toast({ title: "Conversiones guardadas", description: "Los IDs quedan preparados para llamadas calificadas e importación offline." });
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected") === "1") {
      toast({ title: "Google Ads conectado", description: params.get("email") || "La autorización se completó correctamente." });
      window.history.replaceState({}, "", window.location.pathname);
    }
    if (params.get("error")) {
      toast({ title: "No se pudo conectar Google Ads", description: params.get("error"), variant: "destructive" });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const loadAccounts = async () => {
    setAccountsLoading(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/accounts`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron consultar las cuentas.");
      setAccounts(data.accounts || []);
      if (!customerId && data.accounts?.[0]?.customerId) setCustomerId(data.accounts[0].customerId);
      toast({ title: "Cuentas actualizadas", description: `${data.accounts?.length || 0} cuenta(s) accesible(s).` });
    } catch (error) {
      toast({ title: "Error al consultar cuentas", description: error instanceof Error ? error.message : "Google Ads no respondió.", variant: "destructive" });
    } finally {
      setAccountsLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, loginCustomerId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
      setStatus(data);
      toast({ title: "Cuenta guardada", description: "Esta cuenta se usará para las auditorías." });
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTestLoading(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/test`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La prueba falló.");
      setAccounts(data.accounts || []);
      toast({ title: "Conexión verificada", description: data.message });
    } catch (error) {
      toast({ title: "La prueba falló", description: error instanceof Error ? error.message : "Google Ads no respondió.", variant: "destructive" });
    } finally {
      setTestLoading(false);
    }
  };

  const loadCalls = async () => {
    if (!customerId) {
      toast({ title: "Selecciona una cuenta", description: "Primero consulta y selecciona una cuenta de Google Ads.", variant: "destructive" });
      return;
    }
    setCallsLoading(true);
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setUTCDate(startDate.getUTCDate() - Number(callsPeriod));
      const params = new URLSearchParams({
        customerId,
        startDate: startDate.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
      });
      const response = await fetch(`${BASE}/api/google-ads/calls?${params.toString()}`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron consultar las llamadas.");
      setCalls(data.calls || []);
      toast({ title: "Llamadas actualizadas", description: `${data.calls?.length || 0} llamada(s) devuelta(s) por Google Ads.` });
    } catch (error) {
      toast({ title: "No se pudieron cargar las llamadas", description: error instanceof Error ? error.message : "Google Ads no respondió.", variant: "destructive" });
    } finally {
      setCallsLoading(false);
    }
  };

  const runAudit = async () => {
    if (!customerId) {
      toast({ title: "Selecciona una cuenta", description: "Primero consulta y selecciona una cuenta de Google Ads.", variant: "destructive" });
      return;
    }
    setAuditLoading(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/audit`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La auditoría falló.");
      setAudit(data);
      toast({ title: "Auditoría completada", description: `${data.findings?.length || 0} hallazgo(s) requieren atención.` });
    } catch (error) {
      toast({ title: "No se pudo auditar la cuenta", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setAuditLoading(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm("¿Desconectar la cuenta de Google Ads de este panel?")) return;
    await fetch(`${BASE}/api/google-ads/disconnect`, { method: "POST", credentials: "include" });
    setAccounts([]);
    setAudit(null);
    setCalls([]);
    await loadStatus();
    toast({ title: "Google Ads desconectado" });
  };

  const mutateCampaign = async (campaign: Campaign, type: "pause_campaign" | "enable_campaign") => {
    const verb = type === "pause_campaign" ? "pausar" : "habilitar";
    if (!window.confirm(`¿Confirmas ${verb} la campaña “${campaign.name}” en Google Ads?`)) return;
    setMutatingId(campaign.campaignId);
    try {
      const response = await fetch(`${BASE}/api/google-ads/mutate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, action: { type, resourceName: campaign.resourceName, confirmed: true } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Google Ads rechazó la acción.");
      toast({ title: "Cambio aplicado", description: `La campaña “${campaign.name}” fue actualizada.` });
      await runAudit();
    } catch (error) {
      toast({ title: "No se aplicó el cambio", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setMutatingId(null);
    }
  };

  const updateBudget = async (campaign: Campaign) => {
    if (!campaign.budgetResourceName) {
      toast({ title: "Presupuesto no disponible", description: "Google Ads no devolvió el recurso de presupuesto para esta campaña.", variant: "destructive" });
      return;
    }
    const current = campaign.budgetMicros ? (campaign.budgetMicros / 1_000_000).toFixed(2) : "";
    const value = window.prompt(`Nuevo presupuesto diario en USD para “${campaign.name}”:`, current);
    if (value === null) return;
    const dollars = Number(value);
    if (!Number.isFinite(dollars) || dollars <= 0) {
      toast({ title: "Presupuesto no válido", description: "Escribe un número mayor que cero.", variant: "destructive" });
      return;
    }
    if (!window.confirm(`¿Confirmas establecer ${formatMoney(Math.round(dollars * 1_000_000))} diarios para “${campaign.name}”?`)) return;
    setMutatingId(campaign.campaignId);
    try {
      const response = await fetch(`${BASE}/api/google-ads/mutate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, action: { type: "set_campaign_budget", resourceName: campaign.budgetResourceName, amountMicros: Math.round(dollars * 1_000_000), confirmed: true } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Google Ads rechazó el presupuesto.");
      toast({ title: "Presupuesto actualizado", description: `El cambio quedó aplicado en “${campaign.name}”.` });
      await runAudit();
    } catch (error) {
      toast({ title: "No se aplicó el presupuesto", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setMutatingId(null);
    }
  };

  if (loading) {
    return <div className="flex items-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Cargando Google Ads…</div>;
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">Marketing de búsqueda</p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">Google Ads Lab</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
            Conecta la cuenta, prueba el acceso y ejecuta auditorías con datos reales. La IA propone mejoras; ninguna modificación se aplica sin confirmación.
          </p>
        </div>
        <a href="https://developers.google.com/google-ads/api/docs/start" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
          Documentación oficial <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>

      <section className={`border p-5 ${status?.connected ? "border-green-500/30 bg-green-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-3">
            {status?.connected ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />}
            <div>
              <p className="font-bold">{status?.connected ? "Google Ads conectado" : "Google Ads no está conectado"}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {status?.connected ? `${status.email || "Cuenta Google autorizada"} · API ${status.apiVersion}` : "La conexión usará OAuth con la cuenta de Google que elijas en la ventana de autorización."}
              </p>
              {!status?.configured && (
                <p className="mt-3 text-xs text-amber-800">
                  Faltan credenciales de servidor: {status?.missingConfiguration.join(", ")}.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!status?.connected ? (
              <a href={`${BASE}/api/google-ads/oauth/start`} className={`inline-flex h-10 items-center gap-2 bg-primary px-4 text-xs font-bold uppercase tracking-widest text-primary-foreground ${!status?.configured ? "pointer-events-none opacity-50" : ""}`}>
                <Link2 className="h-4 w-4" /> Conectar con Google
              </a>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={() => void testConnection()} disabled={testLoading} className="rounded-none uppercase tracking-widest text-xs font-bold">
                  {testLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <TestTube2 className="mr-2 h-4 w-4" />} Probar conexión
                </Button>
                <Button type="button" variant="outline" onClick={() => void disconnect()} className="rounded-none uppercase tracking-widest text-xs font-bold text-destructive">
                  <LogOut className="mr-2 h-4 w-4" /> Desconectar
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="border border-border bg-card p-6">
          <div className="mb-5 flex items-center gap-3">
            <Target className="h-5 w-5 text-primary" />
            <div><h2 className="font-bold uppercase tracking-widest">Cuenta de trabajo</h2><p className="mt-1 text-xs text-muted-foreground">Las auditorías se ejecutan sobre una cuenta de cliente, no sobre el MCC completo.</p></div>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Customer ID</label>
              <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} disabled={!status?.connected || accounts.length === 0} className="h-11 w-full border border-input bg-background px-3 text-sm">
                <option value="">Selecciona una cuenta</option>
                {accounts.map((account) => <option key={account.customerId} value={account.customerId}>{account.descriptiveName} · {account.customerId}{account.manager ? " · MCC" : ""}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Login customer ID <span className="font-normal normal-case">(opcional para MCC)</span></label>
              <input value={loginCustomerId} onChange={(event) => setLoginCustomerId(event.target.value)} placeholder="Ej. 1234567890" className="h-11 w-full border border-input bg-background px-3 text-sm" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void loadAccounts()} disabled={!status?.connected || accountsLoading} className="rounded-none uppercase tracking-widest text-xs font-bold">
                {accountsLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />} Consultar cuentas
              </Button>
              <Button type="button" onClick={() => void saveSettings()} disabled={!status?.connected || saving} className="rounded-none uppercase tracking-widest text-xs font-bold">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar cuenta
              </Button>
            </div>
            {selectedAccount && <p className="text-xs text-muted-foreground">{selectedAccount.currencyCode || "Moneda no disponible"} · {selectedAccount.timeZone || "Zona horaria no disponible"}</p>}
          </div>
        </div>
        <div className="border border-border bg-card p-6">
          <div className="mb-5 flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Modo seguro</h2><p className="mt-1 text-xs text-muted-foreground">Controles para evitar cambios ciegos.</p></div></div>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> Primero lectura y diagnóstico.</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> La IA solo recomienda; no inventa conversiones ni resultados.</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> Las mutaciones futuras requieren confirmación explícita.</li>
          </ul>
        </div>
      </section>

      <section className="border border-border bg-card p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-3"><Target className="h-5 w-5 text-primary" /><h2 className="font-bold uppercase tracking-widest">Conversiones telefónicas</h2></div>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Guarda los identificadores sin subir conversiones automáticamente. La bandeja de llamadas conserva el GCLID y permite revisar la llamada antes de preparar la importación.
            </p>
          </div>
          <Button type="button" onClick={() => void saveConversionSettings()} disabled={saving} className="rounded-none uppercase tracking-widest text-xs font-bold">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar IDs
          </Button>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Phone conversion action ID
            <input value={phoneConversionActionId} onChange={(event) => setPhoneConversionActionId(event.target.value)} placeholder="customers/123/conversionActions/456" className="mt-2 h-11 w-full border border-input bg-background px-3 text-sm font-normal tracking-normal" />
          </label>
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Offline conversion action ID
            <input value={offlineConversionActionId} onChange={(event) => setOfflineConversionActionId(event.target.value)} placeholder="customers/123/conversionActions/789" className="mt-2 h-11 w-full border border-input bg-background px-3 text-sm font-normal tracking-normal" />
          </label>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Requiere que la acción exista en la cuenta elegida. La subida debe seguir siendo una decisión administrativa explícita.</p>
      </section>

      <section className="space-y-5 border border-border bg-card p-6" data-testid="section-google-ads-calls">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-3">
            <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h2 className="font-bold uppercase tracking-widest">Llamadas registradas por Google Ads</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                Este reporte consulta directamente el recurso <code className="text-xs">call_view</code> de la cuenta seleccionada. No usa Twilio ni convierte clics telefónicos del sitio en llamadas.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <select value={callsPeriod} onChange={(event) => setCallsPeriod(event.target.value)} className="h-10 border border-input bg-background px-3 text-xs font-bold uppercase tracking-widest">
              <option value="30">Últimos 30 días</option>
              <option value="90">Últimos 90 días</option>
            </select>
            <Button type="button" onClick={() => void loadCalls()} disabled={!status?.connected || !customerId || callsLoading} className="rounded-none uppercase tracking-widest text-xs font-bold">
              {callsLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Consultar llamadas
            </Button>
            <a href="https://ads.google.com/aw/overview" target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 border border-border px-3 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/5">
              Abrir Google Ads <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        <div className="border-l-2 border-amber-500 bg-amber-500/5 px-4 py-3 text-xs leading-5 text-muted-foreground">
          La API oficial de Google Ads devuelve duración, estado, fecha, país/área, tracking y atribución. No devuelve el número completo del llamante ni el audio de la grabación; por eso este panel no muestra un reproductor falso ni expone datos que Google no entrega por API.
        </div>
        {calls.length > 0 ? (
          <div className="overflow-x-auto border border-border">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Número disponible</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Duración</th>
                  <th className="px-4 py-3">Campaña / grupo</th>
                  <th className="px-4 py-3">Anuncio</th>
                  <th className="px-4 py-3">Conv.</th>
                  <th className="px-4 py-3">Tracking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {calls.map((call) => (
                  <tr key={call.resourceName}>
                    <td className="px-4 py-3 align-top text-xs text-muted-foreground">{call.startAt ? new Date(call.startAt).toLocaleString("es-US") : call.date || "—"}</td>
                    <td className="px-4 py-3 align-top font-medium">{callerAreaLabel(call)}</td>
                    <td className="px-4 py-3 align-top text-xs">{call.status}</td>
                    <td className="px-4 py-3 align-top font-mono text-xs">{formatCallDuration(call.durationSeconds)}</td>
                    <td className="px-4 py-3 align-top"><div className="font-medium">{call.campaignName || "Sin campaña"}</div><div className="mt-1 text-xs text-muted-foreground">{call.adGroupName || "Sin grupo"}</div></td>
                    <td className="px-4 py-3 align-top text-xs text-muted-foreground">{call.adName || "Sin anuncio"}</td>
                    <td className="px-4 py-3 align-top">{call.conversions.toFixed(1)}<div className="text-xs text-muted-foreground">all: {call.allConversions.toFixed(1)}</div></td>
                    <td className="px-4 py-3 align-top text-xs">{call.trackingDisplayLocation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="border border-dashed border-border p-5 text-sm text-muted-foreground">
            Consulta una cuenta seleccionada para cargar las llamadas registradas por Google Ads.
          </p>
        )}
      </section>

      <section className="border border-primary/30 bg-primary/5 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-3"><Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Auditoría IA de los últimos 30 días</h2><p className="mt-1 text-sm text-muted-foreground">Revisa rendimiento, medición, intención de búsqueda y oportunidades antes de tomar decisiones.</p></div></div>
          <Button type="button" onClick={() => void runAudit()} disabled={!status?.connected || auditLoading || !customerId} className="rounded-none uppercase tracking-widest text-xs font-bold">
            {auditLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-2 h-4 w-4" />} Ejecutar auditoría
          </Button>
        </div>
      </section>

      {audit && (
        <section className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="border border-border bg-card p-5"><p className="text-3xl font-bold">{audit.campaigns.length}</p><p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">Campañas revisadas</p></div>
            <div className="border border-border bg-card p-5"><p className="text-3xl font-bold">{audit.findings.length}</p><p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">Hallazgos</p></div>
            <div className="border border-border bg-card p-5"><p className="text-3xl font-bold">{new Date(audit.auditedAt).toLocaleDateString("es-US")}</p><p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">Última auditoría</p></div>
          </div>
          {audit.ai?.summary && <div className="border border-violet-500/30 bg-violet-500/5 p-6"><div className="mb-3 flex items-center gap-2 text-violet-700"><Sparkles className="h-4 w-4" /><p className="text-xs font-bold uppercase tracking-widest">Resumen de Laura IA</p></div><p className="text-sm leading-7">{audit.ai.summary}</p></div>}
          {audit.findings.length > 0 ? (
            <div className="overflow-hidden border border-border bg-card">
              <div className="border-b border-border p-5"><h2 className="font-bold uppercase tracking-widest">Hallazgos prioritarios</h2></div>
              <div className="divide-y divide-border">
                {audit.findings.map((finding) => (
                  <article key={finding.id} className="p-5">
                    <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between"><div><span className={`mr-2 inline-flex px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${finding.severity === "high" ? "bg-red-500/10 text-red-700" : finding.severity === "medium" ? "bg-amber-500/10 text-amber-700" : "bg-blue-500/10 text-blue-700"}`}>{finding.severity}</span><span className="text-xs text-muted-foreground">{finding.campaignName}</span><h3 className="mt-2 font-bold">{finding.title}</h3></div><span className="text-xs text-muted-foreground">ID {finding.id.split("-")[0]}</span></div>
                    <p className="mt-3 text-sm text-muted-foreground">{finding.detail}</p><p className="mt-3 border-l-2 border-primary pl-3 text-sm"><strong>Siguiente paso:</strong> {finding.recommendation}</p>
                  </article>
                ))}
              </div>
            </div>
          ) : <div className="border border-green-500/30 bg-green-500/5 p-6 text-sm text-green-800">No se encontraron hallazgos deterministas con las reglas actuales. Esto no sustituye una revisión de términos, anuncios y conversiones.</div>}
          {audit.ai?.priorities?.length ? <div className="border border-border bg-card p-6"><h2 className="mb-4 font-bold uppercase tracking-widest">Prioridades sugeridas por IA</h2><div className="grid gap-4 md:grid-cols-2">{audit.ai.priorities.map((priority, index) => <article key={`${priority.title}-${index}`} className="border border-border p-4"><span className="text-[10px] font-bold uppercase tracking-widest text-primary">{priority.severity || "prioridad"}</span><h3 className="mt-2 font-bold">{priority.title || "Recomendación"}</h3><p className="mt-2 text-sm text-muted-foreground">{priority.why}</p><p className="mt-3 text-sm"><strong>Próximo paso:</strong> {priority.nextStep}</p></article>)}</div></div> : null}
          <div className="overflow-x-auto border border-border bg-card"><div className="border-b border-border p-5"><h2 className="font-bold uppercase tracking-widest">Rendimiento y control por campaña</h2><p className="mt-1 text-xs text-muted-foreground">Los botones de cambio siempre muestran una confirmación antes de llamar a Google Ads.</p></div><table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground"><tr><th className="px-4 py-3">Campaña</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Impresiones</th><th className="px-4 py-3">Clics</th><th className="px-4 py-3">CTR</th><th className="px-4 py-3">Costo</th><th className="px-4 py-3">Conv.</th><th className="px-4 py-3">Acciones</th></tr></thead><tbody className="divide-y divide-border">{audit.campaigns.map((campaign) => <tr key={campaign.resourceName}><td className="px-4 py-3 font-medium">{campaign.name}</td><td className="px-4 py-3 text-xs">{campaign.status}</td><td className="px-4 py-3">{campaign.impressions.toLocaleString()}</td><td className="px-4 py-3">{campaign.clicks.toLocaleString()}</td><td className="px-4 py-3">{formatPercent(campaign.ctr)}</td><td className="px-4 py-3">{formatMoney(campaign.costMicros, selectedAccount?.currencyCode || "USD")}</td><td className="px-4 py-3">{campaign.conversions.toFixed(1)}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2">{campaign.status === "ENABLED" ? <Button type="button" variant="outline" onClick={() => void mutateCampaign(campaign, "pause_campaign")} disabled={mutatingId === campaign.campaignId} className="h-8 rounded-none px-2 text-[10px] font-bold uppercase tracking-wider">Pausar</Button> : campaign.status === "PAUSED" ? <Button type="button" variant="outline" onClick={() => void mutateCampaign(campaign, "enable_campaign")} disabled={mutatingId === campaign.campaignId} className="h-8 rounded-none px-2 text-[10px] font-bold uppercase tracking-wider">Habilitar</Button> : null}<Button type="button" variant="outline" onClick={() => void updateBudget(campaign)} disabled={mutatingId === campaign.campaignId} className="h-8 rounded-none px-2 text-[10px] font-bold uppercase tracking-wider">Presupuesto</Button></div></td></tr>)}</tbody></table></div>
        </section>
      )}

      <section className="border border-border bg-card p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-3"><KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Configuración de conexión</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Los secretos, callbacks, cuentas MCC y futuras APIs se administran desde el centro de configuración.</p></div></div>
          <a href={`${BASE}/admin/api-configuration`} className="inline-flex h-10 items-center gap-2 border border-primary px-4 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/5">Abrir configuración</a>
        </div>
      </section>
    </div>
  );
}