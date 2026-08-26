import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import {
  DEFAULT_LAURA_HANDOFF_REPLY_EN,
  DEFAULT_LAURA_HANDOFF_REPLY_ES,
} from "./lauraHandoffRules";

const ENABLED_KEY = "laura_handoff_auto_reply_enabled";
const REPLY_EN_KEY = "laura_handoff_auto_reply_en";
const REPLY_ES_KEY = "laura_handoff_auto_reply_es";

export type LauraHandoffSettings = {
  enabled: boolean;
  replyEn: string;
  replyEs: string;
};

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));
  return row?.value ?? null;
}

async function saveSetting(key: string, value: string, label: string): Promise<void> {
  const [existing] = await db
    .select({ id: systemSettingsTable.id })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));

  if (existing) {
    await db.update(systemSettingsTable)
      .set({ value, updatedAt: new Date() })
      .where(eq(systemSettingsTable.key, key));
    return;
  }

  await db.insert(systemSettingsTable).values({
    key,
    value,
    label,
    category: "laura",
    isSecret: false,
  });
}

export async function getLauraHandoffSettings(): Promise<LauraHandoffSettings> {
  const [enabled, replyEn, replyEs] = await Promise.all([
    getSetting(ENABLED_KEY),
    getSetting(REPLY_EN_KEY),
    getSetting(REPLY_ES_KEY),
  ]);

  return {
    enabled: enabled !== "false",
    replyEn: replyEn?.trim() || DEFAULT_LAURA_HANDOFF_REPLY_EN,
    replyEs: replyEs?.trim() || DEFAULT_LAURA_HANDOFF_REPLY_ES,
  };
}

export async function saveLauraHandoffSettings(settings: LauraHandoffSettings): Promise<LauraHandoffSettings> {
  await Promise.all([
    saveSetting(ENABLED_KEY, String(settings.enabled), "Enable Laura human handoff auto-reply"),
    saveSetting(REPLY_EN_KEY, settings.replyEn.trim(), "Laura human handoff reply in English"),
    saveSetting(REPLY_ES_KEY, settings.replyEs.trim(), "Laura human handoff reply in Spanish"),
  ]);
  return getLauraHandoffSettings();
}