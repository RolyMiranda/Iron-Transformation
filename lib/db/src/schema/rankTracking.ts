import { pgTable, serial, integer, real, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const rankTrackingCampaignsTable = pgTable("rank_tracking_campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  service: text("service").notNull(),
  keyword: text("keyword").notNull(),
  locationName: text("location_name").notNull(),
  locationType: text("location_type").notNull().default("city"),
  locationZip: text("location_zip"),
  centerLatitude: real("center_latitude"),
  centerLongitude: real("center_longitude"),
  gridSize: integer("grid_size").notNull().default(3),
  gridRadiusMiles: real("grid_radius_miles").notNull().default(5),
  device: text("device").notNull().default("desktop"),
  language: text("language").notNull().default("en"),
  provider: text("provider").notNull().default("pending"),
  status: text("status").notNull().default("active"),
  portfolioProjectIds: jsonb("portfolio_project_ids").$type<number[]>().notNull().default([]),
  lastScanAt: timestamp("last_scan_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const rankTrackingPointsTable = pgTable("rank_tracking_points", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  label: text("label").notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  lastRank: integer("last_rank"),
  lastVisibilityScore: real("last_visibility_score"),
  lastStatus: text("last_status").notNull().default("pending"),
  lastScannedAt: timestamp("last_scanned_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rankTrackingSnapshotsTable = pgTable("rank_tracking_snapshots", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  pointId: integer("point_id").notNull(),
  provider: text("provider").notNull(),
  providerStatus: text("provider_status").notNull(),
  rank: integer("rank"),
  found: text("found").notNull().default("unknown"),
  visibilityScore: real("visibility_score"),
  businessName: text("business_name"),
  placeId: text("place_id"),
  rating: real("rating"),
  reviewCount: integer("review_count"),
  distanceMiles: real("distance_miles"),
  competitorResults: jsonb("competitor_results").$type<Array<{ name: string; rank: number | null }>>().notNull().default([]),
  errorMessage: text("error_message"),
  scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRankTrackingCampaignSchema = createInsertSchema(rankTrackingCampaignsTable).omit({
  id: true,
  lastScanAt: true,
  createdAt: true,
  updatedAt: true,
});
export const insertRankTrackingPointSchema = createInsertSchema(rankTrackingPointsTable).omit({
  id: true,
  lastRank: true,
  lastVisibilityScore: true,
  lastStatus: true,
  lastScannedAt: true,
  createdAt: true,
});
export const insertRankTrackingSnapshotSchema = createInsertSchema(rankTrackingSnapshotsTable).omit({ id: true });

export type RankTrackingCampaign = typeof rankTrackingCampaignsTable.$inferSelect;
export type RankTrackingPoint = typeof rankTrackingPointsTable.$inferSelect;
export type RankTrackingSnapshot = typeof rankTrackingSnapshotsTable.$inferSelect;
export type InsertRankTrackingCampaign = z.infer<typeof insertRankTrackingCampaignSchema>;
export type InsertRankTrackingPoint = z.infer<typeof insertRankTrackingPointSchema>;
export type InsertRankTrackingSnapshot = z.infer<typeof insertRankTrackingSnapshotSchema>;