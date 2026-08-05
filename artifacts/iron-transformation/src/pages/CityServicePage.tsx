import { Link, useParams } from "wouter";
import { ArrowRight, MapPin, Star } from "lucide-react";
import { useListPortfolio } from "@workspace/api-client-react";
import { useSEO } from "@/hooks/useSEO";
import { ImagePreview } from "@/components/ImagePreview";
import { projectPath } from "@/lib/seoPaths";

const CITY_DATA: Record<string, { name: string; county: string; intro: string }> = {
  clearwater: {
    name: "Clearwater",
    county: "Pinellas County",
    intro: "Iron Transformation is based in Clearwater — delivering durable, custom metalwork for homes, coastal properties, and local businesses across Pinellas County.",
  },
  tampa: {
    name: "Tampa",
    county: "Hillsborough County",
    intro: "Custom ironwork designed, fabricated, and installed for Tampa homes, businesses, and commercial properties.",
  },
  "st-petersburg": {
    name: "St. Petersburg",
    county: "Pinellas County",
    intro: "Handcrafted gates, railings, iron doors, and architectural metalwork for St. Petersburg properties.",
  },
  orlando: {
    name: "Orlando",
    county: "Orange County",
    intro: "Custom iron railings, gates, doors, and fences fabricated and installed for Orlando homes and commercial properties.",
  },
  jacksonville: {
    name: "Jacksonville",
    county: "Duval County",
    intro: "Premium custom iron fabrication serving Jacksonville homeowners, builders, and commercial clients across Northeast Florida.",
  },
  miami: {
    name: "Miami",
    county: "Miami-Dade County",
    intro: "Handcrafted iron gates, railings, entry doors, and ornamental metalwork built for Miami residences and commercial properties.",
  },
  "fort-lauderdale": {
    name: "Fort Lauderdale",
    county: "Broward County",
    intro: "Custom ironwork — gates, railings, iron doors, and fences — fabricated and installed throughout Fort Lauderdale.",
  },
  naples: {
    name: "Naples",
    county: "Collier County",
    intro: "Architectural iron fabrication for Naples luxury homes, estates, and commercial developments across Collier County.",
  },
  "fort-myers": {
    name: "Fort Myers",
    county: "Lee County",
    intro: "Custom gates, railings, iron doors, and fences built for Fort Myers homeowners and businesses.",
  },
  sarasota: {
    name: "Sarasota",
    county: "Sarasota County",
    intro: "Architectural ironwork with a lasting finish for Sarasota residences, renovations, and commercial projects.",
  },
  lakeland: {
    name: "Lakeland",
    county: "Polk County",
    intro: "Local craftsmanship for custom Lakeland gates, railings, doors, fences, and ornamental metalwork.",
  },
  gainesville: {
    name: "Gainesville",
    county: "Alachua County",
    intro: "Custom iron fabrication and professional installation for Gainesville homes, businesses, and university-area properties.",
  },
  ocala: {
    name: "Ocala",
    county: "Marion County",
    intro: "Made-to-measure iron gates, railings, fences, and entry doors for Ocala horse farms, estates, and commercial properties.",
  },
  "daytona-beach": {
    name: "Daytona Beach",
    county: "Volusia County",
    intro: "Durable custom ironwork for Daytona Beach coastal homes, commercial properties, and beachside developments.",
  },
  brandon: {
    name: "Brandon",
    county: "Hillsborough County",
    intro: "Made-to-measure gates, fences, railings, and iron doors fabricated for Brandon homeowners and builders.",
  },
  "wesley-chapel": {
    name: "Wesley Chapel",
    county: "Pasco County",
    intro: "Premium custom iron fabrication and professional installation for Wesley Chapel homes and businesses.",
  },
  "new-port-richey": {
    name: "New Port Richey",
    county: "Pasco County",
    intro: "Custom gates, railings, fences, and iron doors made for New Port Richey homes and businesses.",
  },
  riverview: {
    name: "Riverview",
    county: "Hillsborough County",
    intro: "Beautiful, durable ironwork designed and installed for Riverview homes and commercial properties.",
  },
  lutz: {
    name: "Lutz",
    county: "Hillsborough County",
    intro: "Custom architectural metalwork and professional installation for Lutz homeowners and builders.",
  },
  "land-o-lakes": {
    name: "Land O Lakes",
    county: "Pasco County",
    intro: "Made-to-measure iron gates, railings, doors, and fences for Land O Lakes properties.",
  },
  "sun-city-center": {
    name: "Sun City Center",
    county: "Hillsborough County",
    intro: "Local custom iron fabrication for Sun City Center homes, entrances, railings, and security gates.",
  },
};

export default function CityServicePage() {
  const { city: citySlug = "tampa" } = useParams<{ city: string }>();
  const city = CITY_DATA[citySlug.toLowerCase()];
  const cityName = city?.name ?? citySlug.replace(/-/g, " ");
  const { data: projects, isLoading } = useListPortfolio({ city: city?.name });

  useSEO({
    title: `Custom Ironwork in ${cityName}, FL`,
    description: `${city?.intro ?? `Custom iron fabrication and installation serving ${cityName}, Florida.`} Get a free on-site estimate from Iron Transformation.`,
    seoSlug: `services/${citySlug}`,
  });

  return (
    <div className="min-h-screen bg-background pt-32 pb-24">
      <div className="container mx-auto px-6 md:px-12">
        <div className="max-w-4xl mb-16">
          <div className="flex items-center gap-2 text-primary text-xs uppercase tracking-widest font-bold mb-6">
            <MapPin className="w-4 h-4" /> Florida · {city?.county ?? "Florida"}
          </div>
          <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter leading-[0.9] mb-6">
            Custom Ironwork<br /><span className="text-primary">in {cityName}</span>
          </h1>
          <p className="text-xl text-muted-foreground font-light leading-relaxed max-w-2xl">
            {city?.intro ?? `Iron Transformation serves ${cityName} with custom gates, railings, doors, fences, and architectural metalwork.`}
          </p>
          <div className="flex flex-wrap gap-4 mt-8">
            <Link href={`/quote?city=${encodeURIComponent(cityName)}`}>
              <span className="inline-flex items-center gap-2 h-12 px-7 bg-primary text-primary-foreground uppercase tracking-widest text-xs font-bold hover:bg-primary/90 transition-colors">
                Get a Free Quote <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
            <a href="tel:+18137972316" className="inline-flex items-center h-12 px-7 border border-border uppercase tracking-widest text-xs font-bold hover:border-primary hover:text-primary transition-colors">
              Call +1 813 797 2316
            </a>
          </div>
        </div>

        <section className="border-y border-border py-12 mb-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              ["500+", "Projects completed"],
              ["4.9", "Average customer rating"],
              ["100%", "Custom fabricated"],
            ].map(([value, label]) => (
              <div key={label} className="flex items-center gap-4">
                <div className="text-4xl font-display font-bold text-primary">{value}</div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <div className="text-primary text-xs uppercase tracking-widest font-bold mb-3">Local craftsmanship</div>
              <h2 className="text-4xl md:text-5xl font-display font-bold uppercase tracking-tighter">Work in {cityName}</h2>
            </div>
            <Link href="/portfolio" className="inline-flex items-center gap-2 text-primary uppercase tracking-widest text-xs font-bold">
              View all case studies <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 gap-8">
              {[1, 2].map((item) => <div key={item} className="aspect-[4/3] bg-card border border-border animate-pulse" />)}
            </div>
          ) : projects?.length ? (
            <div className="grid md:grid-cols-2 gap-8">
              {projects.map((project) => (
                <Link key={project.id} href={projectPath(project)} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden border border-border bg-card">
                    {project.afterImages?.[0] && (
                      <ImagePreview
                        src={project.afterImages[0]}
                        alt={`${project.title} custom ironwork in ${cityName}`}
                        className="absolute inset-0 h-full w-full"
                        imageClassName="group-hover:scale-105 transition-transform duration-700"
                        onTriggerClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                      />
                    )}
                    {project.beforeImages?.[0] && (
                      <span className="absolute bottom-4 left-4 bg-background/90 border border-border px-3 py-1 text-[10px] uppercase tracking-widest font-bold">
                        Before / After
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between gap-4 mt-4">
                    <div>
                      <h3 className="text-2xl font-display font-bold uppercase group-hover:text-primary transition-colors">{project.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{project.type} · {project.material}</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-primary mt-1 shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="border border-border bg-card p-12 text-center">
              <Star className="w-8 h-8 text-primary mx-auto mb-4" />
              <h3 className="font-display font-bold uppercase text-xl">Your {cityName} project could be next</h3>
              <p className="text-muted-foreground mt-2 mb-6">Tell us what you are building and we will help you plan it.</p>
              <Link href={`/quote?city=${encodeURIComponent(cityName)}`} className="text-primary uppercase tracking-widest text-xs font-bold">Start your quote <ArrowRight className="inline w-4 h-4 ml-1" /></Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}