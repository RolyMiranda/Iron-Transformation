export const DEFAULT_LAURA_HANDOFF_REPLY_EN =
  "Of course — I can connect you with someone from our workshop. Call us at +1 (813) 797-2316, or share your name and phone here and our team will follow up during business hours.";

export const DEFAULT_LAURA_HANDOFF_REPLY_ES =
  "Claro — puedo conectarte con una persona de nuestro taller. Llámanos al +1 (813) 797-2316, o comparte tu nombre y teléfono aquí y nuestro equipo te contactará durante el horario de atención.";

const ENGLISH_HANDOFF_VERBS = /\b(talk|speak|chat|connect|reach|contact|get me|transfer|representative|agent)\b/i;
const ENGLISH_HUMAN_TARGET = /\b(human|person|someone|real|live|staff|team|workshop|shop)\b/i;
const SPANISH_HANDOFF_VERBS = /\b(hablar|hable|hablo|comunicarme|contactar|pasa(?:r)?me|transferir|atenderme|conectar(?:me)?)\b/i;
const SPANISH_HUMAN_TARGET = /\b(persona|alguien|humano|humana|equipo|taller|representante|asesor(?:a)?)\b/i;

export function requestsHumanHandoff(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  return (
    (ENGLISH_HANDOFF_VERBS.test(text) && ENGLISH_HUMAN_TARGET.test(text)) ||
    (SPANISH_HANDOFF_VERBS.test(text) && SPANISH_HUMAN_TARGET.test(text)) ||
    /\b(persona|alguien|humano|humana)\b.{0,45}\b(taller|equipo|real)\b/i.test(text)
  );
}

export function detectMessageLanguage(message: string): "en" | "es" {
  return /[¿¡]|(?:\b(quiero|necesito|hablar|persona|alguien|taller|por favor|hola)\b)/i.test(message) ? "es" : "en";
}