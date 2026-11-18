import { Router } from "express";
import { and, count, eq, inArray } from "drizzle-orm";
import { db, marketingCampaignRecipientsTable, marketingCampaignsTable, marketingContactsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { campaignGroupInput, campaignOrganizationInput, dedupeCampaignImport } from "../lib/marketingCampaignOrganizationRules";

const router = Router();
class OrganizationError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

router.post("/email-marketing/campaign-groups", adminAuth, async (req, res) => {
  const parsed = campaignGroupInput.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Escribe un nombre para la campaña." }); return; }
  const [campaign] = await db.insert(marketingCampaignsTable).values({
    name: parsed.data.name, subject: "", htmlBody: "", audience: "selected",
  }).returning();
  res.status(201).json({ campaignId: campaign.id, assignedCount: 0, importedCount: 0 });
});

router.patch("/email-marketing/campaigns/:id/organization", adminAuth, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = campaignOrganizationInput.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Campaña inválida." : parsed.error.issues[0]?.message });
    return;
  }
  try {
    const result = await db.transaction(async (tx) => {
      const [campaign] = await tx.select().from(marketingCampaignsTable)
        .where(eq(marketingCampaignsTable.id, id)).for("update");
      if (!campaign) throw new OrganizationError("No se encontró la campaña.", 404);
      if (campaign.status !== "draft") throw new OrganizationError("Solo puedes organizar borradores. El historial de las campañas enviadas se conserva.", 409);
      const input = parsed.data;
      const addIds = new Set(input.addContactIds ?? []);
      if (addIds.size) {
        const existing = await tx.select({ id: marketingContactsTable.id }).from(marketingContactsTable)
          .where(inArray(marketingContactsTable.id, [...addIds]));
        if (existing.length !== addIds.size) throw new OrganizationError("Algún contacto ya no existe. Actualiza la lista.", 400);
      }
      let importedCount = 0;
      if (input.contacts?.length) {
        const contacts = dedupeCampaignImport(input.contacts);
        // An import never overwrites consent, unsubscribes, bounce status or contact history.
        const inserted = await tx.insert(marketingContactsTable).values(contacts.map((contact) => ({
          ...contact,
          source: "campaign-import",
          consentStatus: input.newContactsSubscribed ? "subscribed" : "unknown",
          consentSource: input.newContactsSubscribed ? "admin-confirmed-campaign-import" : "campaign-import-no-consent-assumed",
          consentedAt: input.newContactsSubscribed ? new Date() : null,
        }))).onConflictDoNothing({ target: marketingContactsTable.email }).returning({ id: marketingContactsTable.id });
        importedCount = inserted.length;
        const importedContacts = await tx.select({ id: marketingContactsTable.id }).from(marketingContactsTable)
          .where(inArray(marketingContactsTable.email, contacts.map((contact) => contact.email)));
        importedContacts.forEach((contact) => addIds.add(contact.id));
      }
      const removeIds = [...new Set(input.removeContactIds ?? [])];
      if (removeIds.some((contactId) => addIds.has(contactId))) throw new OrganizationError("No puedes añadir y retirar el mismo contacto a la vez.", 400);
      if (removeIds.length) {
        await tx.delete(marketingCampaignRecipientsTable).where(and(
          eq(marketingCampaignRecipientsTable.campaignId, id),
          inArray(marketingCampaignRecipientsTable.contactId, removeIds),
        ));
      }
      if (addIds.size) {
        await tx.insert(marketingCampaignRecipientsTable).values([...addIds].map((contactId) => ({
          campaignId: id, contactId, status: "queued",
        }))).onConflictDoNothing({
          target: [marketingCampaignRecipientsTable.campaignId, marketingCampaignRecipientsTable.contactId],
        });
      }
      const [assigned] = await tx.select({ value: count() }).from(marketingCampaignRecipientsTable)
        .where(eq(marketingCampaignRecipientsTable.campaignId, id));
      await tx.update(marketingCampaignsTable).set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.subject !== undefined ? { subject: input.subject } : {}),
        ...(input.htmlBody !== undefined ? { htmlBody: input.htmlBody } : {}),
        ...(input.textBody !== undefined ? { textBody: input.textBody } : {}),
        audience: "selected", totalRecipients: assigned.value, updatedAt: new Date(),
      }).where(eq(marketingCampaignsTable.id, id));
      return { campaignId: id, assignedCount: assigned.value, importedCount };
    });
    res.json(result);
  } catch (error) {
    if (error instanceof OrganizationError) { res.status(error.status).json({ error: error.message }); return; }
    req.log.error({ err: error, campaignId: id }, "Could not organize campaign");
    res.status(500).json({ error: "No se guardaron los cambios. Inténtalo de nuevo." });
  }
});

export default router;
