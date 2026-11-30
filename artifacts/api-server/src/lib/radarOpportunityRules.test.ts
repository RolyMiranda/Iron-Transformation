import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyIronOpportunity } from "./radarOpportunityRules.ts";
import { clearwaterBusinessEvidence, accelaBusinessEvidence } from "./radarBusinessDiscovery.ts";
import { businessEmail, extractBusinessContacts, publicIPv4 } from "./radarContactDiscovery.ts";

const now=new Date("2026-11-26T12:00:00Z");
const permit={permitNumber:"TEST",address:"100 TEST",city:"Test",status:"Issued",issuedAt:now,value:null,lat:null,lng:null,type:"",description:""};
for(const [type,description] of [
  ["Pool Permit","New construction pool remodel"],["Residential Pools and Spas","NEW SWIMMING POOL"],
  ["Building Code - Residential Roof","New roof for new single family home"],
  ["Re-Roof Permit","Replace roof"],["Mechanical Permit","New house HVAC"],
  ["Commercial Electrical","New commercial building"],["Plumbing","New construction"],
  ["General remodel","Bathroom and kitchen remodel"],["Residential Remodel","Interior renovation"],
  ["Building Residential","Pool resurfacing and new pool fence"],
  ["Residential Fences and Walls","Install vinyl seawall"],["Fence or Wall Permit","New vinyl fence with two walk gates"],
  ["Accessory building","Wood shed"],["Solar Permit","Panels"],
]) test(`Iron excludes ${type}: ${description}`,()=>{
  const r=classifyIronOpportunity({...permit,type,description},0,now);
  assert.equal(r.opportunityStatus,"excluded");assert.equal(r.score,0);
});
for(const [type,description] of [
  ["Residential New Permit - Ex: New House","NEW SINGLE FAMILY RESIDENCE"],
  ["Residential New Single Family-Duplex-Townhome","New duplex"],
  ["New Commercial Building","New commercial construction"],
  ["Residential New Permit","New single family residence with pool under separate permit"],
  ["Fence Permit","Ornamental iron fence and driveway gate"],
  ["Building Residential","Exterior railing and balcony"],
  ["Accessory Permit - Ex: Shed, Screen/Pool Enclosures","New aluminum pergola"],
  ["Exterior Remodel","Replace exterior steel handrail"],
]) test(`Iron includes ${type}: ${description}`,()=>{
  const r=classifyIronOpportunity({...permit,type,description},50000,now);
  assert.equal(r.opportunityStatus,"eligible");assert.ok(r.score>0);
});
test("unknown scope is separated for review, never auto-contacted",()=>{
  assert.equal(classifyIronOpportunity({...permit,type:"Express Building Permit",description:"Replace equipment"},0,now).opportunityStatus,"review");
});
test("a small ironwork budget is not confused with the entire new-building minimum",()=>{
  assert.equal(classifyIronOpportunity({...permit,type:"Fence",description:"Iron gate",value:2500},50000,now).opportunityStatus,"eligible");
  assert.equal(classifyIronOpportunity({...permit,type:"New house",description:"New single family residence",value:2500},50000,now).opportunityStatus,"excluded");
});
test("closed projects do not become new opportunities; final review is not final completion",()=>{
  assert.equal(classifyIronOpportunity({...permit,type:"New House",status:"Completed"},0,now).opportunityStatus,"excluded");
  assert.equal(classifyIronOpportunity({...permit,type:"New House",status:"Final Review"},0,now).opportunityStatus,"eligible");
});
const header="Case_Num,Project_Title,Property_Address,CONTRACTOR_TYPE,B1_OWNER_FULL_NAME,B1_PHONE,B1_CONTACT_TYPE,B1_OWNER_FULL_NAME,B1_PHONE\n";
test("Clearwater only reads the contractor block, never owner/applicant columns",()=>{
  const csv=header+"P1,PRIVATE OWNER,100 TEST,Contractor,TEST BUILDERS LLC,7275550100,Applicant,PRIVATE APPLICANT,7275550199\n"
    +"P2,PRIVATE OWNER,200 TEST,Contractor,PRIVATE PERSON,7275550100,Applicant,APPLICANT COMPANY LLC,7275550199\n";
  const map=clearwaterBusinessEvidence(csv,"https://example.gov/report");
  assert.equal(map.size,1);assert.equal(map.get("P1")?.name,"TEST BUILDERS LLC");
  assert.equal(map.get("P1")?.phone,"7275550100");assert.equal(map.get("P1")?.license,null);
  assert.ok(!JSON.stringify([...map]).includes("PRIVATE"));
});
test("several contractor companies on one permit require review",()=>{
  const csv=header+"P1,,,Contractor,FIRST BUILDERS LLC,7275550100,,,\nP1,,,Contractor,SECOND BUILDERS LLC,7275550111,,,\n";
  assert.equal(clearwaterBusinessEvidence(csv,"https://example.gov/report").size,0);
});
test("a plain owner business/license elsewhere on the page is never a licensed-professional match",()=>{
  assert.equal(accelaBusinessEvidence("<body>Business Name: OWNER COMPANY LLC License: CGC1234567</body>","https://example.gov"),null);
  const b=accelaBusinessEvidence('<div id="LicensedProfessional"><span id="BusinessName">TEST BUILDERS LLC</span> CGC1234567</div>',"https://example.gov");
  assert.equal(b?.license,"CGC1234567");
  const actual='<table id="tbl_licensedps"><tr><td></td><td>QUALIFIER PERSON<br>TEST BUILDERS LLC<br>100 BUSINESS ST<br>Certified General Contractor CGC1234567<br></td></tr><tr tips="tr_licenseProfessional"><td>Other</td><td>ANOTHER COMPANY LLC<br>CCC1234567</td></tr></table>';
  assert.equal(accelaBusinessEvidence(actual,"https://example.gov")?.name,"TEST BUILDERS LLC");
  const trades='<table id="tbl_licensedps"><tr><td></td><td>PERSON permits@hvac-inc.com<br>HVAC COMPANY LLC<br>100 TEST<br>Air Condition CAC1234567<br></td></tr><tr tips="tr_licenseProfessional"><td>Other</td><td>QUALIFIER PERSON<br>TEST BUILDERS LLC<br>100 TEST<br>Certified General CGC1234567<br></td></tr></table>';
  assert.equal(accelaBusinessEvidence(trades,"https://example.gov")?.name,"TEST BUILDERS LLC");
});
test("private networks and IP-literal tricks cannot become company sites",()=>{
  for(const ip of ["127.0.0.1","10.1.1.1","169.254.169.254","172.16.0.1","192.168.1.1","0.0.0.0","100.64.0.1","::1","::ffff:127.0.0.1","224.0.0.1"])assert.equal(publicIPv4(ip),false,ip);
  assert.equal(publicIPv4("8.8.8.8"),true);
});
test("only published role inboxes on the confirmed business domain qualify",()=>{
  assert.equal(businessEmail("office@testbuilders.com","www.testbuilders.com"),"office@testbuilders.com");
  for(const email of ["john@testbuilders.com","office@gmail.com","info@wrongcompany.com"])assert.equal(businessEmail(email,"testbuilders.com"),null);
  const b={name:"TEST BUILDERS LLC",phone:"7275550100",license:null,sourceUrl:"https://example.gov"};
  const contacts=extractBusinessContacts('<body>TEST BUILDERS LLC 727-555-0100 <a href="mailto:office@testbuilders.com">Email</a><script>var email="info@testbuilders.com"</script></body>',"https://testbuilders.com",b);
  assert.equal(contacts.email,"office@testbuilders.com");
  assert.throws(()=>extractBusinessContacts("<body>Different Company</body>","https://other.com",b),/identidad/);
  assert.throws(()=>extractBusinessContacts("<body>TEST BUILDERS LLC CGC1234567 info@buildzoom.com</body>","https://buildzoom.com",{...b,license:"CGC1234567"}),/directorios/);
  assert.equal(extractBusinessContacts('<body>TEST BUILDERS 727-555-0100 <a href="http://[">Contact</a> office@testbuilders.com</body>',"https://testbuilders.com",{...b,license:"CGC1234567"}).email,"office@testbuilders.com");
});
