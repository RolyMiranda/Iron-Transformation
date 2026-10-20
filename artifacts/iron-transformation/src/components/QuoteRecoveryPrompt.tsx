import { ArrowRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";

export const QUOTE_DRAFT_STORAGE_KEY = "iron-transformation.quote-draft";
const QUOTE_RECOVERY_DISMISSED_KEY = "iron-transformation.quote-recovery-dismissed";

export interface QuoteDraft {
  version: 1;
  flowId?: string;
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
      flowId: typeof draft.flowId === "string" ? draft.flowId : "",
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
  const [location, setLocation] = useLocation();
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [draft, setDraft] = useState<QuoteDraft | null>(null);
  const [formActive, setFormActive] = useState(false);

  useEffect(() => {
    setDraft(null);
    setFormActive(false);
    if (location === "/quote" || location === "/checkout" || location.startsWith("/admin")) return;
    const storedDraft = readQuoteDraft();
    if (!storedDraft) return;
    try {
      if (window.sessionStorage.getItem(QUOTE_RECOVERY_DISMISSED_KEY) === "true") return;
    } catch {
      // Continue when session storage is unavailable.
    }
    const syncFormFocus = () => setFormActive(Boolean(document.activeElement?.closest("form")));
    const syncFormFocusAfterBlur = () => window.setTimeout(syncFormFocus, 0);
    document.addEventListener("focusin", syncFormFocus);
    document.addEventListener("focusout", syncFormFocusAfterBlur);
    const timer = window.setTimeout(() => {
      syncFormFocus();
      if (!document.activeElement?.closest("form")) setDraft(storedDraft);
    }, 10_000);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("focusin", syncFormFocus);
      document.removeEventListener("focusout", syncFormFocusAfterBlur);
    };
  }, [location]);

  if (!draft || formActive) return null;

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
    <div className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[65] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[min(470px,calc(100vw-2.5rem))]" role="region" aria-labelledby="quote-recovery-title">
      <div className="flex items-center gap-3 border border-border bg-background p-3 text-foreground shadow-lg">
        <p id="quote-recovery-title" className="min-w-0 flex-1 text-xs leading-5">
          {isSpanish ? "Tu cotización quedó guardada en este navegador." : "Your estimate is saved in this browser."}
        </p>
        <button type="button" onClick={resume} className="inline-flex min-h-10 shrink-0 items-center gap-1 border border-primary px-3 text-[10px] font-bold uppercase tracking-wide text-primary hover:bg-primary/10">
          {isSpanish ? "Continuar" : "Resume"} <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={dismiss} className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground" aria-label={isSpanish ? "Cerrar aviso" : "Close reminder"}>
            <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}