export type ServiceCityPage = {
  slug: string;
  name: string;
  county: string;
  active: boolean;
};

// This registry controls public city routes, links, indexing, and prerendering.
// City-page visibility is independent of the approved ZIP coverage below.
export const SERVICE_CITY_PAGES = [
  { slug: "clearwater", name: "Clearwater", county: "Pinellas County", active: true },
  { slug: "clearwater-beach", name: "Clearwater Beach", county: "Pinellas County", active: true },
  { slug: "sand-key", name: "Sand Key", county: "Pinellas County", active: true },
  { slug: "belleair", name: "Belleair", county: "Pinellas County", active: true },
  { slug: "belleair-beach", name: "Belleair Beach", county: "Pinellas County", active: true },
  { slug: "belleair-bluffs", name: "Belleair Bluffs", county: "Pinellas County", active: true },
  { slug: "indian-rocks-beach", name: "Indian Rocks Beach", county: "Pinellas County", active: true },
  { slug: "indian-shores", name: "Indian Shores", county: "Pinellas County", active: true },
  { slug: "redington-shores", name: "Redington Shores", county: "Pinellas County", active: true },
  { slug: "dunedin", name: "Dunedin", county: "Pinellas County", active: true },
  { slug: "palm-harbor", name: "Palm Harbor", county: "Pinellas County", active: true },
  { slug: "safety-harbor", name: "Safety Harbor", county: "Pinellas County", active: true },
  { slug: "tarpon-springs", name: "Tarpon Springs", county: "Pinellas County", active: true },
  { slug: "st-petersburg", name: "St. Petersburg", county: "Pinellas County", active: true },
  { slug: "tampa", name: "Tampa", county: "Hillsborough County", active: true },
  { slug: "brandon", name: "Brandon", county: "Hillsborough County", active: true },
  { slug: "riverview", name: "Riverview", county: "Hillsborough County", active: true },
  { slug: "lutz", name: "Lutz", county: "Hillsborough County", active: true },
  { slug: "sun-city-center", name: "Sun City Center", county: "Hillsborough County", active: true },
  { slug: "wesley-chapel", name: "Wesley Chapel", county: "Pasco County", active: true },
  { slug: "new-port-richey", name: "New Port Richey", county: "Pasco County", active: true },
  { slug: "land-o-lakes", name: "Land O Lakes", county: "Pasco County", active: true },
  { slug: "lakeland", name: "Lakeland", county: "Polk County", active: true },
  { slug: "sarasota", name: "Sarasota", county: "Sarasota County", active: true },
  { slug: "orlando", name: "Orlando", county: "Orange County", active: true },
  { slug: "kissimmee", name: "Kissimmee", county: "Osceola County", active: true },
  { slug: "disney-area", name: "Disney Area", county: "Orange and Osceola Counties", active: true },
  { slug: "winter-garden", name: "Winter Garden", county: "Orange County", active: true },
  { slug: "fort-myers", name: "Fort Myers", county: "Lee County", active: true },
  { slug: "cape-coral", name: "Cape Coral", county: "Lee County", active: true },
  { slug: "naples", name: "Naples", county: "Collier County", active: true },
  { slug: "jacksonville", name: "Jacksonville", county: "Duval County", active: true },
  { slug: "miami", name: "Miami", county: "Miami-Dade County", active: true },
  { slug: "fort-lauderdale", name: "Fort Lauderdale", county: "Broward County", active: true },
  { slug: "gainesville", name: "Gainesville", county: "Alachua County", active: true },
  { slug: "ocala", name: "Ocala", county: "Marion County", active: true },
  { slug: "daytona-beach", name: "Daytona Beach", county: "Volusia County", active: true },
] as const satisfies readonly ServiceCityPage[];

export const ACTIVE_SERVICE_CITY_PAGES = SERVICE_CITY_PAGES.filter((page) => page.active);
export const SERVICE_CITY_PAGE_BY_SLUG: ReadonlyMap<string, ServiceCityPage> = new Map(
  SERVICE_CITY_PAGES.map((page) => [page.slug, page] as const),
);
export const ACTIVE_SERVICE_CITY_SLUGS: ReadonlySet<string> = new Set(
  ACTIVE_SERVICE_CITY_PAGES.map((page) => page.slug),
);

export const WORKBOOK_SERVICE_AREA_ZIPS = {
  pinellas: [
    "33701", "33702", "33703", "33704", "33705", "33706", "33707", "33708", "33709", "33710",
    "33711", "33712", "33713", "33714", "33715", "33716", "33755", "33756", "33759", "33760",
    "33761", "33762", "33763", "33764", "33765", "33767", "33769", "33770", "33771", "33772",
    "33773", "33774", "33776", "33777", "33778", "33781", "33782", "33785", "33786", "34677",
    "34683", "34684", "34685", "34688", "34689", "34695", "34698",
  ],
  hillsborough: [
    "33510", "33511", "33527", "33534", "33547", "33548", "33549", "33556", "33558", "33559",
    "33563", "33565", "33566", "33567", "33569", "33570", "33572", "33573", "33578", "33579",
    "33584", "33592", "33594", "33596", "33602", "33603", "33604", "33605", "33606", "33607",
    "33609", "33610", "33611", "33612", "33613", "33614", "33615", "33616", "33617", "33618",
    "33619", "33624", "33625", "33626", "33629", "33634", "33635", "33637", "33646", "33647",
  ],
  pasco: [
    "33523", "33525", "33540", "33541", "33542", "33543", "33544", "33545", "33576", "34610",
    "34637", "34638", "34639", "34652", "34653", "34654", "34655", "34667", "34668", "34669",
    "34690", "34691", "34692",
  ],
  hernando: [
    "34601", "34602", "34604", "34606", "34607", "34608", "34609", "34610", "34613", "34614",
  ],
  manatee: [
    "34205", "34207", "34208", "34209", "34210", "34211", "34212", "34215", "34216", "34217",
    "34219", "34221", "34222", "34228", "34243", "34251",
  ],
  lakeland: [
    "33801", "33803", "33805", "33809", "33810", "33811", "33812", "33813", "33815",
  ],
  sarasota: [
    "34231", "34232", "34233", "34234", "34235", "34236", "34237", "34238", "34239", "34240",
    "34241", "34242",
  ],
} as const;

// ZIP sets describe approved service-area content; they do not determine which
// Florida city pages are public. Orlando ZIPs follow the City of Orlando GIS
// map, with additional address ZIPs for the named neighboring destinations.
export const NAMED_DESTINATION_ZIPS = {
  orlando: [
    "32789", "32801", "32803", "32804", "32805", "32806", "32807", "32808", "32809", "32810",
    "32811", "32812", "32814", "32819", "32822", "32824", "32827", "32829", "32831", "32832",
    "32835", "32839",
  ],
  kissimmee: ["34741", "34743", "34744", "34746", "34747", "34758", "34759"],
  disneyArea: ["32821", "32830", "32836"],
  winterGarden: ["34787"],
  fortMyers: [
    "33901", "33903", "33905", "33907", "33908", "33911", "33912", "33913", "33916", "33917",
    "33919",
  ],
  capeCoral: ["33904", "33909", "33910", "33914", "33990", "33991", "33993"],
  naples: [
    "34102", "34103", "34104", "34105", "34108", "34109", "34110", "34112", "34113", "34114",
    "34116", "34117", "34119", "34120",
  ],
} as const;

const allCoverageZips = [
  ...Object.values(WORKBOOK_SERVICE_AREA_ZIPS).flat(),
  ...Object.values(NAMED_DESTINATION_ZIPS).flat(),
];

export const SERVICE_AREA_ZIPS = [...new Set(allCoverageZips)];
const serviceAreaZipSet: ReadonlySet<string> = new Set(SERVICE_AREA_ZIPS);

export function normalizeServiceAreaZip(value: string): string | null {
  const match = value.trim().match(/^(\d{5})(?:-\d{4})?$/);
  return match?.[1] ?? null;
}

export function isServiceAreaZipAllowed(value: string): boolean {
  const zip = normalizeServiceAreaZip(value);
  return zip !== null && serviceAreaZipSet.has(zip);
}

export const SERVICE_AREA_SUMMARY_EN =
  "We serve all of Pinellas, Hillsborough, Pasco, Hernando, and Manatee counties; Lakeland in Polk County; Sarasota city; Orlando, Kissimmee, the Disney area, and Winter Garden; plus Fort Myers, Cape Coral, and Naples.";

export const SERVICE_AREA_SUMMARY_ES =
  "Ofrecemos cobertura en Pinellas, Hillsborough, Pasco, Hernando y Manatee; Lakeland en Polk; la ciudad de Sarasota; Orlando, Kissimmee, el área de Disney y Winter Garden; además de Fort Myers, Cape Coral y Naples.";