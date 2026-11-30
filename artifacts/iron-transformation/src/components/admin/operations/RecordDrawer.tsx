import { useLocation } from "wouter";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { useRecordDrawer, type RecordKind } from "@/lib/adminOperations";
import DrawerQuoteDetail from "./DrawerQuoteDetail";
import DrawerCallDetail from "./DrawerCallDetail";
import DrawerAppointmentDetail from "./DrawerAppointmentDetail";
import DrawerProjectDetail from "./DrawerProjectDetail";

const TITLES: Record<RecordKind, string> = {
  quote: "Cotización",
  call: "Llamada",
  appointment: "Visita",
  project: "Trabajo del taller",
};

/**
 * One shared record drawer for the whole admin, driven by ?quoteId / ?callId /
 * ?appointmentId / ?projectId. Closes with X, Escape or the backdrop.
 */
export default function RecordDrawer() {
  const [location] = useLocation();
  const { current, close } = useRecordDrawer();
  // The full Expedientes page owns ?projectId itself; do not stack two panels.
  const active = current && !(current.kind === "project" && location.startsWith("/admin/projects")) ? current : null;

  return (
    <Sheet open={active !== null} onOpenChange={(open) => { if (!open) close(); }}>
      <SheetContent side="right" className="ops-drawer w-full overflow-y-auto sm:max-w-xl" data-testid="drawer-record">
        {active && (
          <>
            <SheetHeader className="mb-4 pr-8 text-left">
              <SheetTitle>{TITLES[active.kind]}</SheetTitle>
              <SheetDescription>Detalle, acciones y cronología del registro.</SheetDescription>
            </SheetHeader>
            {active.kind === "quote" && <DrawerQuoteDetail key={`q${active.id}`} id={active.id} />}
            {active.kind === "call" && <DrawerCallDetail key={`c${active.id}`} id={active.id} />}
            {active.kind === "appointment" && <DrawerAppointmentDetail key={`a${active.id}`} id={active.id} />}
            {active.kind === "project" && <DrawerProjectDetail key={`p${active.id}`} id={active.id} />}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
