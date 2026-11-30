import { useState } from "react";
import { Check, Copy, ExternalLink, MessageSquare, PhoneCall } from "lucide-react";

const GOOGLE_VOICE_MESSAGES_URL = "https://voice.google.com/u/0/messages";
const GOOGLE_VOICE_CALLS_URL = "https://voice.google.com/u/0/calls";

type GoogleVoiceActionsProps = {
  phone?: string | null;
  compact?: boolean;
};

export default function GoogleVoiceActions({ phone, compact = false }: GoogleVoiceActionsProps) {
  const [copied, setCopied] = useState(false);
  const normalizedPhone = phone?.trim() ?? "";

  const copyPhone = async () => {
    if (!normalizedPhone || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(normalizedPhone);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "mt-4"}`} data-testid="google-voice-actions">
      <a
        href={GOOGLE_VOICE_MESSAGES_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-9 items-center gap-1.5 border border-primary/40 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-primary transition-colors hover:bg-primary/10"
      >
        <MessageSquare className="h-3.5 w-3.5" />
        Mensajes en Google Voice
        <ExternalLink className="h-3 w-3" />
      </a>
      <a
        href={GOOGLE_VOICE_CALLS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-9 items-center gap-1.5 border border-border px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary hover:text-primary"
      >
        <PhoneCall className="h-3.5 w-3.5" />
        Llamadas
        <ExternalLink className="h-3 w-3" />
      </a>
      {normalizedPhone && (
        <button
          type="button"
          onClick={() => void copyPhone()}
          className="inline-flex min-h-9 items-center gap-1.5 border border-border px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          title="Copiar teléfono para pegarlo en Google Voice"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Teléfono copiado" : "Copiar teléfono"}
        </button>
      )}
    </div>
  );
}