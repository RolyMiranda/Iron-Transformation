import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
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
import {
  normalizeEmail,
  normalizePhone,
  useAdminInbox,
  useCreateOperationsQuote,
  useRecordDrawer,
} from "@/lib/adminOperations";
import { clearDraft, errorMessage, isSessionExpired, notifySaved, readDraft, redirectToLogin, useDraftPersistence } from "@/lib/adminFeedback";

export const NEW_QUOTE_DRAFT_KEY = "new-quote";

const PROJECT_TYPES = ["Portón", "Cerca", "Barandal", "Puerta de hierro", "Escalera", "Reparación", "Otro"];

type Errors = Partial<Record<"customerName" | "contact" | "customerEmail" | "projectType" | "form", string>>;

export default function NewQuoteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const inbox = useAdminInbox();
  const createQuote = useCreateOperationsQuote();
  const drawer = useRecordDrawer();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [projectType, setProjectType] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  // Restore an in-progress draft (for example after the session expired) when the dialog opens.
  useEffect(() => {
    if (!open) return;
    const draft = readDraft<Record<string, string>>(NEW_QUOTE_DRAFT_KEY);
    setCustomerName(draft?.customerName ?? "");
    setCustomerPhone(draft?.customerPhone ?? "");
    setCustomerEmail(draft?.customerEmail ?? "");
    setProjectType(draft?.projectType ?? "");
    setNotes(draft?.notes ?? "");
    setErrors({});
  }, [open]);
  useDraftPersistence(NEW_QUOTE_DRAFT_KEY, { customerName, customerPhone, customerEmail, projectType, notes }, open);

  const duplicates = useMemo(() => {
    const phone = normalizePhone(customerPhone);
    const email = normalizeEmail(customerEmail);
    if (phone.length < 7 && !email.includes("@")) return [];
    return (inbox.data?.items ?? []).filter((item) =>
      (phone.length >= 7 && normalizePhone(item.phone) === phone) || (email.includes("@") && normalizeEmail(item.email) === email),
    ).slice(0, 3);
  }, [customerEmail, customerPhone, inbox.data]);

  const validate = (): Errors => {
    const next: Errors = {};
    if (customerName.trim().length < 2) next.customerName = "Escribe el nombre del cliente.";
    if (!customerPhone.trim() && !customerEmail.trim()) next.contact = "Agrega un teléfono o un correo.";
    if (customerPhone.trim() && normalizePhone(customerPhone).length < 7) next.contact = "El teléfono parece incompleto.";
    if (customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) next.customerEmail = "El correo no es válido.";
    if (!projectType) next.projectType = "Elige el tipo de trabajo.";
    return next;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;
    try {
      const result = await createQuote.mutateAsync({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        projectType,
        notes: notes.trim() || undefined,
      });
      clearDraft(NEW_QUOTE_DRAFT_KEY);
      onOpenChange(false);
      notifySaved("Cotización creada.");
      const id = result?.id ?? result?.quote?.id;
      if (id) drawer.open("quote", id);
    } catch (error) {
      if (isSessionExpired(error)) return redirectToLogin();
      setErrors({ form: errorMessage(error, "No se pudo crear la cotización.") });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !createQuote.isPending) clearDraft(NEW_QUOTE_DRAFT_KEY); onOpenChange(next); }}>
      <DialogContent className="ops-dialog max-h-[90dvh] max-w-lg overflow-y-auto" data-testid="dialog-new-quote">
        <DialogHeader>
          <DialogTitle>Nueva cotización</DialogTitle>
          <DialogDescription>Registra una solicitud recibida por teléfono, visita o mensaje. Se guarda como lead en Hoy.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit} noValidate>
          <div className="space-y-2">
            <Label htmlFor="new-quote-name">Nombre del cliente</Label>
            <Input id="new-quote-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} aria-invalid={Boolean(errors.customerName)} data-testid="input-new-quote-name" />
            {errors.customerName && <p className="text-xs text-destructive" role="alert">{errors.customerName}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-quote-phone">Teléfono</Label>
              <Input id="new-quote-phone" type="tel" inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} aria-invalid={Boolean(errors.contact)} data-testid="input-new-quote-phone" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-quote-email">Correo</Label>
              <Input id="new-quote-email" type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} aria-invalid={Boolean(errors.customerEmail)} data-testid="input-new-quote-email" />
              {errors.customerEmail && <p className="text-xs text-destructive" role="alert">{errors.customerEmail}</p>}
            </div>
          </div>
          {errors.contact && <p className="text-xs text-destructive" role="alert">{errors.contact}</p>}
          {duplicates.length > 0 && (
            <div className="space-y-2 border border-primary bg-secondary p-3 text-sm" role="status" data-testid="state-new-quote-duplicates">
              <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-primary" aria-hidden="true" />Este contacto ya tiene registros</p>
              <ul className="space-y-1">
                {duplicates.map((item) => (
                  <li key={item.key} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-xs text-muted-foreground">{item.customerName} · {item.title}</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => { onOpenChange(false); drawer.open(item.kind, item.entityId); }} data-testid={`button-open-duplicate-${item.key}`}>
                      Abrir
                    </Button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">Puedes continuar si es un trabajo distinto.</p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="new-quote-type">Tipo de trabajo</Label>
            <Select value={projectType} onValueChange={setProjectType}>
              <SelectTrigger id="new-quote-type" aria-invalid={Boolean(errors.projectType)} data-testid="select-new-quote-type">
                <SelectValue placeholder="Selecciona" />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
              </SelectContent>
            </Select>
            {errors.projectType && <p className="text-xs text-destructive" role="alert">{errors.projectType}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-quote-notes">Notas</Label>
            <Textarea id="new-quote-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="input-new-quote-notes" />
          </div>
          {errors.form && <p className="text-sm text-destructive" role="alert">{errors.form}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { clearDraft(NEW_QUOTE_DRAFT_KEY); onOpenChange(false); }} data-testid="button-cancel-new-quote">Cancelar</Button>
            <Button type="submit" disabled={createQuote.isPending} data-testid="button-submit-new-quote">
              {createQuote.isPending ? "Guardando…" : "Crear cotización"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
