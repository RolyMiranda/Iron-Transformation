export const CHAT_MESSAGE_MAX_LENGTH = 4000;

export function cleanChatContent(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const content = value.trim();
  if (!content) return null;
  return content.slice(0, CHAT_MESSAGE_MAX_LENGTH);
}