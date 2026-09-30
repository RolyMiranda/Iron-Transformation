const MAX_TRANSCRIPT_LENGTH = 1_000_000;
const MAX_CALL_DURATION_SECONDS = 86_400;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as UnknownRecord
    : {};
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function limitTranscript(value: string): string {
  if (value.length <= MAX_TRANSCRIPT_LENGTH) return value;
  const suffix = "\n[Transcripción truncada por límite de almacenamiento.]";
  return `${value.slice(0, MAX_TRANSCRIPT_LENGTH - suffix.length)}${suffix}`;
}

function transcriptFromMessages(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const lines = value.flatMap((entry) => {
    const item = asRecord(entry);
    const content = nonEmptyString(item.content ?? item.message ?? item.text ?? item.transcript);
    if (!content) return [];
    const role = nonEmptyString(item.role ?? item.speaker);
    const speaker = role === "assistant" || role === "bot"
      ? "Laura"
      : role === "user" || role === "customer"
        ? "Cliente"
        : role;
    return [speaker ? `${speaker}: ${content}` : content];
  });
  return lines.length ? limitTranscript(lines.join("\n")) : null;
}

export function extractVapiTranscript(messageValue: unknown): string | null {
  const message = asRecord(messageValue);
  const call = asRecord(message.call);
  const artifacts = [asRecord(message.artifact), asRecord(call.artifact)];

  for (const artifact of artifacts) {
    const transcript = nonEmptyString(artifact.transcript);
    if (transcript) return limitTranscript(transcript);

    const messagesTranscript = transcriptFromMessages(artifact.messages);
    if (messagesTranscript) return messagesTranscript;
  }

  const directTranscript = nonEmptyString(message.transcript ?? call.transcript);
  return directTranscript ? limitTranscript(directTranscript) : null;
}

export function calculateVoiceCallDurationSeconds(
  startedAt: Date | null | undefined,
  endedAt: Date | null | undefined,
): number | null {
  if (!startedAt || !endedAt || Number.isNaN(startedAt.getTime()) || Number.isNaN(endedAt.getTime())) {
    return null;
  }
  const seconds = Math.round((endedAt.getTime() - startedAt.getTime()) / 1_000);
  if (seconds < 0 || seconds > MAX_CALL_DURATION_SECONDS) return null;
  return seconds;
}