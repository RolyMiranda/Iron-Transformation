export const MIA_CHAT_OPEN_EVENT = "iron-transformation:open-mia-chat";

export type MiaQuoteHelpProject = "gate" | "rail" | "door" | "fence" | "balcony" | "ornament" | "custom";
export type MiaQuoteHelpStep = "project" | "contact" | "optional";
export interface MiaQuoteHelpContext {
  project: MiaQuoteHelpProject;
  step: MiaQuoteHelpStep;
}

export function requestMiaChatOpen(context?: MiaQuoteHelpContext): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<MiaQuoteHelpContext | undefined>(MIA_CHAT_OPEN_EVENT, { detail: context }));
}
