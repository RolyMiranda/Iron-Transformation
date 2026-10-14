import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const googleAdsNativeLeadsTable = pgTable("google_ads_native_leads", {
  id: text("id").primaryKey(),
  resourceName: text("resource_name").notNull().unique(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull(),
  campaignId: text("campaign_id"),
  campaignName: text("campaign_name"),
  campaignStatus: text("campaign_status"),
  contactDataEncrypted: text("contact_data_encrypted").notNull(),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).notNull().defaultNow(),
});

export type GoogleAdsNativeLead = typeof googleAdsNativeLeadsTable.$inferSelect;
