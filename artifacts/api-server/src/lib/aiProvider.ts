/**
 * Dynamic AI provider helper.
 * Reads the active provider + API key from system_settings (DB).
 * Falls back to environment variables when no DB entry exists.
 *
 * Supported providers: groq | openai | anthropic | gemini
 */
import Groq from "groq-sdk";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { db, systemSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

// ── Settings cache (TTL: 30 s) ────────────────────────────────────────────────
const cache = new Map<string, { value: string | null; expires: number }>();
const CACHE_TTL = 30_000;

async function getSetting(key: string): Promise<string | null> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.value;
  try {
    const [row] = await db
      .select()
      .from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, key));
    const value = row?.value ?? null;
    cache.set(key, { value, expires: now + CACHE_TTL });
    return value;
  } catch {
    return null;
  }
}

export function invalidateSettingsCache() {
  cache.clear();
}

// ── Types ─────────────────────────────────────────────────────────────────────
export type AiProvider = "groq" | "openai" | "anthropic" | "gemini";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOptions {
  /** Override model (falls back to DB setting, then hard-coded default) */
  model?: string;
  max_tokens?: number;
}

// ── Active provider resolution ────────────────────────────────────────────────
export async function getActiveProvider(): Promise<AiProvider> {
  const v = await getSetting("ai_provider_active");
  if (v === "openai" || v === "anthropic" || v === "gemini" || v === "groq") return v;
  return "groq";
}

// ── Streaming completion ──────────────────────────────────────────────────────
/**
 * Call the active AI provider and stream text chunks to `onChunk`.
 * Returns the complete assembled text when done.
 */
export async function streamCompletion(
  messages: ChatMessage[],
  options: CompletionOptions = {},
  onChunk: (text: string) => void,
): Promise<string> {
  const provider = await getActiveProvider();
  let fullText = "";

  // ── Groq ──────────────────────────────────────────────────────────────────
  if (provider === "groq") {
    const apiKey = (await getSetting("groq_api_key")) ?? process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("Groq API key not configured. Set it in Admin → Connections.");
    const client = new Groq({ apiKey });
    const model =
      options.model ??
      (await getSetting("groq_model")) ??
      "openai/gpt-oss-20b";
    const stream = await client.chat.completions.create({
      model,
      messages,
      stream: true,
      max_tokens: options.max_tokens ?? 8192,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) {
        fullText += text;
        onChunk(text);
      }
    }
    return fullText;
  }

  // ── OpenAI ────────────────────────────────────────────────────────────────
  if (provider === "openai") {
    const apiKey = (await getSetting("openai_api_key")) ?? process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OpenAI API key not configured. Set it in Admin → Connections.");
    const client = new OpenAI({ apiKey });
    const model =
      options.model ?? (await getSetting("openai_model")) ?? "gpt-4o-mini";
    const stream = await client.chat.completions.create({
      model,
      messages,
      stream: true,
      max_tokens: options.max_tokens ?? 8192,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) {
        fullText += text;
        onChunk(text);
      }
    }
    return fullText;
  }

  // ── Anthropic ─────────────────────────────────────────────────────────────
  if (provider === "anthropic") {
    const apiKey = (await getSetting("anthropic_api_key")) ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("Anthropic API key not configured. Set it in Admin → Connections.");
    const client = new Anthropic({ apiKey });
    const model =
      options.model ??
      (await getSetting("anthropic_model")) ??
      "claude-3-5-haiku-20241022";
    const systemMsg = messages.find((m) => m.role === "system")?.content;
    const userMessages = messages.filter((m) => m.role !== "system");
    const stream = await client.messages.create({
      model,
      max_tokens: options.max_tokens ?? 8192,
      ...(systemMsg ? { system: systemMsg } : {}),
      messages: userMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      stream: true,
    });
    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        fullText += event.delta.text;
        onChunk(event.delta.text);
      }
    }
    return fullText;
  }

  // ── Gemini ────────────────────────────────────────────────────────────────
  if (provider === "gemini") {
    const apiKey = (await getSetting("gemini_api_key")) ?? process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Gemini API key not configured. Set it in Admin → Connections.");
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName =
      options.model ?? (await getSetting("gemini_model")) ?? "gemini-1.5-flash";
    const systemMsg = messages.find((m) => m.role === "system")?.content;
    const userContent = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join("\n");
    const geminiModel = genAI.getGenerativeModel({
      model: modelName,
      ...(systemMsg ? { systemInstruction: systemMsg } : {}),
    });
    const result = await geminiModel.generateContentStream(userContent);
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        fullText += text;
        onChunk(text);
      }
    }
    return fullText;
  }

  throw new Error(`Unknown AI provider: ${provider}`);
}

// ── Non-streaming completion ──────────────────────────────────────────────────
/**
 * Call the active AI provider and return the full response text.
 */
export async function callCompletion(
  messages: ChatMessage[],
  options: CompletionOptions = {},
): Promise<string> {
  const provider = await getActiveProvider();

  if (provider === "groq") {
    const apiKey = (await getSetting("groq_api_key")) ?? process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("Groq API key not configured.");
    const client = new Groq({ apiKey });
    const model =
      options.model ?? (await getSetting("groq_model")) ?? "openai/gpt-oss-20b";
    const resp = await client.chat.completions.create({
      model,
      messages,
      max_tokens: options.max_tokens ?? 400,
    });
    return resp.choices[0]?.message?.content?.trim() ?? "";
  }

  if (provider === "openai") {
    const apiKey = (await getSetting("openai_api_key")) ?? process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OpenAI API key not configured.");
    const client = new OpenAI({ apiKey });
    const model = options.model ?? (await getSetting("openai_model")) ?? "gpt-4o-mini";
    const resp = await client.chat.completions.create({
      model,
      messages,
      max_tokens: options.max_tokens ?? 400,
    });
    return resp.choices[0]?.message?.content?.trim() ?? "";
  }

  if (provider === "anthropic") {
    const apiKey = (await getSetting("anthropic_api_key")) ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("Anthropic API key not configured.");
    const client = new Anthropic({ apiKey });
    const model =
      options.model ??
      (await getSetting("anthropic_model")) ??
      "claude-3-5-haiku-20241022";
    const systemMsg = messages.find((m) => m.role === "system")?.content;
    const userMessages = messages.filter((m) => m.role !== "system");
    const resp = await client.messages.create({
      model,
      max_tokens: options.max_tokens ?? 400,
      ...(systemMsg ? { system: systemMsg } : {}),
      messages: userMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    });
    const block = resp.content[0];
    return block?.type === "text" ? block.text.trim() : "";
  }

  if (provider === "gemini") {
    const apiKey = (await getSetting("gemini_api_key")) ?? process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Gemini API key not configured.");
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName =
      options.model ?? (await getSetting("gemini_model")) ?? "gemini-1.5-flash";
    const systemMsg = messages.find((m) => m.role === "system")?.content;
    const userContent = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join("\n");
    const geminiModel = genAI.getGenerativeModel({
      model: modelName,
      ...(systemMsg ? { systemInstruction: systemMsg } : {}),
    });
    const result = await geminiModel.generateContent(userContent);
    return result.response.text().trim();
  }

  throw new Error(`Unknown AI provider: ${provider}`);
}

export async function generateAssistantSpeech(text: string): Promise<Buffer> {
  const apiKey = (await getSetting("gemini_api_key")) ?? process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Gemini API key not configured.");

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [{
            text,
            speech_metadata: {
              style: "Voz femenina adulta, cálida y cercana. Español latino neutro, pronunciación clara y ritmo conversacional natural, con tono profesional.",
            },
          }],
        }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(45_000),
    },
  );

  if (!response.ok) {
    throw new Error(`Gemini TTS returned HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || !("candidates" in payload)) {
    throw new Error("Gemini TTS returned an invalid response.");
  }

  const candidates = (payload as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
      };
    }>;
  }).candidates;
  const audioPart = candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.inlineData?.data === "string",
  )?.inlineData;

  if (!audioPart?.data) throw new Error("Gemini TTS response did not contain audio.");

  const audio = Buffer.from(audioPart.data, "base64");
  if (audio.length < 44 || audio.toString("ascii", 0, 4) !== "RIFF") {
    throw new Error(`Gemini TTS returned an unsupported audio format (${audioPart.mimeType ?? "unknown"}).`);
  }

  return audio;
}
