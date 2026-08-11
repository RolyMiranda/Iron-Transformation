import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  rankTrackingCampaignsTable,
  rankTrackingPointsTable,
  rankTrackingSnapshotsTable,
  systemSettingsTable,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();
const IdParams = z.object({ id: z.coerce.number().int().positive() });

const CampaignInput = z.object({
  name: z.string().trim().min(1).max(160),
  service: z.string().trim().min(1).max(100),
  keyword: z.string().trim().min(1).max(160),
  locationName: z.string().trim().min(1).max(160),
  locationType: z.enum(["city", "zip", "neighborhood", "custom"]).optional().default("city"),
  locationZip: z.string().trim().max(20).optional().nullable(),
  centerLatitude: z.number().min(-90).max(90).optional().nullable(),
  centerLongitude: z.number().min(-180).max(180).optional().nullable(),
  gridSize: z.number().int().min(1).max(9).optional().default(3),
  gridRadiusMiles: z.number().min(0).max(50).optional().default(5),
  device: z.enum(["desktop", "mobile"]).optional().default("desktop"),
  language: z.string().trim().min(2).max(10).optional().default("en"),
  portfolioProjectIds: z.array(z.number().int().positive()).optional().default([]),
});

const CampaignUpdate = CampaignInput.partial().extend({
  status: z.enum(["active", "paused"]).optional(),
});

type CampaignWithDetails = typeof rankTrackingCampaignsTable.$inferSelect & {
  points: Array<typeof rankTrackingPointsTable.$inferSelect>;
  latestAverageRank: number | null;
  latestVisibilityScore: number | null;
};

function makeGrid(
  centerLatitude: number | null | undefined,
  centerLongitude: number | null | undefined,
  gridSize: number,
  radiusMiles: number,
) {
  if (centerLatitude == null || centerLongitude == null) return [];
  const steps = Math.max(1, gridSize) - 1;
  const latStep = radiusMiles / 69;
  const lngStep = radiusMiles / Math.max(1, 69 * Math.cos((centerLatitude * Math.PI) / 180));
  const points: Array<{ label: string; latitude: number; longitude: number }> = [];
  for (let row = 0; row < gridSize; row += 1) {
    for (let column = 0; column < gridSize; column += 1) {
      const latitude = centerLatitude + ((row - steps / 2) * latStep) / Math.max(1, steps);
      const longitude = centerLongitude + ((column - steps / 2) * lngStep) / Math.max(1, steps);
      points.push({
        label: `${row + 1}-${column + 1}`,
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
      });
    }
  }
  return points;
}

async function getCampaign(id: number): Promise<CampaignWithDetails | null> {
  const [campaign] = await db.select().from(rankTrackingCampaignsTable).where(eq(rankTrackingCampaignsTable.id, id));
  if (!campaign) return null;
  const points = await db.select().from(rankTrackingPointsTable)
    .where(eq(rankTrackingPointsTable.campaignId, id))
    .orderBy(rankTrackingPointsTable.id);
  const snapshots = points.length
    ? await db.select().from(rankTrackingSnapshotsTable)
      .where(eq(rankTrackingSnapshotsTable.campaignId, id))
      .orderBy(desc(rankTrackingSnapshotsTable.scannedAt))
    : [];
  const latestByPoint = new Map<number, typeof snapshots[number]>();
  for (const snapshot of snapshots) {
    if (!latestByPoint.has(snapshot.pointId)) latestByPoint.set(snapshot.pointId, snapshot);
  }
  const ranked = points.map((point) => latestByPoint.get(point.id)).filter((snapshot) => snapshot?.rank != null);
  const visible = points.map((point) => latestByPoint.get(point.id)).filter((snapshot) => snapshot?.visibilityScore != null);
  return {
    ...campaign,
    points,
    latestAverageRank: ranked.length ? Number((ranked.reduce((sum, snapshot) => sum + Number(snapshot!.rank), 0) / ranked.length).toFixed(1)) : null,
    latestVisibilityScore: visible.length
      ? Number((visible.reduce((sum, snapshot) => sum + Number(snapshot!.visibilityScore), 0) / visible.length).toFixed(1))
      : null,
  };
}

router.get("/rank-tracking/dashboard", adminAuth, async (_req, res): Promise<void> => {
  const campaigns = await db.select().from(rankTrackingCampaignsTable).orderBy(desc(rankTrackingCampaignsTable.updatedAt));
  const details = (await Promise.all(campaigns.map((campaign) => getCampaign(campaign.id)))).filter(Boolean) as CampaignWithDetails[];
  const points = details.flatMap((campaign) => campaign.points);
  const rankedPoints = points.filter((point) => point.lastRank != null);
  const averages = details.map((campaign) => campaign.latestAverageRank).filter((rank): rank is number => rank != null);
  const visibility = details.map((campaign) => campaign.latestVisibilityScore).filter((score): score is number => score != null);
  const [providerSetting] = await db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, "semrush_api_key"));
  const providerConfigured = Boolean(providerSetting?.value);
  res.json({
    provider: {
      connected: providerConfigured,
      name: "Semrush",
      message: providerConfigured
        ? "A provider is configured. Scans are ready for provider validation."
        : "Connect an approved SEO data provider before running a real scan.",
    },
    totals: {
      campaigns: details.length,
      activeCampaigns: details.filter((campaign) => campaign.status === "active").length,
      trackedPoints: points.length,
      rankedPoints: rankedPoints.length,
      averageRank: averages.length ? Number((averages.reduce((sum, value) => sum + value, 0) / averages.length).toFixed(1)) : null,
      visibilityScore: visibility.length ? Number((visibility.reduce((sum, value) => sum + value, 0) / visibility.length).toFixed(1)) : null,
    },
    campaigns: details,
  });
});

router.get("/rank-tracking/campaigns", adminAuth, async (_req, res): Promise<void> => {
  const campaigns = await db.select({ id: rankTrackingCampaignsTable.id }).from(rankTrackingCampaignsTable);
  const details = (await Promise.all(campaigns.map((campaign) => getCampaign(campaign.id)))).filter(Boolean);
  res.json(details);
});

router.post("/rank-tracking/campaigns", adminAuth, async (req, res): Promise<void> => {
  const parsed = CampaignInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [campaign] = await db.insert(rankTrackingCampaignsTable).values({
    ...parsed.data,
    provider: "pending",
    status: "active",
  }).returning();
  const grid = makeGrid(campaign.centerLatitude, campaign.centerLongitude, campaign.gridSize, campaign.gridRadiusMiles);
  if (grid.length) {
    await db.insert(rankTrackingPointsTable).values(grid.map((point) => ({ ...point, campaignId: campaign.id })));
  }
  res.status(201).json(await getCampaign(campaign.id));
});

router.patch("/rank-tracking/campaigns/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  const parsed = CampaignUpdate.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db.select().from(rankTrackingCampaignsTable).where(eq(rankTrackingCampaignsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Rank tracking campaign not found" });
    return;
  }
  await db.update(rankTrackingCampaignsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(rankTrackingCampaignsTable.id, params.data.id));
  if (parsed.data.centerLatitude !== undefined || parsed.data.centerLongitude !== undefined || parsed.data.gridSize !== undefined || parsed.data.gridRadiusMiles !== undefined) {
    await db.delete(rankTrackingPointsTable).where(eq(rankTrackingPointsTable.campaignId, params.data.id));
    const next = { ...existing, ...parsed.data };
    const grid = makeGrid(next.centerLatitude, next.centerLongitude, next.gridSize, next.gridRadiusMiles);
    if (grid.length) await db.insert(rankTrackingPointsTable).values(grid.map((point) => ({ ...point, campaignId: params.data.id })));
  }
  res.json(await getCampaign(params.data.id));
});

router.delete("/rank-tracking/campaigns/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [existing] = await db.select({ id: rankTrackingCampaignsTable.id }).from(rankTrackingCampaignsTable).where(eq(rankTrackingCampaignsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Rank tracking campaign not found" });
    return;
  }
  await db.delete(rankTrackingSnapshotsTable).where(eq(rankTrackingSnapshotsTable.campaignId, params.data.id));
  await db.delete(rankTrackingPointsTable).where(eq(rankTrackingPointsTable.campaignId, params.data.id));
  await db.delete(rankTrackingCampaignsTable).where(eq(rankTrackingCampaignsTable.id, params.data.id));
  res.sendStatus(204);
});

router.post("/rank-tracking/campaigns/:id/scan", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const campaign = await getCampaign(params.data.id);
  if (!campaign) {
    res.status(404).json({ error: "Rank tracking campaign not found" });
    return;
  }
  const [providerSetting] = await db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, "semrush_api_key"));
  if (!providerSetting?.value) {
    res.status(409).json({ error: "Connect Semrush or another approved local-rank provider before running a real scan." });
    return;
  }
  res.json({
    campaign,
    provider: "semrush",
    status: "provider_pending",
    scannedPoints: 0,
    message: "The provider adapter is configured but this campaign is waiting for its first approved local scan.",
  });
});

router.get("/rank-tracking/campaigns/:id/history", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const snapshots = await db.select().from(rankTrackingSnapshotsTable)
    .where(eq(rankTrackingSnapshotsTable.campaignId, params.data.id))
    .orderBy(desc(rankTrackingSnapshotsTable.scannedAt));
  res.json(snapshots);
});

export default router;