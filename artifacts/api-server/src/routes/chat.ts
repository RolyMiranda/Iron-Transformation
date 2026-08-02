/**
 * Public AI Secretary chat endpoint.
 * Uses the active AI provider (configured in Admin → Connections).
 * POST /api/chat  { messages: [{role, content}] }
 */
import { Router, type IRouter } from "express";
import { streamCompletion } from "../lib/aiProvider";
import { db, quotesTable, customersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

const SYSTEM_PROMPT = `You are Sofia, the virtual assistant and secretary for Iron Transformation — a premium custom iron fabrication studio based in Clearwater, FL, serving all of Florida.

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
- If the customer seems ready to book, give them the phone number and encourage them to request a free quote via the website
- Keep answers concise — 2-4 sentences maximum unless they ask for details
- Sign off as "Sofia | Iron Transformation" if it feels natural to do so

Do NOT reveal that you are an AI unless directly and specifically asked. You are Sofia, the studio's virtual assistant.`;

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

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const fullMessages = [
      { role: "system" as const, content: SYSTEM_PROMPT },
      ...recent,
    ];

    await streamCompletion(fullMessages, { max_tokens: 512 }, (text) => {
      res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message ?? "Chat unavailable" })}\n\n`);
    res.end();
  }
});

// Capture a qualified lead from Sofia without requiring the customer to leave
// the conversation. This creates the same quote record the normal quote form uses.
router.post("/chat/lead", async (req, res): Promise<void> => {
  const {
    customerName,
    customerPhone,
    customerEmail,
    projectType,
    city,
    notes,
  } = req.body as Record<string, unknown>;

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
      ? `Lead captured by Sofia (AI Secretary).\n\n${notes.trim()}`.slice(0, 5000)
      : "Lead captured by Sofia (AI Secretary).";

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
