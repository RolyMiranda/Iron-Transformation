import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useListCustomers } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Mail, Phone, Pencil, Trash2, Filter, History, ExternalLink } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import CustomerForm, { type CustomerData } from "@/components/admin/CustomerForm";
import CustomerTimelinePanel from "@/components/admin/CustomerTimelinePanel";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const CALLBACK_REQUEST_SOURCE = "quote-callback-request";
const CUSTOMER_STAGE_LABELS: Record<string, string> = {
  new: "Nuevo",
  contacted: "Contactado",
  qualified: "Calificado",
  quoted: "Cotizado",
  won: "Ganado",
  lost: "Perdido",
  client: "Cliente",
};

function hasQuoteCallbackRequest(source?: string | null) {
  return source?.split(",").some((item) => item.trim() === CALLBACK_REQUEST_SOURCE) ?? false;
}

function otherCustomerSources(source?: string | null) {
  return source
    ?.split(",")
    .map((item) => item.trim())
    .filter((item) => item && item !== CALLBACK_REQUEST_SOURCE)
    .join(", ") ?? "";
}

export default function AdminCustomers() {
  const [, setLocation] = useLocation();
  const { data: customers, isLoading, refetch } = useListCustomers();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerData | null>(null);
  const [timelineCustomer, setTimelineCustomer] = useState<CustomerData | null>(null);
  const [stageFilter, setStageFilter] = useState("all");

  useEffect(() => {
    const requestedId = Number(new URLSearchParams(window.location.search).get("customerId"));
    if (!Number.isSafeInteger(requestedId) || requestedId < 1 || !customers) return;
    const selected = customers.find((customer) => customer.id === requestedId);
    if (selected) setTimelineCustomer(selected);
  }, [customers]);

  const visibleCustomers = (customers ?? []).filter((customer) =>
    stageFilter === "all"
      ? true
      : stageFilter === "client"
        ? !customer.isLead
        : customer.isLead && customer.leadStatus === stageFilter,
  );

  const updateStage = async (id: number, leadStatus: string) => {
    const res = await fetch(`${BASE}/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ leadStatus, isLead: true }),
    });
    if (res.ok) {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
    } else {
      toast({ title: "Error", description: "No se pudo actualizar la etapa del lead.", variant: "destructive" });
    }
  };

  const closeForm = () => { setFormOpen(false); setEditing(null); refetch(); };
  const closeTimeline = () => {
    setTimelineCustomer(null);
    if (new URLSearchParams(window.location.search).has("customerId")) {
      setLocation("/admin/customers");
    }
  };

  const handleEdit = (c: CustomerData) => { setEditing(c); setFormOpen(true); };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Eliminar al cliente "${name}"? Esta acción no se puede deshacer.`)) return;
    try {
      const res = await fetch(`${BASE}/api/customers/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
      toast({ title: "Cliente eliminado", description: `${name} fue eliminado.` });
        refetch();
      } else {
      toast({ title: "Error", description: "No se pudo eliminar el cliente.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Error de red.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Clientes y leads</h1>
          <p className="text-muted-foreground">Gestiona las relaciones con los clientes.</p>
        </div>
        <Button
          onClick={() => { setEditing(null); setFormOpen(true); }}
          className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"
        >
           <Plus className="w-4 h-4" /> Agregar cliente
        </Button>
      </div>

      <div className="bg-card border border-border">
        <div className="p-4 border-b border-border flex flex-wrap items-center gap-3">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Filtrar etapa</span>
          <select
            value={stageFilter}
            onChange={(event) => setStageFilter(event.target.value)}
            className="h-9 px-3 bg-background border border-border rounded-none text-xs uppercase tracking-widest"
          >
            <option value="all">Todos</option>
            <option value="new">Nuevo</option>
            <option value="contacted">Contactado</option>
            <option value="qualified">Calificado</option>
            <option value="quoted">Cotizado</option>
            <option value="won">Ganado</option>
            <option value="lost">Perdido</option>
            <option value="client">Clientes</option>
          </select>
           <span className="text-xs text-muted-foreground ml-auto">{visibleCustomers.length} registros</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Nombre del cliente</th>
                <th className="px-6 py-4 font-bold">Información de contacto</th>
                <th className="px-6 py-4 font-bold">Etapa del lead</th>
                <th className="px-6 py-4 font-bold">Origen</th>
                <th className="px-6 py-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Cargando clientes...</td></tr>
              ) : visibleCustomers.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Todavía no hay clientes. Agrega tu primer cliente arriba.</td></tr>
              ) : (
                visibleCustomers.map(customer => (
                  <tr key={customer.id} className="hover:bg-secondary/50 transition-colors" data-testid={`row-customer-${customer.id}`}>
                    <td className="px-6 py-4">
                      <div className="font-bold">{customer.name}</div>
                        {customer.address ? (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(customer.address)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex max-w-[220px] items-center gap-1 truncate text-xs text-muted-foreground hover:text-primary"
                            aria-label={`Abrir dirección de ${customer.name} en Google Maps`}
                            data-testid={`link-customer-map-${customer.id}`}
                          >
                            <span className="truncate">{customer.address}</span><ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : <div className="mt-1 text-xs text-muted-foreground">Sin dirección</div>}
                    </td>
                    <td className="px-6 py-4 space-y-1">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-3 h-3" /> {customer.email || "Sin correo electrónico"}
                      </div>
                      {customer.phone && (
                        <a href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 text-muted-foreground hover:text-primary">
                          <Phone className="w-3 h-3" /> {customer.phone}
                        </a>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={customer.isLead ? (customer.leadStatus ?? "new") : "client"}
                        onChange={(event) => {
                          if (event.target.value !== "client") void updateStage(customer.id, event.target.value);
                        }}
                        className={`px-2 py-1 text-[10px] uppercase tracking-widest font-bold border-0 outline-none ${
                          customer.isLead ? 'bg-yellow-500/10 text-yellow-500' : 'bg-primary/10 text-primary'
                        }`}
                      >
                        {["new", "contacted", "qualified", "quoted", "won", "lost"].map((stage) => (
                          <option key={stage} value={stage}>{CUSTOMER_STAGE_LABELS[stage]}</option>
                        ))}
                        <option value="client">Cliente</option>
                      </select>
                      {customer.notes && (
                        <details className="mt-2 max-w-[240px] text-xs">
                          <summary className="cursor-pointer font-medium text-primary">
                            {hasQuoteCallbackRequest(customer.source) ? "Ver borrador compartido" : "Ver notas"}
                          </summary>
                          <div className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words border border-border bg-background p-3 text-muted-foreground">
                            {customer.notes}
                          </div>
                        </details>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        {hasQuoteCallbackRequest(customer.source) && (
                          <Badge variant="outline" className="rounded-none uppercase tracking-widest">
                            Solicitud de llamada
                          </Badge>
                        )}
                        <div className="uppercase tracking-widest text-[10px] text-muted-foreground">
                          {otherCustomerSources(customer.source) || (hasQuoteCallbackRequest(customer.source) ? "" : customer.source) || "—"}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setTimelineCustomer(customer)}
                          className="p-2 text-muted-foreground transition-colors hover:text-primary"
                          title="Historial de actividad"
                          aria-label={`Ver historial de ${customer.name}`}
                          data-testid={`button-customer-timeline-${customer.id}`}
                        >
                          <History className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(customer)}
                          className="p-2 text-muted-foreground hover:text-primary transition-colors"
                          title="Editar"
                          aria-label={`Editar ${customer.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(customer.id, customer.name)}
                          className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                          title="Eliminar"
                          aria-label={`Eliminar ${customer.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CustomerForm
        open={formOpen}
        onClose={closeForm}
        initialData={editing}
        onSuccess={() => { queryClient.invalidateQueries({ queryKey: ["/api/customers"] }); }}
      />
      <CustomerTimelinePanel
        open={timelineCustomer !== null}
        customerId={timelineCustomer?.id ?? null}
        customerName={timelineCustomer?.name ?? ""}
        onOpenChange={(open) => {
          if (!open) closeTimeline();
        }}
      />
    </div>
  );
}
