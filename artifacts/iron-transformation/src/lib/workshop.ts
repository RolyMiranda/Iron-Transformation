import type { ProjectDossierUpdateStatus } from "@workspace/api-client-react";

export type WorkshopColumnId = "design" | "fabrication" | "install" | "complete";

export const WORKSHOP_COLUMNS: Array<{ id: WorkshopColumnId; label: string; status: ProjectDossierUpdateStatus; empty: string }> = [
  { id: "design", label: "Diseño y medidas", status: "design", empty: "Sin trabajos en diseño." },
  { id: "fabrication", label: "Fabricación", status: "fabrication", empty: "Nada en fabricación." },
  { id: "install", label: "Instalación", status: "install", empty: "Sin instalaciones pendientes." },
  { id: "complete", label: "Entregado", status: "complete", empty: "Aún no hay entregas." },
];

const COLUMN_BY_STATUS: Record<string, WorkshopColumnId> = {
  pending: "design", new: "design", contacting: "design", site_visit: "design", estimating: "design",
  approved: "design", design: "design", on_hold: "design", blocked: "fabrication",
  production: "fabrication", fabrication: "fabrication", welding: "fabrication",
  installation: "install", install: "install",
  complete: "complete",
};

export function workshopColumnFor(status: string | null | undefined): WorkshopColumnId | null {
  if (!status || status === "lost") return null;
  return COLUMN_BY_STATUS[status] ?? "design";
}

export const WORKSHOP_STATUS_LABELS: Record<string, string> = {
  design: "Diseño", fabrication: "Fabricación", welding: "Soldadura", install: "Instalación",
  installation: "Instalación", production: "Producción", complete: "Entregado", blocked: "Bloqueado",
  on_hold: "En pausa", approved: "Aprobado", lost: "Perdido",
};

export type WorkshopDossier = {
  id: number;
  projectNumber: string;
  quoteId: number | null;
  customerName: string | null;
  projectTitle: string | null;
  status: string;
  completionPercent: number;
  plannedInstallDate: string | null;
  productionNotes: string | null;
  blocker: string | null;
  welder: string | null;
  source?: string | null;
};

export function asWorkshopDossier(row: Record<string, unknown>): WorkshopDossier {
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  return {
    id: Number(row.id),
    projectNumber: str(row.projectNumber) ?? `PRJ-${row.id}`,
    quoteId: typeof row.quoteId === "number" ? row.quoteId : null,
    customerName: str(row.customerName),
    projectTitle: str(row.projectTitle),
    status: str(row.status) ?? "design",
    completionPercent: typeof row.completionPercent === "number" ? row.completionPercent : 0,
    plannedInstallDate: str(row.plannedInstallDate),
    productionNotes: str(row.productionNotes),
    blocker: str(row.blocker),
    welder: str(row.welder),
    source: str(row.source),
  };
}
