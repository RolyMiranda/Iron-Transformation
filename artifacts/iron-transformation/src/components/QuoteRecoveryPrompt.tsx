import { ArrowRight, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/lib/analytics";

export const QUOTE_DRAFT_STORAGE_KEY = "iron-transformation.quote-draft";
const QUOTE_RECOVERY_DISMISSED_KEY = "iron-transformation.quote-recovery-dismissed";

export interface QuoteDraft {
  version: 1;
  savedAt: number;
  step: number;
  projectId: string;
  contextId: "home" | "builder" | "commercial";
  formData: Record<string, string | boolean>;
  uploadedPhotos: { name: string; url: string }[];
}

export function readQuoteDraft(): QuoteDraft | null {
  try {
    const raw = window.localStorage.getItem(QUOTE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Partial<QuoteDraft>;
    if (
      draft.version !== 1 ||
      !draft.savedAt ||
      !draft.projectId ||
      !draft.formData ||
      Date.now() - draft.savedAt > 1000 * 60 * 60 * 24 * 30
    ) {
      window.localStorage.removeItem(QUOTE_DRAFT_STORAGE_KEY);
      return null;
    }
    return {
      version: 1,
      savedAt: draft.savedAt,
      step: Math.min(3, Math.max(1, draft.step || 1)),
      projectId: draft.projectId,
      contextId: draft.contextId === "builder" || draft.contextId === "commercial" ? draft.contextId : "home",
      formData: draft.formData,
      uploadedPhotos: Array.isArray(draft.uploadedPhotos) ? draft.uploadedPhotos : [],
    };
  } catch {
    return null;
  }
}

export function clearQuoteDraft() {
  try {
    window.localStorage.removeItem(QUOTE_DRAFT_STORAGE_KEY);
  } catch {
    // Storage can be disabled; the quote can still be completed normally.
  }
}

export default function QuoteRecoveryPrompt() {
  const [, setLocation] = useLocation();
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [draft, setDraft] = useState<QuoteDraft | null>(null);

  useEffect(() => {
    if (window.location.pathname === "/quote") return;
    const storedDraft = readQuoteDraft();
    if (!storedDraft) return;
    try {
      if (window.sessionStorage.getItem(QUOTE_RECOVERY_DISMISSED_KEY) === "true") return;
    } catch {
      // Continue when session storage is unavailable.
    }
    const timer = window.setTimeout(() => setDraft(storedDraft), 10_000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!draft) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(QUOTE_RECOVERY_DISMISSED_KEY, "true");
    } catch {
      // The prompt still closes for this render.
    }
    setDraft(null);
  };

  const resume = () => {
    setDraft(null);
    setLocation("/quote?recover=1");
  };

  return (
    <div className="fixed inset-x-4 bottom-24 z-[65] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[min(440px,calc(100vw-3rem))]" role="dialog" aria-labelledby="quote-recovery-title">
      <div className="border border-[#c98a51] bg-[#252722] p-5 text-[#f3eee4] shadow-[0_20px_60px_rgba(0,0,0,.3)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#df9353]">
              {isSpanish ? "Tu idea sigue aquí" : "Your idea is still here"}
            </div>
            <h2 id="quote-recovery-title" className="mt-2 font-display text-2xl font-bold leading-none">
              {isSpanish ? "No la dejes a medias." : "Do not leave it unfinished."}
            </h2>
          </div>
          <button type="button" onClick={dismiss} className="text-[#aaa89e] transition-colors hover:text-white" aria-label={isSpanish ? "Cerrar aviso" : "Close reminder"}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-5 text-[#c4c0b6]">
          {isSpanish
            ? "Guardamos tu avance de la cotización en este navegador. Puedes continuar donde lo dejaste o hablar directamente con el estudio."
            : "We saved your quote progress in this browser. Continue where you left off or speak directly with the studio."}
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-[1fr_auto]">
          <button type="button" onClick={resume} className="inline-flex h-11 items-center justify-center gap-2 bg-[#df9353] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[#252722] transition-colors hover:bg-[#edaa70]">
            {isSpanish ? "Continuar cotización" : "Continue quote"} <ArrowRight className="h-4 w-4" />
          </button>
          <a href="tel:+18137972316" onClick={() => { trackEvent("phone_click", { page_source: "quote-recovery", placement: "call_cta" }); setDraft(null); }} className="inline-flex h-11 items-center justify-center gap-2 border border-[#6b6c62] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f3eee4] transition-colors hover:border-[#df9353] hover:text-[#df9353]">
            <Phone className="h-3.5 w-3.5" /> {isSpanish ? "Llámanos" : "Call us"}
          </a>
        </div>
        <button type="button" onClick={dismiss} className="mt-3 w-full text-center text-[10px] uppercase tracking-[0.14em] text-[#96968b] hover:text-[#f3eee4]">
          {isSpanish ? "Ahora no" : "Not now"}
        </button>
      </div>
    </div>
  );
}