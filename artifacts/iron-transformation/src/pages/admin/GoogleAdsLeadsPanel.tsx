import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";

type LeadStatus = "new" | "contacted" | "quoted" | "discarded";
type NativeLead = {
  id: string;
  submittedAt: string | null;
  campaignId: string | null;
  campaignName: string | null;
  campaignStatus: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  source: "google_form";
  status: LeadStatus;
};
type WebsiteLead = {
  id: number;
  createdAt: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  projectType: string;
  pageSource: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  source: "website_quote";
  status: LeadStatus;
};
type LeadResponse = {
  fetchedAt: string;
  nativeSyncedAt: string | null;
  nativeForms: NativeLead[];
  websiteQuotes: WebsiteLead[];
  nativeError: string | null;
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "Nuevo",
  contacted: "Contactado",
  quoted: "Cotizado",
  discarded: "Descartado",
};

async function fetchLeads(): Promise<LeadResponse> {
  const response = await fetch(`${BASE}/api/google-ads/leads`, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw new Error("No se pudieron actualizar los leads de Google Ads.");
  return response.json() as Promise<LeadResponse>;
}

function LeadList({
  leads,
  source,
  emptyText,
  onStatusChange,
}: {
  leads: Array<NativeLead | WebsiteLead>;
  source: "google_form" | "website_quote";
  emptyText: string;
  onStatusChange: (source: "google_form" | "website_quote", id: string, status: LeadStatus) => Promise<void>;
}) {
  if (!leads.length) return <p className="p-4 text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="divide-y divide-border">
      {leads.slice(0, 8).map((lead) => {
        const websiteLead = lead as WebsiteLead;
        const nativeLead = lead as NativeLead;
        const title = source === "website_quote" ? websiteLead.customerName : nativeLead.name || "Nombre no proporcionado";
        const time = source === "website_quote" ? websiteLead.createdAt : nativeLead.submittedAt;
        const campaign = source === "website_quote"
          ? websiteLead.utmCampaign || "Campaña no registrada"
          : nativeLead.campaignName || "Campaña no disponible";
        const id = source === "website_quote" ? String(websiteLead.id) : nativeLead.id;
        const email = source === "website_quote" ? websiteLead.customerEmail : nativeLead.email;
        const phone = source === "website_quote" ? websiteLead.customerPhone : nativeLead.phone;
        const detail = source === "website_quote" ? websiteLead.projectType : "Formulario nativo";
        return (
          <li key={`${source}:${id}`} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid={`google-lead-${source}-${id}`}>
            <div className="min-w-0">
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{campaign} · {detail}</p>
              <p className="mt-1 text-xs text-muted-foreground">{time ? new Date(time).toLocaleString("es-US") : "Fecha no disponible"}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                {phone && <a className="text-primary underline-offset-4 hover:underline" href={`tel:${phone}`}>{phone}</a>}
                {email && <a className="text-primary underline-offset-4 hover:underline" href={`mailto:${email}`}>{email}</a>}
              </div>
            </div>
            <Select
              value={lead.status}
              onValueChange={(value) => void onStatusChange(source, id, value as LeadStatus)}
            >
              <SelectTrigger className="w-full sm:w-40" aria-label={`Estado de ${title}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(STATUS_LABELS) as LeadStatus[]).map((status) => (
                  <SelectItem key={status} value={status}>{STATUS_LABELS[status]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        );
      })}
    </ul>
  );
}

function CampaignSummary({
  leads,
  source,
}: {
  leads: Array<NativeLead | WebsiteLead>;
  source: "google_form" | "website_quote";
}) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const week = new Date(today);
  const dayFromMonday = (week.getDay() + 6) % 7;
  week.setDate(week.getDate() - dayFromMonday);
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const counts = new Map<string, { today: number; week: number; month: number }>();
  for (const lead of leads) {
    if (source === "google_form" && (lead as NativeLead).campaignStatus !== "ENABLED") continue;
    const timestamp = source === "website_quote"
      ? (lead as WebsiteLead).createdAt
      : (lead as NativeLead).submittedAt;
    const submittedAt = timestamp ? new Date(timestamp) : null;
    if (!submittedAt || Number.isNaN(submittedAt.getTime()) || submittedAt < month) continue;
    const campaign = source === "website_quote"
      ? (lead as WebsiteLead).utmCampaign || "Campaña no registrada"
      : (lead as NativeLead).campaignName || "Campaña no disponible";
    const values = counts.get(campaign) ?? { today: 0, week: 0, month: 0 };
    if (submittedAt >= today) values.today += 1;
    if (submittedAt >= week) values.week += 1;
    values.month += 1;
    counts.set(campaign, values);
  }
  if (!counts.size) return null;
  return (
    <div className="border-t border-border px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Leads por campaña</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-2 font-medium">Campaña de origen</th>
              <th className="px-2 py-2 text-right font-medium">Hoy</th>
              <th className="px-2 py-2 text-right font-medium">Semana</th>
              <th className="px-2 py-2 text-right font-medium">Mes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...counts.entries()].sort((left, right) => right[1].month - left[1].month).map(([campaign, value]) => (
              <tr key={campaign}>
                <td className="max-w-48 truncate py-2">{campaign}</td>
                <td className="px-2 py-2 text-right font-mono tabular-nums">{value.today}</td>
                <td className="px-2 py-2 text-right font-mono tabular-nums">{value.week}</td>
                <td className="px-2 py-2 text-right font-mono tabular-nums text-primary">{value.month}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function GoogleAdsLeadsPanel() {
  const [data, setData] = useState<LeadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setData(await fetchLeads());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los leads.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const dailyCounts = useMemo(() => {
    const leads = [...(data?.nativeForms ?? []), ...(data?.websiteQuotes ?? [])];
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - (6 - index));
      const nextDay = new Date(day);
      nextDay.setDate(nextDay.getDate() + 1);
      const count = leads.filter((lead) => {
        const date = new Date("submittedAt" in lead ? lead.submittedAt ?? "" : lead.createdAt);
        return !Number.isNaN(date.getTime()) && date >= day && date < nextDay;
      }).length;
      return { day, count };
    });
  }, [data]);

  async function updateStatus(source: "google_form" | "website_quote", id: string, status: LeadStatus) {
    setSaving(true);
    try {
      const response = await fetch(`${BASE}/api/google-ads/leads/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source, id, status }),
      });
      if (!response.ok) throw new Error("No se pudo guardar el estado.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el estado.");
    } finally {
      setSaving(false);
    }
  }

  const nativeForms = data?.nativeForms ?? [];
  const websiteQuotes = data?.websiteQuotes ?? [];
  return (
    <section className="space-y-4 border border-border bg-card/50" aria-labelledby="dashboard-google-leads-heading" data-testid="dashboard-google-ads-leads">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Google Ads · Leads</p>
          <h2 id="dashboard-google-leads-heading" className="mt-1 text-lg font-semibold">Contactos por origen y campaña</h2>
          <p className="mt-1 text-xs text-muted-foreground">Formularios nativos y cotizaciones web atribuidas se muestran por separado. Los formularios nativos se sincronizan a diario; el panel se actualiza al abrirlo y cada 30 minutos.</p>
          {data?.nativeSyncedAt && <p className="mt-1 text-xs text-muted-foreground">Última sincronización: {new Date(data.nativeSyncedAt).toLocaleString("es-US")}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{loading ? "…" : nativeForms.length} formularios</Badge>
          <Badge variant="secondary">{loading ? "…" : websiteQuotes.length} cotizaciones web</Badge>
          <Button type="button" variant="outline" size="sm" onClick={() => void refresh()} disabled={loading || saving}>Actualizar</Button>
        </div>
      </div>
      {error && <p role="alert" className="mx-4 border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive sm:mx-5">{error}</p>}
      {data?.nativeError && <p role="status" className="mx-4 border border-border bg-background p-3 text-sm text-muted-foreground sm:mx-5">Formularios nativos: {data.nativeError}</p>}
      <div className="grid gap-4 px-4 sm:grid-cols-2 sm:px-5">
        <div className="border border-border bg-background">
          <div className="flex items-center justify-between border-b border-border p-3">
            <h3 className="font-semibold">Formularios nativos</h3>
            <Badge>{nativeForms.length}</Badge>
          </div>
          <LeadList source="google_form" leads={nativeForms} emptyText={loading ? "Cargando formularios…" : "No hay formularios nativos en los últimos 30 días."} onStatusChange={updateStatus} />
          <CampaignSummary source="google_form" leads={nativeForms} />
        </div>
        <div className="border border-border bg-background">
          <div className="flex items-center justify-between border-b border-border p-3">
            <h3 className="font-semibold">Cotizaciones del sitio</h3>
            <Badge>{websiteQuotes.length}</Badge>
          </div>
          <LeadList source="website_quote" leads={websiteQuotes} emptyText={loading ? "Cargando cotizaciones…" : "No hay cotizaciones con atribución Google Ads en los últimos 30 días."} onStatusChange={updateStatus} />
          <CampaignSummary source="website_quote" leads={websiteQuotes} />
        </div>
      </div>
      <div className="mx-4 border border-border bg-background p-4 sm:mx-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Tendencia de los últimos 7 días</h3>
            <p className="text-xs text-muted-foreground">Leads recibidos por día, ambos orígenes.</p>
          </div>
          <span className="text-xs text-muted-foreground">{data?.fetchedAt ? `Actualizado ${new Date(data.fetchedAt).toLocaleTimeString("es-US")}` : ""}</span>
        </div>
        <div className="grid grid-cols-7 gap-2" role="list" aria-label="Leads por día">
          {dailyCounts.map(({ day, count }) => (
            <div key={day.toISOString()} className="min-w-0 border border-border p-2 text-center" role="listitem">
              <span className="block text-xs text-muted-foreground">{new Intl.DateTimeFormat("es-US", { weekday: "short" }).format(day)}</span>
              <strong className="mt-1 block font-mono text-lg tabular-nums text-primary">{count}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
