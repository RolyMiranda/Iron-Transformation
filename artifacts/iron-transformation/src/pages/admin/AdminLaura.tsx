import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight, CircleAlert, Loader2, MessageCircle, RefreshCw, Save, Send, UserRound } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type LauraSettings = {
  enabled: boolean;
  replyEn: string;
  replyEs: string;
};

type HandoffNotification = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
};

type ConversationSummary = {
  id: number;
  publicId: string;
  status: string;
  language: string;
  adminUnread: boolean;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  city?: string | null;
  lastMessagePreview?: string | null;
  lastMessageAt?: string | null;
  createdAt: string;
  messageCount: number;
};

type ThreadMessage = {
  id: number;
  role: "user" | "assistant";
  source: "visitor" | "laura" | "admin";
  content: string;
  createdAt: string;
};

type ConversationThread = {
  conversation: ConversationSummary;
  messages: ThreadMessage[];
};

const DEFAULT_SETTINGS: LauraSettings = {
  enabled: true,
  replyEn: "Of course — I can connect you with someone from our workshop. Call us at +1 (813) 797-2316, or share your name and phone here and our team will follow up during business hours.",
  replyEs: "Claro — puedo conectarte con una persona de nuestro taller. Llámanos al +1 (813) 797-2316, o comparte tu nombre y teléfono aquí y nuestro equipo te contactará durante el horario de atención.",
};

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Hace un momento";
  return new Intl.DateTimeFormat("es-US", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function AdminLaura() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<LauraSettings>(DEFAULT_SETTINGS);
  const [requests, setRequests] = useState<HandoffNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [thread, setThread] = useState<ConversationThread | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [replySaving, setReplySaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsResponse, notificationsResponse, conversationsResponse] = await Promise.all([
        fetch(`${BASE}/api/chat/handoff-settings`, { credentials: "include" }),
        fetch(`${BASE}/api/admin/notifications?limit=40&category=laura`, { credentials: "include" }),
        fetch(`${BASE}/api/admin/chat/conversations?limit=60`, { credentials: "include" }),
      ]);
      if (!settingsResponse.ok || !notificationsResponse.ok || !conversationsResponse.ok) throw new Error("No se pudo cargar la configuración de Laura.");
      const saved = await settingsResponse.json();
      const notificationPayload = await notificationsResponse.json();
      const conversationsPayload = await conversationsResponse.json();
      const nextConversations = Array.isArray(conversationsPayload.conversations) ? conversationsPayload.conversations : [];
      setSettings({
        enabled: saved.enabled !== false,
        replyEn: saved.replyEn || DEFAULT_SETTINGS.replyEn,
        replyEs: saved.replyEs || DEFAULT_SETTINGS.replyEs,
      });
      setRequests(Array.isArray(notificationPayload.notifications) ? notificationPayload.notifications : []);
      setConversations(nextConversations);
      const requestedConversation = new URLSearchParams(window.location.search).get("conversation");
      if (requestedConversation && nextConversations.some((conversation: ConversationSummary) => conversation.publicId === requestedConversation)) {
        setMobileThreadOpen(true);
      }
      setSelectedConversationId((current) => {
        if (requestedConversation && nextConversations.some((conversation: ConversationSummary) => conversation.publicId === requestedConversation)) return requestedConversation;
        if (current && nextConversations.some((conversation: ConversationSummary) => conversation.publicId === current)) return current;
        return nextConversations[0]?.publicId ?? null;
      });
    } catch (error) {
      toast({
        title: "No se pudo cargar Laura",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadThread = useCallback(async (publicId: string) => {
    setThreadLoading(true);
    try {
      const response = await fetch(`${BASE}/api/admin/chat/conversations/${encodeURIComponent(publicId)}`, { credentials: "include" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "No se pudo cargar la conversación.");
      setThread(payload);
      setConversations((current) => current.map((conversation) =>
        conversation.publicId === publicId ? { ...conversation, adminUnread: false } : conversation,
      ));
    } catch (error) {
      toast({
        title: "No se pudo cargar el hilo",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setThreadLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (selectedConversationId) void loadThread(selectedConversationId);
    else setThread(null);
  }, [loadThread, selectedConversationId]);

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedConversationId || !reply.trim() || replySaving) return;
    setReplySaving(true);
    try {
      const response = await fetch(`${BASE}/api/admin/chat/conversations/${encodeURIComponent(selectedConversationId)}/reply`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: reply }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "No se pudo enviar la respuesta.");
      if (payload.message) {
        setThread((current) => current ? { ...current, messages: [...current.messages, payload.message] } : current);
        setConversations((current) => current.map((conversation) =>
          conversation.publicId === selectedConversationId
            ? { ...conversation, adminUnread: false, lastMessagePreview: payload.message.content, lastMessageAt: payload.message.createdAt, messageCount: conversation.messageCount + 1 }
            : conversation,
        ));
      }
      setReply("");
      toast({ title: "Respuesta enviada", description: "El visitante la verá en su conversación." });
    } catch (error) {
      toast({
        title: "No se pudo enviar",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setReplySaving(false);
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`${BASE}/api/chat/handoff-settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "No se pudo guardar la configuración.");
      setSettings(payload);
      toast({
        title: "Respuesta automática guardada",
        description: payload.enabled ? "Laura responderá las solicitudes explícitas de hablar con el taller." : "La respuesta automática quedó pausada.",
      });
    } catch (error) {
      toast({
        title: "No se pudo guardar",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
            <MessageCircle className="h-3.5 w-3.5" /> Conversaciones
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Laura IA</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Configura cómo Laura responde cuando una persona pide hablar directamente con alguien del taller y revisa esas solicitudes desde un solo lugar.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 border border-border px-4 text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Actualizar
        </button>
      </header>

      <section className="border border-border bg-card">
        <div className="border-b border-border px-6 py-5">
          <div className="flex items-center gap-3">
            <MessageCircle className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-semibold">Bandeja de conversaciones</h2>
              <p className="mt-1 text-sm text-muted-foreground">Toca una conversación para leer el historial completo y responder desde el mismo hilo.</p>
            </div>
          </div>
        </div>
        <div className="grid min-h-[520px] lg:grid-cols-[minmax(260px,0.38fr)_minmax(0,0.62fr)]">
          <div className={`${mobileThreadOpen ? "hidden lg:block" : "block"} border-b border-border lg:border-b-0 lg:border-r`}>
            {loading ? (
              <div className="space-y-3 p-4">
                {[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse bg-secondary" />)}
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <CircleAlert className="mx-auto h-7 w-7 text-muted-foreground/50" />
                <p className="mt-3 text-sm font-semibold">No hay conversaciones todavía</p>
                <p className="mt-1 text-xs text-muted-foreground">Los mensajes nuevos de Laura aparecerán aquí.</p>
              </div>
            ) : (
              <div className="max-h-[520px] overflow-y-auto">
                {conversations.map((conversation) => (
                  <button
                    key={conversation.publicId}
                    type="button"
                    onClick={() => {
                      setSelectedConversationId(conversation.publicId);
                      setMobileThreadOpen(true);
                    }}
                    aria-pressed={selectedConversationId === conversation.publicId}
                    className={`w-full border-b border-border px-4 py-4 text-left transition-colors hover:bg-secondary/60 ${selectedConversationId === conversation.publicId ? "bg-primary/[0.08]" : ""}`}
                    data-testid={`button-conversation-${conversation.publicId}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{conversation.customerName || "Visitante del sitio"}</p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">
                          {conversation.language === "es" ? "Español" : "English"} · {conversation.messageCount} mensajes
                        </p>
                      </div>
                      {conversation.adminUnread && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" title="Sin leer" />}
                    </div>
                    <div className="mt-2 flex items-start gap-2">
                      <p className="min-w-0 flex-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{conversation.lastMessagePreview || "Sin mensajes"}</p>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-primary lg:hidden" aria-hidden="true" />
                    </div>
                    <time className="mt-2 block text-[10px] uppercase tracking-wider text-muted-foreground/60">
                      {formatTime(conversation.lastMessageAt || conversation.createdAt)}
                    </time>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className={`${mobileThreadOpen ? "flex" : "hidden lg:flex"} min-h-[520px] min-w-0 flex-col`}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setMobileThreadOpen(false)}
              className="-ml-2 min-h-11 justify-start gap-2 px-2 text-xs font-bold uppercase tracking-widest text-primary lg:hidden"
              data-testid="button-back-to-conversations"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Todas las conversaciones
            </Button>
            {!selectedConversationId ? (
              <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-muted-foreground">Selecciona una conversación para comenzar.</div>
            ) : threadLoading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando hilo…</div>
            ) : !thread ? (
              <div className="flex flex-1 items-center justify-center gap-2 px-6 text-center text-sm text-destructive"><CircleAlert className="h-4 w-4" /> No se pudo cargar este hilo.</div>
            ) : (
              <>
                <div className="border-b border-border px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{thread.conversation.customerName || "Visitante del sitio"}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[thread.conversation.customerEmail, thread.conversation.customerPhone, thread.conversation.city].filter(Boolean).join(" · ") || "Sin datos de contacto"}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-primary">{thread.conversation.language === "es" ? "Español" : "English"}</span>
                  </div>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
                  {thread.messages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Este hilo todavía no tiene mensajes.</p>
                  ) : thread.messages.map((message) => (
                    <div key={message.id} className={`flex ${message.source === "visitor" ? "justify-start" : "justify-end"}`}>
                      <div className={`max-w-[85%] border px-3 py-2 ${message.source === "visitor" ? "border-border bg-background" : message.source === "admin" ? "border-primary/30 bg-primary/10" : "border-blue-500/20 bg-blue-500/5"}`}>
                        <div className="mb-1 flex items-center justify-between gap-4 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          <span>{message.source === "visitor" ? (thread.conversation.customerName || "Visitante") : message.source === "admin" ? "Tú" : "Laura"}</span>
                          <time>{formatTime(message.createdAt)}</time>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendReply} className="flex gap-2 border-t border-border p-4">
                  <textarea
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Escribe una respuesta para el visitante…"
                    rows={2}
                    maxLength={4000}
                    className="min-w-0 flex-1 resize-none border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    data-testid="textarea-admin-chat-reply"
                  />
                  <button type="submit" disabled={replySaving || !reply.trim()} className="inline-flex h-10 shrink-0 items-center gap-2 self-end bg-primary px-4 text-xs font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50" data-testid="button-send-admin-chat-reply">
                    {replySaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Enviar
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </section>

      <form onSubmit={save} className="space-y-6">
        <section className="border border-border bg-card">
          <div className="flex flex-col gap-5 border-b border-border p-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center ${settings.enabled ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Conexión con una persona</h2>
                <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
                  Cuando el visitante escriba que quiere hablar con una persona, Laura enviará esta respuesta de inmediato y creará una alerta en el canal de Laura.
                </p>
              </div>
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-3 text-xs font-bold uppercase tracking-widest">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))}
                className="h-4 w-4 accent-primary"
              />
              {settings.enabled ? "Activo" : "Pausado"}
            </label>
          </div>
          <div className="grid gap-6 p-6 lg:grid-cols-2">
            <label className="space-y-2 text-xs font-bold uppercase tracking-widest">
              Respuesta en inglés
              <textarea
                value={settings.replyEn}
                onChange={(event) => setSettings((current) => ({ ...current, replyEn: event.target.value }))}
                rows={5}
                minLength={20}
                maxLength={1000}
                required
                className="w-full resize-y border border-border bg-background px-3 py-3 text-sm font-normal normal-case tracking-normal leading-6 outline-none transition-colors focus:border-primary"
              />
              <span className="block text-[11px] font-normal normal-case tracking-normal text-muted-foreground">Incluye teléfono o el siguiente paso que prefieras.</span>
            </label>
            <label className="space-y-2 text-xs font-bold uppercase tracking-widest">
              Respuesta en español
              <textarea
                value={settings.replyEs}
                onChange={(event) => setSettings((current) => ({ ...current, replyEs: event.target.value }))}
                rows={5}
                minLength={20}
                maxLength={1000}
                required
                className="w-full resize-y border border-border bg-background px-3 py-3 text-sm font-normal normal-case tracking-normal leading-6 outline-none transition-colors focus:border-primary"
              />
              <span className="block text-[11px] font-normal normal-case tracking-normal text-muted-foreground">Laura elige el idioma según el mensaje del visitante.</span>
            </label>
          </div>
          <div className="flex justify-end border-t border-border px-6 py-4">
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex h-10 items-center gap-2 bg-primary px-5 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> {saving ? "Guardando…" : "Guardar respuesta"}
            </button>
          </div>
        </section>
      </form>

      <section className="border border-border bg-card">
        <div className="border-b border-border px-6 py-5">
          <div className="flex items-center gap-3">
            <MessageCircle className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-semibold">Solicitudes recientes</h2>
              <p className="mt-1 text-sm text-muted-foreground">Mensajes donde el visitante pidió hablar con una persona del taller.</p>
            </div>
          </div>
        </div>
        {loading ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse bg-secondary" />)}
          </div>
        ) : requests.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-semibold">No hay solicitudes todavía</p>
            <p className="mt-1 text-xs text-muted-foreground">Las nuevas solicitudes aparecerán aquí y en el canal de Laura.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {requests.map((request) => (
              <article key={request.id} className={`flex gap-4 px-6 py-5 ${request.readAt ? "opacity-60" : ""}`}>
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center bg-amber-500/10 text-amber-700">
                  <UserRound className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="text-sm font-semibold">{request.title}</h3>
                    <time className="text-[10px] uppercase tracking-wider text-muted-foreground">{formatTime(request.createdAt)}</time>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{request.body}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}