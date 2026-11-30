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

export type VapiConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

function normalizeConversationRole(value: unknown): VapiConversationMessage["role"] | null {
  const role = nonEmptyString(value)
    ?.normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  if (role && ["assistant", "bot", "laura", "mia"].includes(role)) return "assistant";
  if (role && ["user", "customer", "client", "caller"].includes(role)) return "user";
  return null;
}

function conversationMessagesFromArray(value: unknown): VapiConversationMessage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = asRecord(entry);
    const role = normalizeConversationRole(item.role ?? item.speaker);
    const content = nonEmptyString(item.content ?? item.message ?? item.text ?? item.transcript);
    return role && content ? [{ role, content }] : [];
  });
}

function conversationMessagesFromTranscript(value: unknown): VapiConversationMessage[] {
  if (typeof value !== "string") return [];
  return value.split(/\r?\n/).flatMap((line) => {
    const match = line.trim().match(/^(user|customer|client|caller|assistant|bot|laura|m[ií]a)\s*:(.*)$/i);
    if (!match) return [];
    const role = normalizeConversationRole(match[1]);
    const content = nonEmptyString(match[2]);
    return role && content ? [{ role, content }] : [];
  });
}

export function extractVapiConversationMessages(messageValue: unknown): VapiConversationMessage[] {
  const message = asRecord(messageValue);
  const call = asRecord(message.call);
  const artifacts = [asRecord(message.artifact), asRecord(call.artifact)];
  const messageArrays = [
    message.messages,
    artifacts[0].messages,
    call.messages,
    artifacts[1].messages,
  ];
  for (const value of messageArrays) {
    const messages = conversationMessagesFromArray(value);
    if (messages.length) return messages;
  }

  const transcripts = [
    artifacts[0].transcript,
    artifacts[1].transcript,
    message.transcript,
    call.transcript,
  ];
  for (const value of transcripts) {
    const messages = conversationMessagesFromTranscript(value);
    if (messages.length) return messages;
  }
  return [];
}

export function hasUsefulVapiCallData(
  messages: readonly VapiConversationMessage[],
  leadDraft?: Record<string, unknown> | null,
): boolean {
  const meaningfulValue = (value: unknown) =>
    typeof value === "string" &&
    value.trim().length > 0 &&
    !/^(?:unknown|not provided|not specified|unspecified|n\/?a|none)$/i.test(value.trim());

  if (leadDraft && [
    leadDraft.customerName,
    leadDraft.projectType,
    leadDraft.notes,
    leadDraft.siteAddress,
    leadDraft.city,
    leadDraft.siteState,
    leadDraft.zipCode,
  ].some(meaningfulValue)) return true;

  const nonInformativeWords = new Set([
    "hi", "hello", "hey", "hola", "good", "morning", "afternoon", "evening",
    "buenos", "buenas", "dias", "tardes", "noches", "yes", "yeah", "yep",
    "no", "nope", "ok", "okay", "sure", "right", "thanks", "thank", "you",
    "gracias", "bye", "goodbye", "adios", "un", "one", "moment", "memento",
    "hold", "on", "espera", "uh", "um", "mm", "hmm", "i", "im", "am",
    "my", "name", "is", "this", "here", "there", "mia", "laura", "please",
    "me", "the", "a", "an", "and", "or", "to", "can", "could", "would",
    "do", "did", "are", "you", "calling",
  ]);
  const usefulSingleWords = new Set([
    "gate", "gates", "door", "doors", "railing", "railings", "fence", "fencing",
    "quote", "estimate", "price", "pricing", "project", "install", "installation",
    "repair", "help", "question", "call", "email", "address", "zip", "phone",
    "schedule", "appointment", "visit", "stop",
  ]);
  return messages.some((message) => {
    if (message.role !== "user") return false;
    const content = message.content
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[.!?,;:]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const informativeWords = content.split(" ").filter((word) => word && !nonInformativeWords.has(word));
    const introducesName = /^(?:my name is|this is|i am|i'm|me llamo|soy)\s+[\p{L}][\p{L}'-]*/iu.test(message.content.trim());
    return introducesName ||
      informativeWords.length >= 2 ||
      informativeWords.some((word) => usefulSingleWords.has(word));
  });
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

  const directMessagesTranscript = transcriptFromMessages(message.messages) ??
    transcriptFromMessages(call.messages);
  if (directMessagesTranscript) return directMessagesTranscript;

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