import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Archive,
  CalendarClock,
  Check,
  ChevronRight,
  CircleAlert,
  Crosshair,
  Database,
  Gauge,
  History,
  Loader2,
  MapPinned,
  Pause,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import {
  getGetRankTrackingDashboardQueryKey,
  getGetRankTrackingHistoryQueryKey,
  RankTrackingCampaignInputLocationType,
  RankTrackingCampaignUpdateStatus,
  useCreateRankTrackingCampaign,
  useDeleteRankTrackingCampaign,
  useGetRankTrackingDashboard,
  useGetRankTrackingHistory,
  useListPortfolio,
  useScanRankTrackingCampaign,
  useUpdateRankTrackingCampaign,
  type RankTrackingCampaign,
  type RankTrackingCampaignInput,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type FormState = {
  name: string;
  service: string;
  keyword: string;
  locationName: string;
  locationType: RankTrackingCampaignInputLocationType;
  locationZip: string;
  centerLatitude: string;
  centerLongitude: string;
  gridSize: string;
  gridRadiusMiles: string;
  device: "desktop" | "mobile";
  portfolioProjectIds: number[];
};

const initialForm: FormState = {
  name: "",
  service: "Custom iron gates",
  keyword: "",
  locationName: "Clearwater",
  locationType: "city",
  locationZip: "",
  centerLatitude: "",
  centerLongitude: "",
  gridSize: "5",
  gridRadiusMiles: "5",
  device: "desktop",
  portfolioProjectIds: [],
};

const inputClass =
  "h-10 w-full border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-1 focus:ring-primary/30";
const labelClass = "space-y-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground";

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error && "message" in error) return String(error.message);
  return "The request could not be completed.";
}

function formatDate(value?: string | null) {
  if (!value) return "Not scanned";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function formatRank(rank?: number | null) {
  return rank == null ? "—" : `#${rank}`;
}

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("pending") || normalized.includes("not_scanned")) return "border-primary/30 bg-primary/10 text-primary";
  if (normalized.includes("found") || normalized.includes("rank")) return "border-emerald-600/25 bg-emerald-600/10 text-emerald-700";
  if (normalized.includes("error") || normalized.includes("failed")) return "border-destructive/25 bg-destructive/10 text-destructive";
  return "border-border bg-secondary text-muted-foreground";
}

function StatBlock({ icon: Icon, label, value, note }: { icon: typeof Gauge; label: string; value: string; note: string }) {
  return (
    <div className="border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <p className="mt-4 font-display text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function GridStatus({ campaign }: { campaign: RankTrackingCampaign }) {
  const points = campaign.points ?? [];
  const visiblePoints = points.slice(0, Math.min(points.length, 81));
  return (
    <div className="border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Point-grid visibility</p>
          <h3 className="mt-1 font-display text-xl font-bold uppercase tracking-tight">{campaign.locationName}</h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Crosshair className="h-4 w-4 text-primary" />
          {campaign.gridSize} × {campaign.gridSize} grid · {campaign.gridRadiusMiles} mi radius
        </div>
      </div>
      <div className="p-5">
        {visiblePoints.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center border border-dashed border-border bg-background px-5 text-center">
            <Radar className="h-8 w-8 text-primary/60" />
            <p className="mt-3 text-sm font-semibold">Grid points are ready for a provider scan</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
              No position data is shown until an approved local search provider returns a real snapshot.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
            {visiblePoints.map((point) => (
              <div
                key={point.id}
                title={`${point.label} · ${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)}`}
                className={`flex aspect-square flex-col items-center justify-center border text-center ${statusTone(point.lastStatus)}`}
              >
                <span className="font-display text-sm font-bold">{formatRank(point.lastRank)}</span>
                <span className="mt-1 max-w-full truncate px-1 text-[8px] uppercase tracking-wider">{point.lastRank == null ? "Pending" : `${point.lastVisibilityScore ?? 0}% visible`}</span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center gap-2"><i className="h-2 w-2 bg-emerald-600" /> Provider result</span>
          <span className="flex items-center gap-2"><i className="h-2 w-2 bg-primary" /> Awaiting provider</span>
          <span className="flex items-center gap-2"><i className="h-2 w-2 bg-secondary ring-1 ring-border" /> No result</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminRankTracking() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const dashboardQuery = useGetRankTrackingDashboard();
  const { data: portfolioProjects, isLoading: portfolioLoading } = useListPortfolio();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<FormState>(initialForm);

  const campaigns = dashboardQuery.data?.campaigns ?? [];
  const selected = useMemo(
    () => campaigns.find((campaign) => campaign.id === selectedId) ?? campaigns[0] ?? null,
    [campaigns, selectedId],
  );
  const historyQuery = useGetRankTrackingHistory(selected?.id ?? 0, {
    query: {
      enabled: !!selected?.id,
      queryKey: getGetRankTrackingHistoryQueryKey(selected?.id ?? 0),
    },
  });

  const createCampaign = useCreateRankTrackingCampaign();
  const updateCampaign = useUpdateRankTrackingCampaign();
  const deleteCampaign = useDeleteRankTrackingCampaign();
  const scanCampaign = useScanRankTrackingCampaign();

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
  }, [selected, selectedId]);

  const refreshDashboard = () => {
    void queryClient.invalidateQueries({ queryKey: getGetRankTrackingDashboardQueryKey() });
  };

  const submitCampaign = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.keyword.trim() || !form.locationName.trim()) {
      toast({ title: "Add the campaign basics", description: "Name, keyword, and location are required.", variant: "destructive" });
      return;
    }
    const payload: RankTrackingCampaignInput = {
      name: form.name.trim(),
      service: form.service,
      keyword: form.keyword.trim(),
      locationName: form.locationName.trim(),
      locationType: form.locationType,
      locationZip: form.locationZip.trim() || null,
      centerLatitude: form.centerLatitude === "" ? null : Number(form.centerLatitude),
      centerLongitude: form.centerLongitude === "" ? null : Number(form.centerLongitude),
      gridSize: Number(form.gridSize),
      gridRadiusMiles: Number(form.gridRadiusMiles),
      device: form.device,
      language: "en-US",
      portfolioProjectIds: form.portfolioProjectIds,
    };
    createCampaign.mutate({ data: payload }, {
      onSuccess: (campaign) => {
        toast({ title: "Campaign created", description: `${campaign.name} is ready for provider connection.` });
        setForm(initialForm);
        setShowCreate(false);
        setSelectedId(campaign.id);
        refreshDashboard();
      },
      onError: (error) => toast({ title: "Could not create campaign", description: errorMessage(error), variant: "destructive" }),
    });
  };

  const toggleCampaignStatus = () => {
    if (!selected) return;
    const nextStatus = selected.status === "paused" ? "active" : "paused";
    updateCampaign.mutate({ id: selected.id, data: { status: nextStatus as RankTrackingCampaignUpdateStatus } }, {
      onSuccess: () => {
        toast({ title: nextStatus === "paused" ? "Campaign paused" : "Campaign resumed", description: selected.name });
        refreshDashboard();
      },
      onError: (error) => toast({ title: "Could not update campaign", description: errorMessage(error), variant: "destructive" }),
    });
  };

  const removeCampaign = () => {
    if (!selected || !window.confirm(`Delete “${selected.name}”? This removes its tracked grid and history.`)) return;
    deleteCampaign.mutate({ id: selected.id }, {
      onSuccess: () => {
        toast({ title: "Campaign deleted", description: selected.name });
        setSelectedId(null);
        refreshDashboard();
      },
      onError: (error) => toast({ title: "Could not delete campaign", description: errorMessage(error), variant: "destructive" }),
    });
  };

  const scanSelected = () => {
    if (!selected || !dashboardQuery.data?.provider.connected) return;
    scanCampaign.mutate({ id: selected.id }, {
      onSuccess: (result) => {
        toast({ title: "Provider scan complete", description: result.message });
        refreshDashboard();
        void queryClient.invalidateQueries({ queryKey: getGetRankTrackingHistoryQueryKey(selected.id) });
      },
      onError: (error) => toast({ title: "Provider scan unavailable", description: errorMessage(error), variant: "destructive" }),
    });
  };

  const provider = dashboardQuery.data?.provider;
  const totals = dashboardQuery.data?.totals;

  return (
    <div className="space-y-7 pb-10">
      <header className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2 text-primary">
            <MapPinned className="h-5 w-5" />
            <span className="text-[10px] font-bold uppercase tracking-[0.24em]">Local search control room</span>
          </div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight sm:text-4xl">Local rank tracking</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Measure Iron Transformation visibility around the Florida cities, services, and completed work that matter to the business.
          </p>
        </div>
        <button type="button" onClick={() => setShowCreate((value) => !value)} className="inline-flex h-11 items-center justify-center gap-2 bg-primary px-5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-opacity hover:opacity-90">
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Close setup" : "New campaign"}
        </button>
      </header>

      {dashboardQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-28 animate-pulse border border-border bg-card" />)}
        </div>
      ) : dashboardQuery.isError ? (
        <div className="flex items-start gap-4 border border-destructive/30 bg-destructive/10 p-5 text-destructive">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1"><p className="font-semibold">Rank tracking could not load.</p><p className="mt-1 text-sm opacity-80">Check your admin session and try again.</p></div>
          <button type="button" onClick={() => void dashboardQuery.refetch()} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider hover:underline"><RefreshCw className="h-3.5 w-3.5" /> Retry</button>
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatBlock icon={Activity} label="Campaigns" value={String(totals?.campaigns ?? 0)} note={`${totals?.activeCampaigns ?? 0} active`} />
            <StatBlock icon={Crosshair} label="Tracked points" value={String(totals?.trackedPoints ?? 0)} note={`${totals?.rankedPoints ?? 0} with provider results`} />
            <StatBlock icon={Gauge} label="Average rank" value={totals?.averageRank == null ? "—" : `#${totals.averageRank.toFixed(1)}`} note={totals?.averageRank == null ? "No ranking data yet" : "Across ranked points"} />
            <StatBlock icon={ShieldCheck} label="Visibility score" value={totals?.visibilityScore == null ? "—" : `${totals.visibilityScore.toFixed(1)}%`} note={totals?.visibilityScore == null ? "Provider result pending" : "Across ranked points"} />
          </section>

          <section className={`flex flex-col gap-4 border p-5 sm:flex-row sm:items-center sm:justify-between ${provider?.connected ? "border-emerald-700/25 bg-emerald-700/5" : "border-primary/30 bg-primary/5"}`}>
            <div className="flex items-start gap-4">
              {provider?.connected ? <Database className="mt-0.5 h-5 w-5 text-emerald-700" /> : <WifiOff className="mt-0.5 h-5 w-5 text-primary" />}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Provider status</p>
                <h2 className="mt-1 font-display text-lg font-bold uppercase tracking-tight">{provider?.connected ? `${provider.name} connected` : "Provider connection pending"}</h2>
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{provider?.message || "Connect an approved local search provider before scanning. No rankings are being estimated."}</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {!provider?.connected && (
                <a
                  href={`${BASE}/admin/connections`}
                  className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary underline underline-offset-4 hover:opacity-80"
                >
                  Configure provider
                </a>
              )}
              <span className={`border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.15em] ${provider?.connected ? "border-emerald-700/30 text-emerald-700" : "border-primary/30 text-primary"}`}>
                {provider?.connected ? "Ready to scan" : "Awaiting connection"}
              </span>
            </div>
          </section>
        </>
      )}

      {showCreate && (
        <section className="border border-primary/30 bg-card">
          <div className="flex items-start justify-between border-b border-border px-5 py-4">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Campaign setup</p><h2 className="mt-1 font-display text-xl font-bold uppercase tracking-tight">Track a real service area</h2></div>
            <span className="hidden border border-border px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:block">No fabricated rankings</span>
          </div>
          <form onSubmit={submitCampaign} className="space-y-5 p-5">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <label className={labelClass}>Campaign name<input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Clearwater gates" /></label>
              <label className={labelClass}>Service<select className={inputClass} value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}><option>Custom iron gates</option><option>Iron railings</option><option>Iron fencing</option><option>Iron doors</option><option>Custom ironwork</option></select></label>
              <label className={labelClass}>Target keyword<input className={inputClass} value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} placeholder="iron gates Clearwater FL" /></label>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <label className={labelClass}>City / ZIP / neighborhood<input className={inputClass} value={form.locationName} onChange={(e) => setForm({ ...form, locationName: e.target.value })} placeholder="Clearwater" /></label>
              <label className={labelClass}>Location type<select className={inputClass} value={form.locationType} onChange={(e) => setForm({ ...form, locationType: e.target.value as FormState["locationType"] })}><option value="city">City</option><option value="zip">ZIP code</option><option value="neighborhood">Neighborhood</option><option value="custom">Custom area</option></select></label>
              <label className={labelClass}>ZIP code <span className="font-normal normal-case tracking-normal">(optional)</span><input className={inputClass} value={form.locationZip} onChange={(e) => setForm({ ...form, locationZip: e.target.value })} placeholder="33755" /></label>
              <label className={labelClass}>Device<select className={inputClass} value={form.device} onChange={(e) => setForm({ ...form, device: e.target.value as FormState["device"] })}><option value="desktop">Desktop</option><option value="mobile">Mobile</option></select></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className={labelClass}>Latitude <span className="font-normal normal-case tracking-normal">(optional)</span><input className={inputClass} type="number" step="any" value={form.centerLatitude} onChange={(e) => setForm({ ...form, centerLatitude: e.target.value })} placeholder="27.9659" /></label>
              <label className={labelClass}>Longitude <span className="font-normal normal-case tracking-normal">(optional)</span><input className={inputClass} type="number" step="any" value={form.centerLongitude} onChange={(e) => setForm({ ...form, centerLongitude: e.target.value })} placeholder="-82.8001" /></label>
              <label className={labelClass}>Grid size<select className={inputClass} value={form.gridSize} onChange={(e) => setForm({ ...form, gridSize: e.target.value })}>{[3, 5, 7, 9].map((size) => <option key={size} value={size}>{size} × {size}</option>)}</select></label>
              <label className={labelClass}>Radius<select className={inputClass} value={form.gridRadiusMiles} onChange={(e) => setForm({ ...form, gridRadiusMiles: e.target.value })}>{[1, 3, 5, 10, 15, 25].map((radius) => <option key={radius} value={radius}>{radius} miles</option>)}</select></label>
            </div>
            <div className="border-t border-border pt-5">
              <div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Proof connections</p><p className="mt-1 text-xs text-muted-foreground">Link completed installations that support this service and market.</p></div><span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{form.portfolioProjectIds.length} linked</span></div>
              {portfolioLoading ? <div className="h-12 animate-pulse bg-secondary" /> : portfolioProjects?.length ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {portfolioProjects.map((project) => {
                    const checked = form.portfolioProjectIds.includes(project.id);
                    return <label key={project.id} className={`flex cursor-pointer items-center gap-3 border p-3 transition-colors ${checked ? "border-primary/50 bg-primary/5" : "border-border hover:bg-secondary/50"}`}><input type="checkbox" checked={checked} onChange={() => setForm({ ...form, portfolioProjectIds: checked ? form.portfolioProjectIds.filter((id) => id !== project.id) : [...form.portfolioProjectIds, project.id] })} className="h-4 w-4 accent-primary" /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{project.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{project.city} · {project.type}</span></span>{checked && <Check className="ml-auto h-4 w-4 shrink-0 text-primary" />}</label>;
                  })}
                </div>
              ) : <p className="border border-dashed border-border p-4 text-sm text-muted-foreground">No portfolio projects are available to link yet.</p>}
            </div>
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShowCreate(false)} className="h-10 px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground">Cancel</button>
              <button type="submit" disabled={createCampaign.isPending} className="inline-flex h-10 items-center justify-center gap-2 bg-primary px-5 text-xs font-bold uppercase tracking-wider text-primary-foreground disabled:opacity-50">{createCampaign.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Create campaign</button>
            </div>
          </form>
        </section>
      )}

      {!dashboardQuery.isLoading && !dashboardQuery.isError && campaigns.length === 0 ? (
        <section className="flex min-h-72 flex-col items-center justify-center border border-dashed border-border bg-card px-6 text-center">
          <Archive className="h-9 w-9 text-primary/60" />
          <h2 className="mt-4 font-display text-2xl font-bold uppercase tracking-tight">No campaigns yet</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">Start with a real service, keyword, and Florida location. The grid will remain provider-pending until a connected source returns data.</p>
          <button type="button" onClick={() => setShowCreate(true)} className="mt-5 inline-flex items-center gap-2 border border-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/5"><Plus className="h-4 w-4" /> Set up first campaign</button>
        </section>
      ) : !dashboardQuery.isLoading && !dashboardQuery.isError ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(250px,.68fr)_minmax(0,1.32fr)]">
          <section className="border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Campaign register</p><p className="mt-1 text-xs text-muted-foreground">{campaigns.length} tracked market{campaigns.length === 1 ? "" : "s"}</p></div><Search className="h-4 w-4 text-muted-foreground" /></div>
            <div className="divide-y divide-border">
              {campaigns.map((campaign) => <button key={campaign.id} type="button" onClick={() => setSelectedId(campaign.id)} className={`w-full p-4 text-left transition-colors hover:bg-secondary/60 ${selected?.id === campaign.id ? "border-l-2 border-primary bg-primary/5 pl-[14px]" : "border-l-2 border-transparent"}`}><div className="flex items-start justify-between gap-3"><span className="min-w-0 truncate text-sm font-semibold">{campaign.name}</span><ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${selected?.id === campaign.id ? "translate-x-0.5 text-primary" : ""}`} /></div><p className="mt-1 truncate text-xs text-muted-foreground">{campaign.keyword}</p><div className="mt-3 flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground"><MapPinned className="h-3 w-3" /> {campaign.locationName}</span><span className={`border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${campaign.status === "paused" ? "border-border text-muted-foreground" : "border-emerald-600/25 text-emerald-700"}`}>{campaign.status}</span></div></button>)}
            </div>
          </section>

          {selected ? (
            <section className="space-y-6">
              <div className="border border-border bg-card p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div><div className="flex flex-wrap items-center gap-2"><span className="border border-primary/30 bg-primary/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-primary">{selected.service}</span><span className="border border-border px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{selected.device}</span></div><h2 className="mt-3 font-display text-2xl font-bold uppercase tracking-tight">{selected.name}</h2><p className="mt-1 text-sm text-muted-foreground">“{selected.keyword}” · {selected.locationName}{selected.locationZip ? ` · ${selected.locationZip}` : ""}</p></div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={scanSelected} disabled={!provider?.connected || scanCampaign.isPending || selected.status === "paused"} title={!provider?.connected ? "Connect a provider before scanning" : undefined} className="inline-flex h-9 items-center gap-2 bg-primary px-3 text-[10px] font-bold uppercase tracking-wider text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40">{scanCampaign.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radar className="h-3.5 w-3.5" />}{scanCampaign.isPending ? "Scanning" : "Run scan"}</button>
                    <button type="button" onClick={toggleCampaignStatus} disabled={updateCampaign.isPending} className="inline-flex h-9 items-center gap-2 border border-border px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-secondary disabled:opacity-50">{selected.status === "paused" ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}{selected.status === "paused" ? "Resume" : "Pause"}</button>
                    <button type="button" onClick={removeCampaign} disabled={deleteCampaign.isPending} className="inline-flex h-9 items-center gap-2 border border-destructive/30 px-3 text-[10px] font-bold uppercase tracking-wider text-destructive hover:bg-destructive/5 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />Delete</button>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4"><div><p className="text-[9px] uppercase tracking-wider text-muted-foreground">Last scan</p><p className="mt-1 text-xs font-semibold">{formatDate(selected.lastScanAt)}</p></div><div><p className="text-[9px] uppercase tracking-wider text-muted-foreground">Average rank</p><p className="mt-1 text-xs font-semibold">{formatRank(selected.latestAverageRank)}</p></div><div><p className="text-[9px] uppercase tracking-wider text-muted-foreground">Visibility</p><p className="mt-1 text-xs font-semibold">{selected.latestVisibilityScore == null ? "—" : `${selected.latestVisibilityScore}%`}</p></div><div><p className="text-[9px] uppercase tracking-wider text-muted-foreground">Coordinates</p><p className="mt-1 text-xs font-semibold">{selected.centerLatitude != null && selected.centerLongitude != null ? "Configured" : "Location only"}</p></div></div>
              </div>

              <GridStatus campaign={selected} />

              <div className="border border-border bg-card">
                <div className="flex items-center justify-between border-b border-border px-5 py-4"><div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary"><History className="h-3.5 w-3.5" /> Historical snapshots</p><p className="mt-1 text-xs text-muted-foreground">Provider-returned observations only</p></div>{historyQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin text-primary" />}</div>
                {historyQuery.isError ? <div className="p-5 text-sm text-destructive">History could not be loaded. <button type="button" onClick={() => void historyQuery.refetch()} className="font-bold underline">Retry</button></div> : historyQuery.isLoading ? <div className="space-y-2 p-5"><div className="h-8 animate-pulse bg-secondary" /><div className="h-8 animate-pulse bg-secondary" /></div> : historyQuery.data?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><thead className="border-b border-border bg-secondary/40 text-[9px] uppercase tracking-[0.16em] text-muted-foreground"><tr><th className="px-5 py-3 font-bold">Scanned</th><th className="px-5 py-3 font-bold">Point</th><th className="px-5 py-3 font-bold">Provider status</th><th className="px-5 py-3 font-bold">Rank</th><th className="px-5 py-3 font-bold">Visibility</th><th className="px-5 py-3 font-bold">Business found</th></tr></thead><tbody className="divide-y divide-border">{historyQuery.data.slice(0, 30).map((snapshot) => <tr key={snapshot.id} className="hover:bg-secondary/30"><td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{formatDate(snapshot.scannedAt)}</td><td className="px-5 py-3 font-medium">Point {snapshot.pointId}</td><td className="px-5 py-3"><span className={`border px-2 py-1 text-[9px] font-bold uppercase tracking-wider ${statusTone(snapshot.providerStatus)}`}>{snapshot.providerStatus}</span></td><td className="px-5 py-3 font-display font-bold">{formatRank(snapshot.rank)}</td><td className="px-5 py-3">{snapshot.visibilityScore == null ? "—" : `${snapshot.visibilityScore}%`}</td><td className="px-5 py-3 text-muted-foreground">{snapshot.businessName || "Not returned"}</td></tr>)}</tbody></table></div> : <div className="flex min-h-32 items-center gap-3 px-5 text-sm text-muted-foreground"><CalendarClock className="h-5 w-5 text-primary/60" /> No provider snapshots for this campaign yet.</div>}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> Rank, visibility, and business-found fields stay blank until an approved provider is connected and returns a scan. This surface never estimates local rankings.</p>
    </div>
  );
}