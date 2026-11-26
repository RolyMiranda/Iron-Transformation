import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchAccelaReports, fetchAccelaPermitDetail, fetchClearwaterReport, fetchClearwaterWindow, PublicReportSession, normalizeReportPermit, parseAccelaExport, parseClearwaterExport, reportDate, reportForm } from "./radarPublicReports.ts";

const now = new Date("2026-11-25T18:00:00Z");
const row = { "Record Number": "BR-2026-TEST", "Record Type": "Residential New Permit", Address: "100 MAIN ST, LAKELAND FL 33801",
  Status: "Application Received", Date: "11/24/2026", Description: "New single family construction",
  "Project Name": "PRIVATE OWNER", OWNER_EMAIL: "private@example.com" };
test("US report dates are calendar-safe and reject impossible dates", () => {
  assert.equal(reportDate("11/24/2026")?.toISOString(), "2026-11-24T00:00:00.000Z");
  assert.equal(reportDate("02/30/2026"), null);
  assert.equal(reportDate("2026-11-24"), null);
});
test("county permit normalizer preserves authority, not the postal city's jurisdiction", () => {
  const p = normalizeReportPermit(row, "polk", now)!;
  assert.equal(p.city, "LAKELAND");
  assert.equal(p.value, null);
  assert.equal(p.lat, null);
  assert.equal(p.permitNumber, row["Record Number"]);
  assert.equal(JSON.stringify(p).includes("PRIVATE OWNER"), false);
  assert.equal(JSON.stringify(p).includes("private@example.com"), false);
});
test("non-permit requests, drafts, future dates and incomplete rows are excluded", () => {
  for (const change of [{ "Record Type": "Permit Search Request" }, { "Record Type": "State Contractor Verification" },
    { "Record Number": "26TMP-001" }, { Date: "12/25/2060" }, { Date: "" }, { Address: "" }])
    assert.equal(normalizeReportPermit({ ...row, ...change }, "pinellas", now), null);
});
test("Clearwater issued report normalizes budget and strips identity fields", () => {
  const p = normalizeReportPermit({ Case_Num: "BCP-TEST", Property_Address: "100 MAIN ST", Fee_Type: "Commercial",
    Type_of_Permit: "Replacement", textbox6: "ISSUED DATE: 11/24/2026", Project_Value: "$1,234,567.00",
    Project_Description: "Railing replacement", B1_OWNER_FULL_NAME: "PRIVATE", B1_PHONE: "PRIVATE" }, "clearwater", now)!;
  assert.equal(p.value, 1234567);
  assert.equal(p.city, "Clearwater");
  assert.equal(p.status, "Issued");
  assert.equal(JSON.stringify(p).includes("PRIVATE"), false);
});
test("Clearwater CSV reads quoted multiline data but returns only permit columns", () => {
  const csv = '\uFEFFtextbox8,textbox7\r\n1,Summary\r\n\r\nCase_Num,Project_Title,Property_Address,Fee_Type,Type_of_Permit,Project_Value,textbox6,Project_Description,B1_OWNER_FULL_NAME,B1_PHONE,B1_OWNER_FULL_NAME\r\nBCP-TEST,PRIVATE,100 MAIN ST,Commercial,Replacement,"$75,000",ISSUED DATE: 11/24/2026,"New railing,\nornamental",OWNER,PRIVATE,CONTACT\r\n';
  const rows = parseClearwaterExport(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].Project_Description, "New railing,\nornamental");
  assert.equal(JSON.stringify(rows).includes("PRIVATE"), false);
  assert.equal(JSON.stringify(rows).includes("CONTACT"), false);
  assert.equal(JSON.stringify(rows).includes("OWNER"), false);
});
test("changed or incomplete exports fail rather than claiming empty success", () => {
  assert.throws(() => parseClearwaterExport("<html>Maintenance</html>"), /formato/);
  assert.throws(() => parseAccelaExport("Something,Else\n1,2"), /formato/);
  assert.throws(() => parseAccelaExport("Record Number,Date\n\"incomplete"), /Quote|quote|closing/);
  assert.deepEqual(parseAccelaExport("Record Number,Record Type,Address,Date\n"), []);
});
test("public forms preserve ASP.NET state and selected controls, not submit buttons", () => {
  const b = reportForm('<form><input name="__VIEWSTATE" value="STATE&amp;VALUE"><input name="unchecked" type="checkbox"><input name="checked" type="checkbox" checked value="yes"><input type="submit" name="DELETE" value="Delete"><select name="type"><option value="none">None</option><option selected value="building">Building</option></select></form>');
  assert.equal(b.get("__VIEWSTATE"), "STATE&VALUE");
  assert.equal(b.get("type"), "building");
  assert.equal(b.has("DELETE"), false);
  assert.equal(b.has("unchecked"), false);
  assert.equal(b.get("checked"), "yes");
});
const initial = '<input name="__VIEWSTATE" value="STATE"><input name="ctl00$PlaceHolderMain$generalSearchForm$txtGSStartDate"><input name="ctl00$PlaceHolderMain$generalSearchForm$txtGSEndDate">';
const result = initial + `<table id="ctl00_PlaceHolderMain_dgvPermitList_gdvPermitList"><tr><td><a href="javascript:__doPostBack('export4btnExport','')">Download results</a></td></tr></table>`;
test("Accela executes its public search and complete export with session and CSRF context", async () => {
  const old = globalThis.fetch, requests: string[] = [];
  const today = new Date(new Date().toISOString().slice(0, 10));
  const date = `${today.getUTCMonth() + 1}/${today.getUTCDate()}/${today.getUTCFullYear()}`;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    requests.push(`${init?.method} ${new URL(String(url)).pathname}`);
    const headers = init?.headers as Record<string, string>;
    assert.equal(headers.Origin, "https://aca-prod.accela.com");
    assert.equal(headers.Referer.includes("/POLKCO/"), true);
    if (requests.length > 1) assert.equal(headers.Cookie, "PUBLICSESSION=test");
    if (requests.length === 2) {
      const b = init!.body as URLSearchParams;
      assert.equal(b.get("__VIEWSTATE"), "STATE");
      assert.equal(b.get("ctl00$PlaceHolderMain$generalSearchForm$txtGSStartDate"), date);
    }
    return new Response(requests.length === 1 ? initial : requests.length === 2 ? result : requests.length === 3 ? result :
      `Record Number,Record Type,Address,Status,Date,Description,Project Name\nBR-TEST,Residential New,100 MAIN ST,Received,${date},New construction,PRIVATE`,
    { headers: { "Set-Cookie": "PUBLICSESSION=test; HttpOnly; Secure" } });
  }) as typeof fetch;
  try {
    const works = await fetchAccelaReports("polk", "https://aca-prod.accela.com/POLKCO/Cap/CapHome.aspx?module=Building", today);
    assert.equal(works.length, 1);
    assert.equal(requests[3], "GET /POLKCO/Export2CSV.ashx");
    assert.equal(JSON.stringify(works).includes("PRIVATE"), false);
  } finally { globalThis.fetch = old; }
});
test("Accela rejects a successful-looking export that ignored date filters", async () => {
  const old = globalThis.fetch;
  let call = 0;
  globalThis.fetch = (async () => {
    call++;
    return new Response(call === 1 ? initial : call < 4 ? result :
      "Record Number,Record Type,Address,Date\nBR-OLD,Building,100 MAIN,01/01/2001");
  }) as typeof fetch;
  try { await assert.rejects(() => fetchAccelaReports("polk", "https://aca-prod.accela.com/POLKCO/Cap/CapHome.aspx", new Date()), /rango/); }
  finally { globalThis.fetch = old; }
});
test("anti-bot challenges stop the connector instead of bypassing them", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = (async () => new Response("What code is in the image?")) as typeof fetch;
  try { await assert.rejects(() => fetchAccelaReports("pinellas", "https://aca-prod.accela.com/PINELLAS/Cap/CapHome.aspx", new Date()), /anti-bot/); }
  finally { globalThis.fetch = old; }
});
test("Clearwater export URL cannot redirect the fetch to an unrelated host", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => new Response(++calls === 1
    ? '<input name="ReportViewer1$ctl08$ctl03$txtValue">'
    : '"ExportUrlBase":"https://unrelated.example/Reserved.ReportViewerWebControl.axd?OpType=Export&Format="')) as typeof fetch;
  try {
    await assert.rejects(() => fetchClearwaterReport("https://apps.myclearwater.com/report", now), /portal oficial/);
    assert.equal(calls, 2);
  } finally { globalThis.fetch = old; }
});
test("Clearwater's inclusive next-day midnight is excluded, not mistaken for a failed date filter", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  const csv = "Case_Num,Project_Title,Property_Address,Fee_Type,Type_of_Permit,Project_Value,textbox6,Project_Description\n"
    + "VALID,,100 MAIN,Commercial,Replacement,75000,ISSUED DATE: 11/24/2026,Railing\n"
    + "NEXT,,200 MAIN,Commercial,Replacement,75000,ISSUED DATE: 11/25/2026,Railing\n";
  globalThis.fetch = (async () => new Response(++calls === 1
    ? '<input name="ReportViewer1$ctl08$ctl03$txtValue">'
    : calls === 2 ? '"ExportUrlBase":"/Reserved.ReportViewerWebControl.axd?OpType=Export&Format="' : csv)) as typeof fetch;
  try {
    const rows = await fetchClearwaterWindow("https://apps.myclearwater.com/report", new Date("2026-11-23"), new Date("2026-11-24"));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].permitNumber, "VALID");
  } finally { globalThis.fetch = old; }
});
test("an exact Accela search can redirect to its matching permit, preserving its public session",async()=>{
  const old=globalThis.fetch;let calls=0;
  globalThis.fetch=(async(_url,init)=>{
    calls++;
    if(calls===1)return new Response('<input name="ctl00$PlaceHolderMain$generalSearchForm$txtGSPermitNumber">',{headers:{"Set-Cookie":"publicSession=test; Path=/"}});
    if(calls===2)return new Response(null,{status:302,headers:{Location:"CapDetail.aspx?capID1=26&capID2=00000&capID3=00001"}});
    assert.equal(init?.method,"GET");
    assert.match(String((init?.headers as Record<string,string>).Cookie),/publicSession=test/);
    return new Response("<body>Record BR-TEST-123 Licensed Professional Information</body>");
  }) as typeof fetch;
  try {
    const r=await fetchAccelaPermitDetail("https://records.example/Cap/CapHome.aspx","BR-TEST-123");
    assert.match(r.sourceUrl,/CapDetail\.aspx/);assert.equal(calls,3);
  }finally{globalThis.fetch=old;}
});
test("official-report redirects cannot forward a session to another host",async()=>{
  const old=globalThis.fetch;let calls=0;
  globalThis.fetch=(async()=>{calls++;return new Response(null,{status:302,headers:{Location:"https://127.0.0.1/private"}});}) as typeof fetch;
  try{await assert.rejects(()=>new PublicReportSession("https://records.example/report").request(),/salir del portal/);assert.equal(calls,1);}
  finally{globalThis.fetch=old;}
});
