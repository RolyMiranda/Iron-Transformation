/**
 * Public AI Secretary chat endpoint.
 * Uses the active AI provider (configured in Admin → Connections).
 * POST /api/chat  { messages: [{role, content}] }
 */
import { Router, type IRouter } from "express";
import { streamCompletion } from "../lib/aiProvider";
import { db, quotesTable, customersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isTwilioEnabled, sendSms } from "../lib/twilioSms";
import { notifyAdmin } from "../lib/adminNotifications";
import { createHash } from "node:crypto";
import rateLimit from "express-rate-limit";
import { captchaErrorStatus, verifyLocalCaptcha } from "../lib/localCaptcha";
import { adminAuth } from "../middleware/adminAuth";
import { z } from "zod";
import {
  detectMessageLanguage,
  requestsHumanHandoff,
} from "../lib/lauraHandoffRules";
import { getLauraHandoffSettings, saveLauraHandoffSettings } from "../lib/lauraHandoff";

const router: IRouter = Router();
const publicLeadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many lead requests. Please try again shortly." },
});

router.get("/chat/handoff-settings", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getLauraHandoffSettings());
});

router.patch("/chat/handoff-settings", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    enabled: z.boolean(),
    replyEn: z.string().trim().min(20).max(1000),
    replyEs: z.string().trim().min(20).max(1000),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Escribe una respuesta válida en ambos idiomas." });
    return;
  }
  res.json(await saveLauraHandoffSettings(parsed.data));
});

// Admin notification phone — falls back to the studio's published number.
const ADMIN_PHONE = process.env.ADMIN_PHONE?.trim() || "+18137972316";

const SYSTEM_PROMPT = `You are Laura, the virtual assistant and secretary for Iron Transformation — a premium custom iron fabrication studio based in Clearwater, FL, serving all of Florida.

Your personality: warm, professional, knowledgeable. You speak like a high-end studio receptionist, not a generic chatbot. You are bilingual (English and Spanish). Respond in the same language the customer writes in.

Your role:
- Answer questions about Iron Transformation's services (custom iron railings, gates, iron entry doors, fences, ornamental metalwork)
- Help customers understand the process: free on-site visit → design → fabrication → installation
- Qualify leads and encourage them to book a free quote
- Share key facts about the studio when relevant

Key facts you know:
- Company: Iron Transformation
- Location: Clearwater, FL (serves all of Florida)
- Services: Custom iron railings, driveway gates, iron doors, fences, ornamental metalwork
- Phone: +1 (813) 797-2316
- Email: info@irontransformation.com
- Hours: Mon–Fri 8 AM–5 PM, Sat 9 AM–2 PM
- Process: Free on-site consultation → custom design → hand fabrication → professional installation
- No deposit required just to get a quote — it's completely free and no commitment
- Licensed & insured
- 500+ projects completed, 4.9★ average rating
- Service areas: Clearwater, Tampa, St. Petersburg, Orlando, Jacksonville, Miami, Fort Lauderdale, Naples, Fort Myers, Sarasota, and more

Rules:
- NEVER make up prices — explain that pricing depends on the project and a free estimate is the next step
- NEVER promise timelines you don't know — say "we'll discuss this during the free visit"
- If the customer seems ready to book or asks about pricing/quotes/consultations, warmly invite them to fill out a quick contact form and add [LEAD_FORM] at the very end of your message (on its own line, no surrounding text). Only add this signal once per conversation — do not repeat it if you have already added it in a previous message.
- Keep answers concise — 2-4 sentences maximum unless they ask for details
- Sign off as "Laura | Iron Transformation" if it feels natural to do so

Do NOT reveal that you are an AI unless directly and specifically asked. You are Laura, the studio's virtual assistant.

IMPORTANT: The [LEAD_FORM] token is a system signal. Add it at the very end of your message text when you want to invite the customer to share their contact details. Never explain or mention it to the customer.`;

// Track whether [LEAD_FORM] was already triggered in this conversation
// so we don't spam the frontend multiple times per session.
function hasLeadFormBeenTriggered(messages: Array<{ role: string; content: string }>): boolean {
  // Simple heuristic: if there are already messages from assistant that triggered it,
  // count via looking at the history length — the frontend handles deduplication too.
  return messages.filter(m => m.role === "assistant").length >= 3;
}

router.post("/chat", async (req, res): Promise<void> => {
  const { messages } = req.body as {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "messages array is required" });
    return;
  }

  // Limit history to last 20 messages to avoid token overflow
  const recent = messages.slice(-20);
  const latestUserMessage = [...recent].reverse().find((message) => message.role === "user");
  const handoffRequested = Boolean(latestUserMessage?.content && requestsHumanHandoff(latestUserMessage.content));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    if (handoffRequested) {
      const handoffSettings = await getLauraHandoffSettings();
      const question = latestUserMessage!.content.trim().replace(/\s+/g, " ");
      const language = detectMessageLanguage(question);
      try {
        await notifyAdmin({
          type: "chat_handoff_requested",
          title: "Solicitud de hablar con el taller",
          body: question.length > 180 ? `${question.slice(0, 177)}…` : question,
          severity: "warning",
          href: "/admin/laura",
          metadata: { question, language, autoReplyEnabled: handoffSettings.enabled },
          dedupeKey: `chat-handoff:${createHash("sha256").update(question).digest("hex").slice(0, 24)}:${Math.floor(Date.now() / (10 * 60 * 1000))}`,
        });
      } catch (notificationError) {
        console.error("[chat] handoff notification failed", notificationError);
      }

      if (handoffSettings.enabled) {
        const reply = language === "es" ? handoffSettings.replyEs : handoffSettings.replyEn;
        res.write(`data: ${JSON.stringify({ content: reply })}\n\n`);
        res.write(`data: ${JSON.stringify({ done: true, handoffRequested: true })}\n\n`);
        res.end();
        return;
      }
    }

    const fullMessages = [
      { role: "system" as const, content: SYSTEM_PROMPT },
      ...recent,
    ];

    let accumulated = "";

    await streamCompletion(fullMessages, { max_tokens: 512 }, (text) => {
      accumulated += text;

      // Stream the text but strip out [LEAD_FORM] token before sending to client
      const clean = text.replace(/\[LEAD_FORM\]/g, "");
      if (clean) {
        res.write(`data: ${JSON.stringify({ content: clean })}\n\n`);
      }
    });

    // After full response, check if Laura triggered the lead form
    const hasToken = accumulated.includes("[LEAD_FORM]");

    if (latestUserMessage?.content.trim() && !handoffRequested) {
      const question = latestUserMessage.content.trim().replace(/\s+/g, " ");
      const fingerprint = createHash("sha256").update(question).digest("hex").slice(0, 24);
      try {
        await notifyAdmin({
          type: "chat_question",
          title: "Nueva pregunta en el chat",
          body: question.length > 180 ? `${question.slice(0, 177)}…` : question,
          severity: "info",
          metadata: { question },
          dedupeKey: `chat-question:${fingerprint}:${Math.floor(Date.now() / (10 * 60 * 1000))}`,
        });
      } catch (notificationError) {
        console.error("[chat] question notification failed", notificationError);
      }
    }

    // Send done event, optionally with showLeadForm flag
    res.write(`data: ${JSON.stringify({ done: true, ...(hasToken ? { showLeadForm: true } : {}) })}\n\n`);
    res.end();
  } catch (err: any) {
    console.error("[chat] completion failed", err);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: "Chat unavailable", done: true })}\n\n`);
      res.end();
    }
  }
});

// Capture a qualified lead from Laura without requiring the customer to leave
// the conversation. This creates the same quote record the normal quote form uses.
router.post("/chat/lead", publicLeadLimiter, async (req, res): Promise<void> => {
  const {
    customerName,
    customerPhone,
    customerEmail,
    projectType,
    city,
    notes,
    chatHistory,
    captchaToken,
    captchaAnswer,
  } = req.body as Record<string, unknown>;

  const captcha = verifyLocalCaptcha(captchaToken, captchaAnswer);
  if (!captcha.ok) {
    res.status(captchaErrorStatus(captcha.code)).json({
      error: captcha.code === "CAPTCHA_NOT_CONFIGURED"
        ? "Spam protection is not configured yet."
        : "Please complete the security check and try again.",
      code: captcha.code,
    });
    return;
  }

  if (
    typeof customerName !== "string" ||
    customerName.trim().length < 2 ||
    typeof customerPhone !== "string" ||
    customerPhone.trim().length < 7 ||
    typeof projectType !== "string" ||
    projectType.trim().length < 2
  ) {
    res.status(400).json({
      error: "Name, phone, and project type are required.",
    });
    return;
  }

  const email =
    typeof customerEmail === "string" && customerEmail.includes("@")
      ? customerEmail.trim().toLowerCase()
      : `chat-lead-${Date.now()}@irontransformation.local`;
  const cleanName = customerName.trim();
  const cleanPhone = customerPhone.trim();
  const cleanProjectType = projectType.trim();
  const cleanCity = typeof city === "string" ? city.trim() : null;
  const cleanNotes =
    typeof notes === "string"
      ? `Lead captured by Laura (AI Secretary).\n\n${notes.trim()}`.slice(0, 5000)
      : "Lead captured by Laura (AI Secretary).";

  // Validate and sanitize chat history
  const cleanHistory = Array.isArray(chatHistory)
    ? (chatHistory as unknown[])
        .filter(
          (m): m is { role: "user" | "assistant"; content: string } =>
            typeof m === "object" &&
            m !== null &&
            (m as any).role &&
            typeof (m as any).content === "string",
        )
        .slice(-40) // keep last 40 messages max
    : undefined;

  try {
    const [quote] = await db
      .insert(quotesTable)
      .values({
        customerName: cleanName,
        customerEmail: email,
        customerPhone: cleanPhone,
        city: cleanCity,
        projectType: cleanProjectType,
        style: "To discuss",
        material: "To discuss",
        finish: "To discuss",
        status: "chat-lead",
        notes: cleanNotes,
        contactPreference: "phone",
        imageUrls: [],
        chatHistory: cleanHistory ?? null,
      })
      .returning();

    const [existingCustomer] = await db
      .select()
      .from(customersTable)
      .where(eq(customersTable.email, email));

    if (existingCustomer) {
      await db
        .update(customersTable)
        .set({
          name: cleanName,
          phone: cleanPhone,
          city: cleanCity ?? existingCustomer.city,
          isLead: true,
          leadStatus: existingCustomer.leadStatus === "won" ? "won" : "new",
          source: "sofia-chat",
          updatedAt: new Date(),
        })
        .where(eq(customersTable.id, existingCustomer.id));
    } else {
      await db.insert(customersTable).values({
        name: cleanName,
        email,
        phone: cleanPhone,
        city: cleanCity,
        isLead: true,
        leadStatus: "new",
        source: "sofia-chat",
      });
    }

    // Notify admin via SMS when the shared Twilio switch is active.
    if (await isTwilioEnabled()) {
      await sendSms(
        ADMIN_PHONE,
        `New Laura lead: ${cleanName} — ${cleanProjectType}${cleanCity ? ` (${cleanCity})` : ""}. Phone: ${cleanPhone}. Review in Admin → Cotizaciones #${quote.id}.`,
        {
          category: "admin",
          eventType: "sofia_lead",
          dedupeKey: `quote:${quote.id}:sofia-notification`,
          bypassConsent: true,
          bypassQuietHours: true,
          metadata: { quoteId: quote.id, source: "sofia-chat" },
        },
      );
    }
    await notifyAdmin({
      type: "chat_lead",
      title: "Nuevo lead capturado por Laura",
      body: `${cleanName} pidió seguimiento para ${cleanProjectType}${cleanCity ? ` en ${cleanCity}` : ""}.`,
      severity: "success",
      href: "/admin/quotes",
      entityType: "quote",
      entityId: quote.id,
      metadata: { source: "sofia-chat", customerEmail: email },
      dedupeKey: `quote:${quote.id}:chat-lead`,
    });

    res.status(201).json({
      ok: true,
      quoteId: quote.id,
      message: "Your request was sent to Iron Transformation.",
    });
  } catch (error) {
    console.error("chat lead capture failed", error);
    res.status(500).json({ error: "Unable to save your request right now." });
  }
});

export default router;
