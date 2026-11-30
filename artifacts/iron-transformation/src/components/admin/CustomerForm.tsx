import { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export interface CustomerData {
  id?: number;
  name: string;
  email: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  isLead?: boolean;
  leadStatus?: string;
  notes?: string | null;
  source?: string | null;
}

interface CustomerFormProps {
  open: boolean;
  onClose: () => void;
  initialData?: CustomerData | null;
  onSuccess: () => void;
}

const EMPTY: CustomerData = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  isLead: false,
  leadStatus: "new",
  source: "",
  notes: "",
};

const LEAD_STATUS_LABELS: Record<string, string> = {
  new: "Nuevo",
  contacted: "Contactado",
  qualified: "Calificado",
  quoted: "Cotizado",
  won: "Ganado",
  lost: "Perdido",
};

export default function CustomerForm({ open, onClose, initialData, onSuccess }: CustomerFormProps) {
  const [form, setForm] = useState<CustomerData>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initialData ? { ...EMPTY, ...initialData } : EMPTY);
      setError(null);
    }
  }, [open, initialData]);

  const isEditing = Boolean(initialData?.id);

  const set = (key: keyof CustomerData) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError("El nombre es obligatorio"); return; }
    setSaving(true);
    setError(null);
    try {
      const url = isEditing
        ? `${BASE}/api/customers/${initialData!.id}`
        : `${BASE}/api/customers`;
      const res = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          email: form.email?.trim() || null,
          phone: form.phone?.trim() || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? "No se pudo guardar");
        return;
      }
      onSuccess();
      onClose();
    } catch {
      setError("Error de red — revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display uppercase tracking-widest text-base">
            {isEditing ? "Editar cliente" : "Agregar cliente"}
          </SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Nombre completo *</Label>
              <Input value={form.name} onChange={set("name")} className="rounded-none" placeholder="John Smith" required />
            </div>

            <div className="col-span-2 space-y-1.5">
              <label className="text-xs uppercase tracking-widest font-bold">Estado del prospecto</label>
              <select
                value={form.leadStatus ?? "new"}
                onChange={(e) => setForm((p) => ({ ...p, leadStatus: e.target.value }))}
                className="w-full h-10 px-3 bg-background border border-border rounded-none text-sm"
              >
                {["new", "contacted", "qualified", "quoted", "won", "lost"].map((status) => (
                  <option key={status} value={status}>{LEAD_STATUS_LABELS[status] ?? status.replace("-", " ")}</option>
                ))}
              </select>
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Correo electrónico (opcional)</Label>
              <Input type="email" value={form.email ?? ""} onChange={set("email")} className="rounded-none" placeholder="john@example.com" />
            </div>

            <div className="space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Teléfono</Label>
              <Input value={form.phone ?? ""} onChange={set("phone")} className="rounded-none" placeholder="813-000-0000" />
            </div>

            <div className="space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Ciudad</Label>
              <Input value={form.city ?? ""} onChange={set("city")} className="rounded-none" placeholder="Tampa" />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Dirección</Label>
              <Input value={form.address ?? ""} onChange={set("address")} className="rounded-none" placeholder="123 Main St" />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Origen</Label>
              <Input value={form.source ?? ""} onChange={set("source")} className="rounded-none" placeholder="Referido, Google, Facebook…" />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="uppercase tracking-widest text-xs font-bold">Notas</Label>
              <Textarea
                value={form.notes ?? ""}
                onChange={(event) => setForm((p) => ({ ...p, notes: event.target.value }))}
                className="rounded-none min-h-24 resize-y"
                placeholder="Detalles del proyecto, recordatorios y preferencias…"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border border-border p-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-widest">Lead</p>
              <p className="text-xs text-muted-foreground mt-0.5">Todavía no es un cliente con compra</p>
            </div>
            <Switch
              checked={form.isLead ?? false}
              onCheckedChange={v => setForm(p => ({ ...p, isLead: v }))}
            />
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <SheetFooter className="flex gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="rounded-none flex-1">
              Cancelar
            </Button>
            <Button type="submit" disabled={saving} className="rounded-none flex-1 uppercase tracking-widest text-xs font-bold">
              {saving ? "Guardando…" : isEditing ? "Guardar cambios" : "Agregar cliente"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
