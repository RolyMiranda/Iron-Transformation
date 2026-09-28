import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Eye, Link as LinkIcon, Loader2, Plus, RefreshCw, Save, Share2, Star, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function requestJSON(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, { credentials: "include", ...init });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "No se pudo completar la solicitud.");
  return payload;
}

async function copyTextToClipboard(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall back to the browser's selection-based clipboard command.
    }
  }
  if (typeof document === "undefined") throw new Error("Clipboard unavailable.");
  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.left = "-9999px";
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("Clipboard permission was denied.");
}

function statusLabel(status: string) {
  return ({
    pending: "Pendiente",
    opened: "Enlace abierto",
    google_clicked: "Google abierto",
    review_received: "Reseña recibida",
    submitted: "Reseña privada",
    opted_out: "Cerrado",
    closed: "Cerrado",
  } as Record<string, string>)[status] ?? status;
}

function moderationLabel(status: string) {
  return ({
    pending: "Pendiente de aprobación",
    approved: "Visible en el sitio",
    hidden: "Oculta",
  } as Record<string, string>)[status] ?? status;
}

export default function AdminReviews() {
  const queryClient = useQueryClient();
  const [manual, setManual] = useState({ customerName: "", customerPhone: "", customerEmail: "", completedAt: new Date().toISOString().slice(0, 16) });
  const [settings, setSettings] = useState({ googleReviewUrl: "" });
  const [notice, setNotice] = useState("");
  const requests = useQuery({
    queryKey: ["/api/review-requests"],
    queryFn: () => requestJSON("/api/review-requests"),
  });
  const reviewSettings = useQuery({
    queryKey: ["/api/review-settings"],
    queryFn: () => requestJSON("/api/review-settings"),
  });
  const googleReviews = useQuery({
    queryKey: ["/api/google-business-profile/reviews"],
    queryFn: () => requestJSON("/api/google-business-profile/reviews"),
  });
  useEffect(() => {
    const data = reviewSettings.data as { googleReviewUrl?: string | null } | undefined;
    if (data) setSettings({ googleReviewUrl: data.googleReviewUrl ?? "" });
  }, [reviewSettings.data]);
  const create = useMutation({
    mutationFn: () => requestJSON("/api/review-requests/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(manual),
    }),
    onSuccess: () => {
      setManual({ customerName: "", customerPhone: "", customerEmail: "", completedAt: new Date().toISOString().slice(0, 16) });
      setNotice("Solicitud de reseña creada. Puedes abrir el enlace o compartirlo manualmente.");
      void queryClient.invalidateQueries({ queryKey: ["/api/review-requests"] });
    },
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) => requestJSON(`/api/review-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["/api/review-requests"] }),
  });
  const saveSettings = useMutation({
    mutationFn: () => requestJSON("/api/review-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    }),
    onSuccess: () => setNotice("Enlace de reseñas guardado."),
  });
  const syncGoogleReviews = useMutation({
    mutationFn: () => requestJSON("/api/google-business-profile/reviews/sync", { method: "POST" }),
    onSuccess: (result: { fetched: number; created: number; updated: number }) => {
      setNotice(`Google devolvió ${result.fetched} reseña(s); ${result.created} nueva(s) y ${result.updated} actualizada(s). Todas las nuevas quedan pendientes.`);
      void queryClient.invalidateQueries({ queryKey: ["/api/google-business-profile/reviews"] });
    },
  });
  const moderateGoogleReview = useMutation({
    mutationFn: ({ id, moderationStatus }: { id: number; moderationStatus: "pending" | "approved" | "hidden" }) =>
      requestJSON(`/api/google-business-profile/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moderationStatus }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["/api/google-business-profile/reviews"] }),
  });

  const copyReviewLink = async (url: string) => {
    try {
      await copyTextToClipboard(url);
      setNotice("Enlace de reseña copiado.");
    } catch {
      setNotice("No se pudo copiar el enlace. Ábrelo con el botón de enlace.");
    }
  };
  const shareReviewLink = async (url: string) => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Reseña de Iron Transformation",
          text: "Comparte tu experiencia con Iron Transformation.",
          url,
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await copyTextToClipboard(url);
      setNotice("Compartir no está disponible; el enlace se copió.");
    } catch {
      setNotice("No se pudo compartir ni copiar el enlace. Ábrelo con el botón de enlace.");
    }
  };

  const rows = Array.isArray(requests.data) ? requests.data : [];
  const googleRows = Array.isArray(googleReviews.data?.reviews) ? googleReviews.data.reviews : [];
  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Reputación</p>
        <h1 className="mt-2 text-4xl font-display font-bold tracking-tight">Reseñas</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Crea enlaces de reseña y compártelos manualmente por el canal que el cliente haya elegido. No se envían mensajes automáticos.</p>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <form className="space-y-4 border border-primary/30 bg-card p-6" onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
          <div className="flex items-center gap-2"><Plus className="h-4 w-4 text-primary" /><h2 className="text-sm font-bold uppercase tracking-widest">Nueva solicitud</h2></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input required placeholder="Nombre del cliente" value={manual.customerName} onChange={(event) => setManual({ ...manual, customerName: event.target.value })} />
            <Input type="tel" placeholder="Teléfono (opcional)" value={manual.customerPhone} onChange={(event) => setManual({ ...manual, customerPhone: event.target.value })} />
            <Input type="email" placeholder="Email (opcional)" value={manual.customerEmail} onChange={(event) => setManual({ ...manual, customerEmail: event.target.value })} />
            <Input required type="datetime-local" value={manual.completedAt} onChange={(event) => setManual({ ...manual, completedAt: event.target.value })} />
          </div>
          <Button type="submit" disabled={create.isPending} className="rounded-none uppercase tracking-widest">{create.isPending ? "Creando…" : "Crear enlace"}</Button>
          {create.error && <p className="text-xs text-destructive">{create.error.message}</p>}
        </form>
        <section className="space-y-4 border border-border bg-card p-6">
          <h2 className="text-sm font-bold uppercase tracking-widest">Enlace de Google</h2>
          <Input placeholder="https://g.page/r/..." value={settings.googleReviewUrl} onChange={(event) => setSettings({ googleReviewUrl: event.target.value })} />
          <Button type="button" onClick={() => saveSettings.mutate()} disabled={saveSettings.isPending} className="rounded-none uppercase tracking-widest"><Save className="mr-2 h-4 w-4" />Guardar</Button>
          {reviewSettings.isLoading && <p className="text-xs text-muted-foreground">Cargando configuración…</p>}
        </section>
      </section>

      {notice && <p className="border border-primary/30 bg-primary/5 px-4 py-3 text-sm">{notice}</p>}
      <section className="space-y-5 border border-primary/30 bg-card p-6" data-testid="section-google-business-reviews">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-widest">Reseñas de Google Business Profile</h2>
            </div>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
              Sincroniza la ficha seleccionada en Configuración de APIs. Las reseñas nuevas nunca se publican automáticamente: primero debes aprobarlas.
            </p>
          </div>
          <Button type="button" onClick={() => syncGoogleReviews.mutate()} disabled={syncGoogleReviews.isPending} className="rounded-none uppercase tracking-widest">
            {syncGoogleReviews.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            {syncGoogleReviews.isPending ? "Sincronizando…" : "Sincronizar Google"}
          </Button>
        </div>
        {syncGoogleReviews.error && <p className="text-xs text-destructive">{(syncGoogleReviews.error as Error).message}</p>}
        {googleReviews.error && <p className="text-xs text-muted-foreground">Conecta Google Business Profile para cargar sus reseñas.</p>}
        {googleReviews.isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando reseñas sincronizadas…</p>
        ) : googleRows.length === 0 ? (
          <p className="border border-dashed border-border p-5 text-sm text-muted-foreground">Todavía no hay reseñas sincronizadas desde Google.</p>
        ) : (
          <div className="divide-y divide-border border border-border">
            {googleRows.map((review: {
              id: number;
              reviewerName?: string | null;
              starRating: number;
              comment?: string | null;
              moderationStatus: string;
              reviewUpdatedAt?: string | null;
            }) => (
              <article key={review.id} className="flex flex-col gap-4 p-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <strong className="text-sm">{review.reviewerName || "Google customer"}</strong>
                    <span className="flex items-center gap-0.5 text-primary" aria-label={`${review.starRating} de 5 estrellas`}>
                      {Array.from({ length: review.starRating }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-current" />)}
                    </span>
                    <span className="border border-border px-2 py-1 text-[10px] uppercase tracking-wider">{moderationLabel(review.moderationStatus)}</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{review.comment || "Sin comentario escrito."}</p>
                  {review.reviewUpdatedAt && <p className="mt-2 text-[11px] text-muted-foreground">Actualizada: {new Date(review.reviewUpdatedAt).toLocaleDateString("es-US")}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => moderateGoogleReview.mutate({ id: review.id, moderationStatus: "approved" })} className="border border-border p-2 text-green-600 hover:bg-green-500/10" title="Aprobar y mostrar en el sitio"><CheckCircle2 className="h-4 w-4" /></button>
                  <button type="button" onClick={() => moderateGoogleReview.mutate({ id: review.id, moderationStatus: "pending" })} className="border border-border p-2 text-primary hover:bg-primary/10" title="Dejar pendiente"><Eye className="h-4 w-4" /></button>
                  <button type="button" onClick={() => moderateGoogleReview.mutate({ id: review.id, moderationStatus: "hidden" })} className="border border-border p-2 text-muted-foreground hover:text-destructive" title="Ocultar"><XCircle className="h-4 w-4" /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border bg-background/50 text-[10px] uppercase tracking-widest text-muted-foreground"><tr><th className="px-5 py-3">Cliente</th><th className="px-5 py-3">Estado</th><th className="px-5 py-3">Creada</th><th className="px-5 py-3 text-right">Acciones</th></tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map((row: { id: number; customerName: string; customerEmail?: string | null; customerPhone?: string | null; status: string; createdAt: string; reviewUrl?: string; isPublished?: boolean }) => (
              <tr key={row.id}>
                <td className="px-5 py-4"><div className="font-semibold">{row.customerName}</div><div className="text-xs text-muted-foreground">{row.customerEmail || row.customerPhone || "Sin contacto"}</div></td>
                <td className="px-5 py-4"><span className="border border-border px-2 py-1 text-[10px] uppercase tracking-wider">{statusLabel(row.status)}</span></td>
                <td className="px-5 py-4 text-xs text-muted-foreground">{new Date(row.createdAt).toLocaleDateString("es-US")}</td>
                <td className="px-5 py-4"><div className="flex justify-end gap-2">
                  {row.reviewUrl && <>
                    <button type="button" onClick={() => void copyReviewLink(row.reviewUrl!)} className="border border-border p-2 text-muted-foreground hover:text-primary" title="Copiar enlace de reseña" aria-label={`Copiar enlace de reseña de ${row.customerName}`}><Copy className="h-4 w-4" /></button>
                    <button type="button" onClick={() => void shareReviewLink(row.reviewUrl!)} className="border border-border p-2 text-muted-foreground hover:text-primary" title="Compartir enlace de reseña" aria-label={`Compartir enlace de reseña de ${row.customerName}`}><Share2 className="h-4 w-4" /></button>
                  </>}
                  <a href={row.reviewUrl} target="_blank" rel="noreferrer" className="border border-border p-2 text-muted-foreground hover:text-primary" title="Abrir enlace"><LinkIcon className="h-4 w-4" /></a>
                  {row.status !== "review_received" && row.status !== "submitted" && <button type="button" onClick={() => update.mutate({ id: row.id, body: { status: "review_received" } })} className="border border-border p-2 text-green-600 hover:bg-green-500/10" title="Marcar reseña recibida"><CheckCircle2 className="h-4 w-4" /></button>}
                  {(row.status === "submitted" || row.status === "review_received") && <button type="button" onClick={() => update.mutate({ id: row.id, body: { status: row.status, isPublished: !row.isPublished } })} className="border border-border p-2 text-primary hover:bg-primary/10" title="Publicar en inicio"><Eye className="h-4 w-4" /></button>}
                  {row.status !== "opted_out" && <button type="button" onClick={() => update.mutate({ id: row.id, body: { status: "opted_out" } })} className="border border-border p-2 text-muted-foreground hover:text-destructive" title="Cerrar solicitud"><XCircle className="h-4 w-4" /></button>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!requests.isLoading && rows.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Todavía no hay solicitudes de reseña.</p>}
      </section>
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Star className="h-4 w-4 text-primary" /> Las llamadas y mensajes se gestionan manualmente desde Google Voice.</div>
    </div>
  );
}