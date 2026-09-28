import { useState } from "react";
import { ArrowUpRight, Bot, CalendarDays, ClipboardList, Copy, LoaderCircle, MessageSquareText, Send } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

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

type AdminAssistantProps = {
  onSessionExpired?: () => void;
};

const SUGGESTIONS = [
  { label: "Cotizaciones pendientes", prompt: "Resume las cotizaciones pendientes y dime cuáles necesitan atención.", icon: ClipboardList },
  { label: "Agenda de visitas", prompt: "Resume las próximas visitas confirmadas y cualquier pendiente de agenda.", icon: CalendarDays },
  { label: "Conversaciones nuevas", prompt: "Resume las conversaciones sin leer y sugiere el siguiente paso.", icon: MessageSquareText },
];

function SecretaryAvatar() {
  return (
    <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[#c9a66b]/60 bg-[#292722] text-[#c9a66b]">
      <span className="absolute inset-1 border border-[#c9a66b]/30 motion-safe:animate-pulse" aria-hidden="true" />
      <Bot className="relative h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
      <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-[#1a1714] bg-[#6d9a73]" />
    </span>
  );
}

export default function AdminAssistant({ onSessionExpired }: AdminAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Soy Laura, la secretaria del panel. Puedo resumir cotizaciones, clientes, conversaciones y citas usando los datos actuales. También preparo borradores y propuestas; no envío ni guardo cambios.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const sendMessage = async (rawMessage = input) => {
    const message = rawMessage.trim();
    if (message.length < 2 || loading) return;
    const history = messages.slice(-8).map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setLoading(true);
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
      if (!response.ok) throw new Error(payload.error ?? "Laura no está disponible en este momento.");
      const result = payload as AdminAssistantResult;
      if (typeof result.reply !== "string" || !result.reply.trim()) {
        throw new Error("La respuesta de Laura llegó incompleta. Inténtalo de nuevo.");
      }
      setMessages((current) => [...current, { role: "assistant", content: result.reply, result }]);
    } catch (sendError) {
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
        <SecretaryAvatar />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Laura · Asistente administrativa</p>
          <h2 className="mt-2 text-lg font-semibold text-[#f4ede3]">Resúmenes, citas y seguimiento</h2>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-[#a79b89]">
            Consulta datos recientes y totales actuales. Los borradores y cambios sugeridos quedan para tu revisión; Laura no envía mensajes ni modifica registros.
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
                    <Bot className="h-3.5 w-3.5" strokeWidth={1.7} /> Laura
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
              <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#c9a66b]" /> Laura está revisando los datos…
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
          <label className="sr-only" htmlFor="admin-assistant-message">Mensaje para Laura</label>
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