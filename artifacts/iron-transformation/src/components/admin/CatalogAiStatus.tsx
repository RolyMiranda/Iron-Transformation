import { Bot, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CatalogAiStatus({
  isAnalyzing,
  error,
  hasSuggestions,
  canRetry,
  onRetry,
  language,
  testId,
}: {
  isAnalyzing: boolean;
  error: string;
  hasSuggestions: boolean;
  canRetry: boolean;
  onRetry: () => void;
  language: "en" | "es";
  testId: string;
}) {
  const es = language === "es";

  return (
    <div className="border border-primary/30 bg-primary/5 p-4" data-testid={`catalog-ai-status-${testId}`}>
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
        {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
        {isAnalyzing
          ? (es ? "Analizando imágenes…" : "Analyzing images…")
          : (es ? "Autocompletar con IA" : "AI-assisted draft")}
      </p>
      {isAnalyzing ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {es ? "La IA está preparando sugerencias para que las revises." : "AI is preparing suggestions for you to review."}
        </p>
      ) : hasSuggestions ? (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          {es
            ? "Se completaron solo los campos vacíos. Revísalos antes de guardar."
            : "Only empty fields were filled. Review them before saving."}
        </p>
      ) : error ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="text-xs text-destructive" role="alert">{error}</p>
          {canRetry && (
            <Button type="button" variant="outline" size="sm" onClick={onRetry} data-testid={`button-retry-catalog-ai-${testId}`}>
              {es ? "Reintentar" : "Retry"}
            </Button>
          )}
        </div>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          {es
            ? "Al subir imágenes, la IA propondrá nombres y descripciones; no generará códigos, precios ni estado de publicación."
            : "When you upload images, AI will suggest names and descriptions—not codes, prices, or publication status."}
        </p>
      )}
    </div>
  );
}