import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { prepareRadarDraft } from "../lib/radarAutomation";

/** Every fixture, including contacts/campaigns, remains uncommitted and is rolled back. Never sends. */
export async function verifyRadarAutomation() {
  const client=await pool.connect(), suffix=randomUUID(), email=`office+${suffix}@radar-fixture.invalid`;
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO radar_jurisdictions(id,name,source_url,coverage) VALUES($1,'Fixture','https://radar-fixture.invalid','test')",[suffix]);
    const {rows:[company]}=await client.query(`INSERT INTO radar_contractors(name,email,source_url) VALUES($1,$2,'https://radar-fixture.invalid') RETURNING id`,
      [`AUTOMATION FIXTURE ${suffix} BUILDERS LLC`,email]);
    await client.query(`INSERT INTO marketing_contacts(email,name,consent_status) VALUES($1,'Fixture','unsubscribed')`,[email]);
    await client.query(`INSERT INTO radar_works(jurisdiction_id,permit_number,address,city,type,description,status,source_url,
      category,opportunity_status,score,contractor_id,issued_at,feedback)
      VALUES($1,$2,'100 TEST','Test','Iron gate','Exterior iron gate','Issued','https://radar-fixture.invalid','exterior_metal','eligible',90,$3,NOW(),'good')`,
    [suffix,suffix,company.id]);
    const first=await prepareRadarDraft(client,company.id);
    assert.ok(first);
    const {rows:[draft]}=await client.query("SELECT status,text_body FROM marketing_campaigns WHERE id=$1",[first]);
    assert.equal(draft.status,"draft");
    assert.match(draft.text_body,new RegExp(suffix));
    assert.equal((await client.query("SELECT consent_status FROM marketing_contacts WHERE email=$1",[email])).rows[0].consent_status,"unsubscribed");
    await client.query("UPDATE marketing_campaigns SET name='User edited name',text_body='User edited text' WHERE id=$1",[first]);
    assert.equal(await prepareRadarDraft(client,company.id),first);
    assert.equal((await client.query("SELECT text_body FROM marketing_campaigns WHERE id=$1",[first])).rows[0].text_body,"User edited text");
    // Remove links the same way an explicit campaign deletion does, then retain its company tombstone.
    await client.query("DELETE FROM marketing_campaign_recipients WHERE campaign_id=$1",[first]);
    await client.query("DELETE FROM radar_campaign_links WHERE campaign_id=$1",[first]);
    await client.query("DELETE FROM marketing_campaigns WHERE id=$1",[first]);
    assert.equal(await prepareRadarDraft(client,company.id),null);
    assert.equal((await client.query("SELECT feedback FROM radar_works WHERE jurisdiction_id=$1",[suffix])).rows[0].feedback,"good");
    return {draftCreated:true,consentPreserved:true,noDuplicate:true,manualEditsPreserved:true,deletionRespected:true,fixtures:"rolled_back"};
  } finally {await client.query("ROLLBACK");client.release();}
}
