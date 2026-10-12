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

type RecognitionResult = ArrayLike<{ transcript: string }>;
type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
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

export default function AdminAssistant() {
  const [location, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<BrowserRecognition | null>(null);

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-US";
    window.speechSynthesis.speak(utterance);
  }, []);

  const ask = useCallback(async (prompt = input, speakReply = false, updateInput = true, includeGreeting = false) => {
    const message = prompt.trim();
    if (!message || loading) return;
    if (updateInput) setInput(message);
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(`${BASE}/api/admin/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message, currentPath: location }),
      });
      const payload = await response.json().catch(() => null) as AssistantResult & { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error || "No se pudo consultar a la secretaria.");
      setResult(payload as AssistantResult);
      if (speakReply && payload?.reply) {
        const reply = payload.reply.trim();
        const alreadyGreets = reply.toLocaleLowerCase().startsWith("hola rolando");
        speak(includeGreeting && !alreadyGreets ? `${timeGreeting()} ${reply}` : reply);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo consultar a la secretaria.");
      if (includeGreeting) speak(timeGreeting());
    } finally {
      setLoading(false);
    }
  }, [input, loading, location, speak]);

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
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) void ask(transcript, true);
    };
    recognition.onerror = () => {
      setError("No se pudo reconocer la voz. Revisa el permiso del micrófono o escribe tu pregunta.");
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("No se pudo activar el micrófono. Vuelve a intentarlo o escribe tu pregunta.");
    }
  };

  const openSuggestedView = () => {
    if (!result?.suggestedPath) return;
    setOpen(false);
    setResult(null);
    setInput("");
    setLocation(result.suggestedPath);
  };

  return (
    <>
      <div className={`fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] right-3 z-50 max-h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] w-[min(410px,calc(100vw-1.5rem))] origin-bottom-right overflow-y-auto transition-all duration-200 sm:bottom-6 sm:right-6 sm:max-h-[calc(100dvh-7rem)] sm:w-[min(410px,calc(100vw-3rem))] ${open ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}>
        <section className="overflow-hidden border border-border bg-background shadow-2xl" aria-label="Secretaria del panel">
          <header className="flex items-center justify-between border-b border-border bg-[#1c1b19] px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Secretaria del panel</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-white/55">Resumen diario y preguntas del panel</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white" aria-label="Cerrar secretaria">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="space-y-4 p-4">
            <div>
              <p className="text-sm font-semibold">¿En qué te ayudo?</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">Pregunta hablando o escribiendo. Consulto datos; no cambio citas ni registros.</p>
            </div>

            {!result && !loading && (
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => void ask(prompt)} className="border border-border px-2.5 py-2 text-left text-[10px] leading-4 text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-3 border border-primary/25 bg-primary/[0.06] px-3 py-4 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Estoy revisando la información…</span>
              </div>
            )}

            {result && (
              <div className="border border-primary/30 bg-primary/[0.06] p-4">
                <div className="flex gap-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p className="whitespace-pre-wrap text-sm leading-6">{result.reply}</p>
                </div>
                {result.suggestedPath && (
                  <button type="button" onClick={openSuggestedView} className="mt-4 flex w-full items-center justify-between border border-primary bg-primary px-3 py-3 text-left text-[10px] font-bold uppercase tracking-[0.13em] text-primary-foreground transition-colors hover:bg-primary/90">
                    <span>Ir a {result.suggestedLabel || "la vista sugerida"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button type="button" onClick={() => speak(result.reply)} className="mt-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground hover:text-primary" data-testid="button-speak-admin-assistant">
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Escuchar respuesta
                </button>
                <button type="button" onClick={() => { setResult(null); setInput(""); inputRef.current?.focus(); }} className="mt-3 text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground hover:text-primary">
                  Hacer otra pregunta
                </button>
              </div>
            )}

            {error && <p className="border border-destructive/30 bg-destructive/5 px-3 py-3 text-xs leading-5 text-destructive">{error}</p>}

            <form onSubmit={(event) => { event.preventDefault(); void ask(input, true); }} className="flex items-end gap-2 border-t border-border pt-4">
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
                rows={2}
                maxLength={600}
                placeholder="Ej. quiero publicar un trabajo en el mapa…"
                className="min-h-[58px] flex-1 resize-none border border-border bg-card px-3 py-2.5 text-xs leading-5 outline-none transition-colors placeholder:text-muted-foreground/65 focus:border-primary"
                aria-label="Qué quieres hacer"
              />
              <button type="submit" disabled={loading || !input.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-45" aria-label="Preguntar a la secretaria">
                <Send className="h-4 w-4" />
              </button>
              <button type="button" onClick={toggleListening} disabled={loading} className={`flex h-10 w-10 shrink-0 items-center justify-center border border-border transition-colors hover:border-primary hover:text-primary disabled:opacity-45 ${listening ? "border-primary text-primary" : "text-muted-foreground"}`} aria-label={listening ? "Detener dictado" : "Preguntar hablando"} aria-pressed={listening} data-testid="button-admin-assistant-microphone">
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </form>
            <p className="text-[10px] leading-4 text-muted-foreground">El micrófono solo se activa al tocar su botón. La app no guarda grabaciones.</p>
          </div>
        </section>
      </div>

      <button
        type="button"
        onClick={() => { setOpen((current) => !current); setTimeout(() => inputRef.current?.focus(), 0); }}
        className={`fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] right-3 z-50 flex h-12 items-center gap-2 border border-primary bg-primary px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-primary-foreground shadow-lg transition-all hover:-translate-y-0.5 hover:bg-primary/90 sm:bottom-6 sm:right-6 ${open ? "pointer-events-none opacity-0" : "opacity-100"}`}
        aria-expanded={open}
        aria-label={open ? "Cerrar secretaria del panel" : "Abrir secretaria del panel"}
        aria-hidden={open}
        tabIndex={open ? -1 : 0}
        data-testid="button-admin-assistant"
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        <span>Secretaria</span>
      </button>
    </>
  );
}