import {test} from "node:test";
import assert from "node:assert/strict";
import {extractBusinessContacts} from "./radarContactDiscovery.ts";
import {accelaBusinessEvidence} from "./radarBusinessDiscovery.ts";
const business={name:"Example Builder LLC",license:"CGC1234567",phone:null,sourceUrl:"https://permits.example.test"};
test("a verified company website can supply an explicitly labelled office phone without tel links",()=>{
  const found=extractBusinessContacts(`<body><h1>Example Builder LLC</h1><p>CGC1234567</p><p>Office: (727) 555-0100</p>
    <a href="mailto:office@examplebuilder.test">Email</a></body>`,"https://examplebuilder.test",business);
  assert.equal(found.phone,"(727) 555-0100");
  assert.equal(found.email,"office@examplebuilder.test");
});
test("fax is not selected as the telephone when a real office link exists",()=>{
  const found=extractBusinessContacts(`<body>Example Builder LLC CGC1234567
    <a href="tel:7275550199">Fax</a><a href="tel:7275550100">Office</a></body>`,"https://examplebuilder.test",business);
  assert.equal(found.phone,"7275550100");
});
test("a similar company domain without identity evidence cannot supply a campaign contact",()=>{
  assert.throws(()=>extractBusinessContacts("<body>Example Builders other company office@examplebuilder.test</body>",
    "https://examplebuilder.test",business),/identidad/);
});
test("owners and applicants are never promoted to contractor records",()=>{
  assert.equal(accelaBusinessEvidence("<body><p>Owner: John Example</p><p>Applicant: Example Builder LLC CGC1234567</p></body>",
    "https://permits.example.test"),null);
});
