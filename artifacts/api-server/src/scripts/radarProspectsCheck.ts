import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {parse} from "csv-parse/sync";
import {GetConstructionRadarResponse} from "@workspace/api-zod";
let stage="admin authentication";

// Development-only read verification. Never prints credentials or contact data,
// never sends marketing messages, and never changes consent.
async function main() {
  if(!process.env.REPLIT_DEV_DOMAIN || !process.env.ADMIN_PASSWORD)throw new Error("Development domain and configured admin access required");
  const origin=`https://${process.env.REPLIT_DEV_DOMAIN}`;
  const login=await fetch(`${origin}/api/admin/login`,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({password:process.env.ADMIN_PASSWORD})});
  assert.equal(login.status,200,"Configured development admin must authenticate");
  const cookie=login.headers.getSetCookie().find(c=>c.startsWith("admin_session="))?.split(";")[0];
  assert.ok(cookie,"Admin session was not issued");
  const headers={Cookie:cookie};
  stage="overview";
  const response=await fetch(`${origin}/api/radar/overview`,{headers});
  assert.equal(response.status,200);
  const data=GetConstructionRadarResponse.parse(await response.json());
  assert.ok(data.automationSummary);
  const eligible=data.contractors.filter(c=>c.activeWorks>0);
  const exportCsv=async(query:string)=>{
    stage=`CSV export ${query||"all"}`;
    const r=await fetch(`${origin}/api/radar/contractors/export${query}`,{headers});
    assert.equal(r.status,200);
    assert.match(r.headers.get("content-type")||"",/text\/csv/);
    const text=await r.text();
    const records=parse(text,{columns:true,bom:true,skip_empty_lines:true}) as Record<string,string>[];
    return {text,records};
  };
  const all=await exportCsv("");
  // The running extractor can add companies between these two reads.
  assert.ok(all.records.length>=eligible.length);
  assert.equal(new Set(all.records.map(c=>`${c.Empresa}|${c.Licencia}`)).size,all.records.length,"No repeated company/license rows");
  const email=await exportCsv("?contact=email");
  assert.ok(email.records.every(c=>c["Correo empresarial"]));
  const pinellas=await exportCsv("?jurisdiction=pinellas");
  assert.ok(pinellas.records.every(c=>c.Jurisdicciones.includes("Pinellas County")));
  const empty=await exportCsv("?q=__missing_business_fixture_7ebf__");
  assert.equal(empty.records.length,0,"Unmatched filters must not fall back to all companies");
  const selectedId=eligible[0]?.id;
  if(selectedId) {
    const selected=await exportCsv(`?ids=${selectedId}`);
    assert.equal(selected.records.length,1);
    assert.equal(selected.records[0].Empresa,eligible.find(c=>c.id===selectedId)!.name);
  }
  stage="anonymous export denial";
  assert.equal((await fetch(`${origin}/api/radar/contractors/export`)).status,401);
  stage="invalid export filter";
  assert.equal((await fetch(`${origin}/api/radar/contractors/export?contact=invalid`,{headers})).status,400);
  const out=fileURLToPath(new URL("../../../../generated-artifacts/radar-prospects/",import.meta.url));
  await mkdir(out,{recursive:true});
  await writeFile(resolve(out,"lista-contratistas.csv"),all.text);
  await writeFile(resolve(out,"contratistas-con-correo.csv"),email.text);
  console.log(JSON.stringify({verified:true,companies:all.records.length,withEmail:email.records.length,
    pinellas:pinellas.records.length,progress:data.automationSummary,automating:data.automating,
    files:["generated-artifacts/radar-prospects/lista-contratistas.csv","generated-artifacts/radar-prospects/contratistas-con-correo.csv"]}));
}
main().catch(()=>{console.error(`Radar prospect verification failed at ${stage}; inspect the response without printing credentials.`);process.exitCode=1;});
