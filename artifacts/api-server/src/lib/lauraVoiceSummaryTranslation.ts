import { and, eq, isNull } from "drizzle-orm";
import { db, lauraVoiceCallsTable } from "@workspace/db";
import { callCompletion } from "./aiProvider";

const MAX_TRANSLATION_INPUT = 2_000;
const MAX_TRANSLATION_OUTPUT = 2_000;
const translationInFlight = new Set<number>();

export async function translateLauraVoiceCallSummary(callId: number): Promise<boolean> {
  if (translationInFlight.has(callId)) return false;
  translationInFlight.add(callId);

  try {
    const [call] = await db.select({
      id: lauraVoiceCallsTable.id,
      summary: lauraVoiceCallsTable.summary,
      summaryEs: lauraVoiceCallsTable.summaryEs,
    }).from(lauraVoiceCallsTable)
      .where(and(eq(lauraVoiceCallsTable.id, callId), isNull(lauraVoiceCallsTable.deletedAt)))
      .limit(1);

    const originalSummary = call?.summary;
    if (!call || !originalSummary || call.summaryEs) return false;
    const sourceSummary = originalSummary.trim().slice(0, MAX_TRANSLATION_INPUT);
    if (!sourceSummary) return false;

    const translated = await callCompletion([
      {
        role: "system",
        content: "Translate the supplied call summary faithfully into Spanish. If it is already in Spanish, return it unchanged. Do not summarize, infer, add facts, or include commentary. Return only the Spanish text.",
      },
      { role: "user", content: sourceSummary },
    ], { max_tokens: 400 });
    const summaryEs = translated.trim().slice(0, MAX_TRANSLATION_OUTPUT);
    if (!summaryEs) return false;

    const [updated] = await db.update(lauraVoiceCallsTable).set({
      summaryEs,
      updatedAt: new Date(),
    }).where(and(
      eq(lauraVoiceCallsTable.id, callId),
      eq(lauraVoiceCallsTable.summary, originalSummary),
      isNull(lauraVoiceCallsTable.summaryEs),
      isNull(lauraVoiceCallsTable.deletedAt),
    )).returning({ id: lauraVoiceCallsTable.id });
    return Boolean(updated);
  } finally {
    translationInFlight.delete(callId);
  }
}

export async function translateLauraVoiceCallSummaries(
  callIds: number[],
): Promise<{ translatedCount: number; failedCallIds: number[] }> {
  let translatedCount = 0;
  const failedCallIds: number[] = [];
  for (const callId of [...new Set(callIds)].slice(0, 8)) {
    try {
      if (await translateLauraVoiceCallSummary(callId)) translatedCount += 1;
    } catch {
      failedCallIds.push(callId);
    }
  }
  return { translatedCount, failedCallIds };
}