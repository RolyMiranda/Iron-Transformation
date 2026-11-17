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

function timeGreeting(accountName: string) {
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    hour12: false,
  }).format(new Date()));
  if (hour < 12) return `Hola ${accountName}, buenos días.`;
  if (hour < 19) return `Hola ${accountName}, buenas tardes.`;
  return `Hola ${accountName}, buenas noches.`;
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

export default function AdminAssistant({ accountName = "Administrador" }: { accountName?: string }) {
  const [location, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const openFromSidebar = () => setOpen(true);
    window.addEventListener(OPEN_ASSISTANT_EVENT, openFromSidebar);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, openFromSidebar);
  }, []);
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const speechTimeoutRef = useRef<number | null>(null);
  const speechAbortRef = useRef<AbortController | null>(null);

  const stopSpeech = useCallback(() => {
    if (speechTimeoutRef.current !== null) window.clearTimeout(speechTimeoutRef.current);
    speechTimeoutRef.current = null;
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    audioRef.current?.pause();
    audioRef.current = null;
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setSpeaking(false);
  }, []);

  const speak = useCallback(async (text: string) => {
    stopSpeech();
    setSpeaking(true);
    const controller = new AbortController();
    speechAbortRef.current = controller;
    const fetchTimeout = window.setTimeout(() => controller.abort(), 45_000);
    try {
      const response = await fetch(`${BASE}/api/admin/assistant/speech`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text: normalizeAssistantReply(text) }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(payload?.error || "No se pudo generar la respuesta hablada.");
      }

      const audioUrl = URL.createObjectURL(await response.blob());
      audioUrlRef.current = audioUrl;
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      const clearAudio = () => {
        if (speechTimeoutRef.current !== null) window.clearTimeout(speechTimeoutRef.current);
        speechTimeoutRef.current = null;
        if (audioRef.current === audio) audioRef.current = null;
        if (audioUrlRef.current === audioUrl) {
          URL.revokeObjectURL(audioUrl);
          audioUrlRef.current = null;
        }
        setSpeaking(false);
      };
      audio.onended = clearAudio;
      audio.onerror = clearAudio;
      speechTimeoutRef.current = window.setTimeout(() => {
        clearAudio();
        audio.pause();
        setError("La respuesta hablada tardó demasiado. Puedes leerla en pantalla.");
      }, 60_000);
      await audio.play();
    } catch (speechError) {
      stopSpeech();
      const playbackBlocked = speechError instanceof Error
        && (speechError.name === "NotAllowedError" || /not allowed by the user agent|play\(\) failed/i.test(speechError.message));
      if (playbackBlocked && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window) {
        const utterance = new SpeechSynthesisUtterance(normalizeAssistantReply(text));
        utterance.lang = document.documentElement.lang || "es-US";
        const finishBrowserSpeech = () => {
          if (speechTimeoutRef.current !== null) window.clearTimeout(speechTimeoutRef.current);
          speechTimeoutRef.current = null;
          setSpeaking(false);
        };
        utterance.onend = finishBrowserSpeech;
        utterance.onerror = finishBrowserSpeech;
        window.speechSynthesis.speak(utterance);
        setSpeaking(true);
        speechTimeoutRef.current = window.setTimeout(() => {
          window.speechSynthesis.cancel();
          finishBrowserSpeech();
          setError("La respuesta hablada tardó demasiado. Puedes leerla en pantalla.");
        }, 60_000);
      } else {
        setError(speechError instanceof Error
          ? speechError.name === "AbortError"
            ? "La respuesta hablada tardó demasiado. Puedes leerla en pantalla."
            : playbackBlocked
              ? "El navegador bloqueó la reproducción automática. Toca «Activar voz» para escuchar el resumen."
              : speechError.message
          : "No se pudo generar la respuesta hablada.");
      }
    } finally {
      window.clearTimeout(fetchTimeout);
      if (speechAbortRef.current === controller) speechAbortRef.current = null;
    }
  }, [stopSpeech]);

  const ask = useCallback(async (prompt = input, speakReply = true, updateInput = true, includeGreeting = false) => {
    const message = prompt.trim();
    if (!message || loading) return;
    if (updateInput) setInput(message);
    setLoading(true);
    setError("");
    setResult(null);
    if (!includeGreeting) setMessages((current) => [...current, { role: "user", content: message }]);
    const controller = new AbortController();
    const requestTimeout = window.setTimeout(() => controller.abort(), 75_000);
    try {
      const response = await fetch(`${BASE}/api/admin/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message, currentPath: location, history: messages.slice(-8) }),
        signal: controller.signal,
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
        const greeting = timeGreeting(accountName);
        const alreadyGreets = reply.toLocaleLowerCase().startsWith(greeting.toLocaleLowerCase().split(",")[0]);
        const userActivation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
        const mobileAutoplayBlocked = includeGreeting
          && /iPhone|iPad|iPod/i.test(navigator.userAgent)
          && !userActivation?.hasBeenActive;
        if (mobileAutoplayBlocked) {
          setError("");
        } else {
          speak(includeGreeting && !alreadyGreets ? `${greeting} ${reply}` : reply);
        }
      }
    } catch (requestError) {
      setError(requestError instanceof Error && requestError.name === "AbortError"
        ? "La respuesta tardó demasiado y se detuvo. Inténtalo de nuevo o escribe una pregunta más breve."
        : requestError instanceof Error
          ? requestError.message
          : "No se pudo consultar a Mía.");
      if (updateInput) setInput("");
    } finally {
      window.clearTimeout(requestTimeout);
      setLoading(false);
    }
  }, [accountName, input, loading, location, messages, speak]);

  const enableVoice = () => {
    window.sessionStorage.setItem("iron-admin-secretary-voice-enabled", "1");
    setVoiceEnabled(true);
    speak(result?.reply || "Voz activada. Te responderé en voz alta.");
  };

  useEffect(() => {
    if (location !== "/admin") return;
    if (!accountName.trim()) return;
    if (window.sessionStorage.getItem("iron-admin-secretary-greeted") === "1") return;
    window.sessionStorage.setItem("iron-admin-secretary-greeted", "1");
    setOpen(true);
    const greeting = timeGreeting(accountName);
    void ask(
      `Saluda a ${accountName} de forma amena, cercana y profesional. Empieza exactamente con "${greeting}". En máximo tres frases y 55 palabras, resume cuántas visitas hay hoy, cuántas llamadas cortas requieren revisión y cuántas cotizaciones siguen abiertas. Menciona solo la cotización abierta más antigua con su proyecto, ciudad y días desde que se recibió. No enumeres otras cotizaciones ni uses nombres internos de estados. Si una categoría está vacía, dilo naturalmente y no inventes información. Termina el resumen con una frase completa.`,
      true,
      false,
      true,
    );
  }, [accountName, ask, location]);

  useEffect(() => () => {
    transcriptRef.current = "";
    recognitionRef.current?.stop();
    audioRef.current?.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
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
    recognition.onerror = (event) => {
      const errorCode = "error" in event && typeof event.error === "string" ? event.error : "";
      setError(errorCode === "not-allowed" || errorCode === "service-not-allowed"
        ? "El navegador no permitió usar el micrófono. Escribe tu pregunta o habilita el permiso del micrófono para este sitio."
        : "No se pudo reconocer la voz. Revisa el permiso del micrófono o escribe tu pregunta.");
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
        <section className="overflow-hidden border border-border bg-background shadow-2xl" aria-label="Mía, secretaria del panel">
          <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-primary-foreground ${listening || speaking ? "motion-safe:animate-pulse" : ""}`}>
                {listening ? <Mic className="h-4 w-4" /> : speaking ? <Volume2 className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold">Mía · <span className="text-primary">{statusText}</span></p>
                <p className="truncate text-[10px] text-muted-foreground">{listening ? liveTranscript || "Dime qué necesitas…" : result?.reply && !speaking ? "Resumen listo · toca Escuchar resumen" : "Chat de voz del panel"}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (speaking) stopSpeech();
                  else enableVoice();
                }}
                className={`inline-flex h-9 items-center gap-1.5 border border-border px-2 text-[10px] font-semibold transition-colors hover:border-primary hover:text-primary ${voiceEnabled ? "text-primary" : "text-muted-foreground"}`}
                aria-label={speaking ? "Detener respuesta hablada" : result?.reply ? "Reproducir respuesta hablada" : "Activar respuestas habladas"}
                data-testid="button-enable-assistant-voice"
              >
                {speaking ? <MicOff className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span className="hidden min-[390px]:inline">{speaking ? "Detener" : result?.reply ? "Escuchar resumen" : voiceEnabled ? "Voz activa" : "Activar voz"}</span>
              </button>
          <button type="button" onClick={() => setOpen(false)} className="flex h-9 w-9 items-center justify-center text-muted-foreground transition-colors hover:text-foreground" aria-label="Cerrar Mía" data-testid="button-close-admin-assistant">
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="max-h-[40dvh] sm:max-h-[min(70dvh,42rem)]">
            <div className="max-h-[22dvh] min-h-12 space-y-2 overflow-y-auto p-3 sm:max-h-[44dvh]" aria-live="polite" aria-label="Conversación con la secretaria">
              {messages.length === 0 && !loading && (
                <p className="py-2 text-center text-xs text-muted-foreground">Habla o escribe; Mía te responderá en voz alta.</p>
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
                  Mía está preparando la respuesta…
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
                aria-label="Mensaje para Mía"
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
        aria-label="Abrir Mía"
        aria-hidden={open}
        tabIndex={open ? -1 : 0}
        data-testid="button-admin-assistant"
      >
        {listening ? <Mic className="h-4 w-4 motion-safe:animate-pulse" /> : speaking ? <Volume2 className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        <span className="flex-1 text-left sm:flex-none">Mía · {listening ? liveTranscript || "Te escucho…" : speaking ? "Hablando…" : "Hablar o escribir"}</span>
        <ChevronDown className="h-4 w-4 rotate-180 sm:hidden" />
      </button>
    </>
  );
}