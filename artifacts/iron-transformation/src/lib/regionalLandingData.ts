export type RegionalLandingKind = "gates" | "railings";

export type RegionalLandingConfig = {
  slug: string;
  kind: RegionalLandingKind;
  title: string;
  titleAccent: string;
  eyebrow: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  cities: string[];
  serviceAreas: string[];
  coastal: boolean;
  heroFallback: string;
  faqs: Array<{ question: string; answer: string }>;
};

export const REGIONAL_LANDING_DATA: Record<string, RegionalLandingConfig> = {
  "custom-iron-gates-clearwater-belleair": {
    slug: "custom-iron-gates-clearwater-belleair",
    kind: "gates",
    title: "Custom iron gates for",
    titleAccent: "Clearwater & Belleair.",
    eyebrow: "Driveway, pedestrian & garden entrances",
    description: "Measured gate systems for Clearwater and Belleair homes, designed around the arrival, architecture, access, and daily use of the property.",
    seoTitle: "Custom Iron Gates in Clearwater & Belleair | Iron Transformation",
    seoDescription: "Custom driveway, pedestrian, and garden gates for Clearwater and Belleair homes. Measured, fabricated, finished, and installed by Iron Transformation.",
    cities: ["Clearwater", "Belleair"],
    serviceAreas: ["Clearwater", "Belleair", "Clearwater Beach", "Sand Key", "Belleair Beach", "Belleair Bluffs"],
    coastal: false,
    heroFallback: "/images/gate-hero-verified.jpg",
    faqs: [
      { question: "Can you design a driveway gate around an existing opening?", answer: "Yes. We measure the opening, grade, hinge points, clearances, access needs, and surrounding architecture before developing the gate." },
      { question: "Do you install automated gates in Clearwater and Belleair?", answer: "Yes. Gate leaves, posts, hinges, latches, motors, controls, and safety requirements are planned as one system." },
      { question: "How do you protect an exterior iron gate in Florida?", answer: "Preparation and finish are selected around exposure, rain, humidity, sun, and the maintenance the property can support. The exact specification is confirmed in the estimate." },
    ],
  },
  "coastal-iron-gates-clearwater-beach-sand-key": {
    slug: "coastal-iron-gates-clearwater-beach-sand-key",
    kind: "gates",
    title: "Coastal iron gates for",
    titleAccent: "Clearwater Beach & Sand Key.",
    eyebrow: "Open lines, measured movement, coastal finishes",
    description: "Custom gates for coastal Pinellas properties where salt air, bright sun, wind, access, and finish maintenance need to be considered from the first measurement.",
    seoTitle: "Coastal Iron Gates in Clearwater Beach & Sand Key | Iron Transformation",
    seoDescription: "Custom coastal iron gates for Clearwater Beach and Sand Key homes. Iron Transformation measures the opening and specifies finish and hardware for the property.",
    cities: ["Clearwater Beach", "Sand Key"],
    serviceAreas: ["Clearwater Beach", "Sand Key", "Clearwater", "Belleair Beach", "Indian Rocks Beach", "Indian Shores"],
    coastal: true,
    heroFallback: "/images/gate-hero-verified.jpg",
    faqs: [
      { question: "What makes a gate suitable for a coastal property?", answer: "The opening, hardware, drainage, preparation, finish, and maintenance plan all matter. We review the actual exposure instead of promising a one-size-fits-all marine claim." },
      { question: "Can a coastal gate include automation?", answer: "Yes. Automation is coordinated with the gate movement, posts, clearances, vehicle detection, people sensors, and the daily arrival pattern." },
      { question: "Is any coastal finish maintenance-free?", answer: "No. Exterior metal still needs sensible care. We explain the selected preparation, finish, and maintenance expectations before fabrication." },
    ],
  },
  "custom-gates-palm-harbor-dunedin-safety-harbor": {
    slug: "custom-gates-palm-harbor-dunedin-safety-harbor",
    kind: "gates",
    title: "Custom gates for",
    titleAccent: "Palm Harbor, Dunedin & Safety Harbor.",
    eyebrow: "Residential gates made around the property",
    description: "A custom gate should fit the street view, the driveway, the landscape, and the way the household arrives home. We design the complete entrance, not just a panel.",
    seoTitle: "Custom Gates in Palm Harbor, Dunedin & Safety Harbor | Iron Transformation",
    seoDescription: "Custom iron driveway and pedestrian gates for Palm Harbor, Dunedin, and Safety Harbor. Local design, fabrication, finish, and installation from Iron Transformation.",
    cities: ["Palm Harbor", "Dunedin", "Safety Harbor"],
    serviceAreas: ["Palm Harbor", "Dunedin", "Safety Harbor", "Tarpon Springs", "Clearwater", "Oldsmar"],
    coastal: false,
    heroFallback: "/images/gate-hero-verified.jpg",
    faqs: [
      { question: "Can you match the character of an older Dunedin or Safety Harbor home?", answer: "Yes. Existing details, proportions, masonry, landscape, and reference photos can guide a new measured design without copying a generic catalog gate." },
      { question: "Do you build pedestrian gates to match driveway gates?", answer: "Yes. Matching pedestrian gates, posts, latches, panels, and transitions can be developed as one entrance system." },
      { question: "How is a custom gate quoted?", answer: "We review the opening, movement, access, material, finish, design detail, automation, and installation conditions before preparing a clear estimate." },
    ],
  },
  "iron-railings-coastal-pinellas": {
    slug: "iron-railings-coastal-pinellas",
    kind: "railings",
    title: "Iron railings for",
    titleAccent: "Coastal Pinellas homes.",
    eyebrow: "Porches, stairs, balconies & terraces",
    description: "Measured railings that support everyday movement and belong to the architecture of coastal Pinellas homes, from porches and entry steps to balconies and interior stairs.",
    seoTitle: "Iron Railings for Coastal Pinellas Homes | Iron Transformation",
    seoDescription: "Custom iron railings for coastal Pinellas homes, including Clearwater, Dunedin, Palm Harbor, and beach communities. Measured and installed by Iron Transformation.",
    cities: ["Clearwater", "Clearwater Beach", "Sand Key", "Belleair", "Dunedin", "Palm Harbor", "Safety Harbor"],
    serviceAreas: ["Clearwater", "Clearwater Beach", "Sand Key", "Belleair", "Dunedin", "Palm Harbor", "Safety Harbor", "Indian Rocks Beach"],
    coastal: true,
    heroFallback: "/images/railing-exterior-aluminum.jpg",
    faqs: [
      { question: "Do you build exterior and interior railings?", answer: "Yes. We measure porches, stairs, balconies, terraces, and interior runs and coordinate the railing with the surrounding structure and finishes." },
      { question: "Can you replace an existing railing?", answer: "Yes. We review the existing attachment points, height, run, access, finish, and condition before designing a replacement." },
      { question: "How do you select a railing finish near the coast?", answer: "We consider exposure, sun, rain, humidity, salt air, substrate, preparation, finish, and maintenance expectations together. The exact specification is part of the project review." },
    ],
  },
};

export const REGIONAL_LANDING_SLUGS = Object.keys(REGIONAL_LANDING_DATA);