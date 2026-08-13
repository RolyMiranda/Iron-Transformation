import { db, seoSettingsTable } from "@workspace/db";

/**
 * The shop is enabled by default so an existing installation keeps its
 * previous behavior until an administrator explicitly turns it off.
 */
export async function isShopEnabled(): Promise<boolean> {
  const [settings] = await db
    .select({ shopEnabled: seoSettingsTable.shopEnabled })
    .from(seoSettingsTable)
    .limit(1);
  return settings?.shopEnabled !== false;
}