import { SearchX, TriangleAlert } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@workspace/iron-transformation-design-system/components/ui/empty";

export default function DrawerState({ kind, label = "registro", onRetry }: { kind: "loading" | "error" | "missing"; label?: string; onRetry?: () => void }) {
  if (kind === "loading") {
    return (
      <div className="space-y-3" role="status" aria-label="Cargando" data-testid="state-drawer-loading">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  return (
    <Empty className="border border-border" data-testid={`state-drawer-${kind}`}>
      <EmptyHeader>
        <EmptyMedia variant="icon">{kind === "error" ? <TriangleAlert /> : <SearchX />}</EmptyMedia>
        <EmptyTitle>{kind === "error" ? "No se pudo cargar" : `No encontramos esta ${label}`}</EmptyTitle>
        <EmptyDescription>{kind === "error" ? "Revisa la conexión e inténtalo de nuevo." : "Puede que no tengas acceso o que el enlace sea antiguo."}</EmptyDescription>
      </EmptyHeader>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry} data-testid="button-drawer-retry">Reintentar</Button>}
    </Empty>
  );
}
