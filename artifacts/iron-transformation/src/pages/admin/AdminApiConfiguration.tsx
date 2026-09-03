import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, Clipboard, ExternalLink, KeyRound, Loader2, MapPin, Plus, RefreshCw, Settings2, ShieldCheck, Sparkles, Target, Unplug } from "lucide-react";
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
};

type GoogleAdsCredentials = {
  clientId: string;
  clientSecret: string;
  developerToken: string;
};

type GoogleBusinessProfileStatus = {
  configured: boolean;
  connected: boolean;
  email: string | null;
  accountName: string | null;
  locationName: string | null;
  connectedAt: string | null;
  autoPublish: boolean;
  redirectUri: string;
  missingConfiguration: string[];
};

type GoogleBusinessProfileCredentials = {
  clientId: string;
  clientSecret: string;
};

type GoogleBusinessAccount = { name: string; accountName: string | null; type: string | null; role: string | null };
type GoogleBusinessLocation = { name: string; title: string; storeCode: string | null; websiteUri: string | null };
type GoogleBusinessPost = {
  id: number;
  projectId: number;
  locationName: string;
  remotePostName: string | null;
  status: string;
  error: string | null;
  attemptedAt: string | null;
  publishedAt: string | null;
  projectTitle: string | null;
};

const futureIntegrations = [
  { name: "Google Analytics 4", detail: "Conversiones, embudos y atribución de llamadas.", color: "bg-blue-500/10 text-blue-700" },
  { name: "Google Search Console", detail: "Consultas, páginas, cobertura e impresiones orgánicas.", color: "bg-green-500/10 text-green-700" },
  { name: "Meta Ads", detail: "Preparado para una futura conexión de campañas sociales.", color: "bg-violet-500/10 text-violet-700" },
];

export default function AdminApiConfiguration() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [loginCustomerId, setLoginCustomerId] = useState("");
  const [credentials, setCredentials] = useState<GoogleAdsCredentials>({
    clientId: "",
    clientSecret: "",
    developerToken: "",
  });
  const [businessProfile, setBusinessProfile] = useState<GoogleBusinessProfileStatus | null>(null);
  const [businessAccounts, setBusinessAccounts] = useState<GoogleBusinessAccount[]>([]);
  const [businessLocations, setBusinessLocations] = useState<GoogleBusinessLocation[]>([]);
  const [businessPosts, setBusinessPosts] = useState<GoogleBusinessPost[]>([]);
  const [businessLoading, setBusinessLoading] = useState(true);
  const [businessSaving, setBusinessSaving] = useState(false);
  const [businessProfileError, setBusinessProfileError] = useState<string | null>(null);
  const [businessProfileNeedsReauthorization, setBusinessProfileNeedsReauthorization] = useState(false);
  const [businessCredentials, setBusinessCredentials] = useState<GoogleBusinessProfileCredentials>({
    clientId: "",
    clientSecret: "",
  });
  const [selectedBusinessAccount, setSelectedBusinessAccount] = useState("");
  const [selectedBusinessLocation, setSelectedBusinessLocation] = useState("");
  const [googleBusinessProfileNotice, setGoogleBusinessProfileNotice] = useState<{ title: string; description: string } | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/status`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar la configuración.");
      setStatus(data);
      setCustomerId(data.customerId || "");
      setLoginCustomerId(data.loginCustomerId || "");
    } catch (error) {
      toast({ title: "No se pudo cargar la configuración", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    void loadBusinessProfile();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("google_business_profile_error");
    if (!oauthError) return;

    const notices: Record<string, { title: string; description: string }> = {
      access_denied: {
        title: "Google bloqueó la autorización",
        description: "El proyecto OAuth está en modo de prueba. Agrega la cuenta de Google que administra el perfil como usuario de prueba en Google Cloud → OAuth consent screen → Test users y vuelve a conectar.",
      },
      missing_configuration: {
        title: "Faltan las credenciales de Google Business Profile",
        description: "Guarda el Client ID y el Client Secret de un cliente OAuth de tipo Aplicación web antes de conectar Google.",
      },
      oauth_state: {
        title: "La autorización expiró",
        description: "Inicia la conexión nuevamente desde este panel.",
      },
    };
    setGoogleBusinessProfileNotice(notices[oauthError] || {
      title: "Google no pudo completar la autorización",
      description: oauthError,
    });
    params.delete("google_business_profile_error");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }, []);

  const loadBusinessProfile = async () => {
    setBusinessLoading(true);
    setBusinessProfileError(null);
    setBusinessProfileNeedsReauthorization(false);
    try {
      const statusResponse = await fetch(`${BASE}/api/google-business-profile/status`, { credentials: "include" });
      const statusData = await statusResponse.json();
      if (!statusResponse.ok) throw new Error(statusData.error || "No se pudo cargar Google Business Profile.");
      setBusinessProfile(statusData);
      setSelectedBusinessAccount(statusData.accountName || "");
      setSelectedBusinessLocation(statusData.locationName || "");

      const postsResponse = await fetch(`${BASE}/api/google-business-profile/posts`, { credentials: "include" });
      const postsData = await postsResponse.json();
      if (postsResponse.ok) setBusinessPosts(postsData.posts || []);

      if (statusData.connected) {
        const accountsResponse = await fetch(`${BASE}/api/google-business-profile/accounts`, { credentials: "include" });
        const accountsData = await accountsResponse.json();
        if (!accountsResponse.ok) {
          if (/insufficient authentication scopes|insufficient.*scope/i.test(accountsData.error || "")) {
            setBusinessProfileNeedsReauthorization(true);
          }
          throw new Error(accountsData.error || "Google no permitió consultar las cuentas de Business Profile.");
        }
        if (accountsResponse.ok) {
          const accounts = accountsData.accounts || [];
          setBusinessAccounts(accounts);
          if (accounts.length === 0) {
            setBusinessProfileError(`Google autorizó ${statusData.email || "esta cuenta"}, pero no devolvió ninguna cuenta de Business Profile. Comprueba que este mismo correo administra la ficha y que las APIs de Business Profile están habilitadas en el proyecto de Google Cloud.`);
          }
          const account = statusData.accountName || (accounts.length === 1 ? accounts[0]?.name : "") || "";
          setSelectedBusinessAccount(account);
          if (account) {
            const locationsResponse = await fetch(`${BASE}/api/google-business-profile/locations?accountName=${encodeURIComponent(account)}`, { credentials: "include" });
            const locationsData = await locationsResponse.json();
            if (!locationsResponse.ok) {
              if (/insufficient authentication scopes|insufficient.*scope/i.test(locationsData.error || "")) {
                setBusinessProfileNeedsReauthorization(true);
              }
              throw new Error(locationsData.error || "Google no permitió consultar las ubicaciones de la cuenta.");
            }
            const locations = locationsData.locations || [];
            setBusinessLocations(locations);
            if (locations.length === 0) {
              setBusinessProfileError("La cuenta de Business Profile no tiene ubicaciones accesibles para este usuario.");
            }
            const location = statusData.locationName || (locations.length === 1 ? locations[0]?.name : "") || "";
            setSelectedBusinessLocation(location);

            if (!statusData.accountName && !statusData.locationName && accounts.length === 1 && locations.length === 1 && account && location) {
              const saveResponse = await fetch(`${BASE}/api/google-business-profile/settings`, {
                method: "PATCH",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ accountName: account, locationName: location, autoPublish: Boolean(statusData.autoPublish) }),
              });
              const savedStatus = await saveResponse.json();
              if (!saveResponse.ok) {
                throw new Error(savedStatus.error || "Google devolvió la cuenta, pero no se pudo guardar la ubicación.");
              }
              setBusinessProfile(savedStatus);
            }
          }
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo consultar la información de Google Business Profile.";
      if (/business\.manage|insufficient.*scope/i.test(message)) setBusinessProfileNeedsReauthorization(true);
      setBusinessProfileError(message);
      toast({ title: "No se pudo cargar Google Business Profile", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setBusinessLoading(false);
    }
  };

  const changeBusinessAccount = async (accountName: string) => {
    setSelectedBusinessAccount(accountName);
    setSelectedBusinessLocation("");
    setBusinessLocations([]);
    setBusinessProfileError(null);
    if (!accountName) return;
    const response = await fetch(`${BASE}/api/google-business-profile/locations?accountName=${encodeURIComponent(accountName)}`, { credentials: "include" });
    const data = await response.json();
    if (!response.ok) {
      setBusinessProfileError(data.error || "No se pudieron cargar las ubicaciones de la cuenta.");
      toast({ title: "No se pudieron cargar las ubicaciones", description: data.error || "Error desconocido.", variant: "destructive" });
      return;
    }
    const locations = data.locations || [];
    setBusinessLocations(locations);
    if (locations.length === 0) {
      setBusinessProfileError("La cuenta seleccionada no tiene ubicaciones accesibles para este usuario.");
    }
  };

  const saveBusinessProfile = async (autoPublish = businessProfile?.autoPublish ?? false) => {
    setBusinessSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-business-profile/settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName: selectedBusinessAccount || null, locationName: selectedBusinessLocation || null, autoPublish }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar Google Business Profile.");
      setBusinessProfile(data);
      setBusinessPosts((await (await fetch(`${BASE}/api/google-business-profile/posts`, { credentials: "include" })).json()).posts || []);
      toast({ title: "Google Business Profile actualizado", description: autoPublish ? "La publicación automática está activa." : "La configuración se guardó correctamente." });
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setBusinessSaving(false);
    }
  };

  const saveBusinessCredentials = async () => {
    const payload = Object.fromEntries(
      Object.entries(businessCredentials).filter(([, value]) => value.trim().length > 0),
    );
    if (Object.keys(payload).length === 0) {
      toast({ title: "Faltan credenciales", description: "Escribe al menos una credencial antes de guardar.", variant: "destructive" });
      return;
    }
    setBusinessSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-business-profile/credentials`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron guardar las credenciales.");
      setBusinessProfile(data);
      setBusinessCredentials({ clientId: "", clientSecret: "" });
      toast({ title: "Credenciales de Google Business Profile guardadas", description: "Ya puedes conectar tu cuenta de Google." });
    } catch (error) {
      toast({ title: "No se pudieron guardar las credenciales", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setBusinessSaving(false);
    }
  };

  const disconnectBusinessProfile = async () => {
    setBusinessSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-business-profile/disconnect`, { method: "POST", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo desconectar.");
      await loadBusinessProfile();
      toast({ title: "Google Business Profile desconectado" });
    } catch (error) {
      toast({ title: "No se pudo desconectar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setBusinessSaving(false);
    }
  };

  const syncBusinessProfile = async () => {
    setBusinessSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-business-profile/sync`, { method: "POST", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo sincronizar.");
      await loadBusinessProfile();
      toast({ title: "Sincronización terminada", description: `${data.published || 0} publicaciones enviadas; ${data.failed || 0} con error.` });
    } catch (error) {
      toast({ title: "No se pudo sincronizar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setBusinessSaving(false);
    }
  };

  const retryBusinessPost = async (id: number) => {
    const response = await fetch(`${BASE}/api/google-business-profile/posts/${id}/retry`, { method: "POST", credentials: "include" });
    const data = await response.json();
    if (!response.ok) {
      toast({ title: "No se pudo publicar", description: data.error || "Error desconocido.", variant: "destructive" });
      return;
    }
    await loadBusinessProfile();
    toast({ title: "Publicación reintentada" });
  };

  const saveAccount = async () => {
    setSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, loginCustomerId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar la cuenta.");
      setStatus(data);
      toast({ title: "Configuración guardada", description: "La cuenta se usará en Google Ads Lab." });
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const saveCredentials = async () => {
    const payload = Object.fromEntries(
      Object.entries(credentials).filter(([, value]) => value.trim().length > 0),
    );
    if (Object.keys(payload).length === 0) {
      toast({ title: "Faltan credenciales", description: "Escribe al menos una credencial antes de guardar.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/credentials`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron guardar las credenciales.");
      setStatus(data);
      setCredentials({ clientId: "", clientSecret: "", developerToken: "" });
      toast({ title: "Credenciales guardadas", description: "Ya puedes continuar con la autorización de Google Ads." });
    } catch (error) {
      toast({ title: "No se pudieron guardar las credenciales", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const copyCallback = async () => {
    if (!status?.redirectUri) return;
    await navigator.clipboard.writeText(status.redirectUri);
    toast({ title: "Callback copiado" });
  };

  const copyBusinessCallback = async () => {
    if (!businessProfile?.redirectUri) return;
    await navigator.clipboard.writeText(businessProfile.redirectUri);
    toast({ title: "Callback de Business Profile copiado" });
  };

  if (loading) {
    return <div className="flex items-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Cargando configuración…</div>;
  }

  const isMissing = (key: string) => status?.missingConfiguration.includes(key) ?? true;
  const businessProfileReady = Boolean(
    businessProfile?.connected &&
    businessProfile.accountName &&
    businessProfile.locationName,
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">Centro de conexiones</p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">Configuración de APIs</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
            Administra qué servicios pueden conectarse al estudio. Las credenciales se guardan cifradas y cada proveedor mantiene su propio flujo de autorización.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void loadStatus()} className="rounded-none text-xs font-bold uppercase tracking-widest">
          <RefreshCw className="mr-2 h-4 w-4" /> Actualizar estados
        </Button>
      </header>

      {googleBusinessProfileNotice ? (
        <div role="alert" className="flex items-start gap-3 border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-bold text-amber-900">{googleBusinessProfileNotice.title}</p>
            <p className="mt-1 leading-6 text-amber-900/80">{googleBusinessProfileNotice.description}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit border border-border bg-card p-3">
          <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Proveedores</p>
          <a href="#google-ads" className="flex items-center gap-3 border-l-2 border-primary bg-primary/5 px-3 py-3 text-sm font-semibold">
            <Target className="h-4 w-4 text-primary" /> Google Ads
          </a>
           <a href="#google-business-profile" className="mt-1 flex items-center gap-3 px-3 py-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
             <MapPin className="h-4 w-4" /> Google Business Profile
           </a>
           <a href="#futuras-integraciones" className="mt-1 flex items-center gap-3 px-3 py-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
            <Plus className="h-4 w-4" /> Añadir después
          </a>
          <div className="mt-5 border-t border-border pt-4">
            <p className="px-3 text-xs leading-5 text-muted-foreground">Cada proveedor tendrá su propio callback, permisos y prueba de conexión.</p>
          </div>
        </aside>

        <div className="space-y-6">
          <section id="google-ads" className="scroll-mt-6 border border-border bg-card">
            <div className="flex flex-col gap-4 border-b border-border p-6 md:flex-row md:items-start md:justify-between">
              <div className="flex gap-3">
                <div className="flex h-10 w-10 items-center justify-center bg-primary/10"><Target className="h-5 w-5 text-primary" /></div>
                <div>
                  <div className="flex flex-wrap items-center gap-3"><h2 className="font-bold uppercase tracking-widest">Google Ads API oficial</h2><span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${status?.connected ? "bg-green-500/10 text-green-700" : "bg-amber-500/10 text-amber-700"}`}>{status?.connected ? "Conectado" : "Pendiente"}</span></div>
                  <p className="mt-2 text-sm text-muted-foreground">{status?.email || "La autorización seleccionará la cuenta Google Ads en OAuth."}</p>
                </div>
              </div>
              <a href={`${BASE}/admin/google-ads`} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">Abrir laboratorio <ArrowRight className="h-3.5 w-3.5" /></a>
            </div>

            <div className="grid gap-8 p-6 xl:grid-cols-[minmax(0,1.12fr)_minmax(280px,0.88fr)]">
              <div className="min-w-0">
                <div className="mb-5 flex items-start gap-3">
                  <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-[0.14em]">Credenciales de Google Ads</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Introduce aquí las credenciales de tu aplicación de Google Cloud. Se guardan cifradas y nunca se vuelven a mostrar.</p>
                  </div>
                </div>
                <div className="space-y-4">
                  {([
                    ["clientId", "GOOGLE_ADS_CLIENT_ID", "ID de cliente OAuth"],
                    ["clientSecret", "GOOGLE_ADS_CLIENT_SECRET", "Secreto de cliente OAuth"],
                    ["developerToken", "GOOGLE_ADS_DEVELOPER_TOKEN", "Token de desarrollador"],
                  ] as const).map(([field, key, label]) => (
                    <label key={field} className="block">
                      <span className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                        <span>{label}</span>
                        {isMissing(key) ? <span className="text-[10px] tracking-[0.1em] text-amber-700">Falta</span> : <span className="flex items-center gap-1 text-[10px] tracking-[0.1em] text-green-700"><CheckCircle2 className="h-3.5 w-3.5" /> Guardada</span>}
                      </span>
                      <input
                        type="password"
                        value={credentials[field]}
                        onChange={(event) => setCredentials((current) => ({ ...current, [field]: event.target.value }))}
                        placeholder={isMissing(key) ? `Pega aquí ${key}` : "Escribe una nueva para reemplazarla"}
                        autoComplete="new-password"
                        className="h-12 w-full border border-input bg-background px-3 font-mono text-sm outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground/65 focus:border-primary"
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button type="button" onClick={() => void saveCredentials()} disabled={saving} className="rounded-none text-xs font-bold uppercase tracking-[0.12em]">
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar credenciales
                  </Button>
                  <p className="max-w-md text-xs leading-5 text-muted-foreground">Si una credencial ya está guardada y no la cambias, se conserva.</p>
                </div>
              </div>

              <div className="min-w-0 border-t border-border pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <div className="mb-5 flex items-start gap-3"><Settings2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><h3 className="text-sm font-bold uppercase tracking-[0.14em]">OAuth y API</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">Después de guardar las credenciales, usa estos datos para autorizar la cuenta.</p></div></div>
                <div className="space-y-3 text-sm">
                  <div><p className="mb-1.5 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Versión API</p><div className="border border-input bg-secondary px-3 py-3 font-mono text-sm">{status?.apiVersion || "v22"}</div></div>
                  <div><div className="mb-1.5 flex items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Callback autorizado</p><button type="button" onClick={() => void copyCallback()} className="text-primary hover:underline" aria-label="Copiar callback"><Clipboard className="h-4 w-4" /></button></div><code className="block break-all border border-input bg-secondary px-3 py-3 text-xs leading-5">{status?.redirectUri}</code></div>
                  <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 pt-1 text-xs font-bold uppercase tracking-[0.12em] text-primary hover:underline">Abrir Google Cloud Credentials <ExternalLink className="h-3.5 w-3.5" /></a>
                </div>
              </div>
            </div>
          </section>

          <section className="border border-border bg-card p-6">
            <div className="mb-5 flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">Cuenta de trabajo y MCC</h2><p className="mt-1 text-xs text-muted-foreground">Estos valores no son secretos y se pueden guardar antes de conectar Google Ads.</p></div></div>
            <div className="grid gap-4 md:grid-cols-2">
              <div><label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Customer ID de trabajo</label><input value={customerId} onChange={(event) => setCustomerId(event.target.value)} placeholder="Ej. 1234567890" className="h-11 w-full border border-input bg-background px-3 text-sm" /></div>
              <div><label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Login Customer ID / MCC</label><input value={loginCustomerId} onChange={(event) => setLoginCustomerId(event.target.value)} placeholder="Opcional si no usas MCC" className="h-11 w-full border border-input bg-background px-3 text-sm" /></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button type="button" onClick={() => void saveAccount()} disabled={saving} className="rounded-none text-xs font-bold uppercase tracking-widest">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar cuenta</Button>
              {!status?.connected && <span className="text-xs text-muted-foreground">Google Ads es opcional y no afecta a Maps ni a Google Business Profile.</span>}
            </div>
          </section>

           <section id="google-business-profile" className="scroll-mt-6 border border-border bg-card">
             <div className="flex flex-col gap-4 border-b border-border p-6 md:flex-row md:items-start md:justify-between">
               <div className="flex gap-3">
                 <div className="flex h-10 w-10 items-center justify-center bg-amber-500/10"><MapPin className="h-5 w-5 text-amber-700" /></div>
                 <div>
                  <div className="flex flex-wrap items-center gap-3"><h2 className="font-bold uppercase tracking-widest">Google Business Profile</h2><span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${businessProfileReady ? "bg-green-500/10 text-green-700" : businessProfile?.connected ? "bg-amber-500/10 text-amber-700" : "bg-amber-500/10 text-amber-700"}`}>{businessProfileReady ? "Listo para publicar" : businessProfile?.connected ? "Conectado · falta elegir ficha" : "Pendiente"}</span></div>
                   <p className="mt-2 text-sm text-muted-foreground">{businessProfile?.email || "Publica automáticamente los trabajos completados que marques en el mapa."}</p>
                 </div>
               </div>
               {businessProfile?.connected ? <Button type="button" variant="outline" onClick={() => void disconnectBusinessProfile()} disabled={businessSaving} className="rounded-none text-xs font-bold uppercase tracking-widest"><Unplug className="mr-2 h-4 w-4" /> Desconectar</Button> : null}
             </div>
             <div className="space-y-6 p-6">
               <div className="border border-border bg-secondary/30 p-5">
                 <div className="mb-5 flex items-start gap-3">
                   <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                   <div>
                     <h3 className="text-sm font-bold uppercase tracking-[0.14em]">Credenciales de Google Business Profile</h3>
                     <p className="mt-1 text-sm leading-6 text-muted-foreground">Son independientes de Google Ads. Se guardan cifradas y nunca se vuelven a mostrar después de guardarlas.</p>
                   </div>
                 </div>
                 <div className="grid gap-4 md:grid-cols-2">
                   <label className="block">
                     <span className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                       <span>OAuth Client ID</span>
                       {businessProfile?.missingConfiguration.includes("GOOGLE_BUSINESS_PROFILE_CLIENT_ID") ? <span className="text-[10px] tracking-[0.1em] text-amber-700">Falta</span> : <span className="text-[10px] tracking-[0.1em] text-green-700">Guardada</span>}
                     </span>
                     <input type="password" value={businessCredentials.clientId} onChange={(event) => setBusinessCredentials((current) => ({ ...current, clientId: event.target.value }))} placeholder={businessProfile?.missingConfiguration.includes("GOOGLE_BUSINESS_PROFILE_CLIENT_ID") ? "Pega aquí el Client ID" : "Escribe uno nuevo para reemplazarlo"} autoComplete="new-password" className="h-12 w-full border border-input bg-background px-3 font-mono text-sm outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground/65 focus:border-primary" />
                   </label>
                   <label className="block">
                     <span className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                       <span>OAuth Client Secret</span>
                       {businessProfile?.missingConfiguration.includes("GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET") ? <span className="text-[10px] tracking-[0.1em] text-amber-700">Falta</span> : <span className="text-[10px] tracking-[0.1em] text-green-700">Guardada</span>}
                     </span>
                     <input type="password" value={businessCredentials.clientSecret} onChange={(event) => setBusinessCredentials((current) => ({ ...current, clientSecret: event.target.value }))} placeholder={businessProfile?.missingConfiguration.includes("GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET") ? "Pega aquí el Client Secret" : "Escribe uno nuevo para reemplazarlo"} autoComplete="new-password" className="h-12 w-full border border-input bg-background px-3 font-mono text-sm outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground/65 focus:border-primary" />
                   </label>
                 </div>
                 <div className="mt-5 flex flex-wrap items-center gap-3">
                   <Button type="button" onClick={() => void saveBusinessCredentials()} disabled={businessSaving} className="rounded-none text-xs font-bold uppercase tracking-[0.12em]">{businessSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar credenciales</Button>
                   <p className="max-w-xl text-xs leading-5 text-muted-foreground">Copia estos datos desde Google Cloud Console. Si una credencial ya está guardada y no la cambias, se conserva.</p>
                 </div>
                 {!businessProfile?.configured ? <div className="mt-4 flex gap-2 border-t border-amber-500/20 pt-4 text-xs leading-5 text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>Cuando ambas aparezcan como “Guardada”, podrás conectar tu cuenta de Google y elegir el perfil y la ubicación.</span></div> : null}
               </div>
               <div className="border border-border bg-background p-5">
                 <div className="mb-2 flex items-center justify-between gap-3">
                   <div>
                     <h3 className="text-sm font-bold uppercase tracking-[0.12em]">URL de retorno autorizada</h3>
                     <p className="mt-1 text-xs leading-5 text-muted-foreground">Copia esta URL exactamente en Google Cloud Console → OAuth client → Authorized redirect URIs.</p>
                   </div>
                   <button type="button" onClick={() => void copyBusinessCallback()} className="shrink-0 text-primary hover:underline" aria-label="Copiar callback de Google Business Profile"><Clipboard className="h-4 w-4" /></button>
                 </div>
                 <code className="block break-all border border-input bg-secondary px-3 py-3 text-xs leading-5">{businessProfile?.redirectUri}</code>
               </div>
               {businessProfile?.configured && !businessProfile.connected ? <div><a href={`${BASE}/api/google-business-profile/oauth/start`} className="inline-flex h-11 items-center bg-primary px-4 text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"><Building2 className="mr-2 h-4 w-4" /> Conectar con Google</a><p className="mt-3 text-xs leading-5 text-muted-foreground">Se solicitará el permiso business.manage. La autorización se completa en Google y el refresh token queda cifrado en el servidor.</p></div> : null}
              {businessProfile?.connected ? <><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-bold uppercase tracking-[0.12em]">Ficha de Google Business Profile</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">La autorización está conectada, pero la cuenta debe administrar al menos una ficha de negocio.</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => void loadBusinessProfile()} disabled={businessLoading || businessSaving} className="rounded-none text-xs font-bold uppercase tracking-widest"><RefreshCw className={`mr-2 h-4 w-4 ${businessLoading ? "animate-spin" : ""}`} /> Actualizar cuentas</Button><a href={`${BASE}/api/google-business-profile/oauth/start`} className="inline-flex h-10 items-center border border-primary px-3 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/10"><ExternalLink className="mr-2 h-4 w-4" /> Reautorizar permisos</a></div></div><div className="grid gap-4 md:grid-cols-2">
                 <div><label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Cuenta</label><select value={selectedBusinessAccount} onChange={(event) => void changeBusinessAccount(event.target.value)} disabled={businessLoading || businessSaving} className="h-11 w-full border border-input bg-background px-3 text-sm"><option value="">Selecciona una cuenta</option>{businessAccounts.map((account) => <option key={account.name} value={account.name}>{account.accountName || account.name}</option>)}</select></div>
                 <div><label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Ubicación</label><select value={selectedBusinessLocation} onChange={(event) => setSelectedBusinessLocation(event.target.value)} disabled={!selectedBusinessAccount || businessLoading || businessSaving} className="h-11 w-full border border-input bg-background px-3 text-sm"><option value="">Selecciona una ubicación</option>{businessLocations.map((location) => <option key={location.name} value={location.name}>{location.title}{location.storeCode ? ` · ${location.storeCode}` : ""}</option>)}</select></div>
              </div>{businessProfileError ? <div className="flex gap-3 border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6 text-amber-900"><AlertTriangle className="mt-1 h-4 w-4 shrink-0" /><div><p className="font-semibold">{businessProfileError}</p>{businessProfileNeedsReauthorization ? <p className="mt-2 text-xs leading-5">El token guardado no tiene el alcance necesario. Pulsa “Reautorizar permisos”, acepta business.manage en Google y vuelve al panel.</p> : <p className="mt-2 text-xs leading-5">Si Google devuelve cero cuentas después de autorizar correctamente, abre Google Business Profile con ese mismo correo y confirma que administra el negocio; después pulsa “Actualizar cuentas”.</p>}</div></div> : null}
               <div className="flex flex-col gap-4 border border-border p-4 md:flex-row md:items-center md:justify-between"><div><p className="font-semibold">Publicar trabajos del mapa automáticamente</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Solo se activa al pasar de no publicado a publicado y no duplica un post ya confirmado.</p></div><label className="flex shrink-0 cursor-pointer items-center gap-3 text-xs font-bold uppercase tracking-widest"><input type="checkbox" checked={businessProfile.autoPublish} onChange={(event) => void saveBusinessProfile(event.target.checked)} disabled={businessSaving || !selectedBusinessAccount || !selectedBusinessLocation} className="h-5 w-5 accent-primary" /> {businessProfile.autoPublish ? "Activo" : "Inactivo"}</label></div>
               <Button type="button" onClick={() => void saveBusinessProfile()} disabled={businessSaving || !selectedBusinessAccount || !selectedBusinessLocation} className="rounded-none text-xs font-bold uppercase tracking-widest">{businessSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar cuenta y ubicación</Button>
               </> : null}
               {businessProfile?.connected ? <div className="border-t border-border pt-5"><div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="text-xs font-bold uppercase tracking-widest">Estado de publicaciones</h3><p className="mt-1 text-xs text-muted-foreground">{businessProfileReady ? "Trabajos publicados o pendientes en la ubicación seleccionada." : "Selecciona y guarda una cuenta y ubicación para consultar publicaciones."}</p></div><Button type="button" variant="outline" onClick={() => void syncBusinessProfile()} disabled={businessSaving || !businessProfileReady} className="rounded-none text-xs font-bold uppercase tracking-widest"><RefreshCw className="mr-2 h-4 w-4" /> Sincronizar</Button></div>{businessPosts.length === 0 ? <p className="border border-dashed border-border p-4 text-sm text-muted-foreground">Todavía no hay publicaciones registradas.</p> : <div className="space-y-2">{businessPosts.map((post) => <div key={post.id} className="flex flex-col gap-3 border border-border p-3 text-sm md:flex-row md:items-center md:justify-between"><div><p className="font-semibold">{post.projectTitle || `Proyecto #${post.projectId}`}</p><p className="mt-1 text-xs text-muted-foreground">{post.status === "published" ? "Publicado" : post.status === "failed" ? "Error" : "Pendiente"}{post.error ? ` · ${post.error}` : ""}</p></div>{post.status !== "published" ? <Button type="button" variant="outline" onClick={() => void retryBusinessPost(post.id)} disabled={businessSaving} className="w-fit rounded-none text-xs font-bold uppercase tracking-widest">Reintentar</Button> : null}</div>)}</div>}</div> : null}
             </div>
           </section>

          <section id="futuras-integraciones" className="scroll-mt-6 border border-border bg-card p-6">
            <div className="mb-5 flex items-center gap-3"><Sparkles className="h-5 w-5 text-primary" /><div><h2 className="font-bold uppercase tracking-widest">APIs preparadas para después</h2><p className="mt-1 text-xs text-muted-foreground">La estructura de configuración ya está lista para sumar proveedores sin mezclar permisos ni credenciales.</p></div></div>
            <div className="grid gap-3 md:grid-cols-2">
              {futureIntegrations.map((integration) => <div key={integration.name} className="flex items-start justify-between gap-4 border border-border p-4"><div><span className={`inline-flex px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${integration.color}`}>Disponible después</span><h3 className="mt-2 font-bold">{integration.name}</h3><p className="mt-1 text-sm text-muted-foreground">{integration.detail}</p></div><Plus className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" /></div>)}
            </div>
          </section>

          <div className="flex items-start gap-3 border border-primary/20 bg-primary/5 p-5 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p><strong className="text-foreground">Regla de seguridad:</strong> la interfaz puede preparar una conexión, pero nunca muestra tokens. Las acciones de campañas seguirán requiriendo confirmación dentro de Google Ads Lab.</p></div>
        </div>
      </div>
    </div>
  );
}