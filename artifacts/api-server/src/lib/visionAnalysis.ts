import Anthropic from "@anthropic-ai/sdk";
import Groq from "groq-sdk";
import { ai } from "@workspace/integrations-gemini-ai";
import { logger } from "./logger.ts";

export type InlineVisionImage = {
  imageData: string;
  mimeType: string;
};

type JsonObjectSchema = {
  type: "object";
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties?: boolean;
};

export function buildVisionJsonPrompt(prompt: string, schema: JsonObjectSchema): string {
  return `${prompt}\n\nRequired output JSON schema (apply it exactly, without markdown or extra text):\n${JSON.stringify(schema)}`;
}

export class VisionProviderUnavailableError extends Error {
  constructor() {
    super("No hay proveedores de análisis visual configurados.");
    this.name = "VisionProviderUnavailableError";
  }
}

function isTransientGroqRateLimit(error: unknown): boolean {
  const message = errorSummary(error);
  return /429|rate_limit_exceeded/i.test(message)
    && /try again in|tokens per minute|rate limit reached/i.test(message);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const COMMON_VISION_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
let geminiVisionCooldownUntil = 0;

function extractInteractionText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(extractInteractionText).filter(Boolean).join("");
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  if (typeof record.text === "string") return record.text;
  if (typeof record.output_text === "string") return record.output_text;
  return extractInteractionText(record.content ?? record.output ?? record.steps);
}

function errorSummary(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, 400);
}

async function generateGeminiVisionText(
  apiKey: string,
  prompt: string,
  image: InlineVisionImage,
  schema: JsonObjectSchema,
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: "gemini-3.6-flash",
        input: [
          { type: "text", text: prompt },
          { type: "image", data: image.imageData, mime_type: image.mimeType },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
        generation_config: { max_output_tokens: 8192 },
      }),
      signal: controller.signal,
    });
    const responseText = await response.text();
    if (!response.ok) {
      throw new Error(`Gemini Interactions API ${response.status}: ${responseText.slice(0, 400)}`);
    }
    const payload = JSON.parse(responseText) as Record<string, unknown>;
    const text = extractInteractionText(payload.output_text ?? payload.output ?? payload.steps);
    if (!text.trim()) throw new Error("Gemini devolvió una respuesta vacía.");
    return text;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Gemini superó el límite de 25 segundos.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function generateManagedGeminiVisionText(
  prompt: string,
  image: InlineVisionImage,
  schema: JsonObjectSchema,
): Promise<string> {
  if (!ai) throw new Error("Gemini administrado no tiene credenciales configuradas.");
  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: [{
      role: "user",
      parts: [
        { text: prompt },
        { inlineData: { mimeType: image.mimeType, data: image.imageData } },
      ],
    }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      maxOutputTokens: 8192,
    },
  });
  const text = response.text;
  if (!text?.trim()) throw new Error("Gemini administrado devolvió una respuesta vacía.");
  return text;
}

async function generateGroqVisionText(apiKey: string, prompt: string, image: InlineVisionImage): Promise<string> {
  const client = new Groq({ apiKey, timeout: 12_000 });
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await client.chat.completions.create({
        model: "qwen/qwen3.8-27b",
        max_tokens: 8192,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: { url: `data:${image.mimeType};base64,${image.imageData}` },
            },
          ],
        }],
      });
      const text = response.choices[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) throw new Error("Groq devolvió una respuesta vacía.");
      return text;
    } catch (error) {
      if (attempt >= 2 || !isTransientGroqRateLimit(error)) throw error;
      await wait(1_000 * (attempt + 1));
    }
  }
}

async function generateAnthropicVisionText(apiKey: string, prompt: string, image: InlineVisionImage): Promise<string> {
  const response = await new Anthropic({ apiKey, timeout: 12_000 }).messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 8192,
    messages: [{
      role: "user",
      content: [
        { type: "text", text: prompt },
        {
          type: "image",
          source: {
            type: "base64",
            media_type: image.mimeType as "image/jpeg" | "image/png" | "image/webp",
            data: image.imageData,
          },
        },
      ],
    }],
  });
  const text = response.content.find((block) => block.type === "text")?.text;
  if (!text?.trim()) throw new Error("Anthropic devolvió una respuesta vacía.");
  return text;
}

export type VisionProviderAttempt = {
  name: string;
  generate: () => Promise<string>;
};

export async function runVisionProvidersInOrder(
  providers: VisionProviderAttempt[],
  validateOutput?: (text: string) => boolean,
): Promise<string> {
  const failures: string[] = [];
  for (const provider of providers) {
    try {
      const text = await provider.generate();
      if (!text.trim()) throw new Error("El proveedor devolvió una respuesta vacía.");
      if (validateOutput && !validateOutput(text)) {
        throw new Error("La respuesta no cumple el formato esperado; se probará el siguiente proveedor.");
      }
      return text;
    } catch (error) {
      const summary = errorSummary(error);
      failures.push(`${provider.name}: ${summary}`);
      logger.warn({ provider: provider.name, error: summary }, "Image-analysis provider failed; trying the next provider.");
    }
  }
  throw new Error(failures.length ? failures.join(" | ") : "No se encontró un proveedor compatible con esta imagen.");
}

export async function generateVisionTextWithFallback(
  prompt: string,
  image: InlineVisionImage,
  schema: JsonObjectSchema,
  validateOutput?: (text: string) => boolean,
): Promise<string> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const managedGeminiReady = Boolean(
    process.env.AI_INTEGRATIONS_GEMINI_BASE_URL && process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  );
  if (!managedGeminiReady && !geminiKey && !groqKey && !anthropicKey) {
    throw new VisionProviderUnavailableError();
  }
  const structuredPrompt = buildVisionJsonPrompt(prompt, schema);
  const providers: VisionProviderAttempt[] = [];
  if (managedGeminiReady) {
    providers.push({
      name: "Gemini administrado",
      generate: () => generateManagedGeminiVisionText(structuredPrompt, image, schema),
    });
  }

  if (geminiKey) {
    providers.push({
      name: "Gemini directo",
      generate: async () => {
        if (Date.now() < geminiVisionCooldownUntil) {
          throw new Error("Gemini está temporalmente en espera tras alcanzar un límite.");
        }
        try {
          return await generateGeminiVisionText(geminiKey, structuredPrompt, image, schema);
        } catch (error) {
          const summary = errorSummary(error);
          if (/\b429\b|RESOURCE_EXHAUSTED/i.test(summary)) {
            geminiVisionCooldownUntil = Date.now() + (/\bper day\b|daily quota|requests per day/i.test(summary)
              ? 24 * 60 * 60 * 1000
              : 10 * 60 * 1000);
          }
          throw error;
        }
      },
    });
  }

  if (COMMON_VISION_MIME_TYPES.has(image.mimeType) && groqKey) {
    providers.push({
      name: "Groq",
      generate: () => generateGroqVisionText(groqKey, structuredPrompt, image),
    });
  }

  if (COMMON_VISION_MIME_TYPES.has(image.mimeType) && anthropicKey) {
    providers.push({
      name: "Anthropic",
      generate: () => generateAnthropicVisionText(anthropicKey, structuredPrompt, image),
    });
  }

  if (!COMMON_VISION_MIME_TYPES.has(image.mimeType) && (groqKey || anthropicKey)) {
    providers.push({
      name: "Proveedores alternos",
      generate: async () => {
        throw new Error("Los proveedores alternos requieren JPG, PNG o WebP; HEIC/HEIF solo puede usar Gemini.");
      },
    });
  }
  return runVisionProvidersInOrder(providers, validateOutput);
}