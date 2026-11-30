/**
 * Manual integration check, without email delivery or committed contact changes.
 * Requires an empty, explicitly seeded development-only campaign marker.
 * All route writes run in an outer transaction that is always rolled back.
 */
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { db, pool, marketingCampaignsTable, marketingCampaignRecipientsTable, marketingContactsTable } from "@workspace/db";
import router from "../routes/marketingCampaignOrganization";

async function main() {
  const marker = process.argv[2];
  if (!marker?.startsWith("__campaign_organization_verify_")) throw new Error("An explicit development verification marker is required.");
  const [fixture] = await db.select().from(marketingCampaignsTable).where(eq(marketingCampaignsTable.name, marker));
  if (!fixture || fixture.subject || fixture.htmlBody || fixture.totalRecipients) throw new Error("The empty development fixture is missing; refusing to write.");
  const originalTransaction = db.transaction;
  const originalInsert = db.insert;
  const rollback = new Error("Verification rollback");
  const invoke = async (path: string, body: unknown, id = fixture.id) => {
    const layer = router.stack.find((entry) => entry.route?.path === path);
    assert.ok(layer?.route);
    const handler = layer.route.stack.at(-1)!.handle;
    let status = 200;
    let payload: { campaignId?: number; assignedCount?: number; importedCount?: number; error?: string } = {};
    const response = {
      status(code: number) { status = code; return response; },
      json(value: typeof payload) { payload = value; return response; },
    };
    await handler(
      { body, params: { id: String(id) }, log: { error() {} } } as unknown as Request,
      response as unknown as Response,
      () => {},
    );
    return { status, ...payload };
  };
  try {
    await originalTransaction.call(db, async (tx) => {
      // Only this isolated test process is patched; middleware is checked separately by HTTP.
      Object.defineProperty(db, "transaction", { configurable: true, value: async (callback: (value: typeof tx) => unknown) => callback(tx) });
      Object.defineProperty(db, "insert", { configurable: true, value: tx.insert.bind(tx) });
      const rows = Array.from({ length: 60 }, (_, index) => ({ name: `Verification ${index}`, email: `${marker}_${index}@example.invalid` }));
      const first = await invoke("/email-marketing/campaigns/:id/organization", { contacts: rows, newContactsSubscribed: true });
      assert.equal(first.status, 200); assert.equal(first.assignedCount, 60); assert.equal(first.importedCount, 60);
      const repeat = await invoke("/email-marketing/campaigns/:id/organization", { contacts: rows });
      assert.equal(repeat.assignedCount, 60); assert.equal(repeat.importedCount, 0);
      const [contact] = await tx.select().from(marketingContactsTable).where(eq(marketingContactsTable.email, rows[0].email));
      assert.equal(contact.consentStatus, "subscribed");
      const group = await invoke("/email-marketing/campaign-groups", { name: `${marker}_second` });
      assert.equal(group.status, 201); assert.equal(group.assignedCount, 0);
      const secondId = group.campaignId!;
      assert.equal((await invoke("/email-marketing/campaigns/:id/organization", { addContactIds: [contact.id, contact.id] }, secondId)).assignedCount, 1);
      assert.equal((await invoke("/email-marketing/campaigns/:id/organization", { removeContactIds: [contact.id] })).assignedCount, 59);
      const [stillExists] = await tx.select().from(marketingContactsTable).where(eq(marketingContactsTable.id, contact.id));
      assert.ok(stillExists);
      const otherGroup = await tx.select().from(marketingCampaignRecipientsTable).where(and(eq(marketingCampaignRecipientsTable.campaignId, secondId), eq(marketingCampaignRecipientsTable.contactId, contact.id)));
      assert.equal(otherGroup.length, 1);
      await tx.update(marketingContactsTable).set({ consentStatus: "unsubscribed" }).where(eq(marketingContactsTable.id, contact.id));
      await invoke("/email-marketing/campaigns/:id/organization", { contacts: [rows[0]], newContactsSubscribed: true });
      const [unsubscribed] = await tx.select().from(marketingContactsTable).where(eq(marketingContactsTable.id, contact.id));
      assert.equal(unsubscribed.consentStatus, "unsubscribed");
      const unknown = await invoke("/email-marketing/campaigns/:id/organization", { contacts: [{ email: `${marker}_unknown@example.invalid` }] });
      assert.equal(unknown.assignedCount, 61);
      const [unknownContact] = await tx.select().from(marketingContactsTable).where(eq(marketingContactsTable.email, `${marker}_unknown@example.invalid`));
      assert.equal(unknownContact.consentStatus, "unknown");
      assert.equal((await invoke("/email-marketing/campaigns/:id/organization", { addContactIds: [2147483646] })).status, 400);
      assert.equal((await invoke("/email-marketing/campaigns/:id/organization", { name: `${marker}_renamed`, subject: "Verification subject", htmlBody: "<p>Verification only</p>" })).status, 200);
      const [saved] = await tx.select().from(marketingCampaignsTable).where(eq(marketingCampaignsTable.id, fixture.id));
      assert.equal(saved.name, `${marker}_renamed`); assert.equal(saved.totalRecipients, 61);
      await tx.update(marketingCampaignsTable).set({ status: "sent" }).where(eq(marketingCampaignsTable.id, fixture.id));
      assert.equal((await invoke("/email-marketing/campaigns/:id/organization", { removeContactIds: [contact.id] })).status, 409);
      console.log("PASS: 60-contact batch, no duplicates, multiple campaigns, safe removal, preserved consent, persisted counts/content and immutable sent history.");
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    Object.defineProperty(db, "transaction", { configurable: true, value: originalTransaction });
    Object.defineProperty(db, "insert", { configurable: true, value: originalInsert });
  }
  const leftovers = await db.select({ id: marketingContactsTable.id }).from(marketingContactsTable).where(eq(marketingContactsTable.email, `${marker}_0@example.invalid`));
  assert.equal(leftovers.length, 0, "Fixture contacts must have been rolled back.");
  console.log("PASS: verification changes rolled back; no email was sent.");
}

void main().catch((error) => { console.error(error instanceof Error ? error.message : "Integration check failed"); process.exitCode = 1; }).finally(() => pool.end());
