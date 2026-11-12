import { randomUUID } from "node:crypto";
import { desc, eq, like } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import type { MiaKnowledgeAudience, MiaKnowledgeEntry } from "./aiLearningRules";

const MIA_KNOWLEDGE_PREFIX = "mia_knowledge_v1_";
export const MAX_MIA_KNOWLEDGE_ENTRIES = 40;

export { formatMiaKnowledge } from "./aiLearningRules";
export type { MiaKnowledgeAudience, MiaKnowledgeEntry } from "./aiLearningRules";

function parseEntry(id: string, value: string | null): MiaKnowledgeEntry | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<MiaKnowledgeEntry>;
    if (
      parsed.id !== id
      || typeof parsed.title !== "string"
      || typeof parsed.content !== "string"
      || (parsed.audience !== "public" && parsed.audience !== "admin")
    ) return null;
    return {
      id,
      title: parsed.title.trim().slice(0, 120),
      content: parsed.content.trim().slice(0, 1000),
      audience: parsed.audience,
    };
  } catch {
    return null;
  }
}

export async function listMiaKnowledge(): Promise<MiaKnowledgeEntry[]> {
  const rows = await db
    .select({ key: systemSettingsTable.key, value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(like(systemSettingsTable.key, `${MIA_KNOWLEDGE_PREFIX}%`))
    .orderBy(desc(systemSettingsTable.updatedAt))
    .limit(MAX_MIA_KNOWLEDGE_ENTRIES);
  return rows.flatMap((row) => {
    const id = row.key.slice(MIA_KNOWLEDGE_PREFIX.length);
    const entry = parseEntry(id, row.value);
    return entry ? [entry] : [];
  });
}

export async function saveMiaKnowledge(
  input: Omit<MiaKnowledgeEntry, "id">,
  existingId?: string,
): Promise<MiaKnowledgeEntry> {
  const entry: MiaKnowledgeEntry = {
    id: existingId ?? randomUUID(),
    title: input.title.trim(),
    content: input.content.trim(),
    audience: input.audience,
  };
  await db.insert(systemSettingsTable).values({
    key: `${MIA_KNOWLEDGE_PREFIX}${entry.id}`,
    value: JSON.stringify(entry),
    label: "Mía: conocimiento aprobado",
    category: "ai",
    isSecret: false,
  }).onConflictDoUpdate({
    target: systemSettingsTable.key,
    set: {
      value: JSON.stringify(entry),
      label: "Mía: conocimiento aprobado",
      category: "ai",
      isSecret: false,
    },
  });
  return entry;
}

export async function deleteMiaKnowledge(id: string): Promise<void> {
  await db.delete(systemSettingsTable)
    .where(eq(systemSettingsTable.key, `${MIA_KNOWLEDGE_PREFIX}${id}`));
}

