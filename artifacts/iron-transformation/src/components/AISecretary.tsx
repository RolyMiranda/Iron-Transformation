/**
 * Laura — AI Secretary floating chat widget.
 * Streams responses from the active AI provider via /api/chat (SSE).
 */
import { useState, useRef, useEffect, useCallback } from "react";
import { MessageSquare, X, Send, Phone, Minimize2, ClipboardList, CheckCircle2, Bell, BellRing, Loader2 } from "lucide-react";
import { LocalCaptcha } from "@/components/LocalCaptcha";
import { trackEvent } from "@/lib/analytics";
import { registerPushSubscription, requestAndRegisterPushSubscription, revokePushSubscription } from "@/lib/pushNotifications";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const PHONE = "+1 (813) 797-2316";
const PHONE_TEL = "tel:+18137972316";

interface Message {
  id?: number;
  role: "user" | "assistant";
  content: string;
  source?: "visitor" | "laura" | "admin";
  createdAt?: string;
  streaming?: boolean;
}

const GREETING: Message = {
  role: "assistant",
  content:
    "Hello! I'm Laura, virtual assistant for Iron Transformation. How can I help you today? I can answer questions about our services, pricing process, or schedule a free consultation. 😊\n\n¡Hola! También hablo español — dime en qué puedo ayudarte.",
};
const CONVERSATION_STORAGE_KEY = "iron-transformation:laura-conversation";

export default function AISecretary() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [unread, setUnread] = useState(0);
  const [showLeadForm, setShowLeadForm] = useState(false);
  // Track whether the lead form was already auto-triggered this session
  const leadFormTriggeredRef = useRef(false);
  const [lead, setLead] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    projectType: "",
    city: "",
    notes: "",
  });
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadSaved, setLeadSaved] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaVisible, setCaptchaVisible] = useState(false);
  const [pushStatus, setPushStatus] = useState<"idle" | "working" | "enabled" | "denied" | "error">("idle");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const knownRemoteMessageIdsRef = useRef<Set<number>>(new Set());
  const observedConversationIdRef = useRef<string | null>(null);
  const openRef = useRef(open);

  // Restore the visitor's conversation token. The token is random and does
  // not contain customer data, so it is safe to keep in localStorage.
  useEffect(() => {
    const saved = window.localStorage.getItem(CONVERSATION_STORAGE_KEY);
    if (saved) setConversationId(saved);
  }, []);

  const syncConversation = useCallback(async () => {
    if (!conversationId || loading) return;
    try {
      const response = await fetch(`${BASE}/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`, {
        credentials: "include",
      });
      if (!response.ok) return;
      const payload = await response.json();
      const remoteMessages = Array.isArray(payload?.messages) ? payload.messages as Message[] : [];
      const isInitialSync = observedConversationIdRef.current !== conversationId;
      if (isInitialSync) {
        // Existing replies are history, not new notifications. Only messages
        // discovered after this baseline should increment the unread badge.
        observedConversationIdRef.current = conversationId;
        knownRemoteMessageIdsRef.current.clear();
        setUnread(0);
      }
      const hasNewAdminReply = remoteMessages.some(
        (message) => message.source === "admin" && typeof message.id === "number" && !knownRemoteMessageIdsRef.current.has(message.id),
      );
      remoteMessages.forEach((message) => {
        if (typeof message.id === "number") knownRemoteMessageIdsRef.current.add(message.id);
      });
      // A poll can finish after the visitor opens the panel. Read the current
      // panel state instead of the state captured when the request started.
      if (!isInitialSync && hasNewAdminReply && !openRef.current) {
        setUnread((count) => Math.max(count, 1));
      }
      setMessages((current) => {
        const streamingMessages = current.filter((message) => message.streaming);
        return [GREETING, ...remoteMessages, ...streamingMessages];
      });
    } catch {
      // A temporary polling failure should not interrupt an active chat.
    }
  }, [conversationId, loading]);

  useEffect(() => {
    if (!conversationId) return;
    void syncConversation();
    const interval = window.setInterval(() => void syncConversation(), 8_000);
    return () => window.clearInterval(interval);
  }, [conversationId, syncConversation]);

  useEffect(() => {
    if (!conversationId || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (Notification.permission === "denied") {
      setPushStatus("denied");
      return;
    }
    if (Notification.permission === "granted" && window.localStorage.getItem(`iron-transformation:visitor-push-opt-out:${conversationId}`) !== "true") {
      void registerPushSubscription("visitor", conversationId)
        .then(() => setPushStatus("enabled"))
        .catch(() => setPushStatus("error"));
    }
  }, [conversationId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input when opened
  useEffect(() => {
    openRef.current = open;
    if (open) {
      setUnread(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setLoading(true);

    // Placeholder assistant message (will be streamed into)
    const assistantMsg: Message = { role: "assistant", content: "", streaming: true };
    setMessages((prev) => [...prev, assistantMsg]);

    abortRef.current = new AbortController();

    try {
      const resp = await fetch(`${BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
          ...(conversationId ? { conversationId } : {}),
        }),
        signal: abortRef.current.signal,
      });

      if (!resp.ok || !resp.body) throw new Error("Chat unavailable");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamFinished = false;

      const finishAssistantMessage = (content: string) => {
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last?.role === "assistant" && last.streaming) {
            updated[updated.length - 1] = {
              ...last,
              content: last.content || content,
              streaming: false,
            };
          }
          return updated;
        });
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.error) {
              streamFinished = true;
              finishAssistantMessage(
                "I'm sorry, I'm having trouble connecting right now. Please call us at " +
                  PHONE +
                  " and we'll be happy to help.",
              );
              continue;
            }
            if (data.content) {
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last?.role === "assistant") {
                  updated[updated.length - 1] = {
                    ...last,
                    content: last.content + data.content,
                  };
                }
                return updated;
              });
            }
            if (data.done) {
              streamFinished = true;
              finishAssistantMessage("");
              if (typeof data.conversationId === "string") {
                setConversationId(data.conversationId);
                window.localStorage.setItem(CONVERSATION_STORAGE_KEY, data.conversationId);
              }

              // Auto-show the lead form if Laura signalled it (only once per session)
              if (data.showLeadForm && !leadFormTriggeredRef.current) {
                leadFormTriggeredRef.current = true;
                setShowLeadForm(true);
                // Ensure the chat panel is open so the user sees the form
                setOpen(true);
              }
            }
          } catch {}
        }
      }

      // Never leave the typing indicator behind if the server closes the SSE
      // connection without a final event.
      if (!streamFinished) {
        finishAssistantMessage(
          "I'm sorry, the response was interrupted. Please call us at " +
            PHONE +
            " and we'll be happy to help.",
        );
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last?.role === "assistant" && last.streaming) {
            updated[updated.length - 1] = {
              role: "assistant",
              content: "I'm sorry, I'm having trouble connecting right now. Please call us at " + PHONE + " and we'll be happy to help.",
              streaming: false,
            };
          }
          return updated;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [conversationId, input, loading, messages]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const enableVisitorPush = async () => {
    if (!conversationId) return;
    setPushStatus("working");
    try {
      await requestAndRegisterPushSubscription("visitor", conversationId);
      window.localStorage.removeItem(`iron-transformation:visitor-push-opt-out:${conversationId}`);
      setPushStatus("enabled");
    } catch {
      setPushStatus(Notification.permission === "denied" ? "denied" : "error");
    }
  };

  const disableVisitorPush = async () => {
    if (!conversationId) return;
    setPushStatus("working");
    try {
      await revokePushSubscription("visitor", conversationId);
      window.localStorage.setItem(`iron-transformation:visitor-push-opt-out:${conversationId}`, "true");
      setPushStatus("idle");
    } catch {
      setPushStatus("error");
    }
  };

  const submitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captchaVisible) {
      setCaptchaVisible(true);
      return;
    }
    setLeadSaving(true);
    try {
      // Send the full chat history alongside the lead data so it's stored in the quote record
      const chatHistory = messages
        .filter((m) => !m.streaming)
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await fetch(`${BASE}/api/chat/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...lead, chatHistory, captchaToken, captchaAnswer, conversationId }),
      });
      if (!response.ok) throw new Error("Unable to save lead");
      setLeadSaved(true);
       trackEvent("quote_submitted", { page_source: "sofia-chat", project_type: lead.projectType });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Thank you — your request is with our team. We'll contact you at your preferred number to arrange your free consultation.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `I couldn't save the request right now. Please call us at ${PHONE}.`,
        },
      ]);
    } finally {
      setLeadSaving(false);
    }
  };

  return (
    <>
      {/* ── Chat panel ─────────────────────────────────────────────────── */}
      <div
        className={`fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] right-6 z-50 w-[360px] max-w-[calc(100vw-2rem)] flex flex-col shadow-2xl border border-border transition-all duration-300 origin-bottom-right md:bottom-24 ${
          open ? "opacity-100 scale-100 pointer-events-auto" : "opacity-0 scale-95 pointer-events-none"
        }`}
        style={{ maxHeight: "520px", backgroundColor: "hsl(var(--background))" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border"
          style={{ backgroundColor: "hsl(40 6% 10%)" }}>
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-9 h-9 rounded-none bg-primary flex items-center justify-center text-primary-foreground font-display font-bold text-sm">
                S
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-400 border-2 border-[#1C1B19] rounded-full" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Laura</p>
              <p className="text-[10px] text-white/50 uppercase tracking-widest">Iron Transformation · AI Assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {conversationId && typeof window !== "undefined" && "Notification" in window && "PushManager" in window && (
              pushStatus === "enabled" ? (
                <button
                  type="button"
                  onClick={() => void disableVisitorPush()}
                  className="p-1 text-primary transition-colors hover:text-primary/70"
                  title={unread > 0 ? "Tienes una respuesta nueva. Toca para desactivar avisos." : "Avisos activados. Toca para desactivarlos."}
                  aria-label={unread > 0 ? "Respuesta nueva; desactivar avisos" : "Avisos activados; desactivar avisos"}
                  data-testid="button-disable-chat-push"
                >
                  {unread > 0 ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void enableVisitorPush()}
                  disabled={pushStatus === "working" || pushStatus === "denied"}
                  className="p-1 text-white/60 transition-colors hover:text-primary disabled:opacity-50"
                  title={pushStatus === "denied" ? "Avisos bloqueados en el navegador" : "Avisarme cuando el equipo responda"}
                  aria-label="Activar avisos de respuestas"
                  data-testid="button-enable-chat-push"
                >
                  {pushStatus === "working" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
                </button>
              )
            )}
            <a
              href={PHONE_TEL}
              onClick={() => trackEvent("phone_click", { page_source: "sofia-chat", placement: "header" })}
              className="text-white/60 hover:text-primary transition-colors p-1"
              title={`Call us: ${PHONE}`}
            >
              <Phone className="w-4 h-4" />
            </a>
            <button
              onClick={() => setOpen(false)}
              className="text-white/60 hover:text-white transition-colors p-1"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ minHeight: 0 }}>
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[82%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-foreground border border-border"
                }`}
              >
                {msg.content}
                {msg.streaming && (
                  <span className="inline-flex gap-0.5 ml-1 align-middle">
                    <span className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </span>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Call CTA strip */}
        <div className="px-4 py-2 border-t border-border bg-card flex items-center justify-between">
          <button
            onClick={() => setShowLeadForm((value) => !value)}
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline underline-offset-2"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Get a free quote
          </button>
          <a href={PHONE_TEL} className="text-xs text-muted-foreground hover:text-primary transition-colors">
            Call {PHONE}
          </a>
        </div>

        {showLeadForm && (
          <form onSubmit={submitLead} className="px-4 py-3 border-t border-border space-y-2.5 bg-card overflow-y-auto" style={{ maxHeight: "260px" }}>
            {leadSaved ? (
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle2 className="w-4 h-4" /> Request received — we'll be in touch.
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold text-foreground">Tell us a little about your project</p>
                <input
                  required
                  value={lead.customerName}
                  onChange={(e) => setLead((p) => ({ ...p, customerName: e.target.value }))}
                  placeholder="Your name"
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  required
                  value={lead.customerPhone}
                  onChange={(e) => setLead((p) => ({ ...p, customerPhone: e.target.value }))}
                  placeholder="Phone number"
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  type="email"
                  value={lead.customerEmail}
                  onChange={(e) => setLead((p) => ({ ...p, customerEmail: e.target.value }))}
                  placeholder="Email (optional)"
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  required
                  value={lead.projectType}
                  onChange={(e) => setLead((p) => ({ ...p, projectType: e.target.value }))}
                  placeholder="Project: gate, railing, door…"
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  value={lead.city}
                  onChange={(e) => setLead((p) => ({ ...p, city: e.target.value }))}
                  placeholder="City"
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <textarea
                  value={lead.notes}
                  onChange={(e) => setLead((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="What would you like us to build?"
                  rows={2}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary resize-none"
                />
                 {captchaVisible ? <LocalCaptcha onChange={({ token, answer }) => { setCaptchaToken(token); setCaptchaAnswer(answer); }} label="Security check" /> : null}
                <button
                  type="submit"
                  disabled={leadSaving}
                  className="w-full bg-primary text-primary-foreground py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {leadSaving ? "Sending…" : "Request my free consultation"}
                </button>
              </>
            )}
          </form>
        )}

        {/* Input */}
        <div className="flex items-center gap-2 px-3 py-3 border-t border-border">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
              placeholder="Ask Laura anything…"
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="w-8 h-8 flex items-center justify-center bg-primary text-primary-foreground disabled:opacity-40 hover:bg-primary/90 transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ── FAB (floating button) ───────────────────────────────────────── */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] right-6 z-50 w-14 h-14 bg-primary text-primary-foreground flex items-center justify-center shadow-2xl hover:bg-primary/90 transition-all hover:scale-105 group md:bottom-6"
        title="Chat with Laura — AI Assistant"
        aria-label="Open chat with Laura"
      >
        {open ? (
          <X className="w-6 h-6" />
        ) : (
          <>
            <MessageSquare className="w-6 h-6" />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unread}
              </span>
            )}
          </>
        )}
        {/* Pulse ring when closed */}
        {!open && (
          <span className="absolute inset-0 animate-ping bg-primary opacity-20 rounded-none" />
        )}
      </button>
    </>
  );
}
