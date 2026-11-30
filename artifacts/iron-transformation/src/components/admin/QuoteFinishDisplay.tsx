type QuoteFinishDisplayProps = {
  finish?: string | null;
  colorHex?: string | null;
  fallback?: string;
  testId?: string;
};

export function QuoteFinishDisplay({ finish, colorHex, fallback = "—", testId = "quote-finish-display" }: QuoteFinishDisplayProps) {
  const safeHex = typeof colorHex === "string" && /^#[0-9a-f]{6}$/i.test(colorHex)
    ? colorHex.toUpperCase()
    : null;

  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid={testId}>
      {safeHex && (
        <span
          className="inline-block h-4 w-4 shrink-0 border border-border"
          style={{ backgroundColor: safeHex }}
          aria-label={`Color ${safeHex}`}
          data-testid={`${testId}-swatch`}
        />
      )}
      <span>{finish?.trim() || fallback}</span>
      {safeHex && <span className="font-mono text-xs text-muted-foreground">{safeHex}</span>}
    </span>
  );
}