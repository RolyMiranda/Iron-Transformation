export const MIA_CHAT_OPEN_EVENT = "iron-transformation:open-mia-chat";

export function requestMiaChatOpen(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(MIA_CHAT_OPEN_EVENT));
}
