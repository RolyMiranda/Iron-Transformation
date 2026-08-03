import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Social publishing preferences. OAuth access tokens are intentionally not
 * stored here; those will be supplied by the platform connector when it is
 * authorized.
 */
export const socialSettingsTable = pgTable("social_settings", {
  id: serial("id").primaryKey(),
  siteUrl: text("site_url"),
  facebookEnabled: boolean("facebook_enabled").notNull().default(false),
  instagramEnabled: boolean("instagram_enabled").notNull().default(false),
  youtubeEnabled: boolean("youtube_enabled").notNull().default(false),
  facebookUrl: text("facebook_url"),
  instagramUrl: text("instagram_url"),
  youtubeUrl: text("youtube_url"),
  autoIncludeUrl: boolean("auto_include_url").notNull().default(true),
  defaultHashtags: text("default_hashtags"),
  defaultCaption: text("default_caption"),
  defaultCta: text("default_cta").notNull().default("See the full project"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertSocialSettingsSchema = createInsertSchema(socialSettingsTable).omit({
  id: true,
  updatedAt: true,
});
export type InsertSocialSettings = z.infer<typeof insertSocialSettingsSchema>;
export type SocialSettings = typeof socialSettingsTable.$inferSelect;