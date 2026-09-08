import { Router, type IRouter } from "express";
import {
  db,
  chatConversationsTable,
  chatMessagesTable,
  customersTable,
  heroSlidesTable,
  homeGalleryImagesTable,
  marketingPostsTable,
  ordersTable,
  portfolioCollectionsTable,
  portfolioProjectCollectionsTable,
  portfolioTable,
  productsTable,
  quotesTable,
  redirectsTable,
  sitePageProjectsTable,
  sitePagesTable,
  socialSettingsTable,
  systemSettingsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();

router.get("/admin/data-backup", adminAuth, async (_req, res): Promise<void> => {
  const [
    products,
    quotes,
    orders,
    customers,
    portfolio,
    portfolioCollections,
    portfolioProjectCollections,
    heroSlides,
    homeGalleryImages,
    marketingPosts,
    redirects,
    socialSettings,
    sitePages,
    sitePageProjects,
    systemSettings,
    chatConversations,
    chatMessages,
  ] = await Promise.all([
    db.select().from(productsTable),
    db.select().from(quotesTable),
    db.select().from(ordersTable),
    db.select().from(customersTable),
    db.select().from(portfolioTable),
    db.select().from(portfolioCollectionsTable),
    db.select().from(portfolioProjectCollectionsTable),
    db.select().from(heroSlidesTable),
    db.select().from(homeGalleryImagesTable),
    db.select().from(marketingPostsTable),
    db.select().from(redirectsTable),
    db.select().from(socialSettingsTable),
    db.select().from(sitePagesTable),
    db.select().from(sitePageProjectsTable),
    db.select({
      id: systemSettingsTable.id,
      key: systemSettingsTable.key,
      value: systemSettingsTable.value,
      label: systemSettingsTable.label,
      category: systemSettingsTable.category,
      isSecret: systemSettingsTable.isSecret,
      updatedAt: systemSettingsTable.updatedAt,
    }).from(systemSettingsTable).where(eq(systemSettingsTable.isSecret, false)),
    db.select().from(chatConversationsTable),
    db.select().from(chatMessagesTable),
  ]);

  const generatedAt = new Date().toISOString();
  const fileDate = generatedAt.slice(0, 19).replace(/[T:]/g, "-");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Disposition", `attachment; filename="iron-transformation-data-backup-${fileDate}.json"`);
  res.json({
    backupVersion: 2,
    generatedAt,
    scope: "admin-data",
    note: "Secret system settings, administrator accounts, sessions, push subscriptions, and analytics events are intentionally excluded.",
    products,
    quotes,
    orders,
    customers,
    portfolio,
    portfolioCollections,
    portfolioProjectCollections,
    heroSlides,
    homeGalleryImages,
    marketingPosts,
    redirects,
    socialSettings,
    sitePages,
    sitePageProjects,
    systemSettings,
    chatConversations,
    chatMessages,
  });
});

export default router;