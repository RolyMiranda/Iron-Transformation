import { Fragment, useEffect, useState } from "react";
import { Link } from "wouter";
import { useListOrders, useListProjectDossiers, useUpdateOrderStatus, useUpdateOrderShipping, type OrderShippingUpdate } from "@workspace/api-client-react";
import { PackageCheck, Save, Truck, ExternalLink } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type OrderShippingInput = OrderShippingUpdate;

const EMPTY_SHIPPING: OrderShippingInput = {
  shippingStatus: "pending",
  shippingCarrier: "",
  shippingTrackingNumber: "",
  shippingTrackingUrl: "",
  shippingPackageType: "",
  shippingWeightOz: null,
  shippingLengthIn: null,
  shippingWidthIn: null,
  shippingHeightIn: null,
  shippingNotes: "",
};

function formatPickupDate(value: unknown) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function isPickupExpired(order: any) {
  if (order.status === "pickup-expired") return true;
  if (typeof order.pickupExpiresAt !== "string") return false;
  const expiresAt = new Date(order.pickupExpiresAt);
  return !Number.isNaN(expiresAt.getTime()) && expiresAt <= new Date();
}

export default function AdminOrders() {
  const { data: orders, isLoading } = useListOrders();
  const { data: projectDossiers } = useListProjectDossiers();
  const updateOrder = useUpdateOrderStatus();
  const updateShipping = useUpdateOrderShipping();
  const queryClient = useQueryClient();
  const [shippingOrderId, setShippingOrderId] = useState<number | null>(null);
  const [shipping, setShipping] = useState<OrderShippingInput>(EMPTY_SHIPPING);
  const [labelBuying, setLabelBuying] = useState<number | null>(null);
  const [pickupPaymentId, setPickupPaymentId] = useState<number | null>(null);

  useEffect(() => {
    const requestedId = Number(new URLSearchParams(window.location.search).get("orderId"));
    if (!Number.isSafeInteger(requestedId) || requestedId < 1 || !orders?.some((order) => order.id === requestedId)) return;
    window.requestAnimationFrame(() => {
      document.getElementById(`order-row-${requestedId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [orders]);

  useEffect(() => {
    const order = orders?.find((candidate) => candidate.id === shippingOrderId);
    if (!order) return;
    setShipping({
      shippingStatus: (order.shippingStatus as OrderShippingInput["shippingStatus"]) || "pending",
      shippingCarrier: order.shippingCarrier ?? "",
      shippingTrackingNumber: order.shippingTrackingNumber ?? "",
      shippingTrackingUrl: order.shippingTrackingUrl ?? "",
      shippingPackageType: order.shippingPackageType ?? "",
      shippingWeightOz: order.shippingWeightOz ?? null,
      shippingLengthIn: order.shippingLengthIn ?? null,
      shippingWidthIn: order.shippingWidthIn ?? null,
      shippingHeightIn: order.shippingHeightIn ?? null,
      shippingNotes: order.shippingNotes ?? "",
    });
  }, [orders, shippingOrderId]);

  const handleStatusChange = (order: any, newStatus: string) => {
    updateOrder.mutate(
      { id: order.id, data: { status: newStatus } },
      {
        onSuccess: (updated) => {
          queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
        },
      },
    );
  };

  const openShipping = (order: any) => {
    setShippingOrderId((current) => current === order.id ? null : order.id);
  };

  const saveShipping = () => {
    if (!shippingOrderId) return;
    updateShipping.mutate(
      { id: shippingOrderId, data: shipping },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
          setShippingOrderId(null);
        },
      },
    );
  };

  const buyLabel = async (order: any) => {
    const rateId = order.shippingRateId;
    if (!rateId) return;
    setLabelBuying(order.id);
    try {
      const response = await fetch(`${BASE}/api/orders/${order.id}/shipping-label`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rateId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "No se pudo comprar la etiqueta");
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "No se pudo comprar la etiqueta");
    } finally {
      setLabelBuying(null);
    }
  };

  const markPickupPaid = async (order: any) => {
    setPickupPaymentId(order.id);
    try {
      const response = await fetch(`${BASE}/api/orders/${order.id}/pickup-payment`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "paid" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "No se pudo marcar la orden como cobrada");
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "No se pudo marcar la orden como cobrada");
    } finally {
      setPickupPaymentId(null);
    }
  };

  const setShippingField = <K extends keyof OrderShippingInput>(key: K, value: OrderShippingInput[K]) => {
    setShipping((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Órdenes activas</h1>
          <p className="text-muted-foreground">Una sola bandeja para órdenes de tienda y proyectos nacidos de una cotización.</p>
        </div>
      </div>

      <div className="bg-card border border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Orden / Cliente</th>
                <th className="px-6 py-4 font-bold">Flujo de estado</th>
                <th className="px-6 py-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">Cargando órdenes...</td></tr>
              ) : orders?.length === 0 ? (
                <tr><td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">No se encontraron órdenes.</td></tr>
              ) : (
                orders?.map((order) => {
                  const linkedDossier = order.orderType === "shop"
                    ? undefined
                    : projectDossiers?.items.find((dossier) => dossier.orderId === order.id);
                  return (
                  <Fragment key={order.id}>
                    <tr id={`order-row-${order.id}`} data-testid={`row-order-${order.id}`} className="hover:bg-secondary/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold">{order.orderNumber ?? `ORD-${String(order.id).padStart(4, "0")}`}</div>
                        <div className="text-primary font-bold text-xs uppercase tracking-widest mt-1">{order.customerName}</div>
                        <div className="text-muted-foreground mt-1">{order.city || order.address || "Sin dirección"}</div>
                        <div className={`text-[10px] uppercase tracking-widest font-bold mt-2 ${order.orderType === "shop" ? "text-blue-400" : "text-primary"}`}>
                          {order.orderType === "shop" ? "Origen · Tienda" : "Origen · Cotización"}
                        </div>
                        {linkedDossier && (
                          <Link
                            href={`/admin/projects?projectId=${linkedDossier.id}`}
                            className="mt-2 inline-flex text-xs font-semibold text-primary hover:underline"
                            data-testid={`link-order-dossier-${order.id}`}
                          >
                            Expediente {linkedDossier.projectNumber} · {linkedDossier.status}
                          </Link>
                        )}
                        {order.quoteId && (
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mt-1">Solicitud #{order.quoteId} vinculada</div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {order.orderType === "shop" ? (
                          <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 bg-primary/10 text-primary border border-primary/20">
                            <Truck className="w-3.5 h-3.5" /> {order.fulfillmentMethod === "pickup"
                              ? (isPickupExpired(order) ? "Recogida vencida" : "Recogida en taller · Pago al recoger")
                              : (order.shippingStatus || "pendiente")}
                          </span>
                        ) : (
                          <select
                            value={order.status}
                            onChange={(e) => handleStatusChange(order, e.target.value)}
                            className={`text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 outline-none border-0 ${
                              order.status === "installed" ? "bg-secondary text-muted-foreground" : "bg-primary/10 text-primary border border-primary/20"
                            }`}
                          >
                            <option value="quoted">Cotizada</option>
                            <option value="deposit-paid">Depósito pagado</option>
                            <option value="measurement-scheduled">Medición programada</option>
                            <option value="in-fabrication">En fabricación</option>
                            <option value="ready-for-install">Lista para instalación</option>
                            <option value="installed">Instalada</option>
                          </select>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {order.orderType === "shop" ? (
                          order.fulfillmentMethod === "pickup" ? (
                            <div className="inline-flex flex-col items-end gap-2">
                              {formatPickupDate((order as any).pickupExpiresAt) && (
                                <span className={`text-[10px] uppercase tracking-widest font-bold ${isPickupExpired(order) ? "text-destructive" : "text-muted-foreground"}`}>
                                  {isPickupExpired(order) ? "Vencida el" : "Recoger antes del"} {formatPickupDate((order as any).pickupExpiresAt)}
                                </span>
                              )}
                              {isPickupExpired(order) ? (
                                <span className="text-[10px] text-destructive uppercase tracking-widest font-bold">Reserva inválida · No cobrar</span>
                              ) : order.paymentStatus === "paid" ? (
                                <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Cobrado · Recogido</span>
                              ) : (
                                <button
                                  onClick={() => markPickupPaid(order)}
                                  disabled={pickupPaymentId === order.id || isPickupExpired(order)}
                                  className="text-[10px] text-primary uppercase tracking-widest font-bold border border-primary/40 px-2 py-1 disabled:opacity-50"
                                >
                                  {pickupPaymentId === order.id ? "Guardando..." : "Marcar cobrado"}
                                </button>
                              )}
                            </div>
                          ) : (
                            <button onClick={() => openShipping(order)} className="p-2 text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                               <Truck className="w-4 h-4" /> {shippingOrderId === order.id ? "Cerrar" : "Envío"}
                            </button>
                          )
                        ) : (
                            <span className="text-xs text-muted-foreground uppercase tracking-widest">Proyecto</span>
                        )}
                      </td>
                    </tr>
                    {shippingOrderId === order.id && order.orderType === "shop" && (
                      <tr key={`${order.id}-shipping`} className="bg-background/70">
                        <td colSpan={3} className="px-6 py-6">
                          <div className="border border-primary/30 bg-primary/5 p-5 space-y-5">
                            <div className="flex items-center gap-3">
                              <PackageCheck className="w-5 h-5 text-primary" />
                              <div>
                                <h3 className="font-bold uppercase tracking-widest text-sm">Preparación de pedidos de tienda</h3>
                                <p className="text-xs text-muted-foreground">USPS, UPS, FedEx, DHL eCommerce y otros transportistas que sirven a Florida.</p>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                                Estado del envío
                                <select value={shipping.shippingStatus} onChange={(e) => setShippingField("shippingStatus", e.target.value as OrderShippingInput["shippingStatus"])} className="w-full h-10 px-3 bg-background border border-border font-normal tracking-normal">
                                   <option value="pending">Pendiente</option>
                                   <option value="processing">Procesando</option>
                                   <option value="packed">Empacado</option>
                                   <option value="shipped">Enviado</option>
                                   <option value="delivered">Entregado</option>
                                   <option value="exception">Incidencia</option>
                                </select>
                              </label>
                              <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                                Transportista
                                <select value={shipping.shippingCarrier ?? ""} onChange={(e) => setShippingField("shippingCarrier", e.target.value)} className="w-full h-10 px-3 bg-background border border-border font-normal tracking-normal">
                                   <option value="">Selecciona transportista</option>
                                  <option>USPS</option>
                                  <option>UPS</option>
                                  <option>FedEx</option>
                                  <option>DHL eCommerce</option>
                                  <option>OnTrac</option>
                                  <option>Other</option>
                                </select>
                              </label>
                              <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                                Número de seguimiento
                                <input value={shipping.shippingTrackingNumber ?? ""} onChange={(e) => setShippingField("shippingTrackingNumber", e.target.value)} className="w-full h-10 px-3 bg-background border border-border font-normal tracking-normal" placeholder="9400..." />
                              </label>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                              {([
                                 ["shippingPackageType", "Tipo de paquete"],
                                 ["shippingWeightOz", "Peso (oz)"],
                                 ["shippingLengthIn", "Largo (in)"],
                                 ["shippingWidthIn", "Ancho (in)"],
                                 ["shippingHeightIn", "Alto (in)"],
                              ] as const).map(([key, label]) => (
                                <label key={key} className="space-y-2 text-xs uppercase tracking-widest font-bold">
                                  {label}
                                  <input
                                    type={key === "shippingPackageType" ? "text" : "number"}
                                    min={key === "shippingPackageType" ? undefined : 0}
                                    value={shipping[key] ?? ""}
                                    onChange={(e) => setShippingField(key, key === "shippingPackageType" ? e.target.value : (e.target.value ? parseFloat(e.target.value) : null) as never)}
                                    className="w-full h-10 px-3 bg-background border border-border font-normal tracking-normal"
                                  />
                                </label>
                              ))}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-end">
                              <label className="space-y-2 text-xs uppercase tracking-widest font-bold">
                                 URL de seguimiento (opcional)
                                <input type="url" value={shipping.shippingTrackingUrl ?? ""} onChange={(e) => setShippingField("shippingTrackingUrl", e.target.value)} className="w-full h-10 px-3 bg-background border border-border font-normal tracking-normal" placeholder="https://..." />
                              </label>
                              <button onClick={saveShipping} disabled={updateShipping.isPending} className="h-10 px-5 bg-primary text-primary-foreground uppercase tracking-widest text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50">
                                 <Save className="w-4 h-4" /> {updateShipping.isPending ? "Guardando..." : "Guardar envío"}
                              </button>
                            </div>
                            {order.shippingRateId && !order.shippingLabelUrl && (
                              <button
                                onClick={() => buyLabel(order)}
                                disabled={labelBuying === order.id}
                                className="h-10 px-5 border border-primary text-primary uppercase tracking-widest text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
                              >
                                 <PackageCheck className="w-4 h-4" /> {labelBuying === order.id ? "Comprando etiqueta..." : "Comprar etiqueta de envío"}
                              </button>
                            )}
                            {order.shippingLabelUrl && (
                              <a href={order.shippingLabelUrl} target="_blank" rel="noreferrer" className="text-primary text-xs uppercase tracking-widest font-bold inline-flex items-center gap-2">
                                 <ExternalLink className="w-4 h-4" /> Abrir etiqueta de envío
                              </a>
                            )}
                            <label className="block space-y-2 text-xs uppercase tracking-widest font-bold">
                               Notas de envío
                               <textarea value={shipping.shippingNotes ?? ""} onChange={(e) => setShippingField("shippingNotes", e.target.value)} className="w-full min-h-20 px-3 py-2 bg-background border border-border font-normal tracking-normal" placeholder="Notas internas de empaque o del transportista..." />
                            </label>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}