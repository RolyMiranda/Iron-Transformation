/**
 * Mía — public AI assistant floating chat widget.
 * Streams responses from the active AI provider via /api/chat (SSE).
 */
import { useState, useRef, useEffect, useCallback } from "react";
import { Bot, X, Send, Phone, Minimize2, ClipboardList, CheckCircle2, Bell, BellRing, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/lib/analytics";
import { registerPushSubscription, requestAndRegisterPushSubscription, revokePushSubscription } from "@/lib/pushNotifications";
import PublicConsentFields from "@/components/PublicConsentFields";
import {
  getLauraPageContext,
  getLauraProactivePrompt,
  getLauraRepeatVisitPrompt,
  type LauraPageContext,
} from "@/lib/lauraPageContext";
import { MIA_CHAT_OPEN_EVENT, type MiaQuoteHelpContext } from "@/lib/publicAssistantEvents";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const PHONE = "+1 (813) 797-2316";
const PHONE_TEL = "tel:+18137972316";

function MiaAvatar() {
  return (
    <span className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-primary-foreground" aria-hidden="true">
      <span className="absolute inset-1 border border-primary-foreground/40 motion-safe:animate-pulse" />
      <Bot className="relative h-5 w-5" strokeWidth={1.6} />
    </span>
  );
}

interface Message {
  id?: number;
  role: "user" | "assistant";
  content: string;
  source?: "visitor" | "laura" | "admin";
  createdAt?: string;
  streaming?: boolean;
}

const GREETING_EN: Message = {
  role: "assistant",
  content: "Hello! I'm Mía, virtual assistant for Iron Transformation. How can I help you today? I can answer questions about our services, pricing process, or schedule a free consultation. 😊",
};
const GREETING_ES: Message = {
  role: "assistant",
  content: "¡Hola! Soy Mía, la asistente virtual de Iron Transformation. ¿Cómo puedo ayudarte? Puedo responder preguntas sobre nuestros servicios, el proceso de cotización o programar una consulta gratis. 😊",
};
const CONVERSATION_STORAGE_KEY = "iron-transformation:laura-conversation";
const PROACTIVE_LAST_SHOWN_KEY = "iron-transformation:laura-proactive-last-shown";
const PROACTIVE_SESSION_KEY = "iron-transformation:laura-proactive-session";
const PROJECT_VISITS_KEY = "iron-transformation:laura-project-visits";
const PROACTIVE_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
const REPEAT_PROJECT_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

type ProjectVisitRecord = { count: number; lastVisitAt: number; promptedAt?: number };
type ProjectVisitRegistry = Record<string, ProjectVisitRecord>;

const MIA_QUOTE_PROJECT_LABELS: Record<MiaQuoteHelpContext["project"], { en: string; es: string }> = {
  gate: { en: "gate", es: "portón" },
  rail: { en: "railing", es: "barandal" },
  door: { en: "iron door", es: "puerta de hierro" },
  fence: { en: "fence", es: "cerca" },
  balcony: { en: "stair or balcony railing", es: "barandal de escalera o balcón" },
  ornament: { en: "ornamental metalwork", es: "herrería ornamental" },
  custom: { en: "custom metalwork", es: "herrería a medida" },
};
const MIA_QUOTE_STEP_LABELS: Record<MiaQuoteHelpContext["step"], { en: string; es: string }> = {
  project: { en: "project selection", es: "selección del proyecto" },
  contact: { en: "contact details", es: "datos de contacto" },
  optional: { en: "optional project details", es: "detalles opcionales" },
};

function isMiaQuoteHelpContext(value: unknown): value is MiaQuoteHelpContext {
  if (!value || typeof value !== "object") return false;
  const context = value as Record<string, unknown>;
  return ["gate", "rail", "door", "fence", "balcony", "ornament", "custom"].includes(String(context.project))
    && ["project", "contact", "optional"].includes(String(context.step));
}

function miaQuoteHelpPageContext(context: MiaQuoteHelpContext, language: "en" | "es"): LauraPageContext {
  const service = MIA_QUOTE_PROJECT_LABELS[context.project][language];
  const step = MIA_QUOTE_STEP_LABELS[context.step][language];
  return {
    pagePath: "/quote",
    pageType: "service",
    subject: `${service} quote · ${step}`,
    language,
  };
}

function readProjectVisits(): ProjectVisitRegistry {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PROJECT_VISITS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed as ProjectVisitRegistry : {};
  } catch {
    return {};
  }
}

function writeProjectVisits(registry: ProjectVisitRegistry) {
  try {
    window.localStorage.setItem(PROJECT_VISITS_KEY, JSON.stringify(registry));
  } catch {
    // Persistent interest is an optional enhancement.
  }
}

export default function AISecretary() {
  const [location] = useLocation();
  const { i18n, t } = useTranslation();
  const routePath = location.split("?")[0].replace(/\/+$/, "") || "/";
  const isShowroom = routePath === "/" || routePath === "/virtual-showroom";
  const siteLanguage = i18n.language.toLowerCase().startsWith("es") ? "es" : "en";
  const greeting = siteLanguage === "es" ? GREETING_ES : GREETING_EN;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([greeting]);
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
    automatedVoiceCallConsent: false,
    transactionalSmsConsent: false,
  });
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadSaved, setLeadSaved] = useState(false);
  const [pushStatus, setPushStatus] = useState<"idle" | "working" | "enabled" | "denied" | "error">("idle");
  const [proactiveVisible, setProactiveVisible] = useState(false);
  const [pageContext, setPageContext] = useState<LauraPageContext | null>(null);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const knownRemoteMessageIdsRef = useRef<Set<number>>(new Set());
  const observedConversationIdRef = useRef<string | null>(null);
  const openRef = useRef(open);
  const lastCountedProjectRef = useRef<string | null>(null);

  // Restore the visitor's conversation token. The token is random and does
  // not contain customer data, so it is safe to keep in localStorage.
  useEffect(() => {
    setMessages((current) => current.length === 1 && (current[0]?.content === GREETING_EN.content || current[0]?.content === GREETING_ES.content) ? [greeting] : current);
  }, [greeting]);

  useEffect(() => {
    const saved = window.localStorage.getItem(CONVERSATION_STORAGE_KEY);
    if (saved) setConversationId(saved);
  }, []);

  useEffect(() => {
    setProactiveVisible(false);
    setQuickReplies([]);

    const language = i18n.language.toLowerCase().startsWith("es") ? "es" : "en";
    const heading = document.querySelector("main h1")?.textContent ?? document.querySelector("h1")?.textContent;
    const context = getLauraPageContext(location, language, heading);
    setPageContext(context);
    if (open || conversationId || window.localStorage.getItem(CONVERSATION_STORAGE_KEY)) return;
    if (!context) return;

    const projectVisits = readProjectVisits();
    let projectVisit = projectVisits[context.pagePath];
    if (context.pageType === "project" && lastCountedProjectRef.current !== context.pagePath) {
      projectVisit = {
        count: Math.max(0, Number(projectVisit?.count) || 0) + 1,
        lastVisitAt: Date.now(),
        ...(projectVisit?.promptedAt ? { promptedAt: projectVisit.promptedAt } : {}),
      };
      projectVisits[context.pagePath] = projectVisit;
      writeProjectVisits(projectVisits);
      lastCountedProjectRef.current = context.pagePath;
    } else if (context.pageType !== "project") {
      lastCountedProjectRef.current = null;
    }

    const repeatProjectInterest =
      context.pageType === "project" &&
      (projectVisit?.count ?? 0) >= 3 &&
      (!projectVisit?.promptedAt || Date.now() - projectVisit.promptedAt >= REPEAT_PROJECT_COOLDOWN_MS);

    if (window.sessionStorage.getItem(PROACTIVE_SESSION_KEY) === "shown") return;
    const lastShown = Number(window.localStorage.getItem(PROACTIVE_LAST_SHOWN_KEY) ?? 0);
    if (!repeatProjectInterest && Number.isFinite(lastShown) && Date.now() - lastShown < PROACTIVE_COOLDOWN_MS) return;

    const prompt = repeatProjectInterest
      ? getLauraRepeatVisitPrompt(context)
      : getLauraProactivePrompt(context);
    let activeDwellMs = 0;
    let maximumScrollDepth = 0;
    let shown = false;

    const updateScrollDepth = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      maximumScrollDepth = Math.max(
        maximumScrollDepth,
        scrollable <= 0 ? 1 : Math.min(1, window.scrollY / scrollable),
      );
    };

    const showPrompt = () => {
      if (shown || document.visibilityState !== "visible") return;
      shown = true;
      setPageContext(context);
      setQuickReplies(prompt.quickReplies);
      setMessages(current =>
        current.length === 1 && current[0]?.content === greeting.content
          ? [{ role: "assistant", content: prompt.message }]
          : current,
      );
      setProactiveVisible(true);
      setUnread(current => Math.max(current, 1));
      window.sessionStorage.setItem(PROACTIVE_SESSION_KEY, "shown");
      window.localStorage.setItem(PROACTIVE_LAST_SHOWN_KEY, String(Date.now()));
      if (repeatProjectInterest) {
        const registry = readProjectVisits();
        registry[context.pagePath] = {
          count: Math.max(3, registry[context.pagePath]?.count ?? 3),
          lastVisitAt: registry[context.pagePath]?.lastVisitAt ?? Date.now(),
          promptedAt: Date.now(),
        };
        writeProjectVisits(registry);
      }
      trackEvent("laura_proactive_prompt", {
        page_source: context.pagePath,
        page_type: context.pageType,
        interest_signal: repeatProjectInterest ? "repeat_project_view" : "engaged_reading",
      });
    };

    updateScrollDepth();
    window.addEventListener("scroll", updateScrollDepth, { passive: true });
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      activeDwellMs += 1_000;
      const engagedEnough = maximumScrollDepth >= 0.45;
      const extendedReading = activeDwellMs >= prompt.minimumDwellMs + 18_000;
      if (
        activeDwellMs >= prompt.minimumDwellMs &&
        (repeatProjectInterest || engagedEnough || extendedReading)
      ) {
        showPrompt();
        window.clearInterval(interval);
      }
    }, 1_000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("scroll", updateScrollDepth);
    };
  }, [conversationId, i18n.language, location, open]);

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
        return [greeting, ...remoteMessages, ...streamingMessages];
      });
    } catch {
      // A temporary polling failure should not interrupt an active chat.
    }
  }, [conversationId, loading, greeting]);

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

  const sendMessage = useCallback(async (suggestedText?: string) => {
    const text = (suggestedText ?? input).trim();
    if (!text || loading) return;

    setInput("");
    setProactiveVisible(false);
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
          language: siteLanguage,
          ...(conversationId ? { conversationId } : {}),
          ...(pageContext ? { pageContext } : {}),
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
                t("assistant.connectionError", { phone: PHONE }),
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

              // Auto-show the lead form if Mía signalled it (only once per session)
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
          t("assistant.interrupted", { phone: PHONE }),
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
              content: t("assistant.connectionError", { phone: PHONE }),
              streaming: false,
            };
          }
          return updated;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [conversationId, input, loading, messages, pageContext, siteLanguage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const openChat = useCallback((source: "button" | "proactive" | "quote-help", quoteHelp?: MiaQuoteHelpContext) => {
    setOpen(true);
    setProactiveVisible(false);
    setUnread(0);
    trackEvent("laura_chat_opened", {
      page_source: quoteHelp ? "/quote" : location,
      placement: source,
      ...(source !== "quote-help" && pageContext ? { page_type: pageContext.pageType } : {}),
      ...(quoteHelp ? { quote_service: quoteHelp.project, quote_step: quoteHelp.step } : {}),
    });
  }, [location, pageContext]);

  useEffect(() => {
    const handleQuoteHelpRequest = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      const context = isMiaQuoteHelpContext(detail) ? detail : undefined;
      if (!conversationId) {
        if (context) {
          const service = MIA_QUOTE_PROJECT_LABELS[context.project][siteLanguage];
          const step = MIA_QUOTE_STEP_LABELS[context.step][siteLanguage];
          setPageContext(miaQuoteHelpPageContext(context, siteLanguage));
          setMessages([{
            role: "assistant",
            content: siteLanguage === "es"
              ? `Veo que estás preparando una cotización de ${service} y estás en ${step}. Puedo aclarar tus dudas; no tienes que compartir aquí los datos del formulario. ¿Qué te ayudaría a continuar?`
              : `I see you’re preparing a ${service} estimate and are at ${step}. I can answer questions; you don’t need to share your form details here. What would help you continue?`,
          }]);
          setQuickReplies(siteLanguage === "es"
            ? ["Ayúdame a elegir", "¿Qué datos son opcionales?", "¿Cómo pido una llamada?"]
            : ["Help me choose", "Which details are optional?", "How do I request a call?"]);
        } else {
          setPageContext(null);
          setMessages([{
            role: "assistant",
            content: siteLanguage === "es"
              ? "¡Hola! Soy Mía. Puedo ayudarte a elegir la opción más cercana o a entender qué detalles puedes dejar para después. ¿Qué tienes en mente?"
              : "Hi, I'm Mía. I can help you choose the closest project type or decide what details can wait. What are you thinking about?",
          }]);
          setQuickReplies(siteLanguage === "es"
            ? ["No sé cuál opción elegir", "Solo tengo una idea general", "¿Qué puedo dejar para después?"]
            : ["I'm not sure which option to choose", "I only have a rough idea", "What can I leave for later?"]);
        }
      } else {
        if (context) {
          setPageContext(miaQuoteHelpPageContext(context, siteLanguage));
        } else {
          setPageContext(null);
        }
        setQuickReplies([]);
      }
      openChat("quote-help", context);
    };

    window.addEventListener(MIA_CHAT_OPEN_EVENT, handleQuoteHelpRequest);
    return () => window.removeEventListener(MIA_CHAT_OPEN_EVENT, handleQuoteHelpRequest);
  }, [conversationId, openChat, siteLanguage]);

  const dismissProactivePrompt = () => {
    setProactiveVisible(false);
    setUnread(0);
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
    setLeadSaving(true);
    try {
      // Send the full chat history alongside the lead data so it's stored in the quote record
      const chatHistory = messages
        .filter((m) => !m.streaming)
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await fetch(`${BASE}/api/chat/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...lead, chatHistory, conversationId }),
      });
      if (!response.ok) throw new Error("Unable to save lead");
      const result = await response.json() as { quoteId?: number };
      setLeadSaved(true);
      if (result.quoteId != null) {
        trackEvent("quote_submitted", { page_source: "sofia-chat", project_type: lead.projectType }, {
          email: lead.customerEmail, phone: lead.customerPhone, transactionId: result.quoteId,
        });
      }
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
          content: t("assistant.saveError", { phone: PHONE }),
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
        data-mia-floating
        data-session-replay-block="true"
        className={`fixed ${isShowroom ? "bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-[90] xl:bottom-48 xl:right-6" : "bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] right-6 z-50 xl:bottom-24"} w-[360px] max-w-[calc(100vw-2rem)] flex flex-col shadow-2xl border border-border transition-all duration-300 origin-bottom-right ${
          open ? "opacity-100 scale-100 pointer-events-auto" : "opacity-0 scale-95 pointer-events-none"
        }`}
        style={{ maxHeight: isShowroom ? "min(520px, calc(100dvh - 19rem))" : "520px", backgroundColor: "hsl(var(--background))" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border"
          style={{ backgroundColor: "hsl(40 6% 10%)" }}>
          <div className="flex items-center gap-3">
            <div className="relative">
              <MiaAvatar />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-400 border-2 border-[#1C1B19] rounded-full" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Mía</p>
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
                  title={t("assistant.disableNotifications")}
                  aria-label={unread > 0 ? t("assistant.newReply") : t("assistant.disableNotifications")}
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
                  title={t("assistant.enableNotifications")}
                  aria-label={t("assistant.enableNotifications")}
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
              title={t("assistant.callTitle", { phone: PHONE })}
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

        {quickReplies.length > 0 && messages.every(message => message.role !== "user") && (
          <div className="flex flex-wrap gap-2 border-t border-border px-3 py-3">
            {quickReplies.map(reply => (
              <button
                key={reply}
                type="button"
                onClick={() => void sendMessage(reply)}
                disabled={loading}
                className="border border-primary/40 px-2.5 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/10 disabled:opacity-50"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        {/* Call CTA strip */}
        <div className="px-4 py-2 border-t border-border bg-card flex items-center justify-between">
          <button
            onClick={() => setShowLeadForm((value) => !value)}
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline underline-offset-2"
          >
            <ClipboardList className="w-3.5 h-3.5" /> {t("assistant.freeQuote")}
          </button>
          <a href={PHONE_TEL} className="text-xs text-muted-foreground hover:text-primary transition-colors">
            Call {PHONE}
          </a>
        </div>

        {showLeadForm && (
          <form onSubmit={submitLead} className="px-4 py-3 border-t border-border space-y-2.5 bg-card overflow-y-auto" style={{ maxHeight: "260px" }}>
            {leadSaved ? (
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle2 className="w-4 h-4" /> {t("assistant.requestReceived")}
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold text-foreground">{t("assistant.projectPrompt")}</p>
                <input
                  required
                  value={lead.customerName}
                  onChange={(e) => setLead((p) => ({ ...p, customerName: e.target.value }))}
                  placeholder={t("assistant.name")}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  required
                  value={lead.customerPhone}
                  onChange={(e) => setLead((p) => ({ ...p, customerPhone: e.target.value }))}
                  placeholder={t("assistant.phone")}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  type="email"
                  value={lead.customerEmail}
                  onChange={(e) => setLead((p) => ({ ...p, customerEmail: e.target.value }))}
                  placeholder={t("assistant.emailOptional")}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  required
                  value={lead.projectType}
                  onChange={(e) => setLead((p) => ({ ...p, projectType: e.target.value }))}
                  placeholder={t("assistant.projectType")}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <input
                  value={lead.city}
                  onChange={(e) => setLead((p) => ({ ...p, city: e.target.value }))}
                  placeholder={t("assistant.city")}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary"
                />
                <textarea
                  value={lead.notes}
                  onChange={(e) => setLead((p) => ({ ...p, notes: e.target.value }))}
                  placeholder={t("assistant.buildPrompt")}
                  rows={2}
                  className="w-full bg-background border border-border px-2.5 py-2 text-xs focus:outline-none focus:border-primary resize-none"
                />
                <PublicConsentFields
                  idPrefix="laura"
                  showAutomatedVoiceCallConsent
                  automatedVoiceCallConsent={lead.automatedVoiceCallConsent}
                  transactionalSmsConsent={lead.transactionalSmsConsent}
                  onAutomatedVoiceCallConsentChange={(checked) => setLead((p) => ({ ...p, automatedVoiceCallConsent: checked }))}
                  onTransactionalSmsConsentChange={(checked) => setLead((p) => ({ ...p, transactionalSmsConsent: checked }))}
                />
                <button
                  type="submit"
                  disabled={leadSaving}
                  className="w-full bg-primary text-primary-foreground py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {leadSaving ? t("assistant.send") : t("assistant.requestConsultation")}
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
              placeholder={t("assistant.ask")}
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
          />
          <button
            onClick={() => void sendMessage()}
            disabled={!input.trim() || loading}
            className="w-8 h-8 flex items-center justify-center bg-primary text-primary-foreground disabled:opacity-40 hover:bg-primary/90 transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {proactiveVisible && !open && (
        <div data-mia-floating data-mia-suggestion className={`fixed ${isShowroom ? "bottom-[calc(9rem+env(safe-area-inset-bottom))] right-4 z-[90] xl:bottom-48 xl:right-6" : "bottom-[calc(8rem+env(safe-area-inset-bottom))] right-4 z-50 xl:bottom-24 xl:right-6"} w-[min(22rem,calc(100vw-2rem))] border border-border bg-card p-4 shadow-2xl`}>
          <button
            type="button"
            onClick={dismissProactivePrompt}
            className="absolute right-2 top-2 p-1 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={pageContext?.language === "es" ? "Cerrar sugerencia" : "Dismiss suggestion"}
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => openChat("proactive")} className="block w-full pr-5 text-left">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Mía · Iron Transformation</p>
            <p className="mt-2 text-sm leading-5 text-foreground">{messages[0]?.content}</p>
            <span className="mt-3 inline-block text-[10px] font-bold uppercase tracking-widest text-primary">
              {pageContext?.language === "es" ? "Responder a Mía" : "Reply to Mía"}
            </span>
          </button>
        </div>
      )}

      {/* ── FAB (floating button) ───────────────────────────────────────── */}
      <button
        data-mia-floating
        data-mia-launcher
        onClick={() => open ? setOpen(false) : openChat("button")}
        className={`fixed ${isShowroom ? "bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-[90] xl:bottom-48 xl:right-6" : "bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] right-6 z-50 xl:bottom-6"} flex h-14 w-14 items-center justify-center bg-primary text-primary-foreground shadow-2xl transition-all hover:scale-105 hover:bg-primary/90 group`}
        title={t("assistant.open")}
        aria-label={open ? t("assistant.close") : t("assistant.open")}
      >
        {open ? (
          <X className="w-6 h-6" />
        ) : (
          <>
            <Bot className="w-7 h-7" strokeWidth={1.6} />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unread}
              </span>
            )}
          </>
        )}
        {/* Pulse ring when closed */}
        {!open && (
          <span className="pointer-events-none absolute inset-0 motion-safe:animate-ping bg-primary opacity-20 rounded-none" />
        )}
      </button>
    </>
  );
}
