import assert from "node:assert/strict";
import test from "node:test";
import { CHAT_MESSAGE_MAX_LENGTH, cleanChatContent } from "./chatConversationRules.ts";

test("chat content is trimmed, rejects blanks, and has a server-side length cap", () => {
  assert.equal(cleanChatContent("  hello Laura  "), "hello Laura");
  assert.equal(cleanChatContent(" \n\t "), null);
  assert.equal(cleanChatContent(null), null);
  assert.equal(cleanChatContent("x".repeat(CHAT_MESSAGE_MAX_LENGTH + 100))?.length, CHAT_MESSAGE_MAX_LENGTH);
});