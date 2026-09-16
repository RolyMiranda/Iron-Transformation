import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const seoPagesTable = pgTable("seo_pages", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(), // e.g. "home", "catalog", "portfolio"
  pageTitle: text("page_title"),
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  keywords: text("keywords"), // comma-separated
  ogTitle: text("og_title"),
  ogDescription: text("og_description"),
  ogImage: text("og_image"),
  canonical: text("canonical"),
  robotsDirective: text("robots_directive").notNull().default("index, follow"),
  schemaMarkup: text("schema_markup"), // JSON-LD string
  h1: text("h1"),
  customNotes: text("custom_notes"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const seoSettingsTable = pgTable("seo_settings", {
  id: serial("id").primaryKey(),
  siteName: text("site_name").notNull().default("Iron Transformation"),
  siteDescription: text("site_description"),
  siteUrl: text("site_url"),
  defaultOgImage: text("default_og_image"),
  publicLogoUrl: text("public_logo_url"),
  adminLogoUrl: text("admin_logo_url"),
  faviconUrl: text("favicon_url"),
  showShopOnHome: boolean("show_shop_on_home").notNull().default(true),
  shopEnabled: boolean("shop_enabled").notNull().default(true),
  googleSearchConsoleCode: text("google_search_console_code"),
  bingWebmasterCode: text("bing_webmaster_code"),
  googleAnalyticsId: text("google_analytics_id"),
  googleAdsConversionId: text("google_ads_conversion_id"),
  googleAdsPhoneConversionLabel: text("google_ads_phone_conversion_label"),
  googleAdsLeadConversionLabel: text("google_ads_lead_conversion_label"),
  primaryKeywords: text("primary_keywords"),
  serviceArea: text("service_area").notNull().default("Tampa Bay, FL"),
  businessPhone: text("business_phone"),
  businessAddress: text("business_address"),
  businessHours: text("business_hours"),
  targetAudience: text("target_audience"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const seoImageAltsTable = pgTable("seo_image_alts", {
  id: serial("id").primaryKey(),
  imageUrl: text("image_url").notNull().unique(),
  altText: text("alt_text").notNull(),
  context: text("context"), // "product", "portfolio", etc.
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSeoPageSchema = createInsertSchema(seoPagesTable).omit({ id: true, updatedAt: true });
export const insertSeoSettingsSchema = createInsertSchema(seoSettingsTable).omit({ id: true, updatedAt: true });
export type SeoPage = typeof seoPagesTable.$inferSelect;
export type SeoSettings = typeof seoSettingsTable.$inferSelect;
export type SeoImageAlt = typeof seoImageAltsTable.$inferSelect;
