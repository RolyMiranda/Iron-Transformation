import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CalendarDays, ClipboardList, Copy, LoaderCircle, MessageSquareText, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { SoldadorAvatar, type SoldadorAvatarState } from "@workspace/iron-transformation-design-system/components/soldador-avatar";
import { adminApiUrl } from "@/lib/admin-api";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";

type AdminAssistantResult = {
  reply: string;
  suggestedPath?: string | null;
  suggestedLabel?: string | null;
  draftReply?: string | null;
  proposedChange?: string | null;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  result?: AdminAssistantResult;
};

type MiaKnowledgeEntry = {
  id: string;
  title: string;
  content: string;
  audience: "public" | "admin";
};

type AdminAssistantProps = {
  onSessionExpired?: () => void;
};

const SUGGESTIONS = [
  { label: "Cotizaciones pendientes", prompt: "Resume las cotizaciones pendientes y dime cuáles necesitan atención.", icon: ClipboardList },
  { label: "Agenda de visitas", prompt: "Resume las próximas visitas confirmadas y cualquier pendiente de agenda.", icon: CalendarDays },
  { label: "Conversaciones nuevas", prompt: "Resume las conversaciones sin leer y sugiere el siguiente paso.", icon: MessageSquareText },
];

export default function AdminAssistant({ onSessionExpired }: AdminAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Soy Mía, la secretaria del panel. Puedo resumir cotizaciones, clientes, conversaciones y citas usando los datos actuales. También preparo borradores y propuestas; no envío ni guardo cambios.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [avatarState, setAvatarState] = useState<SoldadorAvatarState>("greeting");
  const greetingTimerRef = useRef<number | null>(null);
  const talkingTimerRef = useRef<number | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [knowledgeEntries, setKnowledgeEntries] = useState<MiaKnowledgeEntry[]>([]);
  const [knowledgeTitle, setKnowledgeTitle] = useState("");
  const [knowledgeContent, setKnowledgeContent] = useState("");
  const [knowledgeAudience, setKnowledgeAudience] = useState<MiaKnowledgeEntry["audience"]>("admin");
  const [editingKnowledgeId, setEditingKnowledgeId] = useState<string | null>(null);
  const [knowledgeBusy, setKnowledgeBusy] = useState(false);
  const [knowledgeError, setKnowledgeError] = useState("");

  useEffect(() => {
    greetingTimerRef.current = window.setTimeout(() => setAvatarState("idle"), 2400);
    return () => {
      if (greetingTimerRef.current !== null) window.clearTimeout(greetingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (talkingTimerRef.current !== null) window.clearTimeout(talkingTimerRef.current);
    if (!loading && avatarState === "talking") {
      talkingTimerRef.current = window.setTimeout(() => setAvatarState("idle"), 2400);
    }
    return () => {
      if (talkingTimerRef.current !== null) window.clearTimeout(talkingTimerRef.current);
    };
  }, [avatarState, loading]);

  const loadKnowledge = async () => {
    try {
      const response = await fetch(adminApiUrl("/admin/assistant/knowledge"), {
        credentials: "include",
        cache: "no-store",
      });
      if (response.status === 401) {
        onSessionExpired?.();
        throw new Error("La sesión administrativa expiró.");
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "No se pudo cargar el conocimiento de Mía.");
      setKnowledgeEntries(Array.isArray(payload.entries) ? payload.entries : []);
    } catch (loadError) {
      setKnowledgeError(loadError instanceof Error ? loadError.message : "No se pudo cargar el conocimiento de Mía.");
    }
  };

  useEffect(() => {
    void loadKnowledge();
  }, []);

  const resetKnowledgeForm = () => {
    setKnowledgeTitle("");
    setKnowledgeContent("");
    setKnowledgeAudience("admin");
    setEditingKnowledgeId(null);
  };

  const saveKnowledge = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (knowledgeBusy) return;
    setKnowledgeBusy(true);
    setKnowledgeError("");
    try {
      const endpoint = editingKnowledgeId
        ? `/admin/assistant/knowledge/${encodeURIComponent(editingKnowledgeId)}`
        : "/admin/assistant/knowledge";
      const response = await fetch(adminApiUrl(endpoint), {
        method: editingKnowledgeId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: knowledgeTitle,
          content: knowledgeContent,
          audience: knowledgeAudience,
        }),
      });
      if (response.status === 401) {
        onSessionExpired?.();
        throw new Error("La sesión administrativa expiró.");
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "No se pudo guardar la nota.");
      resetKnowledgeForm();
      await loadKnowledge();
    } catch (saveError) {
      setKnowledgeError(saveError instanceof Error ? saveError.message : "No se pudo guardar la nota.");
    } finally {
      setKnowledgeBusy(false);
    }
  };

  const editKnowledge = (entry: MiaKnowledgeEntry) => {
    setEditingKnowledgeId(entry.id);
    setKnowledgeTitle(entry.title);
    setKnowledgeContent(entry.content);
    setKnowledgeAudience(entry.audience);
    setKnowledgeError("");
  };

  const removeKnowledge = async (entry: MiaKnowledgeEntry) => {
    if (!window.confirm(`¿Eliminar la nota “${entry.title}” del conocimiento de Mía?`)) return;
    setKnowledgeBusy(true);
    setKnowledgeError("");
    try {
      const response = await fetch(adminApiUrl(`/admin/assistant/knowledge/${encodeURIComponent(entry.id)}`), {
        method: "DELETE",
        credentials: "include",
      });
      if (response.status === 401) {
        onSessionExpired?.();
        throw new Error("La sesión administrativa expiró.");
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "No se pudo eliminar la nota.");
      if (editingKnowledgeId === entry.id) resetKnowledgeForm();
      await loadKnowledge();
    } catch (deleteError) {
      setKnowledgeError(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar la nota.");
    } finally {
      setKnowledgeBusy(false);
    }
  };

  const sendMessage = async (rawMessage = input) => {
    const message = rawMessage.trim();
    if (message.length < 2 || loading) return;
    if (greetingTimerRef.current !== null) {
      window.clearTimeout(greetingTimerRef.current);
      greetingTimerRef.current = null;
    }
    const history = messages.slice(-8).map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setLoading(true);
    setAvatarState("thinking");
    setError("");
    setCopied("");

    try {
      const response = await fetch(adminApiUrl("/admin/assistant"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({
          message,
          currentPath: window.location.pathname,
          history,
        }),
      });
      if (response.status === 401) {
        onSessionExpired?.();
        throw new Error("La sesión administrativa expiró. Inicia sesión nuevamente.");
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Mía no está disponible en este momento.");
      const result = payload as AdminAssistantResult;
      if (typeof result.reply !== "string" || !result.reply.trim()) {
        throw new Error("La respuesta de Mía llegó incompleta. Inténtalo de nuevo.");
      }
      setMessages((current) => [...current, { role: "assistant", content: result.reply, result }]);
      setAvatarState("talking");
    } catch (sendError) {
      setAvatarState("idle");
      const messageText = sendError instanceof Error ? sendError.message : "No se pudo enviar el mensaje.";
      setError(messageText);
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setError("No se pudo copiar. Selecciona el texto del borrador y cópialo manualmente.");
    }
  };

  return (
    <section className="space-y-5" aria-label="Secretaria de administración">
      <div className="flex items-start gap-4 border border-[#38342e] bg-[#242321] p-5 sm:p-6">
        <SoldadorAvatar state={avatarState} size="small" className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Mía · Asistente administrativa</p>
          <h2 className="mt-2 text-lg font-semibold text-[#f4ede3]">Resúmenes, citas y seguimiento</h2>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-[#a79b89]">
            Consulta datos recientes y totales actuales. Los borradores y cambios sugeridos quedan para tu revisión; Mía no envía mensajes ni modifica registros.
          </p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {SUGGESTIONS.map(({ label, prompt, icon: Icon }) => (
          <button
            key={label}
            type="button"
            onClick={() => void sendMessage(prompt)}
            disabled={loading}
            className="flex min-h-16 items-center gap-3 border border-[#38342e] bg-[#242321] px-4 py-3 text-left text-xs font-medium text-[#ded5c8] transition-colors hover:border-[#c9a66b]/60 hover:bg-[#292722] disabled:cursor-wait disabled:opacity-50"
          >
            <Icon className="h-4 w-4 shrink-0 text-[#c9a66b]" strokeWidth={1.6} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <details className="border border-border bg-card" data-testid="mia-knowledge-panel">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span>
            <span className="block text-sm font-semibold text-foreground">Enseñarle a Mía</span>
            <span className="mt-1 block text-xs text-muted-foreground">{knowledgeEntries.length} notas guardadas</span>
          </span>
          <span className="text-xs font-semibold text-primary">Administrar conocimiento</span>
        </summary>
        <div className="space-y-4 border-t border-border p-4">
          <p className="max-w-3xl text-xs leading-5 text-muted-foreground">
            Guarda reglas y datos aprobados para mejorar las respuestas. “Público” también se comparte con el chat del sitio; “Solo panel” queda únicamente para Mía en administración. No incluyas datos personales de clientes.
          </p>
          <form className="grid gap-3 md:grid-cols-2" onSubmit={(event) => void saveKnowledge(event)}>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-foreground">Título</span>
              <Input
                value={knowledgeTitle}
                onChange={(event) => setKnowledgeTitle(event.target.value)}
                required
                minLength={2}
                maxLength={120}
                placeholder="Ej.: Cómo explicamos las visitas"
                data-testid="input-mia-knowledge-title"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-foreground">Quién puede usar esta nota</span>
              <select
                value={knowledgeAudience}
                onChange={(event) => setKnowledgeAudience(event.target.value as MiaKnowledgeEntry["audience"])}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                data-testid="select-mia-knowledge-audience"
              >
                <option value="admin">Solo panel</option>
                <option value="public">Público y panel</option>
              </select>
            </label>
            <label className="space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-foreground">Regla o información aprobada</span>
              <Textarea
                value={knowledgeContent}
                onChange={(event) => setKnowledgeContent(event.target.value)}
                required
                minLength={3}
                maxLength={1000}
                rows={3}
                placeholder="Escribe qué debe recordar o cómo debe responder Mía."
                data-testid="textarea-mia-knowledge-content"
              />
            </label>
            {knowledgeError && <p className="text-sm text-destructive md:col-span-2" role="alert">{knowledgeError}</p>}
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" disabled={knowledgeBusy} data-testid="button-save-mia-knowledge">
                {knowledgeBusy ? <LoaderCircle className="animate-spin" /> : editingKnowledgeId ? <Pencil /> : <Plus />}
                {editingKnowledgeId ? "Guardar cambios" : "Guardar para Mía"}
              </Button>
              {editingKnowledgeId && (
                <Button type="button" variant="outline" onClick={resetKnowledgeForm} disabled={knowledgeBusy}>
                  <X /> Cancelar
                </Button>
              )}
            </div>
          </form>
          {knowledgeEntries.length > 0 && (
            <ul className="space-y-2" aria-label="Notas guardadas para Mía">
              {knowledgeEntries.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 border border-border bg-background p-3" data-testid={`mia-knowledge-entry-${entry.id}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{entry.title}</p>
                      <span className="rounded border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {entry.audience === "public" ? "Público y panel" : "Solo panel"}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">{entry.content}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button type="button" variant="outline" size="icon" aria-label={`Editar ${entry.title}`} onClick={() => editKnowledge(entry)} disabled={knowledgeBusy}>
                      <Pencil />
                    </Button>
                    <Button type="button" variant="outline" size="icon" aria-label={`Eliminar ${entry.title}`} onClick={() => void removeKnowledge(entry)} disabled={knowledgeBusy}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      <div className="overflow-hidden border border-[#38342e] bg-[#201f1d]">
        <div className="max-h-[min(58vh,560px)] min-h-[280px] space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
          {messages.map((message, index) => (
            <div key={`${message.role}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[min(100%,680px)] border px-4 py-3 ${
                message.role === "user"
                  ? "border-[#c9a66b]/30 bg-[#292722] text-[#f4ede3]"
                  : "border-[#38342e] bg-[#242321] text-[#ded5c8]"
              }`}>
                {message.role === "assistant" && (
                  <div className="mb-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#c9a66b]">
                    <SoldadorAvatar state="idle" size="mini" /> Mía
                  </div>
                )}
                <p className="whitespace-pre-wrap text-[13px] leading-6">{message.content}</p>
                {message.result?.draftReply && (
                  <div className="mt-4 border-l-2 border-[#c9a66b] bg-[#1a1917] p-3">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-[#c9a66b]">Borrador · no enviado</p>
                      <button
                        type="button"
                        onClick={() => void copyText(message.result!.draftReply!, "borrador")}
                        className="flex shrink-0 items-center gap-1.5 text-[10px] text-[#a79b89] hover:text-[#f4ede3]"
                      >
                        <Copy className="h-3 w-3" /> {copied === "borrador" ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-5 text-[#ded5c8]">{message.result.draftReply}</p>
                  </div>
                )}
                {message.result?.proposedChange && (
                  <div className="mt-4 border-l-2 border-[#d4776f] bg-[#1a1917] p-3">
                    <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-[#d4776f]">Propuesta · sin aplicar</p>
                    <p className="whitespace-pre-wrap text-xs leading-5 text-[#ded5c8]">{message.result.proposedChange}</p>
                  </div>
                )}
                {message.result?.suggestedPath && message.result.suggestedLabel && (
                  <button
                    type="button"
                    onClick={() => window.location.assign(message.result!.suggestedPath!)}
                    className="mt-4 inline-flex items-center gap-2 border border-[#c9a66b]/50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#c9a66b] transition-colors hover:bg-[#c9a66b]/10"
                  >
                    Abrir {message.result.suggestedLabel}
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-[11px] text-[#a79b89]" role="status">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#c9a66b]" /> Mía está revisando los datos…
            </div>
          )}
        </div>

        {error && <p className="border-t border-[#38342e] px-4 py-3 text-xs text-[#d4776f]" role="alert">{error}</p>}
        <form
          className="flex items-end gap-2 border-t border-[#38342e] bg-[#242321] p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage();
          }}
        >
          <label className="sr-only" htmlFor="admin-assistant-message">Mensaje para Mía</label>
          <textarea
            id="admin-assistant-message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendMessage();
              }
            }}
            maxLength={600}
            rows={2}
            placeholder="Pregunta por clientes, cotizaciones, conversaciones o citas…"
            className="min-h-11 flex-1 resize-y border border-[#38342e] bg-[#1a1917] px-3 py-2 text-xs leading-5 text-[#f4ede3] outline-none placeholder:text-[#716a5f] focus:border-[#c9a66b]/70"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#c9a66b] text-[#1a1714] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Enviar mensaje"
          >
            <Send className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </form>
        <p className="px-4 pb-3 text-[9px] text-[#716a5f]">
          Enter para enviar · Shift+Enter para nueva línea · Los datos personales de contacto se omiten de los resúmenes de IA.
        </p>
      </div>
    </section>
  );
}