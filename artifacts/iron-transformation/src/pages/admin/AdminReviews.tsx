import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Star, Send, RotateCcw, CheckCircle2, XCircle, Eye, MessageSquare,
  BarChart2, Settings, Users, TrendingUp, Clock, Link as LinkIcon, QrCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "wouter";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ── API helpers ────────────────────────────────────────────────────────────

async function fetchJSON(path: string) {
  const res = await fetch(`${BASE}${path}`, { credentials: "include" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function patchJSON(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function postJSON(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || "Request failed");
  return payload;
}

// ── Sub-components ─────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
   pending:         { label: "Pendiente",         color: "text-yellow-500 bg-yellow-500/10 border-yellow-500/30" },
   sent:            { label: "SMS enviado",         color: "text-blue-400 bg-blue-400/10 border-blue-400/30" },
   opened:          { label: "Enlace abierto",      color: "text-indigo-400 bg-indigo-400/10 border-indigo-400/30" },
   reminder_sent:   { label: "Recordatorio enviado",    color: "text-orange-400 bg-orange-400/10 border-orange-400/30" },
    google_clicked:  { label: "Clic en Google",      color: "text-green-400 bg-green-400/10 border-green-400/30" },
   review_received: { label: "Reseña recibida",  color: "text-green-500 bg-green-500/10 border-green-500/30" },
   submitted:       { label: "Reseña privada",   color: "text-green-500 bg-green-500/10 border-green-500/30" },
   opted_out:       { label: "Dio de baja",        color: "text-muted-foreground bg-secondary border-border" },
   closed:          { label: "Cerrado",           color: "text-muted-foreground bg-secondary border-border" },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] ?? { label: status, color: "text-muted-foreground bg-secondary border-border" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 border text-[10px] uppercase tracking-widest font-bold ${s.color}`}>
      {s.label}
    </span>
  );
}

function fmt(dt?: string | null) {
  if (!dt) return "—";
  return new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
}

// ── Tracking Tab ───────────────────────────────────────────────────────────

function TrackingTab({ settings }: { settings: any }) {
  const qc = useQueryClient();
  const currentDateTimeLocal = () => {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 16);
  };
  const [manualForm, setManualForm] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    completedAt: currentDateTimeLocal(),
    consentConfirmed: false,
  });
  const [manualMessage, setManualMessage] = useState("");
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["/api/review-requests"],
    queryFn: () => fetchJSON("/api/review-requests"),
  });

  const patch = useMutation({
    mutationFn: ({ id, body }: { id: number; body: unknown }) => patchJSON(`/api/review-requests/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/review-requests"] }),
  });

  const createManualCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    setManualMessage("");
    try {
      const response = await postJSON("/api/review-requests/manual", {
        ...manualForm,
        completedAt: new Date(manualForm.completedAt).toISOString(),
      });
      setManualMessage(`Programado para ${new Date(response.scheduledFor).toLocaleString()}.`);
      setManualForm({ customerName: "", customerPhone: "", customerEmail: "", completedAt: currentDateTimeLocal(), consentConfirmed: false });
      qc.invalidateQueries({ queryKey: ["/api/review-requests"] });
    } catch (error) {
      setManualMessage(error instanceof Error ? error.message : "No se pudo programar el contacto.");
    }
  };

  const manualReminderAvailable = (r: any) =>
    r.campaignSource === "manual"
      ? (r.reminderCount ?? 0) < 3
      : !r.reminderSentAt;

  if (isLoading) return <div className="space-y-6"><ManualCampaignForm form={manualForm} setForm={setManualForm} onSubmit={createManualCampaign} message={manualMessage} googleConfigured={Boolean(settings?.googleReviewUrl?.trim())} /><div className="text-muted-foreground text-sm py-8 text-center">Cargando…</div></div>;

  if (requests.length === 0) {
    return (
      <div className="space-y-6">
        <ManualCampaignForm form={manualForm} setForm={setManualForm} onSubmit={createManualCampaign} message={manualMessage} googleConfigured={Boolean(settings?.googleReviewUrl?.trim())} />
        <div className="bg-card border border-border p-12 text-center">
          <Star className="w-10 h-10 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-muted-foreground text-sm">Todavía no hay solicitudes de reseña.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Aparecen automáticamente cuando una orden se marca como <strong>Instalada</strong>.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ManualCampaignForm form={manualForm} setForm={setManualForm} onSubmit={createManualCampaign} message={manualMessage} googleConfigured={Boolean(settings?.googleReviewUrl?.trim())} />
      <div className="bg-card border border-border overflow-x-auto">
       <table className="w-full text-sm text-left">
        <thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
          <tr>
             <th className="px-5 py-3 font-bold">Cliente / orden</th>
             <th className="px-5 py-3 font-bold">Estado</th>
             <th className="px-5 py-3 font-bold">Publicado</th>
             <th className="px-5 py-3 font-bold text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {requests.map((r: any) => (
            <tr key={r.id} className={`hover:bg-secondary/40 transition-colors ${r.optOut ? "opacity-50" : ""}`}>
              <td className="px-5 py-3">
                <div className="font-bold text-xs">{r.customerName}</div>
                <div className="text-muted-foreground text-[10px]">{r.customerEmail}</div>
                {r.customerPhone && <div className="text-muted-foreground text-[10px]">{r.customerPhone}</div>}
                 <div className="text-[10px] text-primary/70 mt-0.5">
                    {r.campaignSource === "manual" ? "Lista manual" : `ORD-${String(r.orderId).padStart(4, "0")}`} · {r.orderType === "shop" ? "Producto" : "Proyecto"}
                    {r.campaignSource === "manual" && <><br /><span className="text-muted-foreground">SMS inicial: {fmt(r.sendAfterAt)} · {r.reminderCount ?? 0}/3 recordatorios</span></>}
                </div>
              </td>
              <td className="px-5 py-3">
                <StatusBadge status={r.status} />
                 {r.optOut && <div className="text-[10px] text-muted-foreground mt-1">Dio de baja</div>}
              </td>
              <td className="px-5 py-3">
                {r.isPublished ? (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest font-bold text-green-500">
                     <CheckCircle2 className="w-3 h-3" /> Inicio
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">{fmt(r.createdAt)}</span>
                )}
              </td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-1 justify-end flex-wrap">
                  {/* Send initial SMS */}
                  {r.status === "pending" && !r.optOut && (
                    <button
                      onClick={() => postJSON(`/api/review-requests/${r.id}/send-sms`, { mode: "initial" })
                        .then(() => qc.invalidateQueries({ queryKey: ["/api/review-requests"] }))
                        .catch((error) => window.alert(error.message))}
                       title="Enviar SMS de reseña"
                      className="p-1.5 text-blue-400 hover:bg-blue-400/10 border border-transparent hover:border-blue-400/30 transition-all"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {/* Send reminder */}
                   {["sent", "opened", "reminder_sent"].includes(r.status) && !r.optOut && !r.googleClickedAt && manualReminderAvailable(r) && (
                    <button
                      onClick={() => postJSON(`/api/review-requests/${r.id}/send-sms`, { mode: "reminder" })
                        .then(() => qc.invalidateQueries({ queryKey: ["/api/review-requests"] }))
                        .catch((error) => window.alert(error.message))}
                        title={r.campaignSource === "manual" ? `Enviar recordatorio ${((r.reminderCount ?? 0) + 1)}/3` : "Enviar SMS de recordatorio"}
                      className="p-1.5 text-orange-400 hover:bg-orange-400/10 border border-transparent hover:border-orange-400/30 transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {/* Mark review received */}
                  {r.status !== "review_received" && !r.optOut && (
                    <button
                      onClick={() => patch.mutate({ id: r.id, body: { status: "review_received" } })}
                       title="Marcar reseña recibida"
                      className="p-1.5 text-green-500 hover:bg-green-500/10 border border-transparent hover:border-green-500/30 transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {r.status === "submitted" && (
                    <button
                      onClick={() => patch.mutate({ id: r.id, body: { status: "submitted", isPublished: !r.isPublished } })}
                       title={r.isPublished ? "Quitar del inicio" : "Publicar en inicio"}
                      className={`p-1.5 border border-transparent transition-all ${r.isPublished ? "text-green-500 hover:bg-green-500/10" : "text-primary hover:bg-primary/10"}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {/* Copy review link */}
                  <a
                    href={r.reviewUrl || `${window.location.origin}${BASE}/review/${r.token}`}
                    target="_blank"
                     title="Vista previa de la página de reseña"
                    className="p-1.5 text-muted-foreground hover:text-primary border border-transparent hover:border-border transition-all"
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                  </a>
                   {r.smsError && (
                     <span title={r.smsError} className="text-[10px] text-destructive max-w-32 truncate">
                        Falló el SMS
                     </span>
                   )}
                  {/* Opt out toggle */}
                  {!r.optOut ? (
                    <button
                      onClick={() => patch.mutate({ id: r.id, body: { status: "opted_out" } })}
                       title="Marcar como dado de baja"
                      className="p-1.5 text-muted-foreground hover:text-destructive border border-transparent hover:border-destructive/30 transition-all"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={() => patch.mutate({ id: r.id, body: { optOut: false, status: "pending" } })}
                       title="Reactivar"
                      className="p-1.5 text-muted-foreground hover:text-foreground border border-transparent hover:border-border transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function ManualCampaignForm({
  form,
  setForm,
  onSubmit,
  message,
  googleConfigured,
}: {
  form: { customerName: string; customerPhone: string; customerEmail: string; completedAt: string; consentConfirmed: boolean };
  setForm: React.Dispatch<React.SetStateAction<{ customerName: string; customerPhone: string; customerEmail: string; completedAt: string; consentConfirmed: boolean }>>;
  onSubmit: (event: React.FormEvent) => void;
  message: string;
  googleConfigured: boolean;
}) {
  return (
    <form onSubmit={onSubmit} className="bg-card border border-primary/30 p-6 space-y-5">
      <div>
        <h3 className="text-xs uppercase tracking-widest font-bold text-primary">Lista manual de montajes terminados</h3>
        <p className="text-sm text-muted-foreground mt-2">
          Programa un agradecimiento a las 24 horas y hasta tres recordatorios, uno cada 72 horas. La secuencia se detiene al hacer clic en Google o al recibir STOP.
        </p>
      </div>
       {!googleConfigured && (
         <div className="flex flex-col gap-2 border border-yellow-500/30 bg-yellow-500/5 p-3 text-xs text-yellow-700 sm:flex-row sm:items-center sm:justify-between">
           <span>La URL de Google todavía no está configurada. Puedes guardar el contacto ahora y completar el enlace antes de enviar la campaña.</span>
           <Link href="/admin/reviews?tab=templates" className="shrink-0 font-bold uppercase tracking-widest underline underline-offset-4">Abrir Plantillas</Link>
         </div>
       )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Input required value={form.customerName} onChange={(event) => setForm((current) => ({ ...current, customerName: event.target.value }))} placeholder="Nombre del cliente" className="h-11 bg-background border-border rounded-none" />
        <Input required type="tel" value={form.customerPhone} onChange={(event) => setForm((current) => ({ ...current, customerPhone: event.target.value }))} placeholder="+1 813 000 0000" className="h-11 bg-background border-border rounded-none" />
        <Input type="datetime-local" required value={form.completedAt} onChange={(event) => setForm((current) => ({ ...current, completedAt: event.target.value }))} aria-label="Fecha y hora del montaje terminado" className="h-11 bg-background border-border rounded-none" />
      </div>
      <p className="text-[10px] text-muted-foreground -mt-2">Fecha y hora del montaje terminado; el primer SMS se programará exactamente 24 horas después.</p>
      <Input type="email" value={form.customerEmail} onChange={(event) => setForm((current) => ({ ...current, customerEmail: event.target.value }))} placeholder="Email (opcional)" className="h-11 bg-background border-border rounded-none max-w-md" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <label className="flex items-start gap-3 text-xs text-muted-foreground max-w-2xl">
          <input type="checkbox" required checked={form.consentConfirmed} onChange={(event) => setForm((current) => ({ ...current, consentConfirmed: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-primary" />
          <span>Confirmo que este cliente dio consentimiento explícito para recibir SMS y que este número puede reactivarse solo con ese consentimiento.</span>
        </label>
         <Button type="submit" className="rounded-none h-11 px-6 uppercase tracking-widest text-xs font-bold bg-primary hover:bg-primary/90 shrink-0">
          <Send className="w-4 h-4 mr-2" /> Agregar a la lista
        </Button>
      </div>
      {message && <p className="text-xs text-muted-foreground border-t border-border pt-4">{message}</p>}
    </form>
  );
}

// ── Templates Tab ──────────────────────────────────────────────────────────

function TemplatesTab({ settings, onSave }: { settings: any; onSave: (data: any) => void }) {
  const [form, setForm] = useState({
    googleReviewUrl: settings?.googleReviewUrl ?? "",
    initialSmsTemplate: settings?.initialSmsTemplate ?? "",
    reminderSmsTemplate: settings?.reminderSmsTemplate ?? "",
    guidePhrases: settings?.guidePhrases ?? {},
    projectDelayHours: settings?.projectDelayHours ?? 2,
    shopDelayDays: settings?.shopDelayDays ?? 3,
    reminderDelayDays: settings?.reminderDelayDays ?? 6,
    tokenLifetimeDays: settings?.tokenLifetimeDays ?? 30,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState("Prueba de SMS de Iron Transformation. Twilio está conectado correctamente.");
  const [testStatus, setTestStatus] = useState("");
  const [showQr, setShowQr] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const sendTestSms = async () => {
    setTestStatus("Enviando…");
    try {
      await postJSON("/api/sms/test", { to: testPhone, body: testMessage });
      setTestStatus("SMS aceptado por Twilio.");
    } catch (error) {
      setTestStatus(error instanceof Error ? error.message : "Falló el SMS.");
    }
  };

  const googleReviewUrl = form.googleReviewUrl.trim();
  const qrImageUrl = googleReviewUrl
    ? `https://quickchart.io/qr?text=${encodeURIComponent(googleReviewUrl)}&size=360&margin=2`
    : "";

  return (
    <div className="space-y-8">
      {/* Google review link */}
      <div className="bg-card border border-border p-6">
        <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-4">Google Business</h3>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">URL de reseñas de Google</label>
          <Input
            value={form.googleReviewUrl}
            onChange={e => setForm(f => ({ ...f, googleReviewUrl: e.target.value }))}
            placeholder="https://g.page/r/..."
            className="h-12 bg-background border-border rounded-none focus-visible:ring-primary font-mono text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Pega el enlace directo de reseñas de Google para Iron Transformation. Se usa en la página segura de reseñas después de abrir el enlace del SMS.
          </p>
        </div>
      </div>

      {/* Printed QR */}
      <div className="bg-card border border-border p-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-5">
          <div>
            <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground">
              QR para tarjetas, recibos y entregas
            </h3>
            <p className="text-xs text-muted-foreground mt-2 max-w-2xl">
              Este QR abre el enlace directo de Google configurado arriba. Puedes imprimirlo
              en una tarjeta de agradecimiento, recibo o entrega. Solicita una opinión honesta:
              no exige una calificación positiva.
            </p>
            <button
              type="button"
              onClick={() => setShowQr((current) => !current)}
              disabled={!googleReviewUrl}
              className="mt-4 flex items-center gap-2 px-4 py-2 border border-border text-xs font-bold uppercase tracking-wider hover:bg-secondary disabled:opacity-40"
            >
              <QrCode className="w-4 h-4" />
              {showQr ? "Ocultar QR" : "Mostrar QR"}
            </button>
          </div>
          {showQr && qrImageUrl && (
            <div className="border border-border bg-white p-3 shrink-0">
              <img src={qrImageUrl} alt="QR para reseñas de Google" width={180} height={180} className="block" />
              <a
                href={qrImageUrl}
                target="_blank"
                rel="noreferrer"
                className="block text-center text-[10px] uppercase tracking-wider font-bold text-slate-700 mt-2"
              >
                Abrir / guardar imagen
              </a>
            </div>
          )}
        </div>
      </div>

      {/* SMS Templates */}
      <div className="bg-card border border-border p-6 space-y-6">
        <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground">SMS Templates</h3>
        <p className="text-xs text-muted-foreground -mt-4">
          Usa <code className="text-primary bg-primary/10 px-1">{"{{name}}"}</code>,
          <code className="text-primary bg-primary/10 px-1">{"{{link}}"}</code> y
          <code className="text-primary bg-primary/10 px-1">{"{{projectType}}"}</code>.
          Incluye “Reply STOP to opt out”.
        </p>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Mensaje inicial</label>
          <Textarea
            value={form.initialSmsTemplate}
            onChange={e => setForm(f => ({ ...f, initialSmsTemplate: e.target.value }))}
            rows={4}
            className="bg-background border-border rounded-none focus-visible:ring-primary text-sm resize-none"
          />
          <div className="text-[10px] text-muted-foreground text-right">{form.initialSmsTemplate.length} chars</div>
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Mensaje de recordatorio <span className="normal-case font-normal">(se envía si no hay reseña en 5–7 días)</span></label>
          <Textarea
            value={form.reminderSmsTemplate}
            onChange={e => setForm(f => ({ ...f, reminderSmsTemplate: e.target.value }))}
            rows={3}
            className="bg-background border-border rounded-none focus-visible:ring-primary text-sm resize-none"
          />
          <div className="text-[10px] text-muted-foreground text-right">{form.reminderSmsTemplate.length} chars</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          {[
            ["projectDelayHours", "Retraso del proyecto (horas)", 0, 168],
            ["shopDelayDays", "Retraso del producto (días)", 0, 30],
            ["reminderDelayDays", "Un recordatorio después de (días)", 1, 30],
            ["tokenLifetimeDays", "Duración del enlace (días)", 1, 365],
          ].map(([key, label, min, max]) => (
            <label key={String(key)} className="space-y-2 text-xs uppercase tracking-widest font-bold">
              {label}
              <Input
                type="number"
                min={Number(min)}
                max={Number(max)}
                value={String(form[key as keyof typeof form] ?? "")}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  [key]: Number(event.target.value),
                }))}
                className="h-10 bg-background border-border rounded-none focus-visible:ring-primary"
              />
            </label>
          ))}
        </div>
      </div>

      {/* SMS delivery test */}
      <div className="bg-card border border-border p-6 space-y-5">
        <div>
          <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Prueba de entrega de SMS</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Envía un SMS real mediante Twilio. Usa un número en formato E.164, como +18636127558.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            value={testPhone}
            onChange={e => setTestPhone(e.target.value)}
            placeholder="+18636127558"
            className="h-12 bg-background border-border rounded-none focus-visible:ring-primary"
          />
          <Input
            value={testMessage}
            onChange={e => setTestMessage(e.target.value)}
            className="h-12 bg-background border-border rounded-none focus-visible:ring-primary"
          />
        </div>
        <div className="flex items-center gap-4">
          <Button
            onClick={sendTestSms}
            disabled={!testPhone || !testMessage || testStatus === "Enviando…"}
            className="rounded-none h-11 px-6 uppercase tracking-widest text-xs font-bold bg-primary hover:bg-primary/90"
          >
            <Send className="w-4 h-4 mr-2" /> Enviar SMS de prueba
          </Button>
          {testStatus && <span className="text-xs text-muted-foreground">{testStatus}</span>}
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="rounded-none h-12 px-10 uppercase tracking-widest text-xs font-bold bg-primary hover:bg-primary/90"
        >
          {saved ? <><CheckCircle2 className="w-4 h-4 mr-2" />Guardado</> : saving ? "Guardando…" : "Guardar ajustes"}
        </Button>
      </div>
    </div>
  );
}

// ── Reports Tab ────────────────────────────────────────────────────────────

function ReportsTab() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["/api/review-requests/stats"],
    queryFn: () => fetchJSON("/api/review-requests/stats"),
  });

  if (isLoading) return <div className="text-muted-foreground text-sm py-8 text-center">Cargando…</div>;

  const convRate = stats.sent > 0 ? Math.round((stats.googleClicked / stats.sent) * 100) : 0;
  const openRate = stats.sent > 0 ? Math.round((stats.opened / stats.sent) * 100) : 0;
  const deliveryRate = stats.sent > 0 ? Math.round((stats.delivered / stats.sent) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Solicitadas", value: stats.total, icon: MessageSquare, color: "text-foreground" },
          { label: "SMS enviados", value: stats.sent, icon: Send, color: "text-blue-400" },
          { label: "Clics en Google", value: stats.googleClicked, icon: Star, color: "text-yellow-500" },
          { label: "Tasa de clics en Google", value: `${convRate}%`, icon: TrendingUp, color: "text-green-500" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-border p-5">
            <Icon className={`w-5 h-5 mb-3 ${color}`} />
            <div className={`text-3xl font-display font-bold ${color}`}>{value}</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{label}</div>
          </div>
        ))}
      </div>

      {/* Secondary metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <Eye className="w-4 h-4 text-indigo-400" />
            <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Tasa de apertura del enlace</span>
          </div>
          <div className="text-3xl font-display font-bold text-indigo-400">{openRate}%</div>
          <div className="text-xs text-muted-foreground mt-1">{stats.opened} de {stats.sent} enviados</div>
        </div>
        <div className="bg-card border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-orange-400" />
            <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Promedio de días hasta la reseña</span>
          </div>
          <div className="text-3xl font-display font-bold text-orange-400">
            {stats.avgDays != null ? stats.avgDays.toFixed(1) : "—"}
          </div>
          <div className="text-xs text-muted-foreground mt-1">días desde la solicitud hasta el clic en Google</div>
        </div>
        <div className="bg-card border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <XCircle className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Opted Out</span>
          </div>
          <div className="text-3xl font-display font-bold text-muted-foreground">{stats.optedOut}</div>
          <div className="text-xs text-muted-foreground mt-1">do not contact</div>
        </div>
        <div className="bg-card border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <Send className="w-4 h-4 text-blue-400" />
            <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Delivery Rate</span>
          </div>
          <div className="text-3xl font-display font-bold text-blue-400">{deliveryRate}%</div>
          <div className="text-xs text-muted-foreground mt-1">{stats.delivered} of {stats.sent} sent</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(stats.byType ?? []).map((item: any) => {
          const typeRate = item.sent > 0 ? Math.round((item.googleClicked / item.sent) * 100) : 0;
          return (
            <div key={item.orderType} className="bg-card border border-border p-6">
              <p className="text-xs uppercase tracking-widest font-bold text-muted-foreground">
                {item.orderType === "shop" ? "Products sold" : "Installed projects"}
              </p>
              <div className="grid grid-cols-4 gap-3 mt-5">
                <div><p className="text-2xl font-display font-bold">{item.total}</p><p className="text-[10px] text-muted-foreground uppercase">Queued</p></div>
                <div><p className="text-2xl font-display font-bold text-blue-400">{item.sent}</p><p className="text-[10px] text-muted-foreground uppercase">Sent</p></div>
                <div><p className="text-2xl font-display font-bold text-yellow-500">{item.googleClicked}</p><p className="text-[10px] text-muted-foreground uppercase">Clicks</p></div>
                <div><p className="text-2xl font-display font-bold text-green-500">{typeRate}%</p><p className="text-[10px] text-muted-foreground uppercase">Rate</p></div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Month-over-month */}
      <div className="bg-card border border-border p-6">
        <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-6">Month-over-Month</div>
        <div className="grid grid-cols-6 gap-2">
          {(stats.byMonth ?? []).map((m: any) => {
            const rate = m.requested > 0 ? Math.round((m.received / m.requested) * 100) : 0;
            const barH = m.requested > 0 ? Math.max(4, Math.round((m.requested / 10) * 60)) : 4;
            const barRecH = m.received > 0 ? Math.max(2, Math.round((m.received / 10) * 60)) : 0;
            return (
              <div key={m.label} className="flex flex-col items-center gap-2">
                <div className="flex items-end gap-0.5 h-16">
                  <div className="w-4 bg-border/60" style={{ height: `${barH}px` }} title={`Solicitadas: ${m.requested}`} />
                  <div className="w-4 bg-yellow-500" style={{ height: `${barRecH}px` }} title={`Received: ${m.received}`} />
                </div>
                <div className="text-[9px] uppercase tracking-widest text-muted-foreground text-center leading-tight">{m.label}</div>
                <div className="text-[10px] font-bold text-muted-foreground">{rate}%</div>
              </div>
            );
          })}
        </div>
        <div className="flex gap-4 mt-4">
          <div className="flex items-center gap-2"><div className="w-3 h-3 bg-border/60" /><span className="text-[10px] text-muted-foreground">Solicitadas</span></div>
          <div className="flex items-center gap-2"><div className="w-3 h-3 bg-yellow-500" /><span className="text-[10px] text-muted-foreground">Received</span></div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

const TABS = [
     { id: "tracking",  label: "Seguimiento",  icon: Users },
   { id: "templates", label: "Plantillas", icon: Settings },
   { id: "reports",   label: "Reportes",   icon: BarChart2 },
] as const;

type TabId = typeof TABS[number]["id"];

export default function AdminReviews() {
  const [tab, setTab] = useState<TabId>("tracking");
  const qc = useQueryClient();

  const { data: settings } = useQuery({
    queryKey: ["/api/review-settings"],
    queryFn: () => fetchJSON("/api/review-settings"),
  });

  const saveSettings = async (data: any) => {
    await patchJSON("/api/review-settings", data);
    qc.invalidateQueries({ queryKey: ["/api/review-settings"] });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
           <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Módulo de reseñas</h1>
           <p className="text-muted-foreground">Automatiza las solicitudes de reseñas de Google después de cada instalación.</p>
        </div>
        {settings && (
          <div className={`flex items-center gap-2 px-4 py-2 border text-xs font-bold uppercase tracking-widest ${settings.moduleEnabled ? "border-green-500/30 text-green-500 bg-green-500/5" : "border-border text-muted-foreground bg-secondary"}`}>
            <div className={`w-2 h-2 rounded-full ${settings.moduleEnabled ? "bg-green-500" : "bg-muted-foreground"}`} />
             {settings.moduleEnabled ? "Módulo activo" : "Módulo pausado"}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-5 py-3 text-xs uppercase tracking-widest font-bold border-b-2 transition-colors ${
                tab === t.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === "tracking"  && <TrackingTab settings={settings} />}
      {tab === "templates" && settings && <TemplatesTab settings={settings} onSave={saveSettings} />}
      {tab === "reports"   && <ReportsTab />}
    </div>
  );
}
