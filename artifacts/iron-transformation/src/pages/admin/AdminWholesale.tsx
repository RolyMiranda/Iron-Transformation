import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Eye, Mail, Package, Pencil, Plus, Printer, RefreshCw } from "lucide-react";
import {
  getGetWholesaleAdminQueryKey,
  getGetWholesaleCatalogQueryKey,
  useGetWholesaleAdmin,
  useManageWholesale,
  type WholesaleAdminInput,
  type WholesaleAdminInputNextStatus,
  type WholesaleConfig,
  type WholesaleOrder,
  type WholesalePoint,
  type WholesaleVariant,
} from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@workspace/iron-transformation-design-system/components/ui/empty";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Separator } from "@workspace/iron-transformation-design-system/components/ui/separator";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/iron-transformation-design-system/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { toast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import SignaturePad from "@/components/wholesale/SignaturePad";
import VariantDialog from "@/components/wholesale/VariantDialog";
import MerchantPreparation from "@/components/wholesale/MerchantPreparation";
import { errorMessage, errorStatus, formatCents, formatDate, formatDateTime, statusLabel, statusVariant, WHOLESALE_STATUSES } from "@/lib/wholesale";

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const NEXT: Record<string, WholesaleAdminInputNextStatus[]> = {
  pending: ["cancelled"],
  queued: ["manufacturing", "cancelled"],
  manufacturing: ["ready"],
  ready: ["collected"],
};

const NEXT_LABEL: Record<WholesaleAdminInputNextStatus, string> = {
  manufacturing: "Iniciar fabricación",
  ready: "Marcar listo",
  collected: "Registrar recogida",
  cancelled: "Cancelar pedido",
};

type ConfigDraft = Omit<WholesaleConfig, "dailyMinutes" | "finishDays" | "safetyDays" | "taxBasisPoints" | "holidays"> & {
  dailyMinutes: string; finishDays: string; safetyDays: string; taxBasisPoints: string; holidays: string;
};

function toConfigDraft(config: WholesaleConfig): ConfigDraft {
  return {
    ...config,
    dailyMinutes: String(config.dailyMinutes),
    finishDays: String(config.finishDays),
    safetyDays: String(config.safetyDays),
    taxBasisPoints: config.taxBasisPoints == null ? "" : String(config.taxBasisPoints),
    holidays: config.holidays.join("\n"),
  };
}

function fromConfigDraft(draft: ConfigDraft): { config: WholesaleConfig | null; errors: string[] } {
  const errors: string[] = [];
  const int = (value: string, label: string) => {
    const n = Number(value);
    if (value.trim() === "" || !Number.isInteger(n) || n < 0) errors.push(`${label}: número entero no negativo.`);
    return n;
  };
  const dailyMinutes = int(draft.dailyMinutes, "Minutos diarios");
  const finishDays = int(draft.finishDays, "Días de acabado");
  const safetyDays = int(draft.safetyDays, "Días de margen");
  let taxBasisPoints: number | null = null;
  if (draft.taxBasisPoints.trim() !== "") taxBasisPoints = int(draft.taxBasisPoints, "Impuesto (pb)");
  const holidays = draft.holidays.split(/[\n,]/).map((line) => line.trim()).filter(Boolean);
  if (holidays.some((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day))) errors.push("Festivos: usa el formato AAAA-MM-DD, uno por línea.");
  if (errors.length) return { config: null, errors };
  return {
    errors,
    config: {
      enabled: draft.enabled,
      dailyMinutes,
      workdays: [...draft.workdays].sort((a, b) => a - b),
      holidays,
      finishDays,
      safetyDays,
      pickupAddress: draft.pickupAddress.trim(),
      pickupHours: draft.pickupHours.trim(),
      taxBasisPoints,
      taxApproved: draft.taxApproved,
      policiesApproved: draft.policiesApproved,
      policyEn: draft.policyEn,
      policyEs: draft.policyEs,
      catalogApproved: draft.catalogApproved,
    },
  };
}

export default function AdminWholesale() {
  const queryClient = useQueryClient();
  const admin = useGetWholesaleAdmin({ query: { queryKey: getGetWholesaleAdminQueryKey(), refetchInterval: 30000 } });
  const manage = useManageWholesale();
  const data = admin.data;

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetWholesaleAdminQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetWholesaleCatalogQueryKey() }),
    ]);
  };

  const run = async (input: WholesaleAdminInput, fallback: string) => {
    const result = await manage.mutateAsync({ data: input });
    if (!result.ok) throw new Error(result.message || fallback);
    toast({ title: result.message || "Guardado" });
    await refresh();
    return result;
  };

  // ── Variants
  const [variantOpen, setVariantOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<WholesaleVariant | null>(null);
  const [variantError, setVariantError] = useState<string | null>(null);
  const saveVariant = async (variant: WholesaleVariant) => {
    setVariantError(null);
    try {
      await run({ action: "save_variant", variant }, "No se pudo guardar la variante.");
      setVariantOpen(false);
    } catch (error) {
      setVariantError(errorStatus(error) === 409
        ? "Otro administrador cambió esta variante. Cierra, revisa la versión actual y vuelve a aplicar tus cambios."
        : errorMessage(error, "No se pudo guardar la variante."));
    }
  };
  const toggleVariant = async (variant: WholesaleVariant) => {
    try {
      await run({ action: "save_variant", variant: { ...variant, active: !variant.active } }, "No se pudo cambiar el estado.");
    } catch (error) {
      toast({ title: "No se pudo cambiar el estado", description: errorMessage(error, ""), variant: "destructive" });
    }
  };
  const discardVariant=async(variant:WholesaleVariant)=>{
    if(!window.confirm(`¿Eliminar el borrador ${variant.sku}? Se eliminarán sus datos de catálogo. No se borrarán la ficha técnica ni los archivos de imagen compartidos.`))return;
    try {await run({action:"delete_variant",variant},"No se pudo eliminar el borrador.");}
    catch(error){toast({title:"No se pudo eliminar",description:errorMessage(error,"Recarga antes de reintentar."),variant:"destructive"});}
  };

  // ── Config (local draft initialized once; conflicts keep edits)
  const [configDraft, setConfigDraft] = useState<ConfigDraft | null>(null);
  const [baseVersion, setBaseVersion] = useState<number | null>(null);
  const [configErrors, setConfigErrors] = useState<string[]>([]);
  const [conflict, setConflict] = useState(false);
  const initialized = useRef(false);
  useEffect(() => {
    if (data && !initialized.current) {
      initialized.current = true;
      setConfigDraft(toConfigDraft(data.config));
      setBaseVersion(data.configVersion);
    }
  }, [data]);

  const saveConfig = async () => {
    if (!configDraft || baseVersion == null) return;
    const { config, errors } = fromConfigDraft(configDraft);
    setConfigErrors(errors);
    if (!config) return;
    try {
      await run({ action: "save_config", config, configVersion: baseVersion }, "No se pudo guardar la configuración.");
      setConflict(false);
      const fresh = await admin.refetch();
      if (fresh.data) setBaseVersion(fresh.data.configVersion);
    } catch (error) {
      if (errorStatus(error) === 409) {
        setConflict(true);
        void admin.refetch();
      } else {
        setConfigErrors([errorMessage(error, "No se pudo guardar la configuración.")]);
      }
    }
  };

  // ── Orders
  const [statusFilter, setStatusFilter] = useState("active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = data?.orders.find((order) => order.id === selectedId) ?? null;
  const [confirm, setConfirm] = useState<{ kind: "cancel" | "refund"; order: WholesaleOrder } | null>(null);
  const [collectOpen, setCollectOpen] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [signature, setSignature] = useState<WholesalePoint[]>([]);
  const [orderError, setOrderError] = useState<string | null>(null);

  const orders = useMemo(() => {
    const list = data?.orders ?? [];
    if (statusFilter === "all") return list;
    if (statusFilter === "active") return list.filter((order) => ["queued", "manufacturing", "ready", "refund_pending"].includes(order.status));
    return list.filter((order) => order.status === statusFilter);
  }, [data?.orders, statusFilter]);

  const orderAction = async (input: WholesaleAdminInput, fallback: string) => {
    setOrderError(null);
    try {
      await run(input, fallback);
      return true;
    } catch (error) {
      if (errorStatus(error) === 409) {
        setOrderError("El pedido cambió mientras lo revisabas. Se recargó la versión actual; revisa y repite la acción si sigue aplicando.");
        void admin.refetch();
      } else {
        setOrderError(errorMessage(error, fallback));
      }
      return false;
    }
  };

  const transition = (order: WholesaleOrder, nextStatus: WholesaleAdminInputNextStatus) => {
    if (nextStatus === "collected") { setRecipientName(""); setSignature([]); setCollectOpen(true); return; }
    if (nextStatus === "cancelled") { setConfirm({ kind: "cancel", order }); return; }
    void orderAction({ action: "transition", orderId: order.id, version: order.version, nextStatus }, "No se pudo cambiar el estado.");
  };

  const submitCollection = async () => {
    if (!selected) return;
    const ok = await orderAction({
      action: "transition", orderId: selected.id, version: selected.version, nextStatus: "collected",
      recipientName: recipientName.trim(), signature,
    }, "No se pudo registrar la recogida.");
    if (ok) setCollectOpen(false);
  };

  const readyCount = data ? data.orders.filter((o) => o.status === "ready").length : 0;
  const queueCount = data ? data.orders.filter((o) => o.status === "queued" || o.status === "manufacturing").length : 0;
  const activeModels = data ? new Set(data.variants.filter((v) => v.active).map((v) => v.modelKey)).size : 0;

  if (admin.isLoading) {
    return (
      <div className="flex flex-col gap-4" data-testid="state-loading">
        <Skeleton className="h-10 w-1/3" /><Skeleton className="h-28 w-full" /><Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (admin.isError || !data) {
    return (
      <Alert variant="destructive" data-testid="state-error">
        <AlertTriangle />
        <AlertTitle>No se pudo cargar Ornamentos mayoristas</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <span>{errorMessage(admin.error, "Error desconocido.")}</span>
          <Button variant="outline" size="sm" onClick={() => void admin.refetch()} data-testid="button-retry-admin"><RefreshCw /> Reintentar</Button>
        </AlertDescription>
      </Alert>
    );
  }

  const variantsByModel = new Map<string, WholesaleVariant[]>();
  for (const variant of data.variants) {
    const list = variantsByModel.get(variant.modelKey) ?? [];
    list.push(variant);
    variantsByModel.set(variant.modelKey, list);
  }

  return (
    <div className="flex flex-col gap-6" data-testid="page-admin-wholesale">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-3xl">Ornamentos mayoristas</h1>
          <p className="text-sm text-muted-foreground">Prepara modelos, fotos y precios · Pagos pausados hasta completar la LLC</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><a href="/wholesale" target="_blank" rel="noopener noreferrer" data-testid="link-public-wholesale">Ver catálogo público</a></Button>
          <Button variant="outline" onClick={() => void orderAction({ action: "reconcile" }, "No se pudo conciliar.")} disabled={manage.isPending||!data.stripeReady} data-testid="button-reconcile">
            <RefreshCw /> Conciliar pagos
          </Button>
        </div>
      </header>

      <Card data-testid="card-readiness">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg">Preparación para vender</CardTitle>
            <CardDescription>La activación de cobros reales no está disponible aquí; requiere aprobación específica del dueño.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={data.stripeReady ? "default" : "secondary"} data-testid="badge-stripe">{data.stripePaused?"Stripe pausado por el dueño":data.stripeReady ? "Stripe (prueba) listo" : "Stripe no disponible"}</Badge>
            <Badge variant={data.config.enabled ? "default" : "secondary"}>{data.config.enabled ? "Ventas de prueba activas" : "Ventas desactivadas"}</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {data.stripePaused&&<Alert data-testid="alert-stripe-paused"><AlertTitle>Puedes cargar el catálogo sin activar Stripe</AlertTitle><AlertDescription>Los modelos, fotos, fichas y precios se guardan como borradores. Los cobros siguen apagados y no se reactivarán desde este formulario.</AlertDescription></Alert>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="border p-3"><p className="text-xs text-muted-foreground">Modelos activos</p><p className="font-mono text-2xl" data-testid="text-active-models">{activeModels}/10</p></div>
            <div className="border p-3"><p className="text-xs text-muted-foreground">Variantes</p><p className="font-mono text-2xl">{data.variants.length}</p></div>
            <div className="border p-3"><p className="text-xs text-muted-foreground">En cola / fabricación</p><p className="font-mono text-2xl" data-testid="text-queue-count">{queueCount}</p></div>
            <div className="border p-3"><p className="text-xs text-muted-foreground">Listos para recoger</p><p className="font-mono text-2xl">{readyCount}</p></div>
          </div>
          {data.stripeError && (
            <Alert variant="destructive" data-testid="alert-stripe-error"><AlertTriangle /><AlertTitle>Stripe</AlertTitle><AlertDescription>{data.stripeError}</AlertDescription></Alert>
          )}
          {data.blockers.length > 0 ? (
            <Alert data-testid="alert-blockers">
              <AlertTriangle />
              <AlertTitle>Pendiente antes de abrir la compra pública</AlertTitle>
              <AlertDescription><details><summary>Ver requisitos pendientes ({data.blockers.length})</summary><ul className="list-disc pl-4">{data.blockers.map((b) => <li key={b}>{b}</li>)}</ul></details></AlertDescription>
            </Alert>
          ) : (
            <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-primary" /> Sin bloqueos para ventas de prueba.</p>
          )}
          <Alert data-testid="alert-test-emails">
            <Mail />
            <AlertTitle>Correos de prueba suprimidos</AlertTitle>
            <AlertDescription>En modo de prueba los avisos al comprador se registran en el historial del pedido, pero no se envían a clientes reales.</AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Tabs defaultValue={data.stripePaused?"catalog":"orders"}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="orders" data-testid="tab-orders">Pedidos</TabsTrigger>
          <TabsTrigger value="production" data-testid="tab-production">Producción</TabsTrigger>
          <TabsTrigger value="catalog" data-testid="tab-catalog">Catálogo y precios</TabsTrigger>
          <TabsTrigger value="merchant" data-testid="tab-merchant">Merchant Center</TabsTrigger>
          <TabsTrigger value="config" data-testid="tab-config">Configuración</TabsTrigger>
        </TabsList>

        {/* ORDERS */}
        <TabsContent value="orders" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-56" data-testid="select-order-filter"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Activos</SelectItem>
                <SelectItem value="all">Todos</SelectItem>
                {WHOLESALE_STATUSES.map((status) => <SelectItem key={status} value={status}>{statusLabel(status, "es")}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">Actualización automática cada 30 s</span>
          </div>
          {orderError && !selected && <Alert variant="destructive"><AlertTriangle /><AlertDescription>{orderError}</AlertDescription></Alert>}
          {orders.length === 0 ? (
            <Empty className="border" data-testid="empty-orders">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Package /></EmptyMedia>
                <EmptyTitle>Sin pedidos en esta vista</EmptyTitle>
                <EmptyDescription>Los pedidos aparecen cuando el comprador inicia el pago; solo pasan a la cola tras la confirmación del proveedor.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-x-auto border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead><TableHead>Cliente</TableHead><TableHead>Estado</TableHead>
                    <TableHead>Fecha prometida</TableHead><TableHead className="text-right">Total</TableHead><TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                      <TableCell className="font-mono text-xs">{order.orderNumber}<div className="text-muted-foreground">{formatDateTime(order.createdAt, "es")}</div></TableCell>
                      <TableCell>{order.name}<div className="text-xs text-muted-foreground">{order.email}</div></TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(order.status)}>{statusLabel(order.status, "es")}</Badge>
                        {order.emailErrors.length > 0 && <Badge variant="destructive" className="ml-1">Correo</Badge>}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(order.promisedDate, "es")}</TableCell>
                      <TableCell className="text-right font-mono">{formatCents(order.total, "es")}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => { setOrderError(null); setSelectedId(order.id); }} data-testid={`button-open-order-${order.id}`}>Abrir</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* PRODUCTION */}
        <TabsContent value="production" className="flex flex-col gap-4">
          <div className="wholesale-print-sheet flex flex-col gap-4 border bg-card p-4" data-testid="sheet-production">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl">Hoja de producción por lote</h2>
                <p className="text-xs text-muted-foreground">Pedidos pagados pendientes de fabricar · {new Date().toLocaleDateString("es-US")}</p>
              </div>
              <Button variant="outline" className="no-print" onClick={() => window.print()} disabled={!data.batches.length} data-testid="button-print-sheet"><Printer /> Imprimir</Button>
            </div>
            {data.batches.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="empty-batches">No hay piezas pendientes de fabricar.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow><TableHead>SKU</TableHead><TableHead>Pieza</TableHead><TableHead className="text-right">Unidades</TableHead><TableHead className="text-right">Minutos</TableHead><TableHead>Pedidos</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {data.batches.map((batch) => (
                    <TableRow key={batch.sku} data-testid={`row-batch-${batch.sku}`}>
                      <TableCell className="font-mono text-xs">{batch.sku}</TableCell>
                      <TableCell>{batch.name}</TableCell>
                      <TableCell className="text-right font-mono">{batch.units}</TableCell>
                      <TableCell className="text-right font-mono">{batch.minutes}</TableCell>
                      <TableCell className="font-mono text-xs">{batch.orders.join(", ")}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={2} className="font-semibold">Total</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{data.batches.reduce((s, b) => s + b.units, 0)}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{data.batches.reduce((s, b) => s + b.minutes, 0)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        {/* CATALOG */}
        <TabsContent value="catalog" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Máximo diez modelos activos. Nada se publica sin precio, minutos reales y la aprobación del catálogo.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" data-testid="button-wholesale-preview">
                <Link href="/admin/wholesale-preview"><Eye /> Vista previa del catálogo</Link>
              </Button>
              <Button asChild data-testid="button-new-variant">
                <Link href="/admin/technical-sheets?new=1"><Plus /> Nuevo ornamento con ficha e IA</Link>
              </Button>
            </div>
          </div>
          {data.variants.length === 0 ? (
            <Empty className="border" data-testid="empty-catalog">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Package /></EmptyMedia>
                <EmptyTitle>Catálogo vacío</EmptyTitle>
                <EmptyDescription>Crea el primer modelo con datos reales del taller: SKU, medidas, peso, minutos por pieza y precios aprobados.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            Array.from(variantsByModel, ([modelKey, list]) => (
              <Card key={modelKey} data-testid={`card-admin-model-${modelKey}`}>
                <CardHeader><CardTitle className="font-mono text-base">{modelKey}</CardTitle></CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>SKU</TableHead><TableHead>Nombre</TableHead><TableHead>Min/pza</TableHead><TableHead>Precios</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow>
                    </TableHeader>
                    <TableBody>
                      {list.map((variant) => (
                        <TableRow key={variant.id} data-testid={`row-variant-${variant.id}`}>
                          <TableCell className="font-mono text-xs">{variant.sku}</TableCell>
                          <TableCell>{variant.nameEs || variant.name}<div className="text-xs text-muted-foreground">{variant.dimensions} · {variant.material}</div></TableCell>
                          <TableCell className="font-mono">{variant.minutesPerUnit}</TableCell>
                          <TableCell className="text-xs">
                            {variant.prices.length === 0 ? <span className="text-destructive">Sin precio</span> : variant.prices.map((p) => (
                              <div key={p.id} className="font-mono">{p.packUnits === 1 ? `${p.minimumUnits}+ uds` : `Pack ${p.packUnits}`} · {formatCents(p.amount, "es")}</div>
                            ))}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Switch checked={variant.active} onCheckedChange={() => void toggleVariant(variant)} disabled={manage.isPending||variant.storage==="draft"||!data.stripeReady} aria-label="Activar o pausar" data-testid={`switch-active-${variant.id}`} />
                              <span className="text-xs">{variant.storage==="draft"?"Borrador guardado":variant.active ? "Activa" : "Pausada"}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            {variant.technicalSheetId != null ? (
                              <Button size="sm" variant="outline" asChild data-testid={`button-edit-variant-${variant.id}`}>
                                <Link href={`/admin/technical-sheets?edit=${variant.technicalSheetId}`}><Pencil /> Editar ficha</Link>
                              </Button>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => { setEditingVariant(variant); setVariantError(null); setVariantOpen(true); }} data-testid={`button-edit-variant-${variant.id}`}><Pencil /> Editar</Button>
                            )}
                            {variant.storage==="draft"&&<Button size="sm" variant="ghost" onClick={()=>void discardVariant(variant)} disabled={manage.isPending} data-testid={`button-delete-variant-${variant.id}`}>Eliminar borrador</Button>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* CONFIG */}
        <TabsContent value="merchant"><MerchantPreparation variants={data.variants} onEdit={v=>{setEditingVariant(v);setVariantError(null);setVariantOpen(true);}} /></TabsContent>
        <TabsContent value="config">
          {configDraft && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Capacidad, recogida, impuestos y políticas</CardTitle>
                <CardDescription>Versión de configuración {baseVersion}. Los cambios no afectan la fecha prometida de pedidos ya pagados.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                {conflict && (
                  <Alert variant="destructive" data-testid="alert-config-conflict">
                    <AlertTriangle />
                    <AlertTitle>Otra persona guardó la configuración</AlertTitle>
                    <AlertDescription className="flex flex-col items-start gap-2">
                      <span>Tus cambios siguen en el formulario. Puedes cargar la versión del servidor (descarta tus cambios) o volver a guardar los tuyos sobre la versión actual.</span>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => { setConfigDraft(toConfigDraft(data.config)); setBaseVersion(data.configVersion); setConflict(false); }} data-testid="button-load-server-config">Cargar versión del servidor</Button>
                        <Button size="sm" onClick={() => { setBaseVersion(data.configVersion); setConflict(false); }} data-testid="button-keep-config">Mantener mis cambios</Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex items-start gap-3 border p-3">
                  <Switch id="cfg-enabled" checked={configDraft.enabled} disabled={!!data.stripePaused} onCheckedChange={(v) => setConfigDraft({ ...configDraft, enabled: v })} data-testid="switch-config-enabled" />
                  <div>
                    <Label htmlFor="cfg-enabled">Habilitar ventas de prueba</Label>
                    <p className="text-xs text-muted-foreground">Solo modo de prueba de Stripe. No activa cobros reales.</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-daily">Minutos de taller por día</Label>
                    <Input id="cfg-daily" type="number" min={0} value={configDraft.dailyMinutes} onChange={(e) => setConfigDraft({ ...configDraft, dailyMinutes: e.target.value })} data-testid="input-config-daily" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-finish">Días de acabado</Label>
                    <Input id="cfg-finish" type="number" min={0} value={configDraft.finishDays} onChange={(e) => setConfigDraft({ ...configDraft, finishDays: e.target.value })} data-testid="input-config-finish" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-safety">Días de margen</Label>
                    <Input id="cfg-safety" type="number" min={0} value={configDraft.safetyDays} onChange={(e) => setConfigDraft({ ...configDraft, safetyDays: e.target.value })} data-testid="input-config-safety" />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Label>Días laborables</Label>
                  <div className="flex flex-wrap gap-4">
                    {DAYS.map((day, index) => (
                      <label key={day} className="flex items-center gap-2 text-sm" htmlFor={`cfg-day-${index}`}>
                        <Checkbox id={`cfg-day-${index}`} checked={configDraft.workdays.includes(index)}
                          onCheckedChange={(v) => setConfigDraft({ ...configDraft, workdays: v === true ? [...configDraft.workdays, index] : configDraft.workdays.filter((d) => d !== index) })}
                          data-testid={`checkbox-workday-${index}`} />
                        {day}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-holidays">Días no laborables (AAAA-MM-DD, uno por línea)</Label>
                    <Textarea id="cfg-holidays" rows={4} className="font-mono text-xs" value={configDraft.holidays} onChange={(e) => setConfigDraft({ ...configDraft, holidays: e.target.value })} data-testid="input-config-holidays" />
                  </div>
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1">
                      <Label htmlFor="cfg-address">Dirección de recogida</Label>
                      <Input id="cfg-address" value={configDraft.pickupAddress} onChange={(e) => setConfigDraft({ ...configDraft, pickupAddress: e.target.value })} data-testid="input-config-address" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor="cfg-hours">Horario de recogida</Label>
                      <Input id="cfg-hours" value={configDraft.pickupHours} onChange={(e) => setConfigDraft({ ...configDraft, pickupHours: e.target.value })} data-testid="input-config-hours" />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-tax">Impuesto en puntos básicos (100 = 1%)</Label>
                    <Input id="cfg-tax" type="number" min={0} placeholder="Sin definir" value={configDraft.taxBasisPoints} onChange={(e) => setConfigDraft({ ...configDraft, taxBasisPoints: e.target.value })} data-testid="input-config-tax" />
                    <span className="text-xs text-muted-foreground">{configDraft.taxBasisPoints.trim() === "" ? "Sin tasa definida" : `${(Number(configDraft.taxBasisPoints) / 100).toFixed(2)} %`}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {([
                      ["taxApproved", "Tratamiento fiscal aprobado por el dueño"],
                      ["policiesApproved", "Políticas aprobadas por el dueño"],
                      ["catalogApproved", "Catálogo aprobado para publicar"],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-sm" htmlFor={`cfg-${key}`}>
                        <Checkbox id={`cfg-${key}`} checked={configDraft[key]} onCheckedChange={(v) => setConfigDraft({ ...configDraft, [key]: v === true })} data-testid={`checkbox-${key}`} />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-policy-en">Política del pedido (EN)</Label>
                    <Textarea id="cfg-policy-en" rows={6} value={configDraft.policyEn} onChange={(e) => setConfigDraft({ ...configDraft, policyEn: e.target.value })} data-testid="input-config-policy-en" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="cfg-policy-es">Política del pedido (ES)</Label>
                    <Textarea id="cfg-policy-es" rows={6} value={configDraft.policyEs} onChange={(e) => setConfigDraft({ ...configDraft, policyEs: e.target.value })} data-testid="input-config-policy-es" />
                  </div>
                </div>

                {configErrors.length > 0 && (
                  <Alert variant="destructive" data-testid="alert-config-errors"><AlertTriangle /><AlertDescription><ul className="list-disc pl-4">{configErrors.map((e) => <li key={e}>{e}</li>)}</ul></AlertDescription></Alert>
                )}
                <div className="flex justify-end">
                  <Button onClick={() => void saveConfig()} disabled={manage.isPending || conflict} data-testid="button-save-config">{manage.isPending ? "Guardando…" : "Guardar configuración"}</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <VariantDialog
        open={variantOpen}
        variant={editingVariant}
        variants={data.variants}
        sheets={data.sheets}
        saving={manage.isPending}
        serverError={variantError}
        onOpenChange={setVariantOpen}
        onSave={(variant) => void saveVariant(variant)}
      />

      {/* ORDER DETAIL */}
      <Dialog open={!!selected && !collectOpen} onOpenChange={(open) => { if (!open) setSelectedId(null); }}>
        {selected && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2 font-mono">{selected.orderNumber} <Badge variant={statusVariant(selected.status)}>{statusLabel(selected.status, "es")}</Badge></DialogTitle>
              <DialogDescription>{selected.name} · {selected.email} · {selected.phone}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-3">
                <div><p className="text-xs text-muted-foreground">Fecha prometida</p><p className="font-semibold">{formatDate(selected.promisedDate, "es")}</p></div>
                <div><p className="text-xs text-muted-foreground">Total</p><p className="font-mono">{formatCents(selected.total, "es")}</p></div>
                <div>
                  <p className="text-xs text-muted-foreground">Orden unificada</p>
                  <Link href={`/admin/orders#order-row-${selected.unifiedOrderId}`} className="text-primary hover:underline" data-testid="link-unified-order">Ver en Órdenes #{selected.unifiedOrderId}</Link>
                  {selected.invoiceUrl && <a href={selected.invoiceUrl} target="_blank" rel="noopener noreferrer" className="block text-primary hover:underline" data-testid="link-invoice">Factura</a>}
                </div>
              </div>
              <Separator />
              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold">Líneas (inmutables)</p>
                {selected.lines.map((line, i) => (
                  <div key={`${line.priceId}-${i}`} className="flex justify-between gap-2">
                    <span>{line.quantity} × {line.name} <span className="font-mono text-xs text-muted-foreground">{line.sku}</span> · {line.units} uds · {line.minutes} min</span>
                    <span className="font-mono">{formatCents(line.amount, "es")}</span>
                  </div>
                ))}
              </div>
              {selected.recipientName && (
                <p>Recogido por <span className="font-semibold">{selected.recipientName}</span>
                  {selected.signaturePath && <> · <a href={selected.signaturePath} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" data-testid="link-signature">Ver firma (privada)</a></>}
                </p>
              )}
              {selected.emailErrors.length > 0 && (
                <Alert variant="destructive" data-testid="alert-email-errors">
                  <Mail />
                  <AlertTitle>Avisos por correo con error</AlertTitle>
                  <AlertDescription className="flex flex-col items-start gap-2">
                    <ul className="list-disc pl-4">{selected.emailErrors.map((e) => <li key={e}>{e}</li>)}</ul>
                    <Button size="sm" variant="outline" onClick={() => void orderAction({ action: "retry_email", orderId: selected.id }, "No se pudo reintentar.")} disabled={manage.isPending} data-testid="button-retry-email">Reintentar correo</Button>
                  </AlertDescription>
                </Alert>
              )}
              <Separator />
              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold">Historial</p>
                {selected.history.map((event, i) => (
                  <div key={`${event.at}-${i}`} className="flex justify-between gap-2 text-xs">
                    <span>{statusLabel(event.status, "es")} · {event.actor}</span>
                    <span className="font-mono text-muted-foreground">{formatDateTime(event.at, "es")}</span>
                  </div>
                ))}
              </div>
              {orderError && <Alert variant="destructive"><AlertTriangle /><AlertDescription>{orderError}</AlertDescription></Alert>}
            </div>
            <DialogFooter className="flex-wrap gap-2">
              {selected.status === "queued" && (
                <Button variant="outline" onClick={() => setConfirm({ kind: "refund", order: selected })} disabled={manage.isPending} data-testid="button-refund">Reembolsar (prueba)</Button>
              )}
              {(NEXT[selected.status] ?? []).map((next) => (
                <Button key={next} variant={next === "cancelled" ? "destructive" : "default"} onClick={() => transition(selected, next)} disabled={manage.isPending} data-testid={`button-transition-${next}`}>
                  {NEXT_LABEL[next]}
                </Button>
              ))}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* COLLECTION */}
      <Dialog open={collectOpen} onOpenChange={setCollectOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Registrar recogida {selected?.orderNumber}</DialogTitle>
            <DialogDescription>La persona que recoge firma a mano en el recuadro. Un nombre escrito no sustituye la firma.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="recipient-name">Nombre de quien recoge</Label>
              <Input id="recipient-name" maxLength={150} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} data-testid="input-recipient-name" />
            </div>
            <SignaturePad points={signature} onChange={setSignature} />
            {orderError && <Alert variant="destructive"><AlertTriangle /><AlertDescription>{orderError}</AlertDescription></Alert>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCollectOpen(false)}>Cancelar</Button>
            <Button onClick={() => void submitCollection()} disabled={manage.isPending || recipientName.trim().length < 2 || signature.length < 2} data-testid="button-confirm-collection">
              Confirmar recogida
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === "refund" ? "¿Reembolsar este pedido de prueba?" : "¿Cancelar este pedido?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "refund"
                ? "Solo disponible antes de fabricar y en modo de prueba. Se solicita el reembolso al proveedor y el pedido queda en reembolso pendiente hasta su confirmación. No se puede deshacer."
                : "El pedido se cancela y se conserva su historial. Si estaba pagado, gestiona el reembolso por separado."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-action"
              onClick={() => {
                if (!confirm) return;
                const { order, kind } = confirm;
                void orderAction(
                  kind === "refund"
                    ? { action: "refund", orderId: order.id, version: order.version }
                    : { action: "transition", orderId: order.id, version: order.version, nextStatus: "cancelled" },
                  kind === "refund" ? "No se pudo reembolsar." : "No se pudo cancelar.",
                );
                setConfirm(null);
              }}
            >
              {confirm?.kind === "refund" ? "Reembolsar" : "Cancelar pedido"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
