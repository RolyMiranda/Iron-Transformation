import { ACTIVE_CITY_DATA } from "../lib/cityLandingData";
import { SERVICE_AREA_SUMMARY_EN } from "@workspace/service-area";
import { REGIONAL_LANDING_DATA, REGIONAL_LANDING_SLUGS } from "../lib/regionalLandingData";
import { HELP_ANSWERS, HELP_INTRO, faqStructuredData } from "./answerContent";

const SITE_URL = "https://irontransformation.com";
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

type SeoPage = {
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  lead: string;
  image?: string;
  canonicalPath?: string;
  sections: Array<{ heading: string; text: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  relatedServices?: string[];
  showServiceIndex?: boolean;
  showCityIndex?: boolean;
  robots?: string;
  catalogKind?: "product" | "gate" | "fence" | "stair-railing";
  catalogSlug?: string;
};

const SERVICE_LINKS = [
  { path: "/gates", label: "Custom Iron Gates", description: "Driveway, pedestrian, and courtyard gates measured for your property." },
  { path: "/fencing", label: "Custom Iron Fencing", description: "Ornamental boundaries that add security and architectural rhythm." },
  { path: "/railings", label: "Custom Iron Railings", description: "Hand-finished railings for stairs, balconies, porches, and terraces." },
  { path: "/stairs", label: "Custom Iron Staircases", description: "Measured stair railings and architectural ironwork for safer movement." },
  { path: "/iron-doors", label: "Custom Iron Entry Doors", description: "Statement doors designed to make the entrance feel complete." },
];

const SITE_NAVIGATION_LINKS = [
  { path: "/", label: "Home" },
  { path: "/services", label: "Services" },
  ...SERVICE_LINKS,
  { path: "/portfolio", label: "Projects" },
  { path: "/ornament-bulk-order", label: "Bulk ornament quote" },
  { path: "/quote", label: "Get a free estimate" },
];

const SERVICE_RELATED_LINKS: Record<string, string[]> = {
  "/gates": ["/fencing", "/iron-doors"],
  "/fencing": ["/gates", "/railings"],
  "/railings": ["/stairs", "/iron-doors"],
  "/stairs": ["/railings", "/iron-doors"],
  "/iron-doors": ["/gates", "/railings"],
};

const SERVICE_FAQS: Record<string, Array<{ question: string; answer: string }>> = {
  "/gates": [
    { question: "How much does a custom iron gate cost?", answer: "The final price depends on the opening, automation, finish, design detail, and site conditions. Tell us about your project and we will review the details with you." },
    { question: "Can you automate an iron driveway gate?", answer: "Yes. We coordinate gate leaves, posts, hinges, latches, and automation requirements so the finished entrance works as one system." },
    { question: "How long does a custom gate project take?", answer: "Timing depends on design approval, finish, automation, and installation conditions. The expected schedule is explained with your quote." },
    { question: "Can you match an existing gate or architectural style?", answer: "Yes. Bring a photo, sketch, or existing detail and we can develop a measured gate design that belongs to the property." },
  ],
  "/fencing": [
    { question: "What styles of custom iron fencing do you build?", answer: "We build modern, classic, ornamental, Mediterranean, and fully custom fence designs to suit the home, landscape, and street." },
    { question: "Can fencing include matching pedestrian and driveway gates?", answer: "Yes. Matching gates, posts, panels, transitions, and hardware can be designed as one continuous fence system." },
    { question: "Is custom iron fencing maintenance-free?", answer: "No exterior metal is maintenance-free, but the right preparation and protective finish make care straightforward and extend the life of the installation." },
    { question: "Can you install fencing on a sloped lot?", answer: "Yes. We measure the grade and design stepped or raked transitions where the property requires them." },
  ],
  "/railings": [
    { question: "Can you replace an existing iron railing?", answer: "Yes. We review the current stair, balcony, porch, or terrace conditions and design a new railing that fits the structure and daily use." },
    { question: "Do you build interior and exterior railings?", answer: "Yes. Interior and exterior railings can be finished to complement wood, stone, tile, landscaping, and the conditions where they live." },
    { question: "Can you match a photo or existing railing style?", answer: "Absolutely. A reference photo, sketch, or existing detail can be translated into a measured design with the right profile and rhythm." },
    { question: "How do you quote a custom railing?", answer: "We review the location, length, height, access, material, finish, and level of detail with you before preparing an estimate." },
  ],
  "/stairs": [
    { question: "Do you build railings for existing staircases?", answer: "Yes. We measure existing stairs and design a railing that fits the structure, landings, finishes, and everyday movement through the home." },
    { question: "Can you build modern or ornamental stair railings?", answer: "Yes. We fabricate clean modern lines, traditional ornamental work, curved details, spiral railings, and custom combinations." },
    { question: "Do you work with wood, tile, or stone stairs?", answer: "Yes. We coordinate the ironwork with wood treads, tile, stone, painted walls, and existing architectural details." },
    { question: "How do you quote a staircase railing project?", answer: "We review the run, rise, landing, access, height, material, finish, and design detail with you before preparing an estimate." },
  ],
  "/iron-doors": [
    { question: "What finish is best for a Florida iron entry door?", answer: "We select preparation and finish around the opening, sun, rain, humidity, coastal exposure, and the level of maintenance the property can support." },
    { question: "Can custom iron doors include insulated or privacy glass?", answer: "Yes. Clear, insulated, privacy, textured, and decorative glass can be specified to balance light, performance, privacy, and style." },
    { question: "Do you install custom iron entry doors?", answer: "Yes. The process includes field verification, fabrication, finishing, hardware coordination, and professional installation." },
    { question: "Can you make a double or arched iron entry door?", answer: "Yes. Single, double, arched, and custom-shaped entry doors can be designed around the opening and surrounding architecture." },
  ],
};

const PORTFOLIO_SEO_PAGES: Record<string, {
  title: string;
  type: string;
  city: string;
  description: string;
  challenge: string;
  image: string;
}> = {
  "south-tampa-estate-gate": {
    title: "South Tampa Estate Gate",
    type: "Custom gate",
    city: "Tampa",
    description: "Double driveway gate with a custom family crest medallion and hand-forged vine detail, installed with an automatic opener.",
    challenge: "The design had to handle Tampa Bay's salt air while complementing a 1920s Mediterranean Revival home. Marine-grade fasteners and a triple-coat rust inhibitor were specified before the final powder coat.",
    image: "/images/gate-hero-verified.jpg",
  },
  "harbour-island-stair-railing": {
    title: "Harbour Island Stair Railing",
    type: "Custom stair railing",
    city: "Tampa",
    description: "Interior floating staircase railing for a modern townhome, with geometric flat-bar horizontals and custom newel posts.",
    challenge: "A curved landing with non-standard angles required precise field measurements and custom mitering so every section met cleanly before fabrication.",
    image: "/images/stairs/modern-geometric-stair-01.jpg",
  },
  "clearwater-beach-balcony": {
    title: "Clearwater Beach Balcony",
    type: "Custom balcony railing",
    city: "Clearwater",
    description: "Full wraparound balcony railing with arched scroll panels and a top handrail, designed for an oceanfront property with strict wind-load requirements.",
    challenge: "Salt-spray corrosion was the main concern, so the system used hot-dip galvanizing before powder coating and weep holes to prevent water pooling.",
    image: "/images/railing-ornamental-01.jpg",
  },
  "sarasota-commercial-fence": {
    title: "Sarasota Commercial Fence",
    type: "Commercial iron fencing",
    city: "Sarasota",
    description: "A 180-linear-foot aluminum ornamental fence for a boutique hotel, completed with two matching pedestrian gates.",
    challenge: "Commercial permitting required engineered drawings stamped by a licensed professional engineer. The fabrication package was coordinated with the client's architect.",
    image: "/images/fence-hero-verified.jpeg",
  },
  "st-petersburg-historic-entry": {
    title: "St. Petersburg Historic Entry",
    type: "Historic entry railing",
    city: "St. Petersburg",
    description: "Front porch and side stair railings for a 1940s Craftsman bungalow in the historic Old Northeast neighborhood.",
    challenge: "The historic preservation board required period-consistent details, so the design used appropriate scroll and acanthus leaf patterns before fabrication.",
    image: "/images/stairs/modern-geometric-stair-01.jpg",
  },
};

const STATIC_PAGES: Record<string, SeoPage> = {
  "/": {
    title: "Custom Iron Gates in Clearwater, FL | Iron Transformation",
    description: "Custom iron gates, fencing, railings, and entry doors designed and fabricated for Clearwater and Tampa Bay. Request a free estimate from Iron Transformation.",
    h1: "Custom iron gates, fences, and railings in Clearwater, Florida.",
    eyebrow: "Custom ironwork · Clearwater & Tampa Bay",
    lead: "Design, fabrication, and installation for gates, fences, railings, and entry doors, with one accountable local team.",
    image: "/images/showroom-entrance.png",
    sections: [
      { heading: "Explore real catalog designs", text: "Browse current gates, doors, railings, and other ironwork, then open products for their details and available options." },
      { heading: "Request a quote for your project", text: "Share your contact information and project location in the showroom quote form so the team can review the next steps with you." },
    ],
    showServiceIndex: true,
  },
  "/services": {
    title: "Custom Ironwork Services in Florida | Iron Transformation",
    description: "Explore custom iron gates, fencing, railings, staircases, and entry doors designed for homes and businesses. Send us your project details to get started.",
    h1: "Custom ironwork, designed around your property.",
    eyebrow: "Services & locations · Florida",
    lead: "One accountable studio for measured gates, fencing, railings, staircases, and iron entry doors for homeowners, builders, designers, and businesses.",
    sections: [
      { heading: "The right service for the property", text: "Every project starts with the opening, structure, access, finish, and way the space will be used. We keep design, fabrication, finishing, and installation connected." },
      { heading: "A local point of view in every city", text: "Explore a city page for context about local architecture, weather, and the kind of ironwork that belongs there. We never substitute a generic gallery for a real local relationship." },
    ],
    showServiceIndex: true,
    showCityIndex: true,
  },
  "/about": {
    title: "About Iron Transformation | Florida Iron Fabricators",
    description: "Meet Iron Transformation, a Florida custom iron fabrication studio creating gates, doors, railings, fencing, and architectural metalwork.",
    h1: "Florida ironwork with a human point of view.",
    eyebrow: "About Iron Transformation",
    lead: "We design and build custom ironwork for homes, businesses, builders, and properties. Tell us what you have in mind and we'll discuss next steps.",
    sections: [
      { heading: "One accountable studio", text: "Design, fabrication, finishing, and installation stay connected so the result is measured, durable, and considered from every angle." },
      { heading: "Built around the property", text: "We listen to the brief, study the opening and architecture, and create work that supports the way the property is actually used." },
    ],
  },
  "/contact": {
    title: "Contact Iron Transformation | Florida Ironwork",
    description: "Contact Iron Transformation about custom gates, doors, railings, fencing, staircases, and architectural ironwork. Tell us about your project to get started.",
    h1: "Let's talk about your project.",
    eyebrow: "Contact Iron Transformation",
    lead: "Call the studio or request a quote for a clear next step on your custom ironwork project.",
    sections: [
      { heading: "A direct conversation", text: "Share the property, the opening, the style you have in mind, and the practical needs the work must solve." },
      { heading: "Tell us about your project", text: "Our Clearwater-area studio works with residential and commercial projects. Share the details and our team will discuss the next steps with you." },
    ],
  },
  "/portfolio": {
    title: "Custom Ironwork Portfolio | Iron Transformation Florida",
    description: "Explore Iron Transformation projects including custom iron gates, doors, railings, fencing, staircases, and architectural metalwork.",
    h1: "Custom ironwork, seen in the real world.",
    eyebrow: "Selected work · Florida",
    lead: "Browse gates, doors, railings, fences, staircases, and architectural details fabricated by Iron Transformation.",
    sections: [
      { heading: "A portfolio built from real projects", text: "Each project begins with a property, a practical need, and a point of view. Explore the details, materials, and finishes behind the work." },
      { heading: "Looking for something specific?", text: "Start with the service that matches your project or contact the studio for a direct conversation about your property." },
    ],
    showServiceIndex: true,
  },
  "/help": {
    title: "Ironwork FAQ & Help | Iron Transformation Florida",
    description: "Find answers about custom iron gates, railings, doors, fencing, staircases, estimates, installation, finishes, and service areas.",
    h1: "Answers before the first site visit.",
    eyebrow: "Help & frequently asked questions",
    lead: HELP_INTRO.en,
    sections: [
      { heading: "From idea to installation", text: "We review your property, measurements, access, desired style, finish, and budget before preparing a clear estimate." },
      { heading: "Still have a question?", text: "Call or text the studio for a direct answer, or send a project brief through the quote form." },
    ],
    faqs: HELP_ANSWERS.en,
  },
  "/quote": {
    title: "Request a Free Ironwork Estimate | Iron Transformation",
    description: "Tell Iron Transformation about your custom iron gate, door, railing, fencing, or staircase project and request a free Florida estimate.",
    h1: "Start with a clear project brief.",
    eyebrow: "Free estimate · Florida",
    lead: "Share the property, the product, the look, and the timing. We will use your brief to prepare the right next step.",
    sections: [
      { heading: "What we can quote", text: "Custom gates, iron entry doors, fencing, railings, staircases, and architectural metalwork for residential and commercial properties." },
      { heading: "A practical next step", text: "After reviewing your request, the studio will contact you to discuss the project and the right next step." },
    ],
  },
  "/careers/welders": {
    title: "MIG Welder Jobs in Tampa, FL | Iron Transformation",
    description: "Apply for an experienced MIG welder position with Iron Transformation in Tampa Bay. Experience with custom gates, railings, and electrostatic finishes preferred.",
    h1: "Experienced MIG welders wanted in Tampa Bay.",
    eyebrow: "Careers · Tampa, Florida",
    lead: "Join a custom iron fabrication studio building premium gates, railings, doors, and architectural metalwork for properties across the Tampa Bay area.",
    sections: [
      { heading: "Custom iron fabrication", text: "We are looking for experienced tradespeople with strong MIG welding skills and hands-on experience fabricating gates, railings, or iron doors." },
      { heading: "Finishing experience matters", text: "Experience preparing metal for electrostatic or powder-coat finishes is preferred. Applicants in Tampa and surrounding communities can apply online." },
      { heading: "Empleo para soldadores en Tampa", text: "Buscamos soldadores con experiencia en soldadura MIG, portones, rejas y preparación para pintura electrostática en Tampa y áreas cercanas." },
    ],
  },
  "/shop": {
    title: "Iron Transformation Shop | Ready-to-Order Ironwork",
    description: "Shop Iron Transformation pieces and ready-to-order ironwork. Custom projects are quoted separately after a site visit.",
    h1: "The Iron Transformation collection.",
    eyebrow: "Shop · Ready-to-order pieces",
    lead: "Discover available ironwork pieces with clear pricing. Larger architectural projects begin with a separate consultation.",
    sections: [
      { heading: "Ready-to-order ironwork", text: "Browse the current collection, review product details, and complete checkout when a listed piece fits your project." },
      { heading: "Need something made for the property?", text: "Custom gates, doors, fences, railings, and staircases are quoted after we learn about the opening, materials, finish, and installation conditions." },
    ],
  },
  "/virtual-showroom": {
    title: "Virtual Showroom | Iron Transformation",
    description: "Explore custom iron gates, entry doors, fencing, and railings in Iron Transformation's interactive showroom. Browse product designs and request a project quote.",
    canonicalPath: "/virtual-showroom",
    h1: "Explore the Iron Transformation showroom.",
    eyebrow: "Virtual showroom · Custom ironwork",
    lead: "Explore real pieces from our current catalog and continue to product details, quotes, or checkout.",
    image: "/images/showroom-entrance.png",
    sections: [
      { heading: "Explore the current catalog", text: "Browse available products and open each item to see its existing details, quote options, and purchase options." },
      { heading: "Made for your property", text: "Custom gates, doors, railings, and fences are reviewed with your project details before a quote is prepared." },
    ],
  },
  "/catalog": {
    title: "Iron Railings, Gates & Doors Catalog | Iron Transformation",
    description: "Browse the Iron Transformation catalog of ready-to-order iron railings, gates, doors, and architectural pieces.",
    h1: "Iron railings, gates, and doors.",
    eyebrow: "Product catalog",
    lead: "Browse available pieces from Iron Transformation, with custom fabrication available for projects that need a different scale or finish.",
    sections: [
      { heading: "Clear pricing for listed pieces", text: "The catalog is for products with a listed price and checkout availability. Custom architectural work follows a separate quote process." },
      { heading: "Made-to-measure is still possible", text: "If a catalog piece is close but not quite right, send the studio your measurements and reference images for a custom conversation." },
    ],
  },
  "/ornament-bulk-order": {
    title: "Bulk Iron Ornament Orders | Iron Transformation",
    description: "Request a fabrication quote for repeated iron ornaments used on fences, gates, railings, and architectural details.",
    h1: "Repeat the detail.",
    eyebrow: "Architectural ornament · Quantity quotes",
    lead: "Choose a reference, estimate how many pieces your fence or gate needs, and send the studio a fabrication brief without using the store checkout.",
    image: "/images/quote/ornament-bulk-reference.png",
    sections: [
      { heading: "Built for repeated details", text: "Use a reference ornament for a fence, gate, balcony, railing, or other architectural project. We can review the quantity, spacing, dimensions, material, and finish before preparing a quote." },
      { heading: "A quote, not a checkout", text: "Bulk ornament requests are reviewed by the fabrication team. The final price and timing depend on the approved design, quantity, finish, packaging, delivery, and installation needs." },
    ],
    faqs: [
      { question: "Can I request a specific quantity?", answer: "Yes. Enter the quantity directly or use the fence-length calculator to get a starting count and adjust it for your layout." },
      { question: "Can the ornament be modified?", answer: "Yes. The reference starts the conversation; dimensions, material, finish, and related variations can be reviewed with the studio." },
    ],
  },
  "/wholesale": {
    title: "Wholesale Iron Ornaments, Made After Payment | Iron Transformation",
    description: "Order iron ornaments by the unit or by the pack for local pickup. Every piece is fabricated after payment, with the pickup date shown before checkout.",
    h1: "Iron ornaments, made to order.",
    eyebrow: "Wholesale ornaments · Local pickup",
    lead: "Builders and fabricators can order ornaments by the unit or by the pack. Production starts after a confirmed payment.",
    sections: [
      { heading: "Made after payment", text: "Pieces are fabricated after the payment is confirmed. The estimated pickup date is calculated from current workshop capacity before checkout." },
      { heading: "Local pickup", text: "Orders are collected at the workshop. Pickup address, hours, taxes, and the order policy are shown before payment." },
    ],
  },
  "/search": {
    title: "Search Iron Transformation | Services, Projects & Products",
    description: "Search Iron Transformation services, completed projects, products, and helpful pages.",
    h1: "Find the right ironwork.",
    eyebrow: "Studio search",
    lead: "Search services, completed work, ready-to-order pieces, and project information from one place.",
    sections: [
      { heading: "Search the studio", text: "Find custom gates, fencing, railings, staircases, iron doors, completed projects, products, and answers to common questions." },
    ],
    robots: "noindex, nofollow",
  },
  "/gates": {
    title: "Custom Iron Gates in Clearwater, FL | Iron Transformation",
    description: "Custom driveway, pedestrian, and garden iron gates for Clearwater and Tampa Bay properties. Explore designs, then request a free estimate from our team.",
    h1: "Custom iron gates in Clearwater, Florida.",
    eyebrow: "Custom driveway & pedestrian gates · Florida",
    lead: "Driveway, pedestrian, and garden gates designed around the opening, the way you arrive, and the architecture beyond it.",
    image: "/images/gate-hero-verified.jpg",
    sections: [
      { heading: "Protect the property without hiding it", text: "Every opening, slope, hinge point, sightline, access requirement, and finish is considered before fabrication." },
      { heading: "Driveway, pedestrian, and courtyard gates", text: "We coordinate gate leaves, posts, hardware, automation, and installation as one accountable entrance system." },
    ],
  },
  "/fencing": {
    title: "Custom Iron Fencing in Clearwater, FL | Iron Transformation",
    description: "Custom iron fencing for Clearwater and Tampa Bay homes and businesses. Explore measured layouts and durable finishes, then request a free project estimate.",
    h1: "Custom iron fencing in Clearwater, Florida.",
    eyebrow: "Custom architectural iron fencing · Florida",
    lead: "Perimeter fencing with a measured rhythm—designed to define the property, guide arrival, and stand up to Florida weather.",
    image: "/images/fence-hero-verified.jpeg",
    sections: [
      { heading: "A fence that completes the architecture", text: "Posts, panels, transitions, matching gates, and finishes are designed together for a composed result." },
      { heading: "Built for Florida weather", text: "Materials and protective finishes are selected for sun, rain, humidity, and coastal air where the property requires it." },
    ],
  },
  "/railings": {
    title: "Custom Iron Railings in Clearwater, FL | Iron Transformation",
    description: "Custom iron railings for stairs, balconies, porches, and terraces in Clearwater and Tampa Bay. Explore designs and request a free estimate from our team.",
    h1: "Custom iron railings in Clearwater, Florida.",
    eyebrow: "Custom interior & exterior iron railings · Florida",
    lead: "Hand-finished railings for stairs, balconies, porches, and terraces—built for the way people move through the home.",
    image: "/images/railing-classic-01.webp",
    sections: [
      { heading: "Comfort in the hand", text: "Profiles, returns, spacing, transitions, and connections are considered for daily use, not just the photograph." },
      { heading: "Interior or exterior", text: "We coordinate the railing with wood, stone, tile, painted details, landscaping, and the conditions where it will live." },
    ],
  },
  "/stairs": {
    title: "Custom Stair Railings in Clearwater, FL | Iron Transformation",
    description: "Custom stair railings and architectural ironwork for Clearwater and Tampa Bay homes. We measure, fabricate, and install to fit your space; request a free estimate.",
    h1: "Custom stair railings in Clearwater, Florida.",
    eyebrow: "Custom stair railings & ironwork · Florida",
    lead: "Measured stair railings and architectural ironwork that make every ascent feel safer, stronger, and more intentional.",
    image: "/images/railing-staircase-01.jpg",
    sections: [
      { heading: "Measured for the stair", text: "We work with the run, rise, landing, wall conditions, handrail height, and the way the staircase is used every day." },
      { heading: "Comfort, safety, and character", text: "Modern, ornamental, curved, spiral, and mixed-material details can complement the architecture around the staircase." },
    ],
  },
  "/iron-doors": {
    title: "Custom Iron Entry Doors in Clearwater, FL | Iron Transformation",
    description: "Custom iron entry doors for Clearwater and Tampa Bay homes and businesses. Explore designs for your opening and request a free estimate from our team.",
    h1: "Custom iron entry doors in Clearwater, Florida.",
    eyebrow: "Custom iron entry doors · Florida",
    lead: "Statement entry doors designed around the opening, with the proportion, glass, hardware, and finish the facade deserves.",
    image: "/images/door-hero-verified.jpg",
    sections: [
      { heading: "The first piece of architecture guests experience", text: "We coordinate the opening, swing, glass, hardware, pattern, finish, and installation as one complete entrance." },
      { heading: "Single, double, modern, or ornamental", text: "Bring a reference, sketch, or architectural detail and we will translate its character into a measured door design." },
    ],
  },
  "/gates/portfolio": {
    title: "Custom Iron Gate Portfolio | Iron Transformation",
    description: "See custom driveway, pedestrian, courtyard, and security iron gates fabricated and installed by Iron Transformation in Florida.",
    h1: "Custom iron gates in the real world.",
    eyebrow: "Gate portfolio",
    lead: "Explore driveway, pedestrian, courtyard, and security gates designed around real properties and real access needs.",
    sections: [
      { heading: "Built to welcome and protect", text: "We coordinate gate leaves, posts, hardware, finishes, access, and automation requirements as one complete entrance system." },
    ],
  },
  "/railings/portfolio": {
    title: "Custom Iron Railing Portfolio | Iron Transformation",
    description: "Explore custom interior and exterior iron railings for stairs, balconies, porches, and terraces. Send us your project details to get started.",
    h1: "Railings with a measured rhythm.",
    eyebrow: "Railing portfolio",
    lead: "Explore hand-finished railings designed for daily use, architectural proportion, and a confident connection under the hand.",
    sections: [
      { heading: "Interior and exterior railings", text: "Profiles, spacing, returns, transitions, and finishes are selected for the architecture and the conditions where the railing lives." },
    ],
  },
  "/stairs/portfolio": {
    title: "Custom Iron Staircase Portfolio | Iron Transformation",
    description: "See custom iron staircase railings and architectural stairwork fabricated and installed by Iron Transformation in Florida.",
    h1: "Shape the ascent.",
    eyebrow: "Staircase portfolio",
    lead: "Browse iron stair railings and architectural stair details designed for safety, comfort, and a more considered daily experience.",
    sections: [
      { heading: "Measured for movement", text: "We work with the run, rise, landing, wall conditions, handrail height, and the way the staircase is used every day." },
    ],
  },
  "/iron-doors/portfolio": {
    title: "Custom Iron Door Portfolio | Iron Transformation",
    description: "Explore custom single and double iron entry doors with glass, ornamental details, and durable finishes from Iron Transformation.",
    h1: "Make the entrance.",
    eyebrow: "Iron door portfolio",
    lead: "Explore statement entry doors with the weight, detail, and proportion to make a front elevation feel complete.",
    sections: [
      { heading: "A door designed for the architecture", text: "We coordinate opening, swing, glass, hardware, pattern, finish, and installation so the entrance works as one piece." },
    ],
  },
  "/fencing/portfolio": {
    title: "Custom Iron Fencing Portfolio | Iron Transformation",
    description: "Explore ornamental iron fencing, perimeter boundaries, and matching gates fabricated and installed by Iron Transformation.",
    h1: "A boundary with character.",
    eyebrow: "Fencing portfolio",
    lead: "Browse ornamental fence systems that add security, rhythm, and a finished architectural edge to a property.",
    sections: [
      { heading: "Fence, gate, and hardware together", text: "Posts, panels, transitions, access points, and finishes are designed as one continuous line." },
    ],
  },
  "/track-order": {
    title: "Track Your Iron Transformation Order",
    description: "Track the status of your Iron Transformation store order using your order number and customer details.",
    h1: "Track your order.",
    eyebrow: "Customer service",
    lead: "Check the latest status of an Iron Transformation store order and its fulfillment details.",
    sections: [
      { heading: "Need help with an order?", text: "Contact the studio if your order number is unavailable or if you need help understanding a delivery update." },
    ],
  },
  "/privacy-policy": {
    title: "Privacy Policy | Iron Transformation",
    description: "Learn how Iron Transformation handles information from quote requests, store orders, accounts, cookies, and customer communications.",
    h1: "Privacy Policy",
    eyebrow: "Legal",
    lead: "How Iron Transformation handles information when you browse, request a quote, place an order, or contact the studio.",
    sections: [],
    robots: "noindex, follow",
  },
  "/terms-and-conditions": {
    title: "Terms & Conditions | Iron Transformation",
    description: "Review the terms for Iron Transformation website use, custom ironwork quotes, store orders, payments, and customer communications.",
    h1: "Terms & Conditions",
    eyebrow: "Legal",
    lead: "The terms that apply to use of this site, custom project inquiries, and store orders.",
    sections: [],
    robots: "noindex, follow",
  },
  "/shipping-delivery": {
    title: "Shipping & Delivery | Iron Transformation",
    description: "Learn how Iron Transformation coordinates store delivery, tracking, custom project installation, estimates, and damaged shipments.",
    h1: "Shipping & Delivery",
    eyebrow: "Legal",
    lead: "Delivery information for ready-to-order pieces and installation information for custom projects.",
    sections: [],
    robots: "noindex, follow",
  },
  "/returns-refunds": {
    title: "Returns & Refunds | Iron Transformation",
    description: "Review Iron Transformation return, refund, exchange, damaged shipment, and custom-made project guidelines.",
    h1: "Returns & Refunds",
    eyebrow: "Legal",
    lead: "Review the guidelines for store returns, refunds, exchanges, damaged shipments, and custom-made work.",
    sections: [],
    robots: "noindex, follow",
  },
  "/cookie-policy": {
    title: "Cookie Policy | Iron Transformation",
    description: "Learn how Iron Transformation uses essential cookies and optional analytics and how to update your preferences.",
    h1: "Cookie Policy",
    eyebrow: "Legal",
    lead: "Learn which cookies are essential, which are optional, and how to update your consent preferences.",
    sections: [],
    robots: "noindex, follow",
  },
  "/accessibility": {
    title: "Accessibility Statement | Iron Transformation",
    description: "Read Iron Transformation’s accessibility commitment and learn how to request assistance using our website.",
    h1: "Accessibility Statement",
    eyebrow: "Accessibility",
    lead: "Iron Transformation is committed to making this website and the studio experience easier to use for everyone.",
    sections: [],
    robots: "noindex, follow",
  },
};

const PRIVATE_PAGES: Record<string, SeoPage> = {
  "/cart": {
    title: "Cart | Iron Transformation",
    description: "Review your Iron Transformation store cart.",
    h1: "Your cart",
    eyebrow: "Store",
    lead: "Review the pieces selected for your order.",
    sections: [],
    robots: "noindex, follow",
  },
  "/checkout": {
    title: "Checkout | Iron Transformation",
    description: "Complete your Iron Transformation store order.",
    h1: "Checkout",
    eyebrow: "Store",
    lead: "Complete your order securely.",
    sections: [],
    robots: "noindex, follow",
  },
  "/account": {
    title: "Account | Iron Transformation",
    description: "Manage your Iron Transformation account.",
    h1: "Your account",
    eyebrow: "Customer account",
    lead: "Manage your profile and order history.",
    sections: [],
    robots: "noindex, nofollow",
  },
  "/login": {
    title: "Sign In | Iron Transformation",
    description: "Sign in to your Iron Transformation account.",
    h1: "Sign in",
    eyebrow: "Customer account",
    lead: "Access your account and order information.",
    sections: [],
    robots: "noindex, nofollow",
  },
  "/register": {
    title: "Create an Account | Iron Transformation",
    description: "Create your Iron Transformation customer account.",
    h1: "Create an account",
    eyebrow: "Customer account",
    lead: "Save your information and review your orders more easily.",
    sections: [],
    robots: "noindex, nofollow",
  },
};

export const PRERENDER_ROUTES = [
  ...Object.keys(STATIC_PAGES),
  ...Object.keys(PRIVATE_PAGES),
  ...Object.keys(ACTIVE_CITY_DATA).map((slug) => `/services/${slug}`),
  ...REGIONAL_LANDING_SLUGS.map((slug) => `/services/${slug}`),
  ...Object.keys(PORTFOLIO_SEO_PAGES).map((slug) => `/portfolio/${slug}`),
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripBase(pathname: string, basePath: string): string {
  const decoded = decodeURIComponent(pathname.split("?")[0].split("#")[0] || "/");
  const base = basePath.replace(/\/+$/, "");
  if (base && base !== "/" && decoded.startsWith(base)) {
    return decoded.slice(base.length) || "/";
  }
  return decoded || "/";
}

function normalizePath(pathname: string): string {
  if (pathname === "/index.html" || pathname.endsWith("/index.html")) return "/";
  if (pathname === "/") return "/";
  return `/${pathname.replace(/^\/+|\/+$/g, "")}`;
}

function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function dynamicPage(pathname: string): SeoPage | null {
  const regionalMatch = pathname.match(/^\/services\/([^/]+)$/i);
  if (regionalMatch) {
    const landing = REGIONAL_LANDING_DATA[regionalMatch[1].toLowerCase()];
    if (landing) {
      return {
        title: landing.seoTitle,
        description: landing.seoDescription,
        h1: `${landing.title} ${landing.titleAccent}`,
        eyebrow: landing.eyebrow,
        lead: landing.description,
        image: landing.heroFallback,
        sections: [
          { heading: "Measured for the property", text: "Iron Transformation handles consultation, measurement, design, fabrication, finish, and installation as one connected process." },
          { heading: "Real local proof", text: `The page shows completed, map-published work for ${landing.cities.join(", ")} when that evidence exists. Studio references are labeled separately.` },
          { heading: "Service areas", text: SERVICE_AREA_SUMMARY_EN },
        ],
        faqs: landing.faqs,
        relatedServices: [landing.kind === "gates" ? "/gates" : "/railings", "/quote"],
      };
    }
  }
  const cityMatch = pathname.match(/^\/services\/([^/]+)$/i);
  if (cityMatch) {
    const slug = cityMatch[1].toLowerCase();
    const city = ACTIVE_CITY_DATA[slug];
    if (!city) return null;
    return {
      title: `${city.name} Custom Ironwork | Iron Transformation`,
      description: `${city.intro} Custom gates, doors, railings, fencing, and architectural metalwork from Iron Transformation.`,
      h1: `${city.name} custom ironwork`,
      eyebrow: `${city.name} · ${city.county} · Florida`,
      lead: city.intro,
      sections: [
        { heading: `Ironwork for ${city.name} properties`, text: city.context },
        { heading: `What homeowners in ${city.name} usually need`, text: city.variant === "coastal"
          ? "We focus on open lines, protective finishes, and hardware that can keep its character in bright, humid, or salt-air conditions."
          : city.variant === "estate"
            ? "Longer boundaries, estate entries, landscape transitions, and proportionate details need a complete system rather than an off-the-shelf panel."
            : city.variant === "urban"
              ? "Tighter entries, new construction, and mixed-use properties benefit from clear access, measured sightlines, and details that hold up to daily traffic."
              : "We balance the property's architecture, daily movement, security needs, and finish so the result feels specific rather than catalog-made." },
      ],
      relatedServices: city.variant === "coastal"
        ? ["/gates", "/railings", "/iron-doors"]
        : city.variant === "estate"
          ? ["/gates", "/fencing", "/iron-doors"]
          : city.variant === "urban"
            ? ["/gates", "/fencing", "/railings"]
            : ["/iron-doors", "/railings", "/gates"],
    };
  }

  const projectMatch = pathname.match(/^\/portfolio\/([^/]+)$/i);
  if (projectMatch) {
    const slug = projectMatch[1].toLowerCase();
    const project = PORTFOLIO_SEO_PAGES[slug];
    const name = project?.title ?? titleFromSlug(slug);
    return {
      title: `${name} | ${project?.type ?? "Custom Ironwork"} | Iron Transformation`,
      description: project?.description ?? `Explore the ${name} custom ironwork project from Iron Transformation.`,
      h1: project ? name : `${name} custom ironwork project`,
      eyebrow: `${project?.type ?? "Project portfolio"} · ${project?.city ?? "Florida"}`,
      lead: project?.description ?? "Explore the design, fabrication, finish, and installation details behind this Iron Transformation project.",
      ...(project?.image ? { image: project.image } : {}),
      sections: [
        { heading: project ? "The project brief" : "Custom work, built around the property", text: project?.challenge ?? "Every project is measured for its opening, architecture, access, finish, and daily use." },
        { heading: "Start a related project", text: "If you are planning a similar gate, door, railing, fence, or staircase, request a free estimate from the studio." },
      ],
    };
  }

  const catalogDesignMatch = pathname.match(/^\/(gates|fencing|stairs|railings)\/catalog\/([^/]+)$/i);
  if (catalogDesignMatch) {
    const [, routeCategory, rawSlug] = catalogDesignMatch;
    const name = titleFromSlug(rawSlug);
    const catalogKind = routeCategory === "gates"
      ? "gate"
      : routeCategory === "fencing"
        ? "fence"
        : "stair-railing";
    const categoryCopy = catalogKind === "gate"
      ? { label: "Custom iron gate", lead: `Explore the ${name} custom iron gate design, its images, and ornamental details. Request a project estimate for your property.` }
      : catalogKind === "fence"
        ? { label: "Custom iron fence", lead: `Explore the ${name} custom fence design, its images, and available details. Request a project estimate for your property.` }
        : { label: "Custom stair railing", lead: `Explore the ${name} custom stair railing design, its images, and available details. Request a project estimate for your property.` };
    return {
      title: `${name} | ${categoryCopy.label} | Iron Transformation`,
      description: categoryCopy.lead,
      h1: name,
      eyebrow: categoryCopy.label,
      lead: categoryCopy.lead,
      sections: [],
      catalogKind,
      catalogSlug: rawSlug,
    };
  }

  const productMatch = pathname.match(/^\/catalog\/([^/]+)$/i);
  if (productMatch) {
    const name = titleFromSlug(productMatch[1]);
    return {
      title: `${name} | Iron Transformation Shop`,
      description: `View the ${name} ironwork product from Iron Transformation and review ordering details.`,
      h1: name,
      eyebrow: "Iron Transformation · Product",
      lead: `Review the materials, finish, and ordering details for ${name}.`,
      sections: [],
      catalogKind: "product",
      catalogSlug: productMatch[1],
    };
  }

  if (pathname.startsWith("/wholesale/order/")) {
    return {
      title: "Wholesale Order Status | Iron Transformation",
      description: "Private wholesale order status.",
      h1: "Wholesale order status",
      eyebrow: "Private order",
      lead: "This page is available only through the private link sent to the buyer.",
      sections: [],
      robots: "noindex, nofollow",
    };
  }

  if (pathname === "/review" || pathname.startsWith("/review/")) {
    return {
      title: "Customer Review | Iron Transformation",
      description: "Share your experience with Iron Transformation.",
      h1: "Share your experience",
      eyebrow: "Customer review",
      lead: "Your feedback helps future customers understand the Iron Transformation experience.",
      sections: [],
      robots: "noindex, nofollow",
    };
  }

  if (pathname.startsWith("/admin")) {
    return {
      title: "Admin | Iron Transformation",
      description: "Iron Transformation administration.",
      h1: "Iron Transformation administration",
      eyebrow: "Private area",
      lead: "This area is available to authorized administrators.",
      sections: [],
      robots: "noindex, nofollow",
    };
  }

  return null;
}

export function getSeoPage(pathname: string): SeoPage {
  const normalized = normalizePath(pathname);
  const page = dynamicPage(normalized) ?? STATIC_PAGES[normalized] ?? PRIVATE_PAGES[normalized] ?? {
    title: "Iron Transformation | Custom Florida Ironwork",
    description: "Custom iron gates, doors, railings, fencing, staircases, and architectural metalwork for homes and businesses.",
    h1: "Custom ironwork in Florida",
    eyebrow: "Iron Transformation",
    lead: "Custom gates, doors, railings, fences, staircases, and architectural metalwork made for real properties.",
    sections: [
      { heading: "Made to measure", text: "Tell the studio what you are planning and we will help identify the right next step." },
    ],
  };
  const faqs = SERVICE_FAQS[normalized];
  const relatedServices = page.relatedServices ?? SERVICE_RELATED_LINKS[normalized];
  return {
    ...page,
    ...(faqs ? { faqs } : {}),
    ...(relatedServices ? { relatedServices } : {}),
  };
}

function routeUrl(pathname: string): string {
  return `${SITE_URL}${pathname === "/" ? "/" : pathname}`;
}

function prefixedPath(pathname: string, basePath: string): string {
  const base = basePath.replace(/\/+$/, "");
  if (!base || base === "/") return pathname;
  return `${base}${pathname === "/" ? "/" : pathname}`;
}

function replaceMeta(html: string, selector: string, tag: string): string {
  const pattern = new RegExp(`<meta\\s+[^>]*${selector}[^>]*>`, "i");
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function replaceLink(html: string, selector: string, tag: string): string {
  const pattern = new RegExp(`<link\\s+[^>]*${selector}[^>]*>`, "i");
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function renderShellMarkup(page: SeoPage, pathname: string, basePath: string): string {
  const sitePath = (path: string) => prefixedPath(path, basePath);
  const visibleServices = page.relatedServices
    ? SERVICE_LINKS.filter((service) => page.relatedServices?.includes(service.path))
    : SERVICE_LINKS;
  const serviceLinks = visibleServices.map((service) => `
      <li>
        <a href="${sitePath(service.path)}">${escapeHtml(service.label)}</a>
        <span>${escapeHtml(service.description)}</span>
      </li>`).join("");
  const cityLinks = Object.entries(ACTIVE_CITY_DATA).map(([slug, city]) => `
      <li>
        <a href="${sitePath(`/services/${slug}`)}">${escapeHtml(city.name)}</a>
        <span>${escapeHtml(city.county)} · ${escapeHtml(city.intro)}</span>
      </li>`).join("");
  const sections = page.sections.map((section) => `
      <section>
        <h2>${escapeHtml(section.heading)}</h2>
        <p>${escapeHtml(section.text)}</p>
      </section>`).join("");

  return `
    <div class="seo-shell" data-seo-shell>
      <header class="seo-shell__header">
        <a class="seo-shell__brand" href="${sitePath("/")}">Iron Transformation</a>
        <nav aria-label="Primary navigation">
          <a href="${sitePath("/")}">Home</a>
          <a href="${sitePath("/services")}">Services</a>
          ${SERVICE_LINKS.map((service) => `<a href="${sitePath(service.path)}">${escapeHtml(service.label)}</a>`).join("")}
          <a href="${sitePath("/portfolio")}">Projects</a>
          <a class="seo-shell__cta" href="${sitePath("/quote")}">Get a free estimate</a>
        </nav>
      </header>
      <main>
        <article${page.catalogKind ? ` data-seo-catalog-kind="${page.catalogKind}" data-seo-catalog-slug="${escapeHtml(page.catalogSlug ?? "")}"` : ""}>
          <p class="seo-shell__eyebrow"${page.catalogKind ? " data-seo-catalog-eyebrow" : ""}>${escapeHtml(page.eyebrow)}</p>
          <h1${page.catalogKind ? " data-seo-catalog-title" : ""}>${escapeHtml(page.h1)}</h1>
          <p class="seo-shell__lead"${page.catalogKind ? " data-seo-catalog-lead" : ""}>${escapeHtml(page.lead)}</p>
          ${page.catalogKind ? '<div data-seo-catalog-content></div>' : ""}
           ${page.image ? `
           <figure class="seo-shell__project-image">
             <img src="${sitePath(page.image)}" alt="${escapeHtml(page.description)}" width="1200" height="900" />
             <figcaption>${escapeHtml(page.h1)}</figcaption>
           </figure>` : ""}
          <p class="seo-shell__actions">
            <a class="seo-shell__button" href="${sitePath("/quote")}">Request a free estimate</a>
            <a href="tel:+18137972316">Call +1 813 797 2316</a>
          </p>
           ${pathname === "/quote" ? `
           <section class="seo-shell__contact" aria-label="Contact Iron Transformation">
             <h2>Prefer to contact the studio directly?</h2>
             <p>If the interactive quote form does not load, you can still reach Iron Transformation by phone or email.</p>
             <p class="seo-shell__contact-links">
               <a href="tel:+18137972316">+1 813 797 2316</a>
                <a href="mailto:sales@irontransformation.com">sales@irontransformation.com</a>
             </p>
           </section>` : ""}
          ${sections}
           ${page.showServiceIndex || page.relatedServices?.length ? `
           <section>
             <h2>${page.showServiceIndex ? "Custom ironwork services" : "Related services"}</h2>
             <ul class="seo-shell__services">${serviceLinks}</ul>
           </section>` : ""}
           ${page.faqs?.length ? `
           <section class="seo-shell__faq">
             <h2>${pathname === "/help" ? "Frequently asked questions" : "Questions about this service"}</h2>
             ${page.faqs.map((faq) => `<article><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`).join("")}
           </section>` : ""}
           ${page.showCityIndex ? `
           <section>
             <h2>Serving properties in our Florida service area</h2>
             <p>Iron Transformation works with homeowners, builders, designers, and businesses on custom ironwork. Send us a project brief and our team will discuss the next steps.</p>
             <ul class="seo-shell__services">${cityLinks}</ul>
           </section>` : ""}
        </article>
      </main>
      <footer>
        <p>Iron Transformation · Custom iron fabrication in Florida</p>
        <a href="${sitePath("/quote")}">Start a project</a>
      </footer>
    </div>`;
}

const SEO_SHELL_STYLE = `
<style data-seo-shell-style>
  .seo-shell{box-sizing:border-box;min-height:100vh;background:#292a26;color:#f4eee3;font-family:Inter,Arial,sans-serif;line-height:1.6}
  .seo-shell *{box-sizing:border-box}
  .seo-shell__header{display:flex;align-items:center;justify-content:space-between;gap:2rem;padding:1.5rem clamp(1.25rem,5vw,5rem);border-bottom:1px solid rgba(244,238,227,.18)}
  .seo-shell__brand{color:#f4eee3;font-family:Georgia,serif;font-size:1.15rem;font-weight:700;letter-spacing:.08em;text-decoration:none;text-transform:uppercase}
  .seo-shell nav{display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap}
  .seo-shell a{color:inherit;text-decoration:underline;text-underline-offset:.22em}
  .seo-shell nav a,.seo-shell__cta,.seo-shell__button{font-size:.75rem;font-weight:700;letter-spacing:.13em;text-decoration:none;text-transform:uppercase}
  .seo-shell__cta,.seo-shell__button{display:inline-block;background:#d99a58;color:#1e211e;padding:.8rem 1.1rem}
  .seo-shell main{padding:clamp(3rem,8vw,8rem) clamp(1.25rem,8vw,8rem) 5rem}
  .seo-shell article{max-width:960px}
  .seo-shell__eyebrow{color:#e39b59;font-size:.72rem;font-weight:700;letter-spacing:.2em;text-transform:uppercase}
  .seo-shell h1{max-width:900px;margin:1rem 0 1.5rem;font-family:Georgia,"Times New Roman",serif;font-size:clamp(2.8rem,7vw,7rem);font-weight:400;letter-spacing:-.06em;line-height:.95;text-transform:uppercase}
  .seo-shell h2{margin:3rem 0 .65rem;font-family:Georgia,"Times New Roman",serif;font-size:clamp(1.65rem,3vw,2.5rem);font-weight:400}
  .seo-shell p{max-width:720px;color:#d4cec3;font-size:1.05rem}
  .seo-shell__lead{font-size:clamp(1.1rem,2vw,1.45rem)!important}
  .seo-shell__project-image{margin:2.5rem 0 1rem;border:1px solid rgba(244,238,227,.2);background:#1e211e}
  .seo-shell__project-image img{display:block;width:100%;max-height:560px;object-fit:cover}
  .seo-shell__project-image figcaption{padding:.7rem 1rem;color:#b9b2a5;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase}
  .seo-shell__actions{display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;margin:2rem 0}
   .seo-shell__contact{margin:2.5rem 0;padding:1.5rem;border:1px solid rgba(244,238,227,.24);background:rgba(244,238,227,.05)}
   .seo-shell__contact h2{margin:0 0 .65rem;font-family:Inter,Arial,sans-serif;font-size:1rem;font-weight:700;letter-spacing:.04em}
   .seo-shell__contact p{margin:.4rem 0;font-size:.95rem}
   .seo-shell__contact-links{display:flex;flex-wrap:wrap;gap:1rem 1.5rem;margin-top:1rem!important}
   .seo-shell__contact-links a{color:#f0a05b;font-weight:700}
  .seo-shell__services{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem;padding:0;list-style:none}
  .seo-shell__services li{border:1px solid rgba(244,238,227,.2);padding:1rem}
  .seo-shell__services a{display:block;color:#f0a05b;font-weight:700}
  .seo-shell__services span{display:block;margin-top:.4rem;color:#c8c1b5;font-size:.9rem}
  .seo-shell__faq article{border-top:1px solid rgba(244,238,227,.2);padding:1rem 0}
  .seo-shell__faq h3{margin:0;color:#f0a05b;font-size:1rem;font-weight:700}
  .seo-shell__faq article p{margin:.45rem 0 0;font-size:.95rem}
  .seo-shell footer{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;padding:1.25rem clamp(1.25rem,8vw,8rem);border-top:1px solid rgba(244,238,227,.18);color:#b9b2a5;font-size:.85rem}
  @media(max-width:700px){.seo-shell__header{align-items:flex-start;flex-direction:column}.seo-shell nav{gap:.8rem}.seo-shell h1{font-size:clamp(2.8rem,15vw,5rem)}.seo-shell footer{display:block}.seo-shell footer a{display:inline-block;margin-top:.5rem}}
</style>`;

export function renderSeoHtml(html: string, requestPath: string, basePath: string): string {
  const pathname = normalizePath(stripBase(requestPath || "/", basePath));
  const page = getSeoPage(pathname);
  const canonicalPath = page.canonicalPath ?? pathname.replace(/^\/railings\/catalog\//, "/stairs/catalog/");
  const canonical = routeUrl(canonicalPath);
  const isService = pathname.startsWith("/services/") || Boolean(SERVICE_FAQS[pathname]);
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": pathname === "/portfolio" || pathname === "/catalog" ? "CollectionPage" : "WebPage",
    "@id": `${canonical}#webpage`,
    name: page.title,
    description: page.description,
    url: canonical,
    inLanguage: "en",
    isPartOf: { "@id": `${SITE_URL}#website` },
    about: { "@id": `${SITE_URL}#local-business` },
    publisher: { "@id": `${SITE_URL}#organization` },
    breadcrumb: { "@id": `${canonical}#breadcrumb` },
    ...(page.image ? { image: routeUrl(page.image) } : {}),
    ...(isService ? { mainEntity: { "@id": `${canonical}#service` } } : {}),
  };
  const serviceSchema = isService ? {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${canonical}#service`,
    name: page.title,
    description: page.description,
    url: canonical,
    serviceType: page.eyebrow,
    provider: { "@id": `${SITE_URL}#local-business` },
    // A marketing eyebrow is not a geographic service area.
    areaServed: { "@type": "State", name: "Florida" },
    mainEntityOfPage: { "@id": `${canonical}#webpage` },
  } : null;
  const siteSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}#organization`,
        name: "Iron Transformation",
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        telephone: "+1 813 797 2316",
         email: "sales@irontransformation.com",
      },
      {
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}#local-business`,
        name: "Iron Transformation",
        url: SITE_URL,
        image: `${SITE_URL}/images/gate-entrance-01.jpg`,
        telephone: "+1 813 797 2316",
         email: "sales@irontransformation.com",
        priceRange: "$$",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Clearwater",
          addressRegion: "FL",
          addressCountry: "US",
        },
        areaServed: SERVICE_AREA_SUMMARY_EN,
        openingHoursSpecification: [
          { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "08:00", closes: "17:00" },
          { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "14:00" },
        ],
        parentOrganization: { "@id": `${SITE_URL}#organization` },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}#website`,
        name: "Iron Transformation",
        url: SITE_URL,
        publisher: { "@id": `${SITE_URL}#organization` },
        inLanguage: ["en", "es"],
      },
    ],
  };
  const serviceLanding = SERVICE_LINKS.find((service) => service.path === pathname);
  const servicePortfolio = SERVICE_LINKS.find((service) => `${service.path}/portfolio` === pathname);
  const isCityLanding = pathname.startsWith("/services/") && pathname !== "/services";
  const isPortfolioProject = pathname.startsWith("/portfolio/");
  const breadcrumbParents = serviceLanding || isCityLanding
    ? [{ name: "Services", item: `${SITE_URL}/services` }]
    : servicePortfolio
      ? [{ name: "Services", item: `${SITE_URL}/services` }, { name: servicePortfolio.label, item: `${SITE_URL}${servicePortfolio.path}` }]
      : isPortfolioProject
        ? [{ name: "Projects", item: `${SITE_URL}/portfolio` }]
        : [];
  const breadcrumbItems = canonicalPath === "/"
    ? [{ "@type": "ListItem", position: 1, name: "Home", item: SITE_URL }]
    : [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        ...breadcrumbParents.map((parent, index) => ({ "@type": "ListItem", position: index + 2, name: parent.name, item: parent.item })),
        { "@type": "ListItem", position: breadcrumbParents.length + 2, name: page.h1, item: canonical },
      ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${canonical}#breadcrumb`,
    itemListElement: breadcrumbItems,
  };
  const navigationSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}#site-navigation`,
    name: "Primary navigation",
    itemListElement: SITE_NAVIGATION_LINKS.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.label,
      item: {
        "@type": "WebPage",
        "@id": `${SITE_URL}${entry.path}`,
        url: `${SITE_URL}${entry.path}`,
        name: entry.label,
      },
    })),
  };
  const socialImage = page.image ? routeUrl(page.image) : DEFAULT_OG_IMAGE;
  // Help has one shared source for prerendered, visible, and structured answers.
  // Service FAQs can be edited in Admin; their schema is set from actual visible
  // copy on hydration rather than claiming the built-in fallback is current.
  const faqSchema = pathname === "/help" && page.faqs?.length
    ? faqStructuredData(page.faqs, canonical)
    : null;
  const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

  let output = html
    .replace(/<style data-seo-shell-style>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*data-seo-(?:route|site|service|breadcrumb|navigation|faq)-schema="true"[^>]*>[\s\S]*?<\/script>/gi, "");
  output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(page.title)}</title>`);
  output = replaceMeta(output, "name=[\"']description[\"']", `<meta name="description" content="${escapeHtml(page.description)}" />`);
  output = replaceMeta(output, "name=[\"']robots[\"']", `<meta name="robots" content="${escapeHtml(page.robots ?? "index, follow")}" />`);
  output = replaceMeta(output, "property=[\"']og:url[\"']", `<meta property="og:url" content="${canonical}" />`);
  output = replaceMeta(output, "property=[\"']og:title[\"']", `<meta property="og:title" content="${escapeHtml(page.title)}" />`);
  output = replaceMeta(output, "property=[\"']og:description[\"']", `<meta property="og:description" content="${escapeHtml(page.description)}" />`);
  output = replaceMeta(output, "property=[\"']og:image[\"']", `<meta property="og:image" content="${socialImage}" />`);
  output = replaceMeta(output, "name=[\"']twitter:title[\"']", `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`);
  output = replaceMeta(output, "name=[\"']twitter:description[\"']", `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`);
  output = replaceMeta(output, "name=[\"']twitter:image[\"']", `<meta name="twitter:image" content="${socialImage}" />`);
  output = replaceLink(output, "rel=[\"']canonical[\"']", `<link rel="canonical" href="${canonical}" />`);
  const schemaScripts = [
    `<script type="application/ld+json" data-seo-site-schema="true">${safeJson(siteSchema)}</script>`,
    `<script type="application/ld+json" data-seo-breadcrumb-schema="true">${safeJson(breadcrumbSchema)}</script>`,
    `<script type="application/ld+json" data-seo-navigation-schema="true">${safeJson(navigationSchema)}</script>`,
    `<script type="application/ld+json" data-seo-route-schema="true">${safeJson(pageSchema)}</script>`,
    serviceSchema ? `<script type="application/ld+json" data-seo-service-schema="true">${safeJson(serviceSchema)}</script>` : "",
    faqSchema ? `<script type="application/ld+json" data-seo-faq-schema="true">${safeJson(faqSchema)}</script>` : "",
  ].filter(Boolean).join("\n    ");
  output = output.replace("</head>", `    ${SEO_SHELL_STYLE}\n    ${schemaScripts}\n  </head>`);

  const shell = `<!-- SEO_SHELL -->${renderShellMarkup(page, pathname, basePath)}<!-- /SEO_SHELL -->`;
  if (output.includes("<!-- SEO_SHELL -->")) {
    output = output.includes("<!-- /SEO_SHELL -->")
      ? output.replace(/<!-- SEO_SHELL -->[\s\S]*?<!-- \/SEO_SHELL -->/i, shell)
      : output.replace("<!-- SEO_SHELL -->", shell);
  } else {
    output = output.replace(/<div id="root"><\/div>/i, `<div id="root">${shell}</div>`);
  }
  return output;
}