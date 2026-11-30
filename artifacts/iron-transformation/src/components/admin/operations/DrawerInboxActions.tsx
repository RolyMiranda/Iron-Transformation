import { CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { tomorrowMorningIso, useAdminInbox, useInboxAction, type InboxKind } from "@/lib/adminOperations";

/** Done / snooze / reopen controls for the inbox group that contains a record. */
export default function DrawerInboxActions({ kind, id }: { kind: InboxKind; id: number }) {
  const inbox = useAdminInbox();
  const action = useInboxAction();
  const item = inbox.data?.items.find((candidate) =>
    (candidate.kind === kind && candidate.entityId === id) || candidate.relatedKeys.includes(`${kind}-${id}`),
  );
  if (!item) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border border-border bg-card p-3" data-testid="drawer-inbox-actions">
      <span className="mr-auto text-xs text-muted-foreground">
        Bandeja: {item.actionState === "done" ? "Completado" : item.actionState === "snoozed" ? "Pospuesto" : "Pendiente"}
      </span>
      {item.actionState === "open" ? (
        <>
          <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ key: item.key, action: "snooze", snoozedUntil: tomorrowMorningIso() })} data-testid="button-drawer-snooze">
            <Clock className="h-4 w-4" aria-hidden="true" />Posponer a mañana
          </Button>
          <Button size="sm" disabled={action.isPending} onClick={() => action.mutate({ key: item.key, action: "done" })} data-testid="button-drawer-done">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Completar
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ key: item.key, action: "reopen" })} data-testid="button-drawer-reopen">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />Reabrir
        </Button>
      )}
      {action.isError && <p className="w-full text-xs text-destructive" role="alert">{action.error instanceof Error ? action.error.message : "No se pudo guardar."}</p>}
    </div>
  );
}
