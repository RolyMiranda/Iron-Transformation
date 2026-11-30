import { extractVapiConversationMessages } from "./lauraVoiceArtifacts.ts";
import { extractLauraVoiceLeadDraft } from "./lauraVoiceLeadDraft.ts";

export const MISSED_CALL_CALLBACK_DELAY_MS = 10_000;
export const MISSED_CALL_CALLBACK_KEY_PREFIX = "missed-call-callback:";
export const QUOTE_REQUEST_FOLLOW_UP_DELAY_MS = 5 * 60_000;
export const QUOTE_REQUEST_FOLLOW_UP_KEY_PREFIX = "quote:";
export const CHAT_LEAD_FOLLOW_UP_KEY_PREFIX = "chat-lead:";
export const ADMIN_MANUAL_QUOTE_CALL_KEY_PREFIX = "admin-manual-quote:";

export function canDispatchQuoteFollowUp(
  source: "quote-request" | "chat-lead" | "manual-admin",
  _hasValidConsent: boolean,
): boolean {
  return source === "manual-admin";
}

export const MISSED_CALL_CONSENT_PROMPT =
  "Hi, this is Mía from Iron Transformation. This call may be transcribed. If we get disconnected before I can capture your project details, may I call you back once in about 30 minutes? Please say yes or no.";

export const MISSED_CALL_CALLBACK_FIRST_MESSAGE =
  "Hi! This is Mía from Iron Transformation. We got your call a little while ago, but we weren't able to take your information. How can I help you today?";
export const MISSED_CALL_CALLBACK_FIRST_MESSAGE_ES =
  "Hola, habla Mía de Iron Transformation. Vimos que intentaste llamarnos, pero no alcanzamos a tomar tus datos. ¿En qué podemos ayudarte?";

export const QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE =
  "Hi, this is Mía, Iron Transformation's automated assistant. I'm calling about your quote request. Is now a good time for a few quick questions about your project?";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}' ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function consentPromptLanguage(value: string): "en" | "es" | null {
  const text = normalizeText(value);
  const disclosesTranscription =
    /(?:this call|the call|esta llamada|la llamada).{0,100}\btranscrib/.test(text);
  const asksPermission = /\b(?:may i|can i|could i|would it be okay if i|is it okay if i|puedo|podria|me permite)\b/.test(text);
  const offersCallback = /(?:call you back|call back|return your call|devolver(?:te|le)? la llamada|volver a llamar|llamar de vuelta)/.test(text);
  const limitsToOne = /\b(?:once|one time|one time only|una vez|una sola vez)\b/.test(text);
  const statesDelay = /\b(?:30 minutes?|thirty minutes?|half an hour|30 minutos?|media hora)\b/.test(text);

  if (!disclosesTranscription || !asksPermission || !offersCallback || !limitsToOne || !statesDelay) {
    return null;
  }
  return /\b(?:esta llamada|la llamada|puedo|podria|una vez|minutos|media hora)\b/.test(text) ? "es" : "en";
}

function isExplicitAffirmative(value: string): boolean {
  const normalized = normalizeText(value);
  return new Set([
    "yes",
    "yes please",
    "yeah",
    "yeah please",
    "yep",
    "sure",
    "sure please",
    "okay",
    "ok",
    "absolutely",
    "i agree",
    "i consent",
    "that's fine",
    "that's okay",
    "go ahead",
    "please do",
    "sounds good",
    "si",
    "si por favor",
    "claro",
    "de acuerdo",
    "acepto",
    "por supuesto",
    "esta bien",
    "vale",
    "adelante",
  ]).has(normalized);
}

function isSimpleClosingAcknowledgement(value: string): boolean {
  const normalized = normalizeText(value);
  return new Set([
    "thanks",
    "thank you",
    "okay",
    "ok",
    "bye",
    "goodbye",
    "gracias",
    "adios",
  ]).has(normalized);
}

export function detectMissedCallCallbackConsent(message: unknown): "en" | "es" | null {
  const conversation = extractVapiConversationMessages(message);
  const promptIndex = conversation.findIndex((item) =>
    item.role === "assistant" && consentPromptLanguage(item.content) !== null,
  );
  if (promptIndex < 0) return null;

  const responseIndex = conversation.findIndex((item, index) =>
    index > promptIndex && item.role === "user",
  );
  if (responseIndex < 0 || !isExplicitAffirmative(conversation[responseIndex].content)) return null;

  const laterUserMessages = conversation.slice(responseIndex + 1).filter((item) => item.role === "user");
  if (laterUserMessages.some((item) => !isSimpleClosingAcknowledgement(item.content))) return null;

  return consentPromptLanguage(conversation[promptIndex].content);
}

export function detectMissedCallCallbackRefusal(message: unknown): boolean {
  const conversation = extractVapiConversationMessages(message);
  const optOutPattern = /\b(?:do not call me|don't call me|stop calling me|no me llames|no me llamen|no me vuelva a llamar|no quiero que me llamen)\b/i;
  if (conversation.some((item) => item.role === "user" && optOutPattern.test(normalizeText(item.content)))) {
    return true;
  }
  const promptIndex = conversation.findIndex((item) =>
    item.role === "assistant" && consentPromptLanguage(item.content) !== null,
  );
  if (promptIndex < 0) return false;
  const response = conversation.find((item, index) => index > promptIndex && item.role === "user");
  if (!response) return false;
  return new Set(["no", "no thanks", "no thank you", "no gracias", "no por favor", "ahora no"]).has(
    normalizeText(response.content),
  );
}

export function hasCapturedLauraVoiceLeadDetails(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).some(
    (item) => typeof item === "string" && item.trim().length > 0,
  );
}

export function hasMinimumLauraVoiceLeadDetails(value: unknown): boolean {
  const draft = extractLauraVoiceLeadDraft(value);
  return Boolean(draft?.customerName && draft.projectType);
}

export function missedCallCallbackIdempotencyKey(providerCallId: string): string {
  return `${MISSED_CALL_CALLBACK_KEY_PREFIX}${providerCallId}`;
}
