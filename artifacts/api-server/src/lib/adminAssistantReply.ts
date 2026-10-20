export function extractAssistantReply(text: string): string | null {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  try {
    const parsed: unknown = JSON.parse(candidate);
    if (
      parsed
      && typeof parsed === "object"
      && "reply" in parsed
      && typeof parsed.reply === "string"
    ) {
      return parsed.reply.trim() || null;
    }
  } catch {
    // Try to recover the reply field when the model truncates or malforms its JSON.
  }

  const replyField = candidate.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/s);
  if (replyField) {
    try {
      const decoded: unknown = JSON.parse(`"${replyField[1]}"`);
      if (typeof decoded === "string" && decoded.trim()) return decoded.trim();
    } catch {
      const recovered = replyField[1]
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, "")
        .replace(/\\"/g, "\"")
        .replace(/\\\\/g, "\\")
        .trim();
      if (recovered) return recovered;
    }
  }

  if (cleaned && !/^[\[{]/.test(cleaned)) return cleaned;
  return null;
}

export function limitAssistantReply(text: string, maxLength = 1000): string {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (normalized.length <= maxLength) return normalized;

  const excerpt = normalized.slice(0, maxLength - 1);
  const lastSentenceEnd = Math.max(
    excerpt.lastIndexOf("."),
    excerpt.lastIndexOf("!"),
    excerpt.lastIndexOf("?"),
  );
  if (lastSentenceEnd >= maxLength * 0.55) return excerpt.slice(0, lastSentenceEnd + 1).trim();
  return `${excerpt.replace(/\s+\S*$/, "").trim()}…`;
}
