import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toDrawerLocation } from "@/lib/adminOperations";
import {
  getSearchAdminRecordsQueryKey,
  useSearchAdminRecords,
  type SearchAdminRecords200ResultsItem,
} from "@workspace/api-client-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@workspace/iron-transformation-design-system/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
import {
  ADMIN_ROUTE_CONFIG,
  MOBILE_PRIMARY_ROUTES,
} from "@/components/layout/adminNavigationConfig";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFullAdmin: boolean;
};

const recordLabels: Record<SearchAdminRecords200ResultsItem["kind"], string> = {
  customer: "Cliente",
  quote: "Cotización",
  order: "Orden",
  dossier: "Expediente",
  call: "Llamada",
};

export default function AdminGlobalSearch({ open, onOpenChange, isFullAdmin }: Props) {
  const [location, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const settledQuery = debouncedQuery.trim().toLocaleLowerCase();
  const canSearchRecords =
    open && normalizedQuery.length >= 2 && normalizedQuery === settledQuery;
  const search = useSearchAdminRecords(
    { q: debouncedQuery.trim() || "  " },
    {
      query: {
        enabled: canSearchRecords,
        staleTime: 15_000,
        queryKey: getSearchAdminRecordsQueryKey({ q: debouncedQuery.trim() || "  " }),
      },
    },
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setQuery("");
    setDebouncedQuery("");
  }, [open]);

  const routes = useMemo(() => {
    const allowed = ADMIN_ROUTE_CONFIG.filter((route) => isFullAdmin || !route.masterOnly);
    if (!normalizedQuery) {
      return MOBILE_PRIMARY_ROUTES
        .filter((route) => isFullAdmin || !route.masterOnly)
        .slice(0, 5);
    }
    return allowed.filter((route) =>
      `${route.label} ${route.group} ${route.description} ${route.href}`
        .toLocaleLowerCase()
        .includes(normalizedQuery),
    ).slice(0, 7);
  }, [isFullAdmin, normalizedQuery]);

  const records = canSearchRecords ? (search.data?.results ?? []).slice(0, 12) : [];
  const openHref = (href: string) => {
    onOpenChange(false);
    setLocation(toDrawerLocation(href,location));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl overflow-hidden border-border bg-popover p-0"
        data-testid="dialog-admin-global-search"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Buscar en el panel</DialogTitle>
          <DialogDescription>
            Busca secciones administrativas y registros de clientes, cotizaciones, órdenes y expedientes.
          </DialogDescription>
        </DialogHeader>
        <Command shouldFilter={false} className="rounded-none">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Buscar páginas, clientes, cotizaciones, órdenes..."
            aria-label="Buscar en el panel administrativo"
            data-testid="input-admin-global-search"
          />
          <CommandList className="max-h-[min(65vh,540px)] p-2">
            {normalizedQuery.length >= 2 && (!canSearchRecords || search.isFetching) && (
              <p className="px-3 py-2 text-xs text-muted-foreground" role="status" data-testid="state-admin-search-loading">
                Buscando registros…
              </p>
            )}
            {canSearchRecords && search.isError && (
              <p className="px-3 py-2 text-xs text-destructive" role="alert" data-testid="state-admin-search-error">
                No se pudieron consultar los registros. Puedes seguir buscando páginas administrativas.
              </p>
            )}
            {!normalizedQuery && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Escribe para buscar registros o abre una sección frecuente.
              </p>
            )}
            {canSearchRecords && !search.isFetching && !search.isError && records.length === 0 && routes.length === 0 && (
              <CommandEmpty data-testid="state-admin-search-empty">No encontramos coincidencias.</CommandEmpty>
            )}
            {routes.length > 0 && (
              <CommandGroup heading={normalizedQuery ? "Páginas" : "Acceso rápido"}>
                {routes.map((route) => {
                  const Icon = route.icon;
                  return (
                    <CommandItem
                      key={route.href}
                      value={`${route.label} ${route.href}`}
                      onSelect={() => openHref(route.href)}
                      data-testid={`result-admin-search-route-${route.href.split("/").pop() || "dashboard"}`}
                    >
                      <Icon className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{route.label}</span>
                      <span className="ml-3 truncate text-xs text-muted-foreground">{route.group}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
            {records.length > 0 && (
              <CommandGroup heading="Registros">
                {records.map((record) => (
                  <CommandItem
                    key={`${record.kind}-${record.id}`}
                    value={`${record.title} ${record.subtitle} ${record.kind} ${record.id}`}
                    onSelect={() => openHref(record.href)}
                    data-testid={`result-admin-search-${record.kind}-${record.id}`}
                  >
                    <span className="mr-2 flex h-7 min-w-7 items-center justify-center border border-border px-1 text-[9px] font-bold uppercase text-primary">
                      {recordLabels[record.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{record.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{record.subtitle}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
            <span>Busca de forma segura dentro del panel</span>
            <kbd className="border border-border px-1.5 py-0.5 font-mono">Esc</kbd>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
