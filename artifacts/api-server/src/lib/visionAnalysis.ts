import Anthropic from "@anthropic-ai/sdk";
import Groq from "groq-sdk";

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

export class VisionProviderUnavailableError extends Error {
  constructor() {
    super("No hay proveedores de análisis visual configurados.");
    this.name = "VisionProviderUnavailableError";
  }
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
        generation_config: { max_output_tokens: 2048 },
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

async function generateGroqVisionText(apiKey: string, prompt: string, image: InlineVisionImage): Promise<string> {
  const client = new Groq({ apiKey, timeout: 12_000 });
  const response = await client.chat.completions.create({
    model: "qwen/qwen3.8-27b",
    max_tokens: 2048,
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
}

async function generateAnthropicVisionText(apiKey: string, prompt: string, image: InlineVisionImage): Promise<string> {
  const response = await new Anthropic({ apiKey, timeout: 12_000 }).messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 2048,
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

export async function generateVisionTextWithFallback(
  prompt: string,
  image: InlineVisionImage,
  schema: JsonObjectSchema,
): Promise<string> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (!geminiKey && !groqKey && !anthropicKey) throw new VisionProviderUnavailableError();

  const failures: string[] = [];
  if (geminiKey && Date.now() >= geminiVisionCooldownUntil) {
    try {
      return await generateGeminiVisionText(geminiKey, prompt, image, schema);
    } catch (error) {
      const summary = errorSummary(error);
      if (/\b429\b|RESOURCE_EXHAUSTED/i.test(summary)) {
        geminiVisionCooldownUntil = Date.now() + (/\bper day\b|daily quota|requests per day/i.test(summary)
          ? 24 * 60 * 60 * 1000
          : 10 * 60 * 1000);
      }
      failures.push(`Gemini: ${summary}`);
      console.warn("Gemini image analysis failed; trying a vision fallback.", errorSummary(error));
    }
  } else if (geminiKey) {
    failures.push("Gemini está temporalmente en espera tras alcanzar un límite; se probará otro proveedor.");
  }

  if (COMMON_VISION_MIME_TYPES.has(image.mimeType) && groqKey) {
    try {
      return await generateGroqVisionText(groqKey, prompt, image);
    } catch (error) {
      failures.push(`Groq: ${errorSummary(error)}`);
      console.warn("Groq ornament image analysis failed; trying Anthropic fallback.", errorSummary(error));
    }
  }

  if (COMMON_VISION_MIME_TYPES.has(image.mimeType) && anthropicKey) {
    try {
      return await generateAnthropicVisionText(anthropicKey, prompt, image);
    } catch (error) {
      failures.push(`Anthropic: ${errorSummary(error)}`);
      console.warn("Anthropic ornament image analysis failed.", errorSummary(error));
    }
  }

  if (!COMMON_VISION_MIME_TYPES.has(image.mimeType) && (groqKey || anthropicKey)) {
    failures.push("Los proveedores alternos requieren JPG, PNG o WebP; HEIC/HEIF solo puede usar Gemini.");
  }
  throw new Error(failures.length ? failures.join(" | ") : "No se encontró un proveedor compatible con este formato.");
}