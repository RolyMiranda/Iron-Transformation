import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, Bot, ChevronDown, Loader2, Mic, MicOff, Send, Sparkles, Volume2, X } from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AssistantResult = {
  reply: string;
  suggestedPath: string | null;
  suggestedLabel: string | null;
  confidence?: "high" | "medium" | "low";
};

const QUICK_PROMPTS = [
  "Quiero responder una cotización",
  "Necesito cambiar la portada",
  "¿Dónde conecto Google Business?",
];

type RecognitionResult = ArrayLike<{ transcript: string; isFinal?: boolean }>;
type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
type AssistantMessage = { role: "user" | "assistant"; content: string };
type BrowserRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition;
  webkitSpeechRecognition?: new () => BrowserRecognition;
};

function timeGreeting() {
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    hour12: false,
  }).format(new Date()));
  if (hour < 12) return "Hola Rolando, buenos días.";
  if (hour < 19) return "Hola Rolando, buenas tardes.";
  return "Hola Rolando, buenas noches.";
}

function normalizeAssistantReply(value: string): string {
  let text = value.trim();
  for (let depth = 0; depth < 4; depth += 1) {
    text = text.replace(/^(?:assistant\s+)?reply\s*[:=]?\s*(?=\{)/i, "").trim();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed: unknown = JSON.parse(text.slice(start, end + 1));
        if (parsed && typeof parsed === "object" && "reply" in parsed && typeof parsed.reply === "string") {
          text = parsed.reply.trim();
          continue;
        }
      } catch {
        // Keep the original text when it is not a JSON-wrapped assistant response.
      }
    }
    return text.replace(/^(?:assistant\s+)?reply\s*:\s*/i, "").trim();
  }
  return text;
}

function chooseSpanishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const spanishVoices = voices.filter((voice) => /^es(?:-|$)/i.test(voice.lang));
  const feminineVoiceName = /\b(helena|sabina|dalia|laura|luc[ií]a|paulina|m[oó]nica|elena|sof[ií]a|andrea|mar[ií]a|camila|valentina|isabela|paloma|carmen|martha|ang[eé]lica|ana|female|feminine)\b/i;
  const localeRank = (lang: string) => {
    const normalized = lang.toLowerCase();
    if (normalized === "es-us") return 4;
    if (normalized === "es-mx") return 3;
    if (normalized === "es-419") return 2;
    if (normalized === "es-es") return 1;
    return 0;
  };

  return spanishVoices
    .map((voice) => ({
      voice,
      score:
        (feminineVoiceName.test(voice.name) ? 100 : 0)
        + (/natural|online/i.test(voice.name) ? 20 : 0)
        + localeRank(voice.lang) * 5,
    }))
    .sort((a, b) => b.score - a.score)[0]?.voice ?? null;
}

export default function AdminAssistant() {
  const [location, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(() =>
    typeof window !== "undefined" && window.sessionStorage.getItem("iron-admin-secretary-voice-enabled") === "1",
  );
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [liveTranscript, setLiveTranscript] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef("");
  const spanishVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const refreshSpanishVoice = () => {
      spanishVoiceRef.current = chooseSpanishVoice(window.speechSynthesis.getVoices());
    };
    refreshSpanishVoice();
    window.speechSynthesis.addEventListener("voiceschanged", refreshSpanishVoice);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", refreshSpanishVoice);
  }, []);

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    const voice = spanishVoiceRef.current ?? chooseSpanishVoice(window.speechSynthesis.getVoices());
    if (!voice) {
      setError("Este dispositivo no tiene una voz en español disponible. Instala una voz en español en los ajustes del dispositivo.");
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.98;
    utterance.pitch = 1.02;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const ask = useCallback(async (prompt = input, speakReply = true, updateInput = true, includeGreeting = false) => {
    const message = prompt.trim();
    if (!message || loading) return;
    if (updateInput) setInput(message);
    setLoading(true);
    setError("");
    setResult(null);
    if (!includeGreeting) setMessages((current) => [...current, { role: "user", content: message }]);
    try {
      const response = await fetch(`${BASE}/api/admin/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message, currentPath: location, history: messages.slice(-8) }),
      });
      const payload = await response.json().catch(() => null) as AssistantResult & { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error || "No se pudo consultar a la secretaria.");
      const reply = normalizeAssistantReply(payload?.reply ?? "");
      if (!reply) throw new Error("La secretaria devolvió una respuesta vacía.");
      const normalizedPayload = { ...payload, reply } as AssistantResult;
      setResult(normalizedPayload);
      setMessages((current) => [...current, { role: "assistant", content: reply }]);
      setInput("");
      if (speakReply) {
        const alreadyGreets = reply.toLocaleLowerCase().startsWith("hola rolando");
        speak(includeGreeting && !alreadyGreets ? `${timeGreeting()} ${reply}` : reply);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo consultar a la secretaria.");
      if (updateInput) setInput("");
      if (includeGreeting) speak(timeGreeting());
    } finally {
      setLoading(false);
    }
  }, [input, loading, location, messages, speak]);

  const enableVoice = () => {
    window.sessionStorage.setItem("iron-admin-secretary-voice-enabled", "1");
    setVoiceEnabled(true);
    speak(result?.reply || "Voz activada. Te responderé en voz alta.");
  };

  useEffect(() => {
    if (location !== "/admin") return;
    if (window.sessionStorage.getItem("iron-admin-secretary-greeted") === "1") return;
    window.sessionStorage.setItem("iron-admin-secretary-greeted", "1");
    setOpen(true);
    const greeting = timeGreeting();
    void ask(
      `Saluda a Rolando de forma amena, cercana y profesional. Empieza exactamente con "${greeting}". Después, en pocas frases, menciona las visitas de cotización programadas para hoy, las llamadas entrantes cortas que necesitan revisión porque no se reunieron detalles y las cotizaciones abiertas más antiguas. Para cada cotización indica cuántos días lleva desde que se recibió, su estatus y etapa comercial actual, y cuánto tiempo lleva en esa etapa si existe un cambio registrado. No inventes información; si una categoría está vacía, dilo con naturalidad.`,
      true,
      false,
      true,
    );
  }, [ask, location]);

  useEffect(() => () => {
    transcriptRef.current = "";
    recognitionRef.current?.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const SpeechRecognitionConstructor = (window as SpeechWindow).SpeechRecognition
      ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognitionConstructor) {
      setError("Este navegador no admite dictado por voz. Puedes escribir tu pregunta.");
      return;
    }
    setError("");
    const recognition = new SpeechRecognitionConstructor();
    recognition.lang = "es-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    transcriptRef.current = "";
    setLiveTranscript("");
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      transcriptRef.current = transcript;
      setLiveTranscript(transcript);
    };
    recognition.onerror = () => {
      setError("No se pudo reconocer la voz. Revisa el permiso del micrófono o escribe tu pregunta.");
      setListening(false);
      transcriptRef.current = "";
      setLiveTranscript("");
    };
    recognition.onend = () => {
      setListening(false);
      const transcript = transcriptRef.current.trim();
      transcriptRef.current = "";
      if (transcript) {
        setLiveTranscript("");
        void ask(transcript, true);
      }
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("No se pudo activar el micrófono. Vuelve a intentarlo o escribe tu pregunta.");
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, liveTranscript, listening]);

  const openSuggestedView = () => {
    if (!result?.suggestedPath) return;
    setOpen(false);
    setResult(null);
    setInput("");
    setLocation(result.suggestedPath);
  };

  const statusText = listening
    ? "Escuchando"
    : speaking
      ? "Hablando"
      : loading
        ? "Preparando respuesta"
        : "Lista para ayudarte";

  return (
    <>
      <div className={`fixed inset-x-2 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.5rem)] z-50 mx-auto w-[calc(100vw-1rem)] origin-bottom transition-all duration-200 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:mx-0 sm:w-[min(410px,calc(100vw-3rem))] ${open ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
        <section className="overflow-hidden border border-border bg-background shadow-2xl" aria-label="Secretaria del panel">
          <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-primary-foreground ${listening || speaking ? "motion-safe:animate-pulse" : ""}`}>
                {listening ? <Mic className="h-4 w-4" /> : speaking ? <Volume2 className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold">Secretaria · <span className="text-primary">{statusText}</span></p>
                <p className="truncate text-[10px] text-muted-foreground">{listening ? liveTranscript || "Dime qué necesitas…" : "Chat de voz del panel"}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={enableVoice}
                className={`inline-flex h-9 items-center gap-1.5 border border-border px-2 text-[10px] font-semibold transition-colors hover:border-primary hover:text-primary ${voiceEnabled ? "text-primary" : "text-muted-foreground"}`}
                aria-label={voiceEnabled ? "La voz está activada" : "Activar respuestas habladas"}
                data-testid="button-enable-assistant-voice"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span className="hidden min-[390px]:inline">{voiceEnabled ? "Voz activa" : "Activar voz"}</span>
              </button>
              <button type="button" onClick={() => setOpen(false)} className="flex h-9 w-9 items-center justify-center text-muted-foreground transition-colors hover:text-foreground" aria-label="Cerrar secretaria" data-testid="button-close-admin-assistant">
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="max-h-[40dvh] sm:max-h-[min(70dvh,42rem)]">
            <div className="max-h-[22dvh] min-h-12 space-y-2 overflow-y-auto p-3 sm:max-h-[44dvh]" aria-live="polite" aria-label="Conversación con la secretaria">
              {messages.length === 0 && !loading && (
                <p className="py-2 text-center text-xs text-muted-foreground">Habla o escribe; te responderé en voz alta.</p>
              )}
              {messages.map((message, index) => (
                <div key={`${index}-${message.role}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`} data-testid={`message-admin-assistant-${index}`}>
                  <p className={`max-w-[88%] whitespace-pre-wrap px-3 py-2 text-xs leading-5 ${message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground"}`}>
                    {message.content}
                  </p>
                </div>
              ))}
              {listening && (
                <div className="flex items-center gap-2 border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground" data-testid="status-live-transcription">
                  <span className="flex h-4 items-center gap-0.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((bar) => <span key={bar} className={`w-0.5 rounded-full bg-primary motion-safe:animate-pulse ${bar % 2 ? "h-2" : "h-3"}`} />)}
                  </span>
                  <span className="min-w-0 truncate">{liveTranscript || "Te escucho…"}</span>
                </div>
              )}
              {loading && (
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground" data-testid="status-assistant-thinking">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Estoy preparando la respuesta…
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {result?.suggestedPath && (
              <div className="px-3 pb-2">
                <button type="button" onClick={openSuggestedView} className="flex w-full items-center justify-between border border-primary bg-primary px-3 py-2 text-left text-[10px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90" data-testid="button-open-suggested-admin-view">
                  <span>Ir a {result.suggestedLabel || "la vista sugerida"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {!messages.length && !loading && (
              <div className="flex flex-wrap gap-1.5 px-3 pb-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => void ask(prompt)} className="border border-border px-2 py-1.5 text-left text-[10px] leading-4 text-muted-foreground transition-colors hover:border-primary hover:text-foreground" data-testid={`button-quick-prompt-${prompt.slice(0, 8).replace(/\W/g, "-")}`}>
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {error && <p className="mx-3 mb-2 border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-xs leading-4 text-destructive" data-testid="status-admin-assistant-error">{error}</p>}

            <form onSubmit={(event) => { event.preventDefault(); void ask(input); }} className="flex items-end gap-2 border-t border-border bg-card p-2.5">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void ask();
                  }
                }}
                rows={1}
                maxLength={600}
                placeholder={listening ? "Transcribiendo tu voz…" : "Escribe o toca el micrófono…"}
                className="min-h-10 min-w-0 flex-1 resize-none border border-border bg-background px-3 py-2 text-xs leading-5 outline-none transition-colors placeholder:text-muted-foreground/65 focus:border-primary"
                aria-label="Mensaje para la secretaria"
                data-testid="input-admin-assistant-message"
              />
              <button type="submit" disabled={loading || !input.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-45" aria-label="Enviar mensaje" data-testid="button-send-admin-assistant-message">
                <Send className="h-4 w-4" />
              </button>
              <button type="button" onClick={toggleListening} disabled={loading} className={`flex h-10 w-10 shrink-0 items-center justify-center border border-border transition-colors hover:border-primary hover:text-primary disabled:opacity-45 ${listening ? "border-primary text-primary" : "text-muted-foreground"}`} aria-label={listening ? "Detener dictado" : "Hablar con la secretaria"} aria-pressed={listening} data-testid="button-admin-assistant-microphone">
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </section>
      </div>

      <button
        type="button"
        onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 0); }}
        className={`fixed inset-x-2 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.5rem)] z-50 mx-auto flex h-11 w-[calc(100vw-1rem)] items-center justify-between border border-primary bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-lg transition-all hover:bg-primary/90 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:mx-0 sm:w-auto sm:justify-start sm:gap-2 sm:px-4 ${open ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"}`}
        aria-expanded={open}
        aria-label="Abrir secretaria del panel"
        aria-hidden={open}
        tabIndex={open ? -1 : 0}
        data-testid="button-admin-assistant"
      >
        {listening ? <Mic className="h-4 w-4 motion-safe:animate-pulse" /> : speaking ? <Volume2 className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        <span className="flex-1 text-left sm:flex-none">Secretaria · {listening ? liveTranscript || "Te escucho…" : speaking ? "Hablando…" : "Hablar o escribir"}</span>
        <ChevronDown className="h-4 w-4 rotate-180 sm:hidden" />
      </button>
    </>
  );
}