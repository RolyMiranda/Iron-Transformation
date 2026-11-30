const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org";

type NominatimAddress = {
  house_number?: string;
  road?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state?: string;
  state_code?: string;
  postcode?: string;
};

type NominatimPlace = {
  place_id?: number;
  display_name?: string;
  address?: NominatimAddress;
};

const US_STATE_CODES: Record<string, string> = {
  ALABAMA: "AL",
  ALASKA: "AK",
  ARIZONA: "AZ",
  ARKANSAS: "AR",
  CALIFORNIA: "CA",
  COLORADO: "CO",
  CONNECTICUT: "CT",
  DELAWARE: "DE",
  "DISTRICT OF COLUMBIA": "DC",
  FLORIDA: "FL",
  GEORGIA: "GA",
  HAWAII: "HI",
  IDAHO: "ID",
  ILLINOIS: "IL",
  INDIANA: "IN",
  IOWA: "IA",
  KANSAS: "KS",
  KENTUCKY: "KY",
  LOUISIANA: "LA",
  MAINE: "ME",
  MARYLAND: "MD",
  MASSACHUSETTS: "MA",
  MICHIGAN: "MI",
  MINNESOTA: "MN",
  MISSISSIPPI: "MS",
  MISSOURI: "MO",
  MONTANA: "MT",
  NEBRASKA: "NE",
  NEVADA: "NV",
  "NEW HAMPSHIRE": "NH",
  "NEW JERSEY": "NJ",
  "NEW MEXICO": "NM",
  "NEW YORK": "NY",
  "NORTH CAROLINA": "NC",
  "NORTH DAKOTA": "ND",
  OHIO: "OH",
  OKLAHOMA: "OK",
  OREGON: "OR",
  PENNSYLVANIA: "PA",
  "RHODE ISLAND": "RI",
  "SOUTH CAROLINA": "SC",
  "SOUTH DAKOTA": "SD",
  TENNESSEE: "TN",
  TEXAS: "TX",
  UTAH: "UT",
  VERMONT: "VT",
  VIRGINIA: "VA",
  WASHINGTON: "WA",
  "WEST VIRGINIA": "WV",
  WISCONSIN: "WI",
  WYOMING: "WY",
};

export type AddressSuggestion = {
  id: string;
  displayName: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
};

function normalizePlace(place: NominatimPlace): AddressSuggestion | null {
  const address = place.address ?? {};
  const streetAddress = [address.house_number, address.road].filter(Boolean).join(" ").trim();
  const city = address.city || address.town || address.village || address.municipality || "";
  const rawState = (address.state_code || address.state || "").trim().toUpperCase();
  const state = rawState.length === 2 ? rawState : US_STATE_CODES[rawState] ?? rawState;
  const zipCode = (address.postcode || "").match(/\d{5}(?:-\d{4})?/)?.[0] ?? "";
  const displayName = typeof place.display_name === "string" ? place.display_name.trim() : "";
  if (!displayName || (!streetAddress && !city && !zipCode)) return null;
  return {
    id: String(place.place_id ?? displayName),
    displayName,
    streetAddress,
    city,
    state,
    zipCode,
  };
}

async function nominatimRequest(path: string): Promise<NominatimPlace | NominatimPlace[]> {
  const response = await fetch(`${NOMINATIM_BASE_URL}${path}`, {
    headers: {
      accept: "application/json",
      "user-agent": "IronTransformation/1.0 (quote address lookup)",
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Address lookup failed with status ${response.status}`);
  return response.json() as Promise<NominatimPlace | NominatimPlace[]>;
}

export async function searchAddressSuggestions(query: string): Promise<AddressSuggestion[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    format: "jsonv2",
    addressdetails: "1",
    countrycodes: "us",
    limit: "5",
  });
  const payload = await nominatimRequest(`/search?${params.toString()}`);
  if (!Array.isArray(payload)) return [];
  return payload
    .map(normalizePlace)
    .filter((place): place is AddressSuggestion => Boolean(place));
}

export async function reverseLookupAddress(latitude: number, longitude: number): Promise<AddressSuggestion | null> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
  });
  const payload = await nominatimRequest(`/reverse?${params.toString()}`);
  return Array.isArray(payload) ? null : normalizePlace(payload);
}