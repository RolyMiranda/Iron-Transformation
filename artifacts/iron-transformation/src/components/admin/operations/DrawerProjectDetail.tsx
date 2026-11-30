import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Phone } from "lucide-react";
import { getGetProjectDossierQueryKey, useGetProjectDossier, type ProjectDossierUpdateStatus } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
import { useDelayedFlag, readDraft, useDraftPersistence, clearDraft } from "@/lib/adminFeedback";
import { useRecordDrawer } from "@/lib/adminOperations";
import { useWorkshopUpdate } from "@/lib/useWorkshopUpdate";
import { WORKSHOP_COLUMNS, WORKSHOP_STATUS_LABELS, workshopColumnFor } from "@/lib/workshop";
import DrawerState from "./DrawerState";

export default function DrawerProjectDetail({ id }: { id: number }) {
  const dossier = useGetProjectDossier(id, { query: { queryKey: getGetProjectDossierQueryKey(id) } });
  const update = useWorkshopUpdate();
  const drawer = useRecordDrawer();
  const showSkeleton = useDelayedFlag(dossier.isLoading);
  const [notes, setNotes] = useState("");
  const [progress, setProgress] = useState("0");
  const [installDate, setInstallDate] = useState("");
  const data = dossier.data;

  useEffect(() => {
    if (!data) return;
    const draft = readDraft<{notes:string;progress:string;installDate:string}>(`workshop-${id}`);
    setNotes(draft?.notes ?? data.productionNotes ?? "");
    setProgress(draft?.progress ?? String(data.completionPercent ?? 0));
    setInstallDate(draft?.installDate ?? (data.plannedInstallDate ? data.plannedInstallDate.slice(0, 10) : ""));
    // Initialise once per record so a background refetch never overwrites typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.id]);
  useDraftPersistence(`workshop-${id}`,{notes,progress,installDate},!!data);

  if (dossier.isLoading) return showSkeleton ? <DrawerState kind="loading" /> : null;
  if (dossier.isError) return <DrawerState kind="error" onRetry={() => void dossier.refetch()} />;
  if (!data) return <DrawerState kind="missing" label="obra" />;

  const column = workshopColumnFor(data.status);
  const accepted = !data.quoteId || data.quote?.status === "accepted";
  const progressNumber = Math.max(0, Math.min(100, Number(progress) || 0));

  const changeColumn = (value: string) => {
    const target = WORKSHOP_COLUMNS.find((col) => col.id === value);
    if (!target) return;
    update.mutate({ id: data.id, data: { status: target.status }, previous: { status: data.status as ProjectDossierUpdateStatus }, label: `Movido a ${target.label}.` });
  };

  const saveDetails = () => {
    update.mutate({
      id: data.id,
      data: { productionNotes: notes || null, completionPercent: progressNumber, plannedInstallDate: installDate || null },
      previous: { productionNotes: data.productionNotes, completionPercent: data.completionPercent, plannedInstallDate: data.plannedInstallDate },
      label: "Trabajo guardado.",
    });
  };

  return (
    <div className="space-y-5" data-testid={`drawer-project-${data.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={data.status === "blocked" ? "destructive" : "outline"}>{WORKSHOP_STATUS_LABELS[data.status] ?? data.status}</Badge>
        <span className="font-mono text-xs text-muted-foreground">{data.projectNumber}{data.orderNumber ? ` · ${data.orderNumber}` : ""}</span>
      </div>
      {!accepted && (
        <p className="border border-destructive p-3 text-xs text-destructive" role="note">
          La cotización vinculada no está aceptada. No se mueve a producción hasta que se acepte.
        </p>
      )}
      <section className="space-y-1 text-sm">
        <p className="font-semibold">{data.projectTitle || data.quote?.projectType || "Trabajo"}</p>
        <p>{data.customerName}</p>
        {data.customerPhone && <a className="flex items-center gap-2 text-primary underline-offset-4 hover:underline" href={`tel:${data.customerPhone}`}><Phone className="h-4 w-4" aria-hidden="true" />{data.customerPhone}</a>}
        {data.blocker && <p className="text-xs text-destructive">Bloqueo: {data.blocker}</p>}
      </section>
      <div className="space-y-2">
        <Label htmlFor="drawer-project-column">Columna del taller</Label>
        <Select value={column ?? undefined} onValueChange={changeColumn} disabled={!accepted}>
          <SelectTrigger id="drawer-project-column" data-testid="select-drawer-project-column"><SelectValue placeholder="Sin columna" /></SelectTrigger>
          <SelectContent>
            {WORKSHOP_COLUMNS.map((col) => <SelectItem key={col.id} value={col.id}>{col.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="drawer-project-progress">Avance ({progressNumber}%)</Label>
        <div className="h-2 w-full bg-muted" aria-hidden="true"><div className="ops-bar h-full w-full bg-primary" style={{ transform: `scaleX(${progressNumber / 100})` }} /></div>
        <Input id="drawer-project-progress" type="number" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(e.target.value)} data-testid="input-drawer-project-progress" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="drawer-project-install">Entrega / instalación</Label>
        <Input id="drawer-project-install" type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} data-testid="input-drawer-project-install" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="drawer-project-notes">Notas de producción</Label>
        <Textarea id="drawer-project-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="input-drawer-project-notes" />
      </div>
      <Button size="sm" onClick={saveDetails} disabled={update.isPending} data-testid="button-drawer-project-save">
        {update.isPending ? "Guardando…" : "Guardar"}
      </Button>
      <div className="flex flex-wrap gap-4 text-xs font-semibold">
        {data.quoteId && <Button variant="link" size="sm" className="h-auto p-0" onClick={() => drawer.open("quote", data.quoteId as number)}>Abrir cotización</Button>}
        <Link href={`/admin/projects?projectId=${data.id}`} className="text-primary underline-offset-4 hover:underline" data-testid="link-drawer-project-full">Expediente completo</Link>
      </div>
    </div>
  );
}
