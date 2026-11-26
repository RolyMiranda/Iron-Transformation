import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/iron-transformation-design-system/components/ui/collapsible";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Hexagon, Mail, Pencil, RefreshCw, Send, ThumbsDown, ThumbsUp, Undo2, UserPlus, X } from "lucide-react";
import {
  getGetConstructionRadarQueryKey,
  useAssignConstructionRadarContractor,
  useAutomateConstructionRadar,
  useCreateConstructionRadarCampaign,
  useGetConstructionRadar,
  useReviewConstructionRadarWork,
  useSyncConstructionRadar,
  useTransferConstructionRadarContractor,
  useUpdateConstructionRadarContractor,
  useUpdateConstructionRadarSettings,
  type ConstructionRadarContractor,
  type ConstructionRadarContractorInput,
  type ConstructionRadarSettings,
  type ConstructionRadarWork,
} from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/iron-transformation-design-system/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@workspace/iron-transformation-design-system/components/ui/toggle-group";
import { toast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import { cn } from "@workspace/iron-transformation-design-system/lib/utils";
import RadarMap, { pointInPolygon, scoreTone, type LatLngPoint, type MapBounds, type MapMode } from "@/components/radar/RadarMap";

const ALL = "all";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function errorText(error: unknown) {
  return error instanceof Error && error.message ? error.message : "Error desconocido del servidor.";
}
function fmtDate(value?: string | null) {
  if (!value) return "Sin fecha";
  const d = new Date(value);
  // Public report dates have no time. Do not show the previous day in Florida.
  const dateOnly = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
  return Number.isNaN(d.getTime()) ? "Sin fecha" : d.toLocaleDateString("es-US", { month: "short", day: "numeric", year: "numeric", ...(dateOnly ? { timeZone: "UTC" } : {}) });
}
function fmtDateTime(value?: string | null) {
  if (!value) return "Nunca";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Nunca" : d.toLocaleString("es-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
function fmtValue(value?: number | null) {
  return value == null ? "Valor no publicado" : money.format(value);
}

const FEEDBACK_LABEL: Record<string, string> = { good: "Relevante", irrelevant: "Irrelevante", pending: "Sin revisar" };
const CATEGORY_LABEL: Record<string,string> = {new_home:"Construcción nueva",commercial:"Edificio comercial nuevo",exterior_metal:"Portones y barandales",exterior_structure:"Estructuras exteriores",other:"Sin alcance compatible"};
const AUTOMATION_LABEL: Record<string,string> = {pending:"En cola",searching:"Buscando empresa",identified:"Empresa identificada",draft_ready:"Borrador listo",blocked:"Fuente bloqueada",not_found:"Empresa por verificar",excluded:"Fuera de selección"};
const SOURCE_STATUS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  ok: { label: "Operativa", variant: "default" },
  active: { label: "Operativa", variant: "default" },
  pending: { label: "Pendiente", variant: "outline" },
  limited: { label: "Limitada", variant: "secondary" },
  stale: { label: "Desactualizada", variant: "secondary" },
  error: { label: "Error", variant: "destructive" },
  unavailable: { label: "No disponible", variant: "destructive" },
  historical: { label: "Histórica", variant: "secondary" },
};
const RUN_STATUS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  completed: "default", success: "default", running: "outline", partial: "secondary", failed: "destructive", error: "destructive",
};

function ScoreChip({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums" data-testid="text-score">
      <span className="h-2.5 w-2.5 rounded-full border border-foreground/30" style={{ backgroundColor: `hsl(var(${scoreTone(score)}))` }} />
      {score}
    </span>
  );
}

// ─── Contractor form (assign + edit share one input) ───────────────────────
type ContractorDialogState =
  | { kind: "assign"; work: ConstructionRadarWork }
  | { kind: "edit"; contractor: ConstructionRadarContractor }
  | null;

function emptyInput(): ConstructionRadarContractorInput {
  return { name: "", license: "", email: "", phone: "", website: "", city: "", sourceUrl: "", businessConfirmed: false };
}

function ContractorDialog({ state, onClose, onSaved }: { state: ContractorDialogState; onClose: () => void; onSaved: () => void }) {
  const assign = useAssignConstructionRadarContractor();
  const update = useUpdateConstructionRadarContractor();
  const initial = useMemo<ConstructionRadarContractorInput>(() => {
    if (state?.kind === "edit") {
      const c = state.contractor;
      return { name: c.name, license: c.license ?? "", email: c.email ?? "", phone: c.phone ?? "", website: c.website ?? "", city: c.city, sourceUrl: c.sourceUrl, businessConfirmed: false };
    }
    if (state?.kind === "assign") return { ...emptyInput(), city: state.work.city };
    return emptyInput();
  }, [state]);
  const [form, setForm] = useState(initial);
  const [key, setKey] = useState(state);
  if (key !== state) { setKey(state); setForm(initial); }
  const [serverError, setServerError] = useState<string | null>(null);

  const issues: string[] = [];
  if (form.name.trim().length < 2) issues.push("Nombre comercial: mínimo 2 caracteres.");
  if (form.license.trim().length < 3) issues.push("Licencia obligatoria (mínimo 3 caracteres).");
  if (!/^https:\/\/\S{4,}/.test(form.sourceUrl.trim())) issues.push("Fuente de verificación: URL https:// obligatoria.");
  if (form.email && !EMAIL_RE.test(form.email.trim())) issues.push("Correo con formato inválido.");
  if (!form.businessConfirmed) issues.push("Confirma que es una empresa con licencia, no un propietario residencial.");
  const pending = assign.isPending || update.isPending;

  const set = <K extends keyof ConstructionRadarContractorInput>(k: K, v: ConstructionRadarContractorInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!state || issues.length) return;
    setServerError(null);
    const data: ConstructionRadarContractorInput = {
      name: form.name.trim(), license: form.license.trim(), sourceUrl: form.sourceUrl.trim(), businessConfirmed: true,
      ...(form.email?.trim() ? { email: form.email.trim() } : {}),
      ...(form.phone?.trim() ? { phone: form.phone.trim() } : {}),
      ...(form.website?.trim() ? { website: form.website.trim() } : {}),
      ...(form.city?.trim() ? { city: form.city.trim() } : {}),
    };
    const opts = {
      onSuccess: (r: { message: string }) => { toast({ title: "Contratista guardado", description: r.message }); onSaved(); onClose(); },
      onError: (e: unknown) => setServerError(errorText(e)),
    };
    if (state.kind === "assign") assign.mutate({ id: state.work.id, data }, opts);
    else update.mutate({ id: state.contractor.id, data }, opts);
  };

  const field = (k: "name" | "license" | "email" | "phone" | "website" | "city" | "sourceUrl", label: string, placeholder = "", type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={`contractor-${k}`}>{label}</Label>
      <Input id={`contractor-${k}`} type={type} value={form[k] ?? ""} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} data-testid={`input-contractor-${k}`} />
    </div>
  );

  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{state?.kind === "edit" ? "Editar contratista" : "Vincular empresa contratista"}</DialogTitle>
          <DialogDescription>
            {state?.kind === "assign" ? `Permiso ${state.work.permitNumber} · ${state.work.address}. ` : ""}
            Registra solo empresas con licencia verificable en una fuente oficial. Nunca registres propietarios residenciales.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "Empresa *", "Nombre comercial")}
          {field("license", "Licencia *", "CBC1234567")}
          <div className="sm:col-span-2">{field("sourceUrl", "Fuente de licencia o permiso (https) *", "https://www.myfloridalicense.com/...", "url")}</div>
          {field("email", "Correo comercial", "oficina@empresa.com", "email")}
          {field("phone", "Teléfono", "", "tel")}
          {field("website", "Sitio web", "https://", "url")}
          {field("city", "Ciudad")}
        </div>
        <div className="flex items-start gap-3 rounded-md border p-3">
          <Checkbox id="contractor-confirm" checked={form.businessConfirmed} onCheckedChange={(v) => set("businessConfirmed", v === true)} data-testid="checkbox-business-confirmed" />
          <Label htmlFor="contractor-confirm" className="text-sm font-normal leading-5">
            Confirmo que revisé la fuente y que es una empresa contratista con licencia, no un propietario ni una persona particular.
          </Label>
        </div>
        <p className="text-xs text-muted-foreground">El correo se guarda como no verificado. Esta herramienta no confirma la entrega de correos.</p>
        {issues.length > 0 && (
          <ul className="space-y-1 text-xs text-muted-foreground" data-testid="list-contractor-issues">
            {issues.map((i) => <li key={i}>- {i}</li>)}
          </ul>
        )}
        {serverError && <Alert variant="destructive"><AlertTitle>No se guardó</AlertTitle><AlertDescription>{serverError}</AlertDescription></Alert>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="button-contractor-cancel">Cancelar</Button>
          <Button onClick={submit} disabled={pending || issues.length > 0} data-testid="button-contractor-save">{pending ? "Guardando..." : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Permit detail ─────────────────────────────────────────────────────────
function WorkDetail({ work, contractor, onClose, onLink, onInvalidate }: { work: ConstructionRadarWork; contractor?: ConstructionRadarContractor; onClose: () => void; onLink: () => void; onInvalidate: () => void }) {
  const review = useReviewConstructionRadarWork();
  const send = (feedback: "good" | "irrelevant" | "pending") =>
    review.mutate({ id: work.id, data: { feedback } }, {
      onSuccess: (r) => { toast({ title: "Revisión guardada", description: r.message }); onInvalidate(); },
      onError: (e) => toast({ variant: "destructive", title: "No se guardó la revisión", description: errorText(e) }),
    });
  return (
    <Card data-testid={`card-work-detail-${work.id}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-base">{work.address}</CardTitle>
          <CardDescription>{work.jurisdiction} · Permiso {work.permitNumber}</CardDescription>
        </div>
        <Button size="icon" variant="ghost" onClick={onClose} aria-label="Cerrar detalle" data-testid="button-close-detail"><X /></Button>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <ScoreChip score={work.score} />
          <Badge variant="outline">{CATEGORY_LABEL[work.category]||work.category}</Badge>
          <Badge variant="secondary">{work.classificationMethod === "ai" ? "Clasificado por IA" : "Clasificado por reglas"}</Badge>
          <Badge variant={work.feedback === "good" ? "default" : work.feedback === "irrelevant" ? "destructive" : "outline"}>{FEEDBACK_LABEL[work.feedback] ?? work.feedback}</Badge>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <div><dt className="text-muted-foreground">Tipo</dt><dd>{work.type}</dd></div>
          <div><dt className="text-muted-foreground">Estado</dt><dd>{work.status}</dd></div>
          <div><dt className="text-muted-foreground">Fecha del registro</dt><dd>{fmtDate(work.issuedAt)}</dd></div>
          <div><dt className="text-muted-foreground">Valor declarado</dt><dd>{fmtValue(work.value)}</dd></div>
          <div className="col-span-2"><dt className="text-muted-foreground">Ubicación</dt><dd>{work.lat == null || work.lng == null ? "Sin coordenadas: no aparece en el mapa" : `${work.lat.toFixed(5)}, ${work.lng.toFixed(5)}`}</dd></div>
        </dl>
        <p className="text-sm">{work.description || "Sin descripción publicada."}</p>
        <div className="rounded-md bg-muted p-3 text-xs"><span className="font-semibold">Motivo del puntaje: </span>{work.reason}</div>
        <div className="rounded-md border p-3 text-xs space-y-1" data-testid="radar-automation-detail">
          <Badge variant={work.automationStatus==="blocked"?"destructive":"outline"}>{AUTOMATION_LABEL[work.automationStatus||"pending"]||"En cola"}</Badge>
          <p>{work.automationDetail||"La empresa se buscará automáticamente en su fuente oficial."}</p>
          {work.automationAttemptedAt && <p className="text-muted-foreground">Última consulta: {fmtDateTime(work.automationAttemptedAt)}</p>}
        </div>
        <Button asChild variant="link" size="sm" className="h-auto px-0">
          <a href={work.sourceUrl} target="_blank" rel="noopener noreferrer" data-testid="link-work-source">Ver permiso en la fuente oficial <ExternalLink /></a>
        </Button>
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Revisión</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={work.feedback === "good" ? "default" : "outline"} disabled={review.isPending} onClick={() => send("good")} data-testid="button-feedback-good"><ThumbsUp />Relevante</Button>
            <Button size="sm" variant={work.feedback === "irrelevant" ? "destructive" : "outline"} disabled={review.isPending} onClick={() => send("irrelevant")} data-testid="button-feedback-irrelevant"><ThumbsDown />Irrelevante</Button>
            <Button size="sm" variant="ghost" disabled={review.isPending || work.feedback === "pending"} onClick={() => send("pending")} data-testid="button-feedback-pending"><Undo2 />Sin revisar</Button>
          </div>
        </div>
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contratista</p>
          {work.contractorName ? <p data-testid="text-work-contractor">{work.contractorName}</p> : <p className="text-muted-foreground">Sin empresa vinculada.</p>}
          {contractor && <div className="space-y-2 text-xs">
            <p>{contractor.license ? `Licencia publicada: ${contractor.license}` : "Licencia no publicada: pendiente de verificar."}</p>
            {contractor.phone && <a className="block text-primary underline" href={`tel:${contractor.phone.replace(/[^\d+]/g,"")}`}>Llamar: {contractor.phone}</a>}
            {contractor.email && <p>Correo comercial: {contractor.email} · Entregabilidad no verificada</p>}
            {contractor.contactSourceUrl && <a className="block text-primary underline" href={contractor.contactSourceUrl} target="_blank" rel="noopener noreferrer">Ver fuente del contacto</a>}
            {contractor.automationDetail && <p className="text-muted-foreground">{contractor.automationDetail}</p>}
            <Label htmlFor={`radar-call-script-${work.id}`}>Guion de primer contacto</Label>
            <Textarea id={`radar-call-script-${work.id}`} readOnly rows={5}
              value={`Hello, this is Iron Transformation. Your company is listed on permit ${work.permitNumber} at ${work.address}. Are you still accepting estimates for custom gates, fencing or exterior railings? Who handles subcontractor estimates for this project?`} />
            {contractor.draftCampaignId && <a className="block text-primary underline" href={`${import.meta.env.BASE_URL}admin/email-marketing`}>Revisar borrador personalizado #{contractor.draftCampaignId}</a>}
          </div>}
          <Button size="sm" variant="secondary" onClick={onLink} data-testid="button-link-contractor"><UserPlus />{work.contractorId ? "Cambiar empresa" : "Vincular empresa"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────
type Filters = { days: string; jurisdiction: string; category: string; minValue: string; includeNoValue: boolean; minScore: string; contractor: string; text: string };
const INITIAL_FILTERS: Filters = { days: "30", jurisdiction: ALL, category: ALL, minValue: "", includeNoValue: true, minScore: "0", contractor: ALL, text: "" };

export default function AdminRadar() {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const queryKey = getGetConstructionRadarQueryKey();
  const radar = useGetConstructionRadar({ query: { queryKey, refetchInterval: (query) => query.state.data?.running || query.state.data?.automating ? 30000 : 60000 } });
  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const sync = useSyncConstructionRadar();
  const automate = useAutomateConstructionRadar();
  const transfer = useTransferConstructionRadarContractor();
  const updateSettings = useUpdateConstructionRadarSettings();
  const createCampaign = useCreateConstructionRadarCampaign();

  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [scope,setScope] = useState("eligible");
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [useBounds, setUseBounds] = useState(false);
  const [visibleCount, setVisibleCount] = useState(200);
  const [mapMode, setMapMode] = useState<MapMode>("markers");
  const [drawing, setDrawing] = useState(false);
  const [polygon, setPolygon] = useState<LatLngPoint[]>([]);
  useEffect(() => setVisibleCount(200), [filters, scope, bounds, useBounds, polygon]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<ContractorDialogState>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [campaignName, setCampaignName] = useState("");
  const [campaignError, setCampaignError] = useState<string | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<ConstructionRadarSettings | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const data = radar.data;
  const initialSettingsApplied = useRef(false);
  useEffect(() => {
    if (data?.settings && !initialSettingsApplied.current) {
      initialSettingsApplied.current = true;
      setFilters(current => ({...current, minScore:String(data.settings.minimumScore)}));
    }
  }, [data?.settings]);
  const works = useMemo(() => data?.works ?? [], [data]);
  const contractors = useMemo(() => data?.contractors ?? [], [data]);
  const jurisdictions = useMemo(() => Array.from(new Map(works.map((w) => [w.jurisdictionId, w.jurisdiction])).entries()).sort((a, b) => a[1].localeCompare(b[1])), [works]);
  const categories = useMemo(() => Array.from(new Set(works.map((w) => w.category))).sort(), [works]);

  const baseFiltered = useMemo(() => {
    const now = Date.now();
    const text = filters.text.trim().toLowerCase();
    const minValue = filters.minValue === "" ? null : Number(filters.minValue);
    const minScore = Number(filters.minScore) || 0;
    return works.filter((w) => {
      if(scope!==ALL && w.opportunityStatus!==scope)return false;
      if(scope==="eligible" && w.feedback==="irrelevant")return false;
      if (filters.days !== ALL) {
        if (!w.issuedAt) return false;
        const t = new Date(w.issuedAt).getTime();
        if (Number.isNaN(t) || now - t > Number(filters.days) * 86400000) return false;
      }
      if (filters.jurisdiction !== ALL && w.jurisdictionId !== filters.jurisdiction) return false;
      if (filters.category !== ALL && w.category !== filters.category) return false;
      if (w.value == null) { if (!filters.includeNoValue) return false; }
      else if (minValue != null && w.value < minValue) return false;
      if (w.score < minScore) return false;
      if (filters.contractor === "linked" && w.contractorId == null) return false;
      if (filters.contractor === "unlinked" && w.contractorId != null) return false;
      if (text && ![w.address, w.city, w.permitNumber, w.description, w.type, w.contractorName ?? ""].some((s) => s.toLowerCase().includes(text))) return false;
      return true;
    });
  }, [works, filters, scope]);

  const listed = useMemo(() => baseFiltered.filter((w) => {
    const located = w.lat != null && w.lng != null;
    if (polygon.length >= 3) return located && pointInPolygon({ lat: w.lat as number, lng: w.lng as number }, polygon);
    if (useBounds && bounds) {
      if (!located) return false;
      return (w.lat as number) <= bounds.north && (w.lat as number) >= bounds.south && (w.lng as number) <= bounds.east && (w.lng as number) >= bounds.west;
    }
    return true;
  }).sort((a, b) => b.score - a.score), [baseFiltered, bounds, useBounds, polygon]);

  const unlocated = baseFiltered.filter((w) => w.lat == null || w.lng == null).length;
  const selected = works.find((w) => w.id === selectedId) ?? null;
  const setF = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  const runSync = () => sync.mutate(undefined, {
    onSuccess: (r) => { toast({ title: "Sincronización iniciada", description: r.message }); invalidate(); },
    onError: (e) => toast({ variant: "destructive", title: "No se pudo sincronizar", description: errorText(e) }),
  });

  const runTransfer = (c: ConstructionRadarContractor) => transfer.mutate({ id: c.id }, {
    onSuccess: (r) => { toast({ title: "Enviado al CRM", description: r.message }); invalidate(); },
    onError: (e) => toast({ variant: "destructive", title: "No se pudo enviar al CRM", description: errorText(e) }),
  });

  const submitCampaign = () => {
    setCampaignError(null);
    createCampaign.mutate({ data: { name: campaignName.trim(), contractorIds: Array.from(picked) } }, {
      onSuccess: (r) => {
        toast({ title: "Borrador de campaña creado", description: `${r.message} No se envió ningún correo.` });
        invalidate();
        setCampaignOpen(false);
        setPicked(new Set());
        setLocation("/admin/email-marketing");
      },
      onError: (e) => setCampaignError(errorText(e)),
    });
  };

  const settings = settingsDraft ?? data?.settings ?? null;
  const settingsIssues: string[] = [];
  if (settings) {
    if (settings.prompt.trim().length < 20) settingsIssues.push("El criterio necesita al menos 20 caracteres.");
    if (!(settings.minimumScore >= 0 && settings.minimumScore <= 100)) settingsIssues.push("Puntaje mínimo entre 0 y 100.");
    if (!(settings.minimumValue >= 0 && settings.minimumValue <= 100000000)) settingsIssues.push("Valor mínimo entre 0 y 100,000,000.");
  }
  const saveSettings = () => {
    if (!settingsDraft || settingsIssues.length) return;
    setSettingsError(null);
    updateSettings.mutate({ data: settingsDraft }, {
      onSuccess: (r) => { toast({ title: "Ajustes guardados", description: r.message }); setSettingsDraft(null); invalidate(); },
      onError: (e) => setSettingsError(errorText(e)),
    });
  };

  if (radar.isLoading) {
    return (
      <div className="space-y-4 p-4" data-testid="radar-loading">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
      </div>
    );
  }
  if (radar.isError || !data) {
    return (
      <div className="p-4">
        <Alert variant="destructive" data-testid="radar-error">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>No se pudo cargar el Radar de Obras</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{errorText(radar.error)}</p>
            <Button size="sm" variant="outline" onClick={() => radar.refetch()} data-testid="button-retry">Reintentar</Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const lastRun = data.runs[0];
  const pickable = (c: ConstructionRadarContractor) => !!c.email && EMAIL_RE.test(c.email);

  return (
    <div className="space-y-4 p-2 sm:p-4" data-testid="admin-radar">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Prospección comercial</p>
          <h1 className="text-2xl font-semibold">Radar de Obras</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">Permisos de construcción públicos con potencial para hierro a medida, y las empresas contratistas detrás de ellos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground" data-testid="text-last-run">
            {data.running ? "Sincronizando ahora..." : lastRun ? `Última ejecución: ${fmtDateTime(lastRun.startedAt)}` : "Sin ejecuciones registradas"}
          </span>
          <Button onClick={runSync} disabled={sync.isPending || data.running} data-testid="button-sync">
            <RefreshCw className={cn((sync.isPending || data.running) && "animate-spin")} />
            {data.running ? "En curso" : "Sincronizar fuentes"}
          </Button>
        </div>
      </header>
      <Alert data-testid="radar-iron-scope">
        <AlertTitle>Solo oportunidades para Iron Transformation</AlertTitle>
        <AlertDescription className="space-y-2">
          <p>Exteriores compatibles y construcciones nuevas. Sin piscinas, techos, interiores ni instalaciones técnicas. La búsqueda de empresas se procesa por lotes automáticamente; no envía mensajes.</p>
          <Button size="sm" variant="outline" disabled={automate.isPending||data.automating} onClick={()=>automate.mutate(undefined,{
            onSuccess:r=>{toast({title:"Automatización iniciada",description:r.message});invalidate();},
            onError:e=>toast({variant:"destructive",title:"No se pudo iniciar",description:errorText(e)}),
          })} data-testid="button-automate-radar">
            <RefreshCw className={cn(data.automating&&"animate-spin")} />{data.automating?"Buscando empresas…":"Actualizar selección y buscar contratistas"}
          </Button>
        </AlertDescription>
      </Alert>

      {data.limitations.length > 0 && (
        <Alert data-testid="alert-limitations">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Limitaciones de cobertura</AlertTitle>
          <AlertDescription>
            <p>{data.limitations[0]}</p>
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button size="sm" variant="link" className="h-auto px-0 py-1">Ver límites de datos, correo y automatización</Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {data.limitations.slice(1).map((l) => <li key={l}>{l}</li>)}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ["Oportunidades Iron", data.works.filter(w=>w.opportunityStatus==="eligible"&&w.feedback!=="irrelevant").length],
          ["Descartados", data.works.filter(w=>w.opportunityStatus==="excluded").length],
          ["Contratistas", data.contractors.length],
          ["Fuentes con problemas", data.sources.filter((s) => ["error", "unavailable", "stale", "historical"].includes(s.status)).length],
        ].map(([label, value]) => (
          <Card key={label}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-mono text-2xl tabular-nums" data-testid={`stat-${String(label).toLowerCase().replace(/\s/g, "-")}`}>{value}</p></CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="works">
        <TabsList className="flex w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="works" data-testid="tab-works">Obras</TabsTrigger>
          <TabsTrigger value="contractors" data-testid="tab-contractors">Contratistas</TabsTrigger>
          <TabsTrigger value="sources" data-testid="tab-sources">Fuentes y ajustes</TabsTrigger>
        </TabsList>

        {/* ── Works ── */}
        <TabsContent value="works" className="space-y-3">
          <Card>
            <CardContent className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="radar-text">Buscar</Label>
                <Input id="radar-text" value={filters.text} onChange={(e) => setF("text", e.target.value)} placeholder="Dirección, permiso, descripción" data-testid="input-filter-text" />
              </div>
              <div className="space-y-1">
                <Label>Fecha</Label>
                <Select value={filters.days} onValueChange={(v) => setF("days", v)}>
                  <SelectTrigger data-testid="select-filter-days"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="7">7 días</SelectItem><SelectItem value="30">30 días</SelectItem><SelectItem value="90">90 días</SelectItem><SelectItem value={ALL}>Todo</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Jurisdicción</Label>
                <Select value={filters.jurisdiction} onValueChange={(v) => setF("jurisdiction", v)}>
                  <SelectTrigger data-testid="select-filter-jurisdiction"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={ALL}>Todas</SelectItem>{jurisdictions.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Categoría</Label>
                <Select value={filters.category} onValueChange={(v) => setF("category", v)}>
                  <SelectTrigger data-testid="select-filter-category"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={ALL}>Todas</SelectItem>{categories.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABEL[c]||c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="radar-min-value">Valor mínimo (USD)</Label>
                <Input id="radar-min-value" type="number" min={0} value={filters.minValue} onChange={(e) => setF("minValue", e.target.value)} placeholder="Cualquiera" data-testid="input-filter-min-value" />
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox checked={filters.includeNoValue} onCheckedChange={(v) => setF("includeNoValue", v === true)} data-testid="checkbox-include-no-value" />
                  Incluir sin valor publicado
                </label>
              </div>
              <div className="space-y-1">
                <Label htmlFor="radar-min-score">Puntaje mínimo</Label>
                <Input id="radar-min-score" type="number" min={0} max={100} value={filters.minScore} onChange={(e) => setF("minScore", e.target.value)} data-testid="input-filter-min-score" />
              </div>
              <div className="space-y-1">
                <Label>Selección automática</Label>
                <Select value={scope} onValueChange={setScope}>
                  <SelectTrigger data-testid="select-opportunity-scope"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="eligible">Oportunidades Iron</SelectItem>
                    <SelectItem value="review">Alcance por confirmar</SelectItem>
                    <SelectItem value="excluded">Descartados y cerrados</SelectItem>
                    <SelectItem value={ALL}>Todos los permisos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Contratista</Label>
                <Select value={filters.contractor} onValueChange={(v) => setF("contractor", v)}>
                  <SelectTrigger data-testid="select-filter-contractor"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={ALL}>Todos</SelectItem><SelectItem value="linked">Con empresa</SelectItem><SelectItem value="unlinked">Sin empresa</SelectItem></SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-3 lg:grid-cols-5">
            <Card className="overflow-hidden lg:col-span-3">
              <div className="flex flex-wrap items-center gap-2 border-b p-2">
                <ToggleGroup type="single" value={mapMode} onValueChange={(v) => v && setMapMode(v as MapMode)} size="sm" variant="outline">
                  <ToggleGroupItem value="markers" data-testid="toggle-map-markers">Puntos</ToggleGroupItem>
                  <ToggleGroupItem value="groups" data-testid="toggle-map-groups">Grupos</ToggleGroupItem>
                  <ToggleGroupItem value="heat" data-testid="toggle-map-heat">Densidad</ToggleGroupItem>
                </ToggleGroup>
                <label className="flex items-center gap-2 text-xs">
                  <Switch checked={useBounds} onCheckedChange={setUseBounds} data-testid="switch-use-bounds" />
                  Filtrar por vista del mapa
                </label>
                <div className="ml-auto flex gap-2">
                  {drawing ? (
                    <Button size="sm" onClick={() => setDrawing(false)} disabled={polygon.length < 3} data-testid="button-finish-polygon">Terminar área ({polygon.length})</Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => { setPolygon([]); setDrawing(true); }} data-testid="button-draw-polygon"><Hexagon />Dibujar área</Button>
                  )}
                  {(polygon.length > 0 || drawing) && <Button size="sm" variant="ghost" onClick={() => { setPolygon([]); setDrawing(false); }} data-testid="button-clear-polygon">Quitar área</Button>}
                </div>
              </div>
              {drawing && <p className="border-b bg-muted px-3 py-1.5 text-xs">Haz clic en el mapa para añadir vértices. Se necesitan al menos 3.</p>}
              <div className="h-80 sm:h-96 lg:h-[36rem]">
                <RadarMap
                  works={baseFiltered}
                  selectedId={selectedId}
                  mode={mapMode}
                  drawing={drawing}
                  polygon={polygon}
                  onSelect={setSelectedId}
                  onBoundsChange={setBounds}
                  onAddVertex={(p) => setPolygon((prev) => [...prev, p])}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t p-2 text-xs text-muted-foreground">
                {[[70, "70–100"], [40, "40–69"], [0, "0–39"]].map(([s, l]) => (
                  <span key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `hsl(var(${scoreTone(Number(s))}))` }} />{l}</span>
                ))}
                {unlocated > 0 && <span className="ml-auto">{unlocated} permisos sin coordenadas {useBounds || polygon.length >= 3 ? "(ocultos al filtrar por mapa)" : ""}</span>}
              </div>
            </Card>

            <div className="space-y-3 lg:col-span-2">
              {selected && <WorkDetail work={selected} contractor={contractors.find(c=>c.id===selected.contractorId)} onClose={() => setSelectedId(null)} onLink={() => setDialog({ kind: "assign", work: selected })} onInvalidate={invalidate} />}
              <Card>
                <CardHeader className="p-3"><CardTitle className="text-sm" data-testid="text-list-count">{listed.length} permisos en la selección</CardTitle></CardHeader>
                <CardContent className="max-h-[36rem] overflow-y-auto p-0">
                  {listed.length === 0 ? (
                    <div className="space-y-2 p-6 text-center" data-testid="empty-works">
                      <p className="text-sm font-medium">{works.length === 0 ? "Aún no hay permisos" : "Ningún permiso coincide"}</p>
                      <p className="text-xs text-muted-foreground">{works.length === 0 ? "Sincroniza las fuentes para importar permisos públicos." : "Amplía el rango de fechas, mueve el mapa o desactiva el filtro por vista."}</p>
                      {works.length === 0 ? <Button size="sm" onClick={runSync} disabled={sync.isPending || data.running}>Sincronizar</Button> : <Button size="sm" variant="outline" onClick={() => { setFilters(INITIAL_FILTERS); setUseBounds(false); setPolygon([]); }}>Restablecer filtros</Button>}
                    </div>
                  ) : (
                    <ul className="divide-y">
                      {listed.slice(0, visibleCount).map((w) => (
                        <li key={w.id}>
                          <button type="button" onClick={() => setSelectedId(w.id)} className={cn("w-full space-y-1 px-3 py-2 text-left hover:bg-muted", w.id === selectedId && "bg-accent")} data-testid={`row-work-${w.id}`}>
                            <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{w.address}</span><ScoreChip score={w.score} /></div>
                            <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                              <span>{w.jurisdiction}</span><span>{w.category}</span><span>{fmtValue(w.value)}</span><span>{fmtDate(w.issuedAt)}</span>
                              {w.feedback !== "pending" && <span>{FEEDBACK_LABEL[w.feedback] ?? w.feedback}</span>}
                              {w.contractorName && <span>{w.contractorName}</span>}
                            </div>
                          </button>
                        </li>
                      ))}
                      {listed.length > visibleCount && <li className="p-3">
                        <Button variant="outline" size="sm" className="w-full" onClick={() => setVisibleCount(n => n + 200)}>
                          Mostrar más ({visibleCount} de {listed.length})
                        </Button>
                      </li>}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── Contractors ── */}
        <TabsContent value="contractors" className="space-y-3">
          <Card>
            <CardHeader className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
              <div>
                <CardTitle className="text-base">Empresas contratistas</CardTitle>
                <CardDescription>Selecciona empresas con correo comercial para crear un borrador en Marketing por correo. Nada se envía desde aquí.</CardDescription>
              </div>
              <Button disabled={picked.size === 0} onClick={() => { setCampaignName(""); setCampaignError(null); setCampaignOpen(true); }} data-testid="button-open-campaign">
                <Mail />Crear borrador ({picked.size})
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {contractors.length === 0 ? (
                <div className="space-y-1 p-6 text-center" data-testid="empty-contractors">
                  <p className="text-sm font-medium">Sin contratistas vinculados</p>
                  <p className="text-xs text-muted-foreground">Abre un permiso en la pestaña Obras y vincula la empresa con su licencia y fuente.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10" />
                        <TableHead>Empresa</TableHead>
                        <TableHead>Licencia</TableHead>
                        <TableHead>Contacto</TableHead>
                        <TableHead className="text-right">Obras</TableHead>
                        <TableHead className="text-right">Puntaje</TableHead>
                        <TableHead className="text-right">Prioridad</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {contractors.map((c) => {
                        const hasEmail = pickable(c);
                        return (
                          <TableRow key={c.id} data-testid={`row-contractor-${c.id}`}>
                            <TableCell>
                              <Checkbox
                                checked={picked.has(c.id)}
                                disabled={!hasEmail}
                                aria-label={`Seleccionar ${c.name}`}
                                onCheckedChange={(v) => setPicked((prev) => { const n = new Set(prev); if (v === true) n.add(c.id); else n.delete(c.id); return n; })}
                                data-testid={`checkbox-contractor-${c.id}`}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{c.name}</div>
                              <div className="text-xs text-muted-foreground">{c.city}</div>
                            </TableCell>
                            <TableCell>
                              <div className="font-mono text-xs">{c.license||"Licencia pendiente"}</div>
                              <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary underline" data-testid={`link-contractor-source-${c.id}`}>Fuente <ExternalLink className="h-3 w-3" /></a>
                            </TableCell>
                            <TableCell className="text-xs">
                              {c.email ? (
                                <div className="flex flex-wrap items-center gap-1">{c.email}<Badge variant="outline">{c.emailVerified ? "Verificado" : "No verificado"}</Badge></div>
                              ) : <span className="text-muted-foreground">Sin correo</span>}
                              {c.phone && <a className="block text-primary underline" href={`tel:${c.phone.replace(/[^\d+]/g,"")}`}>{c.phone}</a>}
                              {c.automationDetail && <p className="mt-1 max-w-xs text-muted-foreground">{c.automationDetail}</p>}
                              {c.draftCampaignId && <Button size="sm" variant="link" onClick={()=>setLocation("/admin/email-marketing")}>Ver borrador #{c.draftCampaignId}</Button>}
                              {c.website && <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="text-primary underline">Sitio web</a>}
                            </TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{c.activeWorks}</TableCell>
                            <TableCell className="text-right"><ScoreChip score={Math.round(c.averageScore)} /></TableCell>
                            <TableCell title="Suma de puntajes de obras compatibles; no es un importe en dólares" className="text-right font-mono text-xs tabular-nums">{Math.round(c.leadValue)} pts</TableCell>
                            <TableCell>
                              <Badge variant={c.crmLeadId ? "default" : "outline"}>{c.crmLeadId ? `En CRM #${c.crmLeadId}` : c.status}</Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-1">
                                <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "edit", contractor: c })} data-testid={`button-edit-contractor-${c.id}`}><Pencil />Editar</Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!hasEmail || !!c.crmLeadId || (transfer.isPending && transfer.variables?.id === c.id)}
                                  title={!hasEmail ? "Requiere un correo comercial válido" : c.crmLeadId ? "Ya está en el CRM" : undefined}
                                  onClick={() => runTransfer(c)}
                                  data-testid={`button-transfer-contractor-${c.id}`}
                                >
                                  <Send />{transfer.isPending && transfer.variables?.id === c.id ? "Enviando..." : "Al CRM"}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">"No verificado" significa que no se ha confirmado que el correo exista o reciba mensajes. Las empresas sin correo válido no pueden enviarse al CRM ni a campañas; el consentimiento existente en Marketing por correo se respeta y bloquea contactos dados de baja.</p>
        </TabsContent>

        {/* ── Sources & settings ── */}
        <TabsContent value="sources" className="space-y-3">
          <Card>
            <CardHeader className="p-3"><CardTitle className="text-base">Cobertura de fuentes</CardTitle><CardDescription>Estado real de cada portal oficial de permisos.</CardDescription></CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Fuente</TableHead><TableHead>Estado</TableHead><TableHead>Cobertura</TableHead><TableHead className="text-right">Registros</TableHead><TableHead>Último éxito</TableHead><TableHead>Permiso más reciente</TableHead><TableHead className="text-right">Fallos</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.sources.map((s) => {
                      const st = SOURCE_STATUS[s.status] ?? { label: s.status, variant: "outline" as const };
                      return (
                        <TableRow key={s.id} data-testid={`row-source-${s.id}`}>
                          <TableCell>
                            <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium underline">{s.name}<ExternalLink className="h-3 w-3" /></a>
                            <div className="max-w-xs text-xs text-muted-foreground">{s.detail}</div>
                          </TableCell>
                          <TableCell><Badge variant={st.variant}>{st.label}</Badge></TableCell>
                          <TableCell className="max-w-xs text-xs">{s.coverage}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{s.recordCount ?? "-"}</TableCell>
                          <TableCell className="text-xs">{fmtDateTime(s.lastSuccessAt)}<div className="text-muted-foreground">Intento: {fmtDateTime(s.lastAttemptAt)}</div></TableCell>
                          <TableCell className="text-xs">{fmtDate(s.newestPermitAt)}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{s.failures}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader className="p-3"><CardTitle className="text-base">Criterios de clasificación</CardTitle><CardDescription>Versión del criterio: {data.settings.promptVersion ?? "-"}</CardDescription></CardHeader>
              {settings && (
                <CardContent className="space-y-3 p-3 pt-0">
                  <div className="space-y-1">
                    <Label htmlFor="settings-prompt">Instrucciones para clasificar permisos</Label>
                    <Textarea id="settings-prompt" rows={8} value={settings.prompt} onChange={(e) => setSettingsDraft({ ...settings, prompt: e.target.value })} data-testid="input-settings-prompt" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="settings-min-value">Valor mínimo (USD)</Label>
                      <Input id="settings-min-value" type="number" min={0} value={settings.minimumValue} onChange={(e) => setSettingsDraft({ ...settings, minimumValue: Number(e.target.value) })} data-testid="input-settings-min-value" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="settings-min-score">Puntaje mínimo</Label>
                      <Input id="settings-min-score" type="number" min={0} max={100} value={settings.minimumScore} onChange={(e) => setSettingsDraft({ ...settings, minimumScore: Number(e.target.value) })} data-testid="input-settings-min-score" />
                    </div>
                  </div>
                  <label className="flex items-start gap-3 rounded-md border p-3 text-sm">
                    <Switch checked={settings.nightlyEnabled} onCheckedChange={(v) => setSettingsDraft({ ...settings, nightlyEnabled: v })} data-testid="switch-settings-nightly" />
                    <span>Sincronización nocturna a las 02:00 (hora de Nueva York)<span className="block text-xs text-muted-foreground">Solo se ejecuta mientras el servidor esté activo a esa hora; revisa el historial de ejecuciones para confirmarlo.</span></span>
                  </label>
                  {settingsIssues.length > 0 && <ul className="text-xs text-muted-foreground">{settingsIssues.map((i) => <li key={i}>- {i}</li>)}</ul>}
                  {settingsError && <Alert variant="destructive"><AlertTitle>No se guardaron los ajustes</AlertTitle><AlertDescription>{settingsError}</AlertDescription></Alert>}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" disabled={!settingsDraft} onClick={() => { setSettingsDraft(null); setSettingsError(null); }} data-testid="button-settings-reset">Descartar</Button>
                    <Button disabled={!settingsDraft || settingsIssues.length > 0 || updateSettings.isPending} onClick={saveSettings} data-testid="button-settings-save">{updateSettings.isPending ? "Guardando..." : "Guardar ajustes"}</Button>
                  </div>
                </CardContent>
              )}
            </Card>

            <Card>
              <CardHeader className="p-3"><CardTitle className="text-base">Historial de ejecuciones</CardTitle></CardHeader>
              <CardContent className="p-0">
                {data.runs.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground" data-testid="empty-runs">Todavía no hay ejecuciones. Usa Sincronizar fuentes para la primera.</p>
                ) : (
                  <div className="max-h-[28rem] overflow-auto">
                    <Table>
                      <TableHeader><TableRow><TableHead>Inicio</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Leídos</TableHead><TableHead className="text-right">Nuevos</TableHead><TableHead className="text-right">Errores</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {data.runs.map((r) => (
                          <TableRow key={r.id} data-testid={`row-run-${r.id}`}>
                            <TableCell className="text-xs">{fmtDateTime(r.startedAt)}<div className="text-muted-foreground">{r.finishedAt ? `Fin: ${fmtDateTime(r.finishedAt)}` : "Sin finalizar"}</div>{r.detail && <div className="max-w-xs text-muted-foreground">{r.detail}</div>}</TableCell>
                            <TableCell><Badge variant={RUN_STATUS[r.status] ?? "outline"}>{r.status}</Badge></TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{r.readCount}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{r.newCount}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{r.errorCount}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <ContractorDialog state={dialog} onClose={() => setDialog(null)} onSaved={invalidate} />

      <Dialog open={campaignOpen} onOpenChange={setCampaignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear borrador de campaña</DialogTitle>
            <DialogDescription>Se crea un borrador en Marketing por correo con {picked.size} empresas seleccionadas. No se envía ningún correo y los contactos sin consentimiento o dados de baja seguirán bloqueados allí.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="campaign-name">Nombre de la campaña</Label>
            <Input id="campaign-name" value={campaignName} onChange={(e) => setCampaignName(e.target.value)} placeholder="Contratistas Pinellas - junio" data-testid="input-campaign-name" />
          </div>
          {campaignError && <Alert variant="destructive"><AlertTitle>No se creó el borrador</AlertTitle><AlertDescription>{campaignError}</AlertDescription></Alert>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCampaignOpen(false)}>Cancelar</Button>
            <Button disabled={campaignName.trim().length < 2 || picked.size === 0 || createCampaign.isPending} onClick={submitCampaign} data-testid="button-create-campaign">{createCampaign.isPending ? "Creando..." : "Crear borrador"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
