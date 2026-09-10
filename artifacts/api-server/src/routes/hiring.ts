import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { desc, eq } from "drizzle-orm";
import { db, welderApplications } from "@workspace/db";
import {
  CreateWelderApplicationBody,
  UpdateWelderApplicationBody,
} from "@workspace/api-zod";
import { adminAuth } from "../middleware/adminAuth";
import { notifyAdmin } from "../lib/adminNotifications";

const router: IRouter = Router();
const applicationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

const clean = (value: string, max: number) => value.trim().replace(/\s+/g, " ").slice(0, max);
const serialize = (application: typeof welderApplications.$inferSelect) => ({
  ...application,
  website: "",
  createdAt: application.createdAt.toISOString(),
  updatedAt: application.updatedAt.toISOString(),
});

router.post("/hiring/welder-applications", applicationLimiter, async (req, res): Promise<void> => {
  const parsed = CreateWelderApplicationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Revisa los campos requeridos." });
    return;
  }
  const input = parsed.data;
  if (input.website?.trim()) {
    res.status(201).json({ id: 0, received: true });
    return;
  }
  const yearsExperience = Math.trunc(input.yearsExperience);
  const email = clean(input.email.toLowerCase(), 180);
  if (yearsExperience < 0 || yearsExperience > 60 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Los años de experiencia no son válidos." });
    return;
  }
  const [application] = await db.insert(welderApplications).values({
    name: clean(input.name, 120),
    email,
    phone: clean(input.phone, 40),
    city: clean(input.city, 100),
    yearsExperience,
    migExperience: input.migExperience,
    electrostaticExperience: input.electrostaticExperience,
    gatesAndRailingsExperience: input.gatesAndRailingsExperience,
    availability: clean(input.availability, 120),
    message: input.message ? input.message.trim().slice(0, 2000) : null,
  }).returning();
  await notifyAdmin({
    type: "welder_application",
    title: "Nueva solicitud de soldador",
    body: `${application.name} envió una solicitud desde ${application.city}.`,
    severity: "success",
    href: "/admin/hiring",
    entityType: "welder_application",
    entityId: application.id,
    dedupeKey: `welder-application:${application.id}`,
  });
  res.status(201).json({ id: application.id, received: true });
});

router.get("/hiring/welder-applications/admin", adminAuth, async (_req, res): Promise<void> => {
  const applications = await db.select().from(welderApplications).orderBy(desc(welderApplications.createdAt));
  res.json(applications.map(serialize));
});

router.patch("/hiring/welder-applications/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = UpdateWelderApplicationBody.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success || (!parsed.data.status && parsed.data.adminNotes === undefined)) {
    res.status(400).json({ error: "Actualización inválida." });
    return;
  }
  const [updated] = await db.update(welderApplications).set({
    ...(parsed.data.status ? { status: parsed.data.status } : {}),
    ...(parsed.data.adminNotes !== undefined ? { adminNotes: parsed.data.adminNotes?.trim().slice(0, 2000) || null } : {}),
    updatedAt: new Date(),
  }).where(eq(welderApplications.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: "Solicitud no encontrada." });
    return;
  }
  res.json(serialize(updated));
});

export default router;