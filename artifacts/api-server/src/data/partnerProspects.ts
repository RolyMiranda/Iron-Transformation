/**
 * Public B2B prospect seed list.
 *
 * These are commercial contacts published by the companies themselves or by
 * a public business profile. They are intentionally seeded as "unknown":
 * importing a public address is not permission to send marketing email.
 */
export type ProspectGroup = "builders" | "contractors" | "architecture_design" | "other";

export type PartnerProspect = {
  email: string;
  name?: string;
  company: string;
  phone?: string;
  city: string;
  state: "FL";
  sourceUrl: string;
  notes: string;
  researchGroup?: ProspectGroup;
};

export const PARTNER_PROSPECTS: PartnerProspect[] = [
  {
    email: "admin@kentcustomhomes.com",
    company: "Kent Custom Homes Inc.",
    phone: "(407) 957-3508",
    city: "St. Cloud",
    state: "FL",
    sourceUrl: "https://kentcustomhomes.com/",
    notes: "Official site publishes the business email and phone; family-owned Central Florida custom builder with 30+ years stated on site.",
  },
  {
    email: "info@allfloridacustomhomes.com",
    company: "All Florida Custom Homes",
    phone: "(904) 838-8822",
    city: "Jacksonville",
    state: "FL",
    sourceUrl: "https://allfloridacustomhomes.com/contact-us",
    notes: "Official contact page; company describes itself as a third-generation Jacksonville custom home builder.",
  },
  {
    email: "office@pbch.us",
    company: "Palm Beach Custom Homes, Inc.",
    phone: "(561) 791-6045",
    city: "Palm Beach Gardens",
    state: "FL",
    sourceUrl: "https://pbch.us/",
    notes: "Official site publishes the office email and phone; company states 40+ years in the luxury building industry.",
  },
  {
    email: "hello@vistacontractorsmiami.com",
    company: "Vista Construction & Remodeling, LLC",
    phone: "(305) 298-2326",
    city: "Miami Beach",
    state: "FL",
    sourceUrl: "https://vistacontractorsmiami.com/",
    notes: "Official site publishes a commercial contact email and phone; site describes the company as fully licensed and insured.",
  },
  {
    email: "info@divald.com",
    company: "Divald Homes",
    phone: "(941) 400-0677",
    city: "Sarasota",
    state: "FL",
    sourceUrl: "https://divaldhomes.com/",
    notes: "Official company site and public business profile publish the contact email and phone; Sarasota custom-home company.",
  },
  {
    email: "greg@lundstromhomes.com",
    name: "Greg",
    company: "Lundstrom Development, Inc.",
    phone: "(239) 289-8132",
    city: "Naples",
    state: "FL",
    sourceUrl: "https://lundstromhomes.com/",
    notes: "Public business contact and official site; custom luxury home builder/general contractor stating service since 1982.",
  },
  {
    email: "info@southshorebuildersfl.com",
    company: "SouthShore Builders, LLC",
    phone: "(561) 517-0959",
    city: "Boca Raton",
    state: "FL",
    sourceUrl: "https://southshorebuildersfl.com/",
    notes: "Official site and public business profile; design-build custom home, additions, and renovation company serving South Florida.",
  },
  {
    email: "info@dreamstarfl.com",
    company: "Dreamstar Custom Homes",
    phone: "(561) 662-7700",
    city: "Juno Beach",
    state: "FL",
    sourceUrl: "https://dreamstarfl.com/",
    notes: "Official site publishes contact information; luxury home builder stating 30+ years in Palm Beach County.",
  },
  {
    email: "info@dbpoolandspa.com",
    company: "DB Pool & Spa, Inc.",
    phone: "(786) 505-6748",
    city: "Miami",
    state: "FL",
    sourceUrl: "https://dbpoolandspa.com/",
    notes: "Official site/public business profile; licensed and insured pool builder and renovation company serving Miami, Fort Lauderdale, and Broward County.",
  },
  {
    email: "scott@ebgflorida.com",
    name: "Scott",
    company: "Eason Builders Group",
    phone: "(941) 554-8316",
    city: "Longboat Key",
    state: "FL",
    sourceUrl: "https://ebgflorida.com/",
    notes: "Official site/public business profile; custom-home and design-construction company serving Florida Gulf Coast barrier islands.",
  },
  {
    email: "potentialvendors@bcbhomes.com",
    company: "BCB Homes, Inc.",
    phone: "(239) 643-1004",
    city: "Naples",
    state: "FL",
    sourceUrl: "https://www.bcbhomes.com/contact-bcb-homes.html",
    notes: "Official vendor contact page explicitly invites subcontractors and suppliers; custom builder states it has operated in Southwest Florida since 1993.",
  },
  {
    email: "info@bristahomes.com",
    name: "Mark Ursini",
    company: "Brista Homes, Inc.",
    phone: "(941) 373-0500",
    city: "Longboat Key",
    state: "FL",
    sourceUrl: "https://bristahomes.com/contact/",
    notes: "Official site publishes the contact email (obfuscated as info(at)bristahomes(dotted)com); BBB Business Profile and Longboat Key Chamber directory publish the phone; founded 2000.",
  },
  {
    email: "rob.allegra@comcast.net",
    name: "Rob Allegra",
    company: "Allegra Homes",
    phone: "(941) 915-5000",
    city: "Sarasota",
    state: "FL",
    sourceUrl: "https://allegra-homes.com/",
    notes: "Public business contact tied to the official company site; Sarasota luxury custom-home builder describing its work as award-winning.",
  },
  {
    email: "info@gulfshoredevelopment.com",
    company: "Gulfshore Development",
    phone: "(239) 677-9438",
    city: "Fort Myers",
    state: "FL",
    sourceUrl: "https://gulfshoredevelopment.com/",
    notes: "Official site/public business profile; Southwest Florida building and remodeling company focused on custom homes and renovations.",
  },
  {
    email: "sterlingbayhomes@gmail.com",
    company: "Sterling Bay Homes, Inc.",
    phone: "(813) 253-5792",
    city: "Tampa",
    state: "FL",
    sourceUrl: "https://www.linkedin.com/company/sterling-bay-homes-inc./",
    notes: "Public company profile publishes the business email and phone; Tampa custom-home builder. Verify current license and contact details before outreach.",
  },
  {
    email: "yourhome@jhocala.com",
    company: "JH Design+Build",
    phone: "(352) 648-9234",
    city: "Ocala",
    state: "FL",
    sourceUrl: "https://jhocala.com/",
    notes: "Official site/public business profile; 100% custom home builder serving Ocala and Central Florida.",
  },
  {
    email: "info@keenerarchitecture.com",
    company: "Keener Architecture",
    phone: "(813) 495-1400",
    city: "Tampa",
    state: "FL",
    sourceUrl: "https://keenerarchitecture.com/",
    notes: "Official site/public business profile; Tampa Bay architecture practice and potential specification/design partner.",
  },
  {
    email: "office@alexcustombuild.com",
    company: "Alex Custom Homes and Remodeling",
    phone: "(352) 404-6927",
    city: "Clermont",
    state: "FL",
    sourceUrl: "https://alexcustombuild.com/",
    notes: "Official site/public business profile; family-owned full-service custom home and remodeling builder.",
  },
  {
    email: "info@flhfl.com",
    company: "Florida Lifestyle Homes",
    phone: "(239) 561-8022",
    city: "Fort Myers",
    state: "FL",
    sourceUrl: "https://flhfl.com/contact/",
    notes: "Official contact page and available-homes page publish the email and phone; Southwest Florida custom builder stating operations since 1993.",
  },
  {
    email: "nick@sandiferdesignbuild.com",
    name: "Nick",
    company: "Sandifer Custom Homes, LLC",
    phone: "(904) 619-3843",
    city: "Jacksonville",
    state: "FL",
    sourceUrl: "https://sandifercustomhomes.com/",
    notes: "Official site/public business profile; family-owned Northeast Florida firm for luxury renovations and custom new builds.",
  },
];